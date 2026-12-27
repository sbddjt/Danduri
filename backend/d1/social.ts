import { inspectInvite, receivingDraft } from "./danduri-invitations";
import { pushDelivery, pushSettings } from "./push";

type Input = Record<string, string>;
const token = /^[a-f0-9]{48}$/;
const hash = /^[a-f0-9]{64}$/;
const providers = new Set(["google", "kakao", "naver"]);
const encoder = new TextEncoder();
const day = 86400000;
const hex = (arr: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(arr), n => n.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));
const digest = async (value: string) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
const json = (data: unknown, status = 200, session = "") => Response.json(data, {
  status, headers: {
    "Cache-Control": "private, no-store",
    ...(session ? {"Set-Cookie": "__Host-danduri-session=" + session +
      "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000"} : {}),
  },
});
function cookie(request: Request) {
  return /(?:^|;\s*)__Host-danduri-session=([a-f0-9]{48})(?:;|$)/
    .exec(request.headers.get("Cookie") || "")?.[1] || "";
}
async function person(db: D1Database, request: Request) {
  const session = cookie(request);
  return session ? db.prepare("SELECT person FROM duo_sessions WHERE token=? AND expires>?")
    .bind(await digest(session), Date.now()).first<string>("person") : null;
}
function safeAvatar(value: string): string {
  try {
    const url = new URL(value);
    if (value.length <= 400 && url.protocol === "https:" &&
        !url.username && !url.password && !url.port &&
        [".googleusercontent.com", ".kakaocdn.net", ".pstatic.net"].some(s => url.hostname.endsWith(s)))
      return value;
  } catch { /* optional picture */ }
  return "";
}
async function session(db: D1Database, id: string, native = "") {
  const secret = random();
  const key = await digest(native ? "device-grant:" + native + ":" + secret : secret);
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM duo_sessions WHERE expires<?").bind(now),
    db.prepare("INSERT INTO duo_sessions(token,person,expires) VALUES(?,?,?)")
      .bind(key, id, now + (native ? 120000 : 30 * day)),
  ]);
  return native ? json({ok:true, grant:secret}) : json({ok:true}, 200, secret);
}
type CatalogWriter = (request:Request, db:D1Database, verifiedPlace?:Record<string,unknown>,
  verifiedStops?:Map<string,Record<string,unknown>>) => Promise<Response>;
