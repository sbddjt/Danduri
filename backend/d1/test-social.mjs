import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";

import { build } from "esbuild";
import { Miniflare } from "miniflare";

const checkout = fileURLToPath(new URL(".", import.meta.url));
const key = "9".repeat(64);
const bridge = fileURLToPath(new URL("./social.ts", import.meta.url));
const rollbackRef = process.env.DANDURI_ROLLBACK_REF;
const rollbackSource = rollbackRef ? execFileSync("git", ["show", rollbackRef + ":backend/d1/lib/duo.ts"],
  {cwd: checkout, encoding: "utf8"}) : "";
const source = await build({
  stdin: { contents: `import { serveDuo } from './lib/duo';
    import { serveSocial } from ${JSON.stringify(bridge.replaceAll("\\", "/"))};
    ${rollbackSource ? "import { serveDuo as previous } from 'rollback-duo';" : ""}
    export default {fetch(r,e) {const path = new URL(r.url).pathname;
      ${rollbackSource ? "if (path === '/rollback') return previous(r,e.DB);" : ""}
      return path.endsWith('/social') ? serveSocial(r,e.DB,'${key}',serveDuo) : serveDuo(r,e.DB);}};`, resolveDir: checkout },
  plugins: rollbackSource ? [{name: "rollback-duo", setup(plugin) {
    plugin.onResolve({filter: /^rollback-duo$/}, () => ({path: "rollback-duo", namespace: "rollback"}));
    plugin.onLoad({filter: /.*/, namespace: "rollback"}, () =>
      ({contents: rollbackSource, loader: "ts", resolveDir: resolve(checkout, "lib")}));
  }}] : [],
  bundle: true, write: false, format: "esm", platform: "browser", external: ["node:crypto"]
});
const sqlite = process.argv.includes("--sqlite");
function localD1() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  const { default:worker } = globalThis.__danduriTestWorker;
  function prepare(sql) {
    const statement = db.prepare(sql);
    function bind(...params) {
      // Node's SQLite accepts numbered parameters as named bindings.
      const numbered = [...new Set(sql.match(/\?\d+/g) || [])];
      const args = numbered.length ? [Object.fromEntries(numbered.map(key => [key, params[Number(key.slice(1))-1]]))] : params;
      return {
        bind,
        first: async column => {
          const row = statement.get(...args);
          return column ? row?.[column] ?? null : row ?? null;
        },
        all: async () => ({results:statement.all(...args)}),
        run: async () => ({meta:{changes:Number(statement.run(...args).changes)}}),
      };
    }
    return bind();
  }
  const adapter = {prepare, batch:async statements=>{
    db.exec("BEGIN");
    try {
      const results=[];
      for (const statement of statements) results.push(await statement.run());
      db.exec("COMMIT");
      return results;
    } catch (error) {db.exec("ROLLBACK");throw error;}
  }};
  return {
    dispatchFetch: (url, options) => worker.fetch(new Request(url,options),{DB:adapter}),
    getD1Database: async () => adapter,
    dispose: () => db.close(),
  };
}
if (sqlite) globalThis.__danduriTestWorker = await import("data:text/javascript;base64," +
  Buffer.from(source.outputFiles[0].text).toString("base64"));
const persistence = sqlite ? null : await mkdtemp(resolve(tmpdir(), "danduri-d1-"));
const miniflareConfig = {
  modules:true, script:source.outputFiles[0].text, compatibilityDate:"2026-05-15",
  compatibilityFlags:["nodejs_compat"], d1Databases:["DB"], d1Persist:persistence,
};
let instance = sqlite ? localD1() : new Miniflare(miniflareConfig);
const digest = value => createHash("sha256").update(value).digest("hex");
const origin = "https://danduri.test";
let db = await instance.getD1Database("DB");

async function migrate(file) {
  for (const statement of (await readFile(file, "utf8")).split("--> statement-breakpoint"))
    if (statement.trim()) await db.prepare(statement.trim()).run();
}
async function send(path, data, cookie = "", extra = {}) {
  const response = await instance.dispatchFetch(origin + path, {
    method: data ? "POST" : "GET",
    headers: { ...(data ? {"Content-Type":"application/json"} : {}),
      ...(cookie ? { Cookie: cookie } : {}), ...extra },
    body: data ? JSON.stringify(data) : undefined,
  });
  return { status:response.status, data:await response.json(),
    cookie:response.headers.get("set-cookie")?.split(";")[0] };
}
const duo = (data, session) => send("/api/duo", data, session);
function social(data, cookie="", valid=true) {
  const now = String(Math.floor(Date.now()/1000));
  const mac = createHmac("sha256", Buffer.from(key,"hex"))
    .update(now + "." + digest(cookie.split("=")[1] || "") + "." + JSON.stringify(data)).digest("hex");
  return send("/api/duo/social", data, cookie,
    {"X-Danduri-Bridge-Time":now,"X-Danduri-Bridge-Mac":valid?mac:"0".repeat(64)});
}

