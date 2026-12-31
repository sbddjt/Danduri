import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {webcrypto} from "node:crypto";
const code=fs.readFileSync(new URL("../frontend/pocket/workers-chat.js",import.meta.url),"utf8");
const ctx=vm.createContext({crypto:webcrypto,AbortController,Date,setTimeout,clearTimeout,window:{location:{protocol:"https:"}}});
vm.runInContext(code+"\nthis.create=createWorkersChat;this.safe=workersChatSafeText;",ctx);
let calls=[],scope=true,allowed=true;
const proof=()=>Math.floor(Date.now()/1000)+"."+"a".repeat(64);
const post=async body=>{calls.push(JSON.parse(JSON.stringify(body)));
  return body.capability?{ticket:proof()}:{reply:"따뜻한 실내 데이트는 어때요?",historyProof:proof(),proposal:"none"};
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
assert.deepEqual(Object.keys(calls[1]).sort(),["consent","consentVersion","conversation","historyVersion","message","proposalVersion","ticket"]);
assert.equal((await chat.send("다른 느낌으로 추천해줘")).status,"ok");
assert.deepEqual(Object.keys(calls[2]).sort(),["consent","consentVersion","conversation","history","historyVersion","message","proposalVersion","ticket"]);
assert.equal(calls[2].history.turns[0].user,"안녕");
assert.equal((await chat.send("세 번째 대화")).status,"ok");
assert.deepEqual(calls[3].history.turns.map(p=>p.user),["안녕","다른 느낌으로 추천해줘"]);
assert.equal((await chat.send("네 번째 대화")).status,"ok");
assert.deepEqual(calls[4].history.turns.map(p=>p.user),["다른 느낌으로 추천해줘","세 번째 대화"]);
assert.equal(calls[4].conversation,calls[1].conversation);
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
resolver({reply:"늦은 답변",historyProof:proof(),proposal:"none"});
assert.notEqual((await pending).status,"ok");
let hung=ctx.create({current:()=>true,allowed:()=>true,post:()=>new Promise(()=>{})});
const connecting=hung.enable(true);hung.dispose();assert.equal(await connecting,"cancelled");
assert.equal(hung.enabled(),false);
const permission={consent:true,ticket:proof(),status:"ok",declined:false};
const history={conversation:"a".repeat(32),turns:[{user:"옛 대화",reply:"옛 응답"}],proof:proof()};
chat=ctx.create({current:()=>true,allowed:()=>true,post,permission,history});
assert(!chat.enabled(),"old consent cannot authorize expanded history");
assert.deepEqual(history,{});
assert(chat.authorize(true));
await chat.send("새 질문");
const conversation=history.conversation;
chat.dispose(true,true);
chat=ctx.create({current:()=>true,allowed:()=>true,post,permission,history});
await chat.send("이어서");
assert.equal(calls.at(-1).conversation,conversation);
assert.equal(calls.at(-1).history.turns[0].user,"새 질문");
// A request aborted by navigation cannot erase a later view's history.
let lateResolve;
chat.dispose(true,true);
chat=ctx.create({current:()=>true,allowed:()=>true,permission,history,post:()=>new Promise(r=>{lateResolve=r;})});
const late=chat.send("중단될 메시지");
await new Promise(r=>setTimeout(r,0));
chat.dispose(true,true);
chat=ctx.create({current:()=>true,allowed:()=>true,post,permission,history});
await chat.send("화면 복귀");
lateResolve({reply:"이전 화면 응답",historyProof:proof(),proposal:"none"});
assert.notEqual((await late).status,"ok");
assert.equal(history.turns.at(-1).user,"화면 복귀");
chat.dispose(true);
chat=ctx.create({current:()=>true,allowed:()=>true,post,permission,history});
await chat.send("새 대화");
assert.notEqual(calls.at(-1).conversation,conversation);
assert(!("history" in calls.at(-1)));
chat.dispose();
assert.deepEqual(history,{});
console.log("Workers chat versioned consent, private input, signed bounded history, scope, reset and cancellation passed.");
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

// Same-origin fixed response metadata, never error bodies or provider text.
assert.equal(ctx.workersChatHttpStatus(429,"minute"),"rate_limit");assert.equal(ctx.workersChatHttpStatus(429,"daily"),"quota");assert.equal(ctx.workersChatHttpStatus(503,"busy"),"busy");
assert.equal(ctx.workersChatHttpStatus(429,"untrusted"),"quota");assert.equal(ctx.workersChatHttpStatus(503,"untrusted"),"unavailable");
for(const [status,category,expected] of [[429,"minute","rate_limit"],[429,"daily","quota"],[503,"busy","busy"]]){
 let requests=0,bodyReads=0;ctx.fetch=async()=>({ok:false,status,headers:{get:()=>category},json(){bodyReads++;}});
 try{await ctx.workersChatPost({},new AbortController().signal);}catch(error){requests++;assert.equal(ctx.workersChatFailureStatus(error),expected);}
 assert.equal(requests,1);assert.equal(bodyReads,0);
}