export async function serveSocial(request: Request, db: D1Database, key: string, catalogWriter?:CatalogWriter,
    stagingVapidPrivateKey?: string) {
  const stamp = request.headers.get("X-Danduri-Bridge-Time") || "";
  const mac = request.headers.get("X-Danduri-Bridge-Mac") || "";
  if (request.method !== "POST" || !hash.test(key || "") || !hash.test(mac) ||
      !/^\d{10}$/.test(stamp) || Math.abs(Date.now() - Number(stamp) * 1000) > 60000)
    return json({error:"unauthorized"}, 401);
  const raw = await request.text();
  if (raw.length > 64_000) return json({error:"invalid_input"}, 422);
  const bytes = (s: string) => Uint8Array.from(s.match(/../g)!, n => parseInt(n, 16));
  const imported = await crypto.subtle.importKey("raw", bytes(key), {name:"HMAC", hash:"SHA-256"}, false, ["verify"]);
  if (!await crypto.subtle.verify("HMAC", imported, bytes(mac), encoder.encode(stamp + "." + await digest(cookie(request)) + "." + raw)))
    return json({error:"unauthorized"}, 401);
  let v: Input;
  try { v = JSON.parse(raw); } catch { return json({error:"invalid_input"}, 422); }
  if (!v || Object.values(v).some(value => typeof value !== "string" && typeof value !== "number"))
    return json({error:"invalid_input"}, 422);
  if (v.action !== "catalogPlan" && raw.length > 4096) return json({error:"invalid_input"}, 422);
  if (v.action === "pushStagingVapid") {
    if (cookie(request)) return json({error:"invalid_context"},403);
    if (!/^[A-Za-z0-9_-]{43}$/.test(stagingVapidPrivateKey || "")) return json({error:"unavailable"},503);
    return json({ok:true, privateKey:stagingVapidPrivateKey});
  }
  if (["pushClaim","pushReceipt","pushFeedback"].includes(v.action)) {
    if (cookie(request)) return json({error:"invalid_context"},403);
    return pushDelivery(db,v);
  }
  if (v.action === "ready") {
    const schema = await db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE name IN (" +
      "'duo_social_enrollment','duo_social_people','duo_social_identities','duo_social_flows'," +
      "'duo_social_isolate_invites')").first<number>("count");
    return json({ready: schema === 5});
  }
  const now = Date.now();
  if (v.action === "redeem") {
    if (!token.test(v.code || "") || !token.test(v.verifier || "")) return json({error:"invalid_input"}, 422);
    const grant = await digest("device-grant:" + await digest(v.verifier) + ":" + v.code);
    const secret = random();
    const [created] = await db.batch([
      db.prepare("INSERT INTO duo_sessions(token,person,expires) SELECT ?,person,? FROM duo_sessions WHERE token=? AND expires>?")
        .bind(await digest(secret), now + 30 * day, grant, now),
      db.prepare("DELETE FROM duo_sessions WHERE token=?").bind(grant),
    ]);
    return created.meta.changes === 1 ? json({ok:true}, 200, secret) : json({error:"expired"}, 401);
  }
  const native = v.native || "";
  if (native && !hash.test(native)) return json({error:"invalid_input"}, 422);
  if (["login","link","signup"].includes(v.action) && (!providers.has(v.provider) || !hash.test(v.identity)))
    return json({error:"invalid_identity"}, 422);
  if (["link", "signup"].includes(v.action) && v.consent !== "2026-12-social-v1")
    return json({error:"consent_required"}, 422);
  if (v.action === "login") {
    const id = await db.prepare("SELECT person FROM duo_social_identities WHERE provider=? AND identity=?")
      .bind(v.provider, v.identity).first<string>("person");
    return id ? session(db, id, native) : json({missing:true});
  }
  if (v.action === "signup") {
    if ((v.enrollment && !hash.test(v.enrollment)) || !v.nickname?.trim() || v.nickname.length > 20)
      return json({error:"invalid_signup"}, 422);
    const id = "d-" + crypto.randomUUID();
    const window = Math.floor(now / 3600000) * 3600000;
    const allowance = await db.prepare("INSERT INTO duo_rate(key,window,hits) VALUES('social-enrollment',?,1) " +
      "ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN duo_rate.window=excluded.window THEN duo_rate.hits+1 ELSE 1 END, " +
      "window=excluded.window WHERE duo_rate.window<>excluded.window OR duo_rate.hits<20 RETURNING hits")
      .bind(window).first();
    if (!allowance) return json({error:"signup_limit"}, 429);
    const secret = random();
    const key = await digest(native ? "device-grant:" + native + ":" + secret : secret);
    try {
      await db.batch([
        ...(v.enrollment ? [db.prepare("INSERT INTO duo_social_enrollment(code,used) VALUES(?,?)")
          .bind(v.enrollment, now)] : []),
        db.prepare("INSERT INTO duo_people(id,nickname,created) VALUES(?,?,?)").bind(id, v.nickname, now),
        db.prepare("INSERT INTO duo_social_people(person,avatar,consent,created) VALUES(?,?,?,?)")
          .bind(id, safeAvatar(v.avatar), v.consent, now),
        db.prepare("INSERT INTO duo_social_identities(provider,identity,person,consent,created) VALUES(?,?,?,?,?)")
          .bind(v.provider, v.identity, id, v.consent, now),
        db.prepare("INSERT INTO duo_sessions(token,person,expires) VALUES(?,?,?)")
          .bind(key, id, now + (native ? 120000 : 30*day)),
      ]);
    } catch (error) {
      if (!String(error).includes("UNIQUE constraint failed")) throw error;
      return json({error:v.enrollment ? "already_used" : "already_linked"}, 409);
    }
    return native ? json({ok:true, grant:secret}) : json({ok:true}, 200, secret);
  }
  const id = await person(db, request);
  if (!id) return json({error:"unauthorized"}, 401);
  if (["pushStatus","pushRegister","pushDisable","pushRemoveDevice"].includes(v.action))
    return pushSettings(db,v,id,await digest(cookie(request)));
  if (v.action === "eventProposal" && catalogWriter) {
    let selected;
    try { selected = JSON.parse(v.payload); }
    catch { return json({error:"invalid_event"},422); }
    if (selected?.action !== "sendProposal" || !/^[a-f0-9]{20}$/.test(selected.event?.id || ""))
      return json({error:"invalid_event"},422);
    const target = new URL("/api/duo",request.url);
    const { event, ...payload } = selected;
    return catalogWriter(new Request(target,{
      method:"POST",headers:{"Content-Type":"application/json","Origin":target.origin,
        "Cookie":request.headers.get("Cookie") || ""},
      body:JSON.stringify(payload),
    }),db,{...event,source:"EVENT"});
  }
  if ((v.action === "catalogPlace" || v.action === "catalogPlan") && catalogWriter) {
    const plan = v.action === "catalogPlan";
    let selected, places;
    try {
      selected=JSON.parse(v.payload);
      places=plan ? JSON.parse(v.places) : [];
    } catch { return json({error:"invalid_place"},422); }
    const isVerified = (p:Record<string,unknown>) => p?.source === "SEMAS" &&
      typeof p.id === "string" && /^semas-[A-Za-z0-9]{1,30}$/.test(p.id);
    if (!selected || (plan ? selected.action !== "plan" || !Array.isArray(places) || places.length > 10 ||
        !places.every(isVerified) : !["personal","heart","sendProposal"].includes(selected.action) || !isVerified(selected.place)))
      return json({error:"invalid_place"},422);
    const stops = plan ? new Map((places as Array<Record<string, unknown> & {id:string}>)
      .map(place=>[place.id,place] as const)) : undefined;
    const target = new URL("/api/duo",request.url);
    return catalogWriter(new Request(target,{
      method:"POST",headers:{"Content-Type":"application/json","Origin":target.origin,
        "Cookie":request.headers.get("Cookie") || ""},
      body:JSON.stringify(selected),
    }),db,plan ? undefined : selected.place,stops);
  }
  if (v.action === "preview" && token.test(v.code || "")) {
    const target=await inspectInvite(db,await digest(v.code),now,id);
    if(!target.row)return json({error:"invalid_invitation",reason:target.reason},404);
    const draft=await receivingDraft(db,id);
    if(draft && !draft.empty)return json({error:"invalid_invitation",reason:"already_connected"},404);
    const {nickname,avatar}=target.row;
    return json({ok:true,nickname,avatar,draft:!!draft});
  }
  if (v.action === "manage") {
    const methods = await db.prepare("SELECT provider FROM duo_social_identities WHERE person=? ORDER BY provider")
      .bind(id).all<{provider:string}>();
    const profile = await db.prepare("SELECT avatar FROM duo_social_people WHERE person=?").bind(id)
      .first<{avatar:string}>();
    const partner = await db.prepare("SELECT p.nickname, COALESCE(sp.avatar,'') AS avatar FROM duo_members own " +
      "JOIN duo_members other ON other.space=own.space AND other.seat<>own.seat " +
      "JOIN duo_people p ON p.id=other.person LEFT JOIN duo_social_people sp ON sp.person=p.id " +
      "JOIN duo_spaces s ON s.id=own.space WHERE own.active_person=? AND other.active_person IS NOT NULL AND s.closed IS NULL")
      .bind(id).first<{nickname:string;avatar:string}>();
    return json({ok:true, providers:methods.results.map(row => row.provider), avatar:profile?.avatar || "",partner,
      accountType: profile ? "private" : "legacy"});
  }
  if (v.action === "link" && hash.test(v.flow)) {
    try {
      await db.batch([
        db.prepare("DELETE FROM duo_social_flows WHERE expires<?").bind(now),
        db.prepare("INSERT INTO duo_social_flows(ticket,expires) VALUES(?,?)").bind(v.flow, now + day),
        db.prepare("INSERT INTO duo_social_identities(provider,identity,person,consent,created) VALUES(?,?,?,?,?)")
          .bind(v.provider, v.identity, id, v.consent, now),
      ]);
      return json({ok:true});
    } catch (error) {
      if (!String(error).includes("UNIQUE constraint failed")) throw error;
      return json({error:"already_linked"}, 409);
    }
  }
  if (v.action === "unlink" && providers.has(v.provider)) {
    const dropped = await db.prepare("DELETE FROM duo_social_identities WHERE person=?1 AND provider=?2 AND " +
      "((SELECT count(*) FROM duo_social_identities WHERE person=?1)>1 OR EXISTS(SELECT 1 FROM duo_logins WHERE person=?1))")
      .bind(id, v.provider).run();
    return dropped.meta.changes ? json({ok:true}) : json({error:"keep_login_method"}, 409);
  }
  return json({error:"invalid_input"}, 422);
}