try {
  await migrate(resolve(checkout, "drizzle/0004_duo_workspace.sql"));
  await migrate(resolve(checkout, "drizzle/0005_account_signin.sql"));
  const old = await duo({action:"signup", nickname:"같은 닉네임",
    username:"testperson",password:"test-only-password"});
  assert.equal(old.status,200);
  const invite = (await duo({action:"invite"}, old.cookie)).data.token;
  assert.ok(invite);
  const candidates = process.argv.filter(arg=>arg.startsWith("--migration=")).map(arg=>arg.slice(12));
  assert.equal((await social({action:"ready"})).data.ready,false);
  for (const migration of candidates.length ? candidates : [
    resolve(checkout, "drizzle/0006_social_onboarding.sql"),
    resolve(checkout, "drizzle/0007_remove_signup_code_limit.sql")
  ]) await migrate(migration);
  assert.equal((await social({action:"ready"})).data.ready,true);
  const draft = {action:"signup",provider:"google",identity:digest("one"), nickname:"같은 닉네임",
    enrollment:digest("invite-one"), consent:"2026-12-social-v1", avatar:""};
  assert.equal((await social(draft,"",false)).status,401);
  const first = await social(draft);
  assert.equal(first.status,200);
  assert.ok(first.cookie);
  assert.equal((await social({...draft,identity:digest("someone-else")})).status,409);
  const verifier = "a".repeat(48);
  const second = await social({...draft,provider:"kakao",identity:digest("two"),enrollment:"",
    avatar:"https://k.kakaocdn.net/test-profile.png",native:digest(verifier)});
  assert.equal(second.status,200); assert.ok(second.data.grant);
  const proof = {action:"redeem",code:second.data.grant,verifier};
  assert.equal((await social({...proof,verifier:"b".repeat(48)})).status,401);
  const redeemed = await social(proof);
  assert.ok(redeemed.cookie);
  assert.equal((await social(proof)).status,401);
  const newcomer = await social({...draft,identity:digest("third"),enrollment:""});
  assert.ok(newcomer.cookie);
  assert.equal((await duo(null,newcomer.cookie)).data.space,null);
  assert.equal((await social({...draft,identity:digest("third"),enrollment:""})).data.error,"already_linked");
  const publicPlace={id:"semas-TestCafe",name:"검증한 장소",source:"SEMAS",address:"경기도 시험주소",
    area:"outside",group:"cafe",lat:37.26,lng:127.03};
  assert.equal((await duo({action:"personal",place:publicPlace},first.cookie)).status,400);
  const savePrivate = (url,note) => social({action:"catalogPlace",
    payload:JSON.stringify({action:"personal",place:publicPlace,url,note})},first.cookie);
  const mapUrl = "https://m.map.kakao.com/scheme/place?id=18577297";
  assert.ok((await savePrivate(mapUrl + "&tracking=test#fragment","기존 개인 메모")).data.ok);
  assert.equal((await duo(null,first.cookie)).data.personal[0].url,mapUrl);
  assert.ok((await savePrivate()).data.ok);
  assert.ok((await savePrivate("https://m.map.kakao.com.example.org/scheme/place?id=18577297")).data.ok);
  assert.equal((await duo(null,first.cookie)).data.personal[0].url,mapUrl);
  assert.equal((await duo(null,first.cookie)).data.personal[0].note,"기존 개인 메모");
  assert.equal((await duo(null,first.cookie)).data.personal[0].place.address,"경기도 시험주소");
  assert.deepEqual((await duo(null,redeemed.cookie)).data.personal,[]);
  assert.equal((await social({action:"preview",code:invite},first.cookie)).status,404);
  assert.equal((await duo({action:"join",token:invite},first.cookie)).status,409);
  const originalInvite = (await duo({action:"invite"}, first.cookie)).data;
  const privateInvite = originalInvite.token;
  assert.ok(originalInvite.deadline > Date.now()+47*3600000);
  const renewed = (await duo({action:"invite"},first.cookie)).data.token;
  assert.notEqual(renewed,privateInvite);
  assert.ok(!(await duo(null,first.cookie)).data.space.items.some(item=>item.kind==="invite-history"));
  assert.equal((await social({action:"preview",code:privateInvite},first.cookie)).data.reason,"own_invite");
  const third = (await duo({action:"signup",nickname:"예전 계정"})).cookie;
  assert.equal((await social({action:"preview",code:privateInvite},third)).data.reason,"wrong_account");
  assert.equal((await duo({action:"join",token:privateInvite},third)).status,409);
  assert.equal((await duo({action:"invite"},redeemed.cookie)).status,200);
  const draftSpace = (await duo(null,redeemed.cookie)).data.space.id;
  const preview = (await social({action:"preview",code:privateInvite},redeemed.cookie)).data;
  assert.equal(preview.nickname,"같은 닉네임");
  assert.equal(preview.draft,true);
  assert.equal((await duo({action:"join",token:privateInvite},redeemed.cookie)).status,409);
  assert.equal((await duo(null,redeemed.cookie)).data.space.id,draftSpace);
  assert.equal((await duo({action:"join",token:privateInvite,replaceDraft:true},redeemed.cookie)).status,200);
  const firstSpace = (await duo(null,first.cookie)).data.space;
  assert.equal(firstSpace.people.length,2);
  assert.deepEqual(firstSpace.items.map(item=>item.kind),["connection"]);
  assert.equal(firstSpace.people[1].avatar,"https://k.kakaocdn.net/test-profile.png");
  assert.equal((await social({action:"manage"},first.cookie)).data.partner.avatar,"https://k.kakaocdn.net/test-profile.png");
  assert.ok((await social({action:"catalogPlace",
    payload:JSON.stringify({action:"heart",space:firstSpace.id,place:publicPlace})},first.cookie)).data.ok);
  assert.ok((await duo(null,redeemed.cookie)).data.space.items.some(item=>item.body.place?.id===publicPlace.id));
  assert.deepEqual((await duo(null,redeemed.cookie)).data.personal,[]);
  const secondSeat = (await duo(null,redeemed.cookie)).data.space;
  assert.equal(firstSpace.id,secondSeat.id);
  assert.deepEqual([firstSpace.seat,secondSeat.seat],[1,2]);
  console.log("Invite A → B: preview, accept, same space and distinct seats passed.");
  assert.notEqual(firstSpace.id,(await duo(null,old.cookie)).data.space.id);
  assert.equal((await duo({action:"join",token:privateInvite},newcomer.cookie)).status,409);
  assert.equal((await social({action:"preview",code:renewed},newcomer.cookie)).status,404);
  const expiring = (await duo({action:"invite"},newcomer.cookie)).data.token;
  const outsider = (await social({...draft,identity:digest("outsider"),enrollment:""})).cookie;
  const since = {action:"relationship",space:firstSpace.id,since:"2024-01-01",revision:0};
  assert.equal((await duo(since,outsider)).status,403);
  assert.equal((await duo({...since,since:"2099-01-01"},first.cookie)).status,400);
  assert.equal((await duo(since,first.cookie)).status,200);
  assert.equal((await duo(since,redeemed.cookie)).status,409);
  assert.equal((await duo(null,redeemed.cookie)).data.space.items.find(item=>item.kind==="relationship").body.since,since.since);
  assert.equal((await social({action:"preview",code:expiring},outsider)).status,200);
  await db.prepare("UPDATE duo_spaces SET deadline=0 WHERE invite=?").bind(digest(expiring)).run();
  const expiredPreview = await social({action:"preview",code:expiring},outsider);
  assert.equal(expiredPreview.status,404);
  assert.equal(expiredPreview.data.reason,"expired");
  assert.equal((await duo({action:"join",token:expiring},outsider)).status,409);

  const pin={id:"pin-test-cafe",name:"테스트 카페",area:"hongdae",group:"cafe",lat:37.55,lng:126.92};
  const partnerSave={action:"heart",space:firstSpace.id,place:pin,note:"상대의 메모"};
  assert.equal((await duo(partnerSave,redeemed.cookie)).status,200);
  const saved=(await duo(null,first.cookie)).data.space.items.find(item=>item.body.place?.id===pin.id);
  assert.equal(saved.body.note,"상대의 메모");
  assert.equal((await duo({...partnerSave,note:"수정한 메모",revision:saved.revision},redeemed.cookie)).status,200);
  assert.equal((await duo(null,first.cookie)).data.space.items.find(item=>item.id===saved.id).body.savedAt,saved.body.savedAt);
  assert.equal((await duo({...partnerSave,note:"내 저장"},first.cookie)).status,200);
  const own=(await duo(null,first.cookie)).data.space.items.find(item=>item.body.note==="내 저장");
  assert.equal((await duo({...partnerSave,remove:true,revision:own.revision},first.cookie)).status,200);
  assert.equal((await duo(null,first.cookie)).data.space.items.find(item=>item.body.place?.id===pin.id).body.note,"수정한 메모");

  const proposal = {action:"sendProposal",space:firstSpace.id,place:pin,message:"주말에 갈래?"};
  const [sent, repeat] = await Promise.all([duo(proposal,first.cookie),duo(proposal,first.cookie)]);
  assert.ok(sent.data.ok && repeat.data.ok);
  assert.equal(sent.data.id,repeat.data.id);
  assert.equal(Number(!!sent.data.duplicate)+Number(!!repeat.data.duplicate),1);
  const received = (await duo(null,redeemed.cookie)).data.space.items.filter(item=>item.kind==="proposal");
  assert.equal(received.length,1);
  assert.equal(received[0].body.message,"주말에 갈래?");
  const answer = {action:"respondProposal",space:firstSpace.id,id:sent.data.id,revision:received[0].revision,status:"later"};
  assert.equal((await duo(answer,first.cookie)).status,403);
  assert.equal((await duo(answer,outsider)).status,403);
  assert.ok((await duo(answer,redeemed.cookie)).data.ok);
  const postponed = (await duo(null,redeemed.cookie)).data.space.items.find(item=>item.id===sent.data.id);
  assert.equal(postponed.body.status,"later");
  const accepted = {...answer,revision:postponed.revision,status:"accepted"};
  assert.ok((await duo(accepted,redeemed.cookie)).data.ok);
  assert.ok((await duo(accepted,redeemed.cookie)).data.duplicate);
  for (const session of [first.cookie,redeemed.cookie]) {
    const items=(await duo(null,session)).data.space.items;
    const hearts=items.filter(item=>item.kind==="heart" && item.body.place.id===pin.id);
    assert.equal(hearts.length,2);
    assert.ok(hearts.some(item=>item.body.note==="수정한 메모"));
    assert.equal(items.find(item=>item.id===sent.data.id).body.status,"accepted");
    assert.ok(!items.some(item=>item.kind==="plan"));
  }
  const publicProposal = await social({action:"catalogPlace",payload:JSON.stringify(
    {...proposal,place:publicPlace})},first.cookie);
  assert.ok(publicProposal.data.ok);
  const cancel = {...answer,id:publicProposal.data.id,revision:1,status:"cancelled"};
  assert.equal((await duo(cancel,redeemed.cookie)).status,403);
  assert.ok((await duo(cancel,first.cookie)).data.ok);
  assert.equal((await duo({...cancel,status:"accepted",revision:2},redeemed.cookie)).status,409);
  const eventDate = new Date(Date.now()+2*86400_000).toISOString().slice(0,10);
  const event = {id:"b".repeat(20),title:"테스트 전시",venue:"테스트 미술관",district:"종로구",
    kind:"전시",start:eventDate,end:eventDate,lat:37.58,lng:126.98};
  const eventRequest={action:"eventProposal",payload:JSON.stringify({action:"sendProposal",space:firstSpace.id,event})};
  assert.equal((await social(eventRequest,first.cookie,false)).status,401);
  const eventProposal = await social(eventRequest,first.cookie);
  assert.ok(eventProposal.data.ok);
  assert.equal((await duo(null,redeemed.cookie)).data.space.items.find(item=>item.id===eventProposal.data.id).body.event.title,event.title);
  const park = await duo({...proposal,place:{id:"kr-urban-park-11380-00009"}},first.cookie);
  assert.ok(park.data.ok);
  assert.equal((await duo(null,redeemed.cookie)).data.space.items.find(item=>item.id===park.data.id).body.place.name,
    "역말어린이공원");
  if (persistence) {
    await instance.dispose();
    instance = new Miniflare(miniflareConfig);
    db = await instance.getD1Database("DB");
    const reopened = (await duo(null,redeemed.cookie)).data.space.items;
    assert.equal(reopened.find(item=>item.id===sent.data.id).body.status,"accepted");
    assert.equal(reopened.filter(item=>item.kind==="heart" && item.body.place.id===pin.id).length,2);
  }
  console.log("D1 place proposals: paired visibility, idempotency, roles, later, acceptance and cancellation passed.");

  const trip={action:"plan",space:firstSpace.id,id:"qa-plan",revision:0,title:"첫 일정",date:"2024-12-05",start:"14:00",note:"검증 메모",
    stops:[{...publicPlace,address:"fake address",minutes:30,cost:-1},{...pin,minutes:30,cost:0},
      {...pin,id:"pin-test-paid",name:"테스트 식당",minutes:30,cost:18000}]};
  const catalogPlan=(payload,session,places=[publicPlace])=>social({
    action:"catalogPlan",payload:JSON.stringify(payload),places:JSON.stringify(places)},session);
  assert.equal((await duo(trip,first.cookie)).status,400);
  assert.equal((await catalogPlan(trip,outsider)).status,403);
  assert.equal((await catalogPlan(trip,first.cookie,[])).status,400);
  assert.equal((await catalogPlan(trip,first.cookie)).status,200);
  const storedPlan=(await duo(null,redeemed.cookie)).data.space.items.find(item=>item.kind==="plan");
  assert.equal(storedPlan.body.start,"14:00");
  assert.deepEqual(storedPlan.body.stops.map(stop=>stop.cost),[-1,0,18000]);
  assert.equal(storedPlan.body.stops[0].address,publicPlace.address);
  const updated={...trip,revision:storedPlan.revision,title:"바뀐 일정",start:"16:00",stops:[...trip.stops].reverse()};
  assert.equal((await catalogPlan(updated,redeemed.cookie,[])).status,200);
  assert.equal((await catalogPlan({...updated,title:"낡은 편집"},first.cookie)).status,409);
  const latest=(await duo(null,first.cookie)).data.space.items.find(item=>item.kind==="plan");
  assert.deepEqual(latest.body.stops.map(stop=>[stop.id,stop.cost]),
    [["pin-test-paid",18000],[pin.id,0],[publicPlace.id,-1]]);
  console.log("D1 date budgets: unknown, free and positive costs survived partner read and reorder.");
  assert.equal(latest.body.start,"16:00");
  assert.equal(latest.body.note,trip.note);
  assert.equal(latest.body.editedBy,2);
  const finish={action:"completePlan",space:firstSpace.id,id:trip.id,revision:latest.revision,completed:true};
  assert.equal((await duo(finish,outsider)).status,403);
  assert.equal((await duo(finish,first.cookie)).status,200);
  assert.equal((await duo(finish,redeemed.cookie)).status,409);
  const completed=(await duo(null,redeemed.cookie)).data.space.items.find(item=>item.kind==="plan");
  assert.equal(completed.body.completed,true);
  assert.ok(!(await duo(null,redeemed.cookie)).data.space.items.some(item=>item.kind==="diary"));
  const makeMemory={...finish,action:"planMemory",revision:completed.revision};
  const diary=(await duo(makeMemory,first.cookie)).data.diary;
  assert.ok(diary);
  assert.equal((await duo(makeMemory,redeemed.cookie)).data.diary,diary);
  const photo="data:image/jpeg;base64,"+(await readFile(resolve(checkout,"tests/duo-photo.jpg"))).toString("base64");
  const contribution={action:"contribute",space:firstSpace.id,diary,note:"데이트 추억",album:[photo],revision:0};
  assert.equal((await duo(contribution,outsider)).status,403);
  assert.equal((await duo(contribution,first.cookie)).status,200);
  const part=(await duo(null,redeemed.cookie)).data.space.items.find(item=>item.kind==="part");
  assert.equal(part.body.note,"데이트 추억");
  const photoPath="/api/duo?slot=1&space="+firstSpace.id+"&photo="+encodeURIComponent(part.body.album[0]);
  assert.equal((await instance.dispatchFetch(origin+photoPath,{headers:{Cookie:outsider}})).status,404);
  assert.equal((await instance.dispatchFetch(origin+photoPath,{headers:{Cookie:redeemed.cookie}})).headers.get("content-type"),"image/jpeg");
  const profileUpload = {action:"setProfilePhoto",space:firstSpace.id,seat:2,revision:0,photo};
  assert.equal((await duo(profileUpload,outsider)).status,403);
  assert.equal((await duo({...profileUpload,seat:3},first.cookie)).status,400);
  assert.equal((await duo(profileUpload,first.cookie)).status,200);
  assert.equal((await duo(profileUpload,first.cookie)).status,409);
  const profileState=(await duo(null,redeemed.cookie)).data.space;
  assert.equal(profileState.profilePhotos,true);
  assert.deepEqual(profileState.items.find(item=>item.kind==="profile-photo")?.body.by,1);
  assert.ok(!JSON.stringify(profileState).includes(photo));
  const profileRead={action:"readProfilePhoto",space:firstSpace.id,seat:2,revision:1};
  assert.equal((await duo(profileRead,redeemed.cookie)).data.image,photo);
  assert.equal((await duo(profileRead,first.cookie)).data.image,photo);
  assert.equal((await duo(profileRead,outsider)).status,403);
  assert.equal((await instance.dispatchFetch(origin+"/api/duo?space="+firstSpace.id+"&photo=%40profile%3A2",{headers:{Cookie:first.cookie}})).status,404);
  const profileReset={...profileRead,action:"resetProfilePhoto"};
  assert.equal((await duo(profileReset,first.cookie)).status,403);
  assert.equal((await duo(profileReset,redeemed.cookie)).status,200);
  assert.equal((await duo(profileRead,redeemed.cookie)).status,404);
  assert.equal((await duo({...profileRead,revision:2},redeemed.cookie)).status,404);
  console.log("Couple profile photos: partner upload, same image for both seats, stale writes and isolation, self reset passed.");
  assert.equal((await duo(null, first.cookie)).data.profileSettings, undefined);
  await migrate(resolve(checkout, "drizzle/0008_push.sql"));
  await migrate(resolve(checkout, "drizzle/0009_profile_settings.sql"));
  const migratedPhoto = {...profileUpload, revision: 2};
  assert.equal((await duo(migratedPhoto, outsider)).status,403);
  assert.equal((await duo(migratedPhoto, first.cookie)).status,200);
  assert.equal((await duo(migratedPhoto, first.cookie)).status,409);
  assert.equal((await duo({...profileRead, revision:3}, redeemed.cookie)).data.image,photo);

  const identity = {action: "profileSettings", section: "identity", revision: 0,
    nickname: "프로필 테스트", birthday: "1996-02-29", status: "시험 중"};
  assert.equal((await duo({...identity, birthday: "1997-02-29"}, first.cookie)).status, 400);
  assert.equal((await duo({...identity, person: "someone-else"}, first.cookie)).status, 200);
  assert.equal((await duo(identity, first.cookie)).status, 409);
  const appearance = {action: "profileSettings", section: "appearance", revision: 1, theme: "sage", count: "plus", next: false};
  assert.equal((await duo(appearance, first.cookie)).status, 200);
  const ownerProfile = (await duo(null, first.cookie)).data;
  const partnerProfile = (await duo(null, redeemed.cookie)).data;
  assert.equal(ownerProfile.nickname, identity.nickname);
  assert.equal(ownerProfile.profileSettings.own.theme, "sage");
  assert.deepEqual(partnerProfile.profileSettings.partner, {birthday: identity.birthday, status: identity.status});
  assert.equal(partnerProfile.profileSettings.own.theme, undefined);
  const anniversaries = {action: "anniversaries", space: firstSpace.id, revision: 0,
    entries: [{id: "test-anniversary", title: "처음 만난 날", date: "2024-02-29", annual: true}]};
  assert.equal((await duo(anniversaries, outsider)).status, 403);
  assert.equal((await duo(anniversaries, first.cookie)).status, 200);
  assert.equal((await duo(anniversaries, redeemed.cookie)).status, 409);
  assert.deepEqual((await duo(null, redeemed.cookie)).data.space.items.find(item=>item.kind==="anniversaries").body.entries,
    anniversaries.entries);
  const samplePhoto = photo;
  assert.ok(samplePhoto);
  const representative = {action: "setProfileMedia", space: firstSpace.id, kind: "representative", revision: 0, photo: samplePhoto};
  const privateBackground = {...representative, kind: "background"};
  const ownAvatar = {...representative, kind: "avatar"};
  assert.equal((await duo(representative, outsider)).status, 403);
  assert.equal((await duo({...ownAvatar, partner: true}, first.cookie)).status, 403);
  assert.equal((await duo(ownAvatar, first.cookie)).status, 200);
  assert.equal((await duo(representative, first.cookie)).status, 200);
  assert.equal((await duo(privateBackground, first.cookie)).status, 200);
  const readRepresentative = {action: "readProfileMedia", space: firstSpace.id, kind: "representative", revision: 1};
  assert.equal((await duo(readRepresentative, redeemed.cookie)).data.image, samplePhoto);
  const partnerAvatar = {...readRepresentative, kind: "avatar", partner: true};
  assert.equal((await duo(partnerAvatar, redeemed.cookie)).data.image, samplePhoto);
  assert.equal((await duo(partnerAvatar, outsider)).status, 403);
  assert.equal((await duo({...readRepresentative, kind: "background"}, redeemed.cookie)).status, 404);
  assert.equal((await duo({...privateBackground, revision: 1, photo: ""}, first.cookie)).status, 200);
  assert.equal((await duo({...privateBackground, revision: 1}, first.cookie)).status, 409);
  console.log("Profile settings: shared profile, private appearance and media, anniversaries and stale-write protection passed.");
  if (rollbackSource) {
    const current = (await duo(null, first.cookie)).data;
    const rolledBack = (await send("/rollback", null, first.cookie)).data;
    assert.equal(rolledBack.signed, true);
    assert.equal(rolledBack.space.id, current.space.id);
    assert.deepEqual(rolledBack.personal, current.personal);
    for (const kind of ["heart", "plan", "diary", "part", "profile-photo"]) {
      const records = (state) => state.space.items.filter(item => item.kind === kind);
      assert.ok(records(current).length, "test requires existing " + kind);
      assert.deepEqual(records(rolledBack), records(current));
    }
    const legacyPhoto = new URL(photoPath, origin);
    legacyPhoto.pathname = "/rollback";
    const photoResponse = await instance.dispatchFetch(legacyPhoto, {headers: {Cookie: redeemed.cookie}});
    assert.equal(photoResponse.headers.get("content-type"), "image/jpeg");
    assert.ok((await photoResponse.arrayBuffer()).byteLength > 0);
    assert.deepEqual((await duo(null, first.cookie)).data.profileSettings, current.profileSettings);
    console.log("D1 rollback: previous reader retained sessions, plans and costs, saves, shared diary and photo bytes.");
  }
  const deletion={action:"deletePlan",space:firstSpace.id,id:trip.id,revision:storedPlan.revision};
  assert.equal((await duo(deletion,first.cookie)).status,409);
  assert.equal((await duo({...deletion,revision:completed.revision},first.cookie)).status,200);
  assert.ok(!(await duo(null,redeemed.cookie)).data.space.items.some(item=>item.kind==="plan"));
  assert.equal((await social({action:"unlink",provider:"google"},first.cookie)).status,409);
  const link = {action:"link",provider:"naver",identity:digest("old-person"),flow:digest("flow"),
    consent:"2026-12-social-v1"};
  assert.equal((await social(link)).status,401);
  assert.equal((await social(link,old.cookie)).status,200);
  assert.equal((await social(link,third)).status,409);
  const logged = await social({...link,action:"login"});
  assert.equal((await duo(null,logged.cookie)).data.space.id,(await duo(null,old.cookie)).data.space.id);
  assert.equal((await social({action:"unlink",provider:"naver"},old.cookie)).status,200);
  assert.equal((await social({...link,action:"login"})).data.missing,true);
  assert.equal((await duo({action:"leave",space:firstSpace.id,confirm:"연결 해제"},first.cookie)).status,200);
  assert.equal((await duo(null,first.cookie)).data.space,null);
  assert.equal((await duo(null,redeemed.cookie)).data.space,null);
  assert.equal((await duo(accepted,redeemed.cookie)).status,403);
  assert.equal((await duo(readRepresentative, redeemed.cookie)).status, 403);
  assert.equal((await duo(partnerAvatar, redeemed.cookie)).status, 403);
  assert.equal((await duo(null, first.cookie)).data.profileSettings.own.theme, "sage");
  const archived = (await send("/api/duo?archive="+firstSpace.id,null,first.cookie)).data;
  assert.ok(archived.space && !archived.space.items.some(item=>item.kind==="proposal"));
  const reverse = (await duo({action:"invite"},redeemed.cookie)).data.token;
  assert.ok(reverse && reverse !== privateInvite);
  assert.equal((await social({action:"preview",code:privateInvite},first.cookie)).status,404);
  assert.equal((await social({action:"preview",code:reverse},first.cookie)).status,200);
  assert.equal((await duo({action:"join",token:reverse},first.cookie)).status,200);
  const afterReverseA=(await duo(null,first.cookie)).data;
  const afterReverseB=(await duo(null,redeemed.cookie)).data;
  assert.notEqual(afterReverseA.space.id,firstSpace.id);
  assert.equal(afterReverseA.space.id,afterReverseB.space.id);
  assert.deepEqual([afterReverseA.space.seat,afterReverseB.space.seat],[2,1]);
  assert.ok([afterReverseA,afterReverseB].every(state=>state.archives.some(record=>record.id===firstSpace.id)));
  assert.equal((await social({action:"preview",code:reverse},outsider)).status,404);
  console.log("Invite B → A: preview, accept, same new space, old archive retained and reuse rejected.");
  const firstDevice = "12345678-1234-1234-1234-123456789011";
  const partnerDevice = "12345678-1234-1234-1234-123456789012";
  const partnerSecond = "12345678-1234-1234-1234-123456789013";
  const androidPush = {action:"pushRegister",mode:"enable",platform:"android",device:firstDevice,address:"A".repeat(90)};
  const webPush = {action:"pushRegister",mode:"enable",platform:"web",device:partnerDevice,
    address:"https://web.push.apple.com/test-subscription",p256dh:"B".repeat(87),auth:"C".repeat(22)};
  assert.equal((await social({...webPush,address:"https://internal.example/test"},redeemed.cookie)).status,422);
  assert.equal((await social({...androidPush,mode:"refresh"},first.cookie)).status,409);
  assert.ok((await social(androidPush,first.cookie)).data.ok);
  assert.ok((await social(webPush,redeemed.cookie)).data.ok);
  assert.ok((await social({...androidPush,device:partnerSecond,address:"D".repeat(90)},redeemed.cookie)).data.ok);
  const pushSend = {...proposal,space:afterReverseA.space.id,place:{...pin,id:"pin-push-test"}};
  const sendPush = await duo(pushSend,first.cookie);
  assert.ok(sendPush.data.ok);
  assert.ok((await duo(pushSend,first.cookie)).data.duplicate);
  assert.equal((await social({action:"pushClaim"},redeemed.cookie)).status,403);
  const [claimOne,claimTwo] = await Promise.all([social({action:"pushClaim"}),social({action:"pushClaim"})]);
  const claims = [claimOne.data,claimTwo.data];
  assert.deepEqual(claims.flatMap(claim=>claim.jobs).map(job=>job.device).sort(),[partnerDevice,partnerSecond].sort());
  for (const claim of claims) for (const job of claim.jobs) {
    assert.equal(job.kind,"proposal.new");
    const result = job.device === partnerDevice ? "gone" : "retry";
    assert.ok((await social({action:"pushReceipt",device:job.device,event:job.event,lease:claim.lease,result})).data.ok);
  }
  assert.equal((await social({action:"pushStatus",device:partnerDevice},redeemed.cookie)).data.registered,false);
  assert.equal((await social({action:"pushClaim"})).data.jobs.length,0);
  assert.ok((await duo({action:"respondProposal",space:pushSend.space,id:sendPush.data.id,revision:1,status:"accepted"},
    redeemed.cookie)).data.ok);
  await db.prepare("UPDATE duo_push_outbox SET next=0").run();
  const done = (await social({action:"pushClaim"})).data;
  assert.deepEqual(done.jobs.map(job=>[job.kind,job.device]),[["proposal.accepted",firstDevice]]);
  assert.ok((await social({action:"pushReceipt",device:firstDevice,event:done.jobs[0].event,lease:done.lease,result:"sent"})).data.ok);
  const feedbackNotice = {action:"pushFeedback",space:pushSend.space,seat:"2",subject:"b".repeat(64)};
  assert.equal((await social(feedbackNotice,redeemed.cookie)).status,403);
  assert.ok((await social(feedbackNotice)).data.ok);
  assert.ok((await social(feedbackNotice)).data.ok);
  const feedbackClaim = (await social({action:"pushClaim"})).data;
  assert.deepEqual(feedbackClaim.jobs.map(job=>[job.kind,job.device]),[["feedback.new",firstDevice]]);
  assert.ok((await social({action:"pushReceipt",device:firstDevice,event:feedbackClaim.jobs[0].event,
    lease:feedbackClaim.lease,result:"sent"})).data.ok);
  const pushPrefs = {action:"profileSettings",section:"push",pushNew:false,pushAccepted:false};
  const revision = async session => (await duo(null,session)).data.profileSettings.revision;
  for (const session of [first.cookie,redeemed.cookie])
    assert.equal((await duo({...pushPrefs,revision:await revision(session)},session)).status,200);
  const silent = await duo({...pushSend,place:{...pin,id:"pin-silent-test"}},first.cookie);
  assert.ok(silent.data.ok);
  assert.deepEqual((await social({action:"pushClaim"})).data.jobs,[]);
  assert.ok((await duo({action:"respondProposal",space:pushSend.space,id:silent.data.id,revision:1,status:"accepted"},
    redeemed.cookie)).data.ok);
  assert.deepEqual((await social({action:"pushClaim"})).data.jobs,[]);
  assert.ok((await social({action:"pushDisable"},first.cookie)).data.ok);
  assert.equal((await social({action:"pushStatus",device:firstDevice},first.cookie)).data.registered,false);
  assert.equal((await social({...androidPush,mode:"refresh"},first.cookie)).status,409);
  assert.ok((await duo({action:"logout"},redeemed.cookie)).data.ok);
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM duo_push_devices").first("count"),0);
  assert.equal((await social({action:"pushStatus",device:partnerSecond},redeemed.cookie)).status,401);
  const restoredProfile = await social({action:"login",provider:"kakao",identity:digest("two")});
  assert.equal((await duo(null,restoredProfile.cookie)).data.profileSettings.own.pushNew,false);
  assert.equal((await duo(null,first.cookie)).data.space.items.find(item=>item.id===sendPush.data.id).body.status,"accepted");
  assert.ok((await social(androidPush,first.cookie)).data.ok);
  assert.ok((await duo({action:"leave",space:pushSend.space,confirm:"연결 해제"},first.cookie)).data.ok);
  assert.equal(await db.prepare("SELECT COUNT(*) AS count FROM duo_push_devices").first("count"),0);
  console.log("Push outbox: per-device fanout, concurrent claims, stale retry suppression, disable, logout and unlink passed.");
  console.log((sqlite?"SQLite D1 adapter":"Miniflare D1") +
    ": social signup, migration, identity, native exchange, and space isolation passed.");
} finally {
  await instance.dispose();
  if (persistence) await rm(persistence,{recursive:true,force:true,maxRetries:3});
}
