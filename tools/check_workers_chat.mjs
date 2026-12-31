import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const code=fs.readFileSync(new URL("../frontend/pocket/workers-chat.js",import.meta.url),"utf8");
const ctx=vm.createContext({AbortController,Date,setTimeout,clearTimeout,window:{location:{protocol:"https:"}}});
vm.runInContext(code+"\nthis.create=createWorkersChat;this.safe=workersChatSafeText;",ctx);
let calls=[],scope=true,allowed=true;
const proof=()=>Math.floor(Date.now()/1000)+"."+"a".repeat(64);
const post=async body=>{calls.push(JSON.parse(JSON.stringify(body)));
  return body.capability?{ticket:proof()}:{reply:"따뜻한 실내 데이트는 어때요?",proof:proof()};
};
const make=()=>ctx.create({current:()=>scope,allowed:()=>allowed,post});
let chat=make();
assert.equal((await chat.send("안녕")).status,"disabled");
assert.equal(await chat.enable(false),"cancelled");
assert.equal(calls.length,0);
assert.equal(await chat.enable(true),"ok");
for(const message of ["내 이름은 김민수","우리 집은 서울","상대 이름은 박지영","연락처 010-1234-1234","비밀번호","foo@bar.com","<script>","hello\nsecret","https://example.com"])
  assert.equal((await chat.send(message)).status,"private");
assert.equal(calls.length,1);
assert.equal((await chat.send("안녕")).status,"ok");
assert.deepEqual(Object.keys(calls[1]).sort(),["consent","message","ticket"]);
assert.equal((await chat.send("다른 느낌으로 추천해줘")).status,"ok");
assert.deepEqual(Object.keys(calls[2]).sort(),["consent","message","prior","ticket"]);
assert.equal(calls[2].prior.user,"안녕");
chat.dispose();
assert.equal((await chat.send("안녕")).status,"disabled");
assert.equal(await chat.enable(true),"cancelled");
allowed=false;
chat=make();
assert.equal(await chat.enable(true),"cancelled");
allowed=true;scope=true;
let resolver;
chat=ctx.create({current:()=>scope,allowed:()=>allowed,post:body=>body.capability?Promise.resolve({ticket:proof()}):new Promise(r=>{resolver=r})});
await chat.enable(true);
const pending=chat.send("안녕");
await new Promise(r=>setTimeout(r,0));
scope=false;chat.dispose();
resolver({reply:"늦은 답변",proof:proof()});
assert.notEqual((await pending).status,"ok");
let hung=ctx.create({current:()=>true,allowed:()=>true,post:()=>new Promise(()=>{})});
const connecting=hung.enable(true);hung.dispose();assert.equal(await connecting,"cancelled");
assert.equal(hung.enabled(),false);
console.log("Workers chat consent, private input block, signed prior-only history, native/scope guard and cancellation passed.");
// Shorten only test timers; hang proves the client deadline fails closed.
ctx.setTimeout=(fn,ms)=>setTimeout(fn,Math.min(ms,5));
let deadlineCalls=0;
let timed=ctx.create({current:()=>true,allowed:()=>true,post:()=>{deadlineCalls++;return new Promise(()=>{});}});
assert.equal(await timed.enable(true),"timeout");
assert.equal(deadlineCalls,1);
deadlineCalls=0;
timed=ctx.create({current:()=>true,allowed:()=>true,post:body=>{deadlineCalls++;return body.capability?Promise.resolve({ticket:proof()}):new Promise(()=>{});}});
assert.equal(await timed.enable(true),"ok");
assert.equal((await timed.send("안녕")).status,"timeout");
assert.equal(deadlineCalls,2,"reuse fresh ticket and never retry a timed out inference");
assert.equal(timed.enabled(),false);
console.log("Bounded capability and inference timeouts passed.");
// Test the real transport wrapper, including HTTP statuses. Error response
// bodies are never read, and even JSON parse/transport errors cannot reach UI.
const deadlines=[];ctx.setTimeout=(fn,ms)=>{deadlines.push(ms);return setTimeout(fn,Math.min(ms,5));};
let requests=[],bodyReads=0,response;
ctx.fetch=async (path,init)=>{
  assert.equal(path,"/v1/workers-chat");
  assert.equal(init.credentials,"same-origin");
  assert.equal(init.cache,"no-store");
  assert.equal(init.redirect,"error");
  assert.equal(init.referrerPolicy,"strict-origin");
  requests.push(JSON.parse(init.body));
  return response();
};
const transportChat=()=>ctx.create({current:()=>true,allowed:()=>true});
for(const [status,expected] of [[401,"login"],[403,"scope"],[404,"not_configured"],[429,"quota"],[503,"unavailable"],[500,"unavailable"],[422,"protocol"]]){
  response=()=>({ok:false,status,json(){bodyReads++;throw Error("secret-should-not-be-read");}});
  requests=[];chat=transportChat();assert.equal(await chat.enable(true),expected);
  assert.equal(chat.enabled(),false);
  assert.equal((await chat.send("안녕")).status,"disabled");
  assert.deepEqual(requests,[{capability:true}]);
  assert.equal(bodyReads,0);
}
for(const broken of [null,{},{"ticket":"not-a-proof"},{"error":"SECRET"}]){
  response=()=>({ok:true,json:()=>broken});
  chat=transportChat();assert.equal(await chat.enable(true),"protocol");assert(!chat.enabled());
}
response=()=>({ok:true,json(){throw Error("SECRET");}});
chat=transportChat();assert.equal(await chat.enable(true),"protocol");assert(!chat.enabled());
response=()=>{throw new Error("SECRET");};
chat=transportChat();assert.equal(await chat.enable(true),"network");assert(!chat.enabled());
requests=[];response=()=>new Promise(()=>{});
chat=transportChat();assert.equal(await chat.enable(true),"timeout");assert.equal(requests.length,1);assert(!chat.enabled());
requests=[];chat=transportChat();const immediate=chat.enable(true);chat.dispose();assert.equal(await immediate,"cancelled");assert.equal(requests.length,0);
requests=[];response=()=>({ok:true,json:()=>({ticket:proof()})});
chat=transportChat();assert.equal(await chat.enable(true),"ok");
response=()=>({ok:false,status:429,json(){bodyReads++;}});
assert.equal((await chat.send("안녕")).status,"quota");assert(!chat.enabled());assert.equal(requests.length,2);assert.equal(bodyReads,0);
assert(deadlines.includes(8000)&&deadlines.includes(12000),"capability and inference deadlines remain separate");
console.log("Real capability transport: 401/403/404/429/5xx/protocol/network/timeout/cancel, zero error-body reads, no inference without consent, no retries and safe quota revocation passed.");
