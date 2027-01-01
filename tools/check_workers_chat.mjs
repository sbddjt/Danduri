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
assert(deadlines.includes(8000)&&deadlines.includes(20000),"capability and inference deadlines remain separate");
console.log("Real capability transport: 401/403/404/429/5xx/protocol/network/timeout/cancel, zero error-body reads, no inference without consent, no retries and safe quota revocation passed.");

// Same-origin fixed response metadata, never error bodies or provider text.
assert.equal(ctx.workersChatHttpStatus(429,"minute"),"rate_limit");assert.equal(ctx.workersChatHttpStatus(429,"daily"),"quota");assert.equal(ctx.workersChatHttpStatus(503,"busy"),"busy");
assert.equal(ctx.workersChatHttpStatus(429,"untrusted"),"quota");assert.equal(ctx.workersChatHttpStatus(503,"untrusted"),"unavailable");
for(const [status,category,expected] of [[429,"minute","rate_limit"],[429,"daily","quota"],[503,"busy","busy"]]){
 let requests=0,bodyReads=0;ctx.fetch=async()=>({ok:false,status,headers:{get:()=>category},json(){bodyReads++;}});
 try{await ctx.workersChatPost({},new AbortController().signal);}catch(error){requests++;assert.equal(ctx.workersChatFailureStatus(error),expected);}
 assert.equal(requests,1);assert.equal(bodyReads,0);
}

// Transient capacity failures preserve only successful signed turns in the
// same consented scope. No request during cooldown, no failed-turn replay.
let clock=Date.now(),transientMode="ok",transientCalls=[],sameScope=true;
ctx.Date=class extends Date{static now(){return clock;}};
const transientProof=()=>Math.floor(clock/1000)+"."+"a".repeat(64);
ctx.fetch=async(_path,request)=>{
 const body=JSON.parse(request.body);transientCalls.push(body);
 if(body.capability)return {ok:true,json:()=>({ticket:transientProof()})};
 if(transientMode!=="ok")return {ok:false,status:transientMode==="busy"?503:transientMode==="scope"?403:429,headers:{get:key=>key==="Retry-After"?"5":transientMode==="busy"?"busy":"minute"},json(){throw Error("private");}};
 return {ok:true,json:()=>({reply:"확인했어요.",historyProof:transientProof(),proposal:"none"})};};
const scopedPermission={consent:false,ticket:"",status:"idle",declined:false},scopedHistory={};
const transientChat=()=>ctx.create({current:()=>sameScope,allowed:()=>true,permission:scopedPermission,history:scopedHistory});
chat=transientChat();assert.equal(await chat.enable(true),"ok");await chat.send("안녕");
const initialTicket=scopedPermission.ticket,initialHistory=JSON.stringify(scopedHistory);
for(const mode of ["rate_limit","busy"]){
 transientMode=mode;const before=transientCalls.length;
 assert.equal((await chat.send("실패한 질문")).status,mode);assert(chat.enabled());assert.equal(scopedPermission.ticket,initialTicket);assert.equal(JSON.stringify(scopedHistory),initialHistory);
 const coolingBefore=transientCalls.length;assert.equal((await chat.send("너무 일찍 보냄")).status,mode);assert.equal(transientCalls.length,coolingBefore);assert.equal(coolingBefore,before+1);
 chat.dispose(true,true);chat=transientChat();assert.equal(await chat.check(),"ok");assert.equal(transientCalls.length,coolingBefore);assert.equal(chat.cooldownStatus(),mode);
 clock+=5000;
}
transientMode="ok";assert.equal((await chat.send("새 질문")).status,"ok");assert.deepEqual(transientCalls.at(-1).history.turns.map(turn=>turn.user),["안녕"]);assert.equal(transientCalls.at(-1).message,"새 질문");
transientMode="busy";await chat.send("또 실패");clock+=600000;transientMode="ok";const expireBefore=transientCalls.length;await chat.send("시간이 지난 새 질문");assert.equal(transientCalls.length,expireBefore+2);assert.deepEqual(transientCalls[expireBefore],{capability:true});assert(!( "history" in transientCalls.at(-1)));
transientMode="scope";assert.equal((await chat.send("권한 변경")).status,"scope");assert(!chat.enabled());assert.equal(scopedPermission.consent,false);assert.equal(scopedPermission.ticket,"");assert.deepEqual(scopedHistory,{});
chat.dispose();assert(!("cooldown" in scopedPermission));ctx.Date=Date;
console.log("Transient capacity: exact scoped history, no automatic retry/duplicate, expiry revalidation, failed messages excluded and auth invalidation passed.");

// Fixed quota reason metadata only; old status remains quota and no raw body is read.
for(const [reason,expectedCopy] of [["seat_day",/내 AI 요청 한도/],["global_day",/단둘이 전체 AI 요청 한도/],["provider_day",/AI 제공자의 일일 무료 한도/],["unknown_day",/정확한 한도 원인은 확인되지/],["PRIVATE-DO-NOT-SHOW",/정확한 한도 원인은 확인되지/]]){
 let reads=0,posts=0;const permit={consent:false,ticket:"",status:"idle",declined:false};
 ctx.fetch=async(_path,request)=>{posts++;const body=JSON.parse(request.body);return body.capability?{ok:true,json:()=>({ticket:proof()})}:{ok:false,status:429,headers:{get:key=>key==="X-Danduri-AI-Status"?"daily":key==="X-Danduri-AI-Reason"?reason:"999"},json(){reads++;throw Error("private");}};};
 chat=ctx.create({current:()=>true,allowed:()=>true,permission:permit});assert.equal(await chat.enable(true),"ok");
 const result=await chat.send("안녕");assert.equal(result.status,"quota");assert.equal(permit.quotaReason,result.quotaReason);
 const copy=ctx.workersChatConnectionMessage(result.status,result.quotaReason);assert.match(copy,expectedCopy);assert.match(copy,/오전 9시/);assert.doesNotMatch(copy,/PRIVATE|999/);
 assert.equal(posts,2);assert.equal(reads,0);chat.dispose();assert(!("quotaReason" in permit));
}
console.log("Fixed quota cause metadata and old quota status, no raw diagnostics or hidden requests passed.");

const privateNumeric=["5월 3일 홍대 데이트 코스 추천","5월3일","14:30 홍대 데이트 코스 추천","3시로 바꿔줘","오후 세 시에 만나","오월 삼일에 만나","십오분 이내","5만원으로 추천","오천원","삼만 원","내일 홍대 데이트 코스 추천","오늘 홍대 데이트 코스 추천","모레 홍대 데이트 코스 추천","2027-05-03 홍대 데이트 코스 추천","내 메모 좀 알려줘","메모를 읽어줘","초안: 비공개 제목","좌표 알려줘","내 취향은 뭐야","개인 기록","일정 공유해줘"];
for(const text of privateNumeric)assert(!ctx.workersChatSafeInput(text),text);
for(const text of ["오늘 뭐하지","내일 시간 있어?","그렇구나 오늘 날씨는어때","내일 날씨는어때","오늘 기분 좀 바꿔줘","지식을 공유하는 방법 알려줘","기분좋지"])assert(ctx.workersChatSafeInput(text),text);
console.log("PASS mirrored input-only exact private numbers and contextual record guard; neutral temporal questions remain eligible");

assert(ctx.workersChatSafeInput("다시 추천해줘"));
assert.equal(ctx.workersChatHttpStatus(503,"answer_invalid"),"answer_invalid");

for(const text of ["다시 세시","오후 세 시에 만나","오후열두시로","한두세시로","다 시","오월 삼일","삼만 원","다시 14:30"])assert(!ctx.workersChatSafeInput(text),text);

{
 const permission={}, history={}, sent=[];
 let fail=false;
 const p=async body=>{
   if(body.capability)return {ticket:proof(),proposalVersion:3,nativeToolsVersion:1,webSearch:true,webSearchVersion:1};
   sent.push(body);
   if(fail)return {proposal:"save",reply:"실패",historyProof:proof()};
   return {proposal:"offer_web_search",reply:"앱 제안 · 웹 출처 검색 · 실행 전",historyProof:proof(),
     ...(body.nativeToolsVersion?{toolOnly:true}:{})};
 };
 const api=ctx.create({current:()=>true,allowed:()=>true,permission,history,post:p});
 assert(await api.enable(true));
 await api.send("안녕");assert.equal(sent[0].nativeToolsVersion,undefined);
 permission.nativeConsent=true;
 assert.equal((await api.send("전시 찾아줘")).toolOnly,true);
 assert.equal(sent[1].nativeToolsConsent,true);
 fail=true;assert.equal((await api.send("응")).status,"protocol");
 assert.equal(sent.length,3);assert.equal(permission.nativeConsent,false);
 assert.equal(sent[2].history.turns.at(-1).reply,"앱 제안 · 웹 출처 검색 · 실행 전");
 fail=false;await api.send("안녕");assert.equal(sent[3].nativeToolsVersion,undefined);
 assert.equal(sent[3].history,undefined);
 assert.equal(permission.nativeAvailable,false);
 permission.ticket="";
 await api.send("반가워");
 assert.equal(permission.nativeAvailable,true);assert.equal(permission.nativeConsent,false);
 assert.equal(sent[4].nativeToolsVersion,undefined);assert.equal(sent.length,5);api.dispose();
 console.log("PASS native opt-in, signed receipt continuity, disabled after invalid result without replay");
}

// A transient post-navigation readiness failure keeps consent and the last
// signed history, but does not pretend to be connected or replay inference.
for(const failure of ["unavailable","timeout"]){
  const p={}, h={}, log=[];
  let mode="ok";
  const post=async body=>{log.push(JSON.parse(JSON.stringify(body)));
    if(body.capability){
      if(mode==="timeout")return new Promise(()=>{});
      if(mode!=="ok")throw new (vm.runInContext("WorkersChatFailure",ctx))(mode);
      return {ticket:proof(),proposalVersion:3};
    }
    return {reply:"hello",proposal:"none",historyProof:proof()};
  };
  const make=()=>ctx.create({current:()=>true,allowed:()=>true,post,permission:p,history:h});
  let chat=make();assert.equal(await chat.enable(true),"ok");
  assert.equal((await chat.send("hello")).status,"ok");
  const signed=JSON.stringify(h),conversation=h.conversation;
  chat.dispose(true,true);p.ticket=(Math.floor(Date.now()/1000)-241)+"."+"a".repeat(64);mode=failure;
  chat=make();assert.equal(await chat.check(),failure);
  assert(p.consent);assert(!chat.enabled());assert(chat.canSend());assert.equal(p.ticket,"");
  assert.equal(JSON.stringify(h),signed);
  assert.equal(await chat.check(),failure);assert.equal(log.length,3,"no automatic repeat on redraw");
  assert.equal((await chat.send("hello again")).status,failure);
  assert.equal(log.length,4,"one explicit failed readiness probe, zero inference");
  assert.equal(JSON.stringify(h),signed);
  mode="ok";assert.equal((await chat.send("hello again")).status,"ok");
  assert.equal(log.length,6,"one explicit readiness probe and one inference");
  assert.deepEqual(log[4],{capability:true});assert.equal(log[5].conversation,conversation);
  assert.deepEqual(log[5].history.turns,[{user:"hello",reply:"hello"}]);
  assert(chat.enabled());
  chat.dispose(true,true);p.ticket="";mode="scope";chat=make();
  assert.equal(await chat.check(),"scope");assert(!p.consent);assert(!chat.canSend());
  assert.equal(Object.keys(h).length,0);
}
console.log("Transient readiness after same-scope navigation: consent/history retained; explicit reconnect only, no inference replay, fatal scope closes.");
// Scale the actual configured timeout by 100: a 13s equivalent response
// completed within the server's upstream+DB allowance used to fail at 12s.
{
  ctx.setTimeout=(fn,ms)=>setTimeout(fn,ms/100);
  let delay=130, calls=0, aborts=0;
  const p={}, h={};
  const post=async(body,signal)=>{
    if(body.capability)return {ticket:proof(),proposalVersion:3};
    calls++;
    return new Promise(resolve=>{
      signal.addEventListener("abort",()=>{aborts++;},{once:true});
      setTimeout(()=>resolve({reply:"hello",proposal:"none",historyProof:proof()}),delay);
    });
  };
  const chat=ctx.create({current:()=>true,allowed:()=>true,post,permission:p,history:h});
  assert.equal(await chat.enable(true),"ok");
  assert.equal((await chat.send("hello")).status,"ok");assert.equal(calls,1);
  const retained=JSON.stringify(h);delay=240;
  assert.equal((await chat.send("again")).status,"timeout");
  assert.equal(calls,2);assert.equal(aborts,1);assert(chat.enabled());
  await new Promise(resolve=>setTimeout(resolve,80));
  assert.equal(JSON.stringify(h),retained);assert.equal(calls,2,"late response cannot replay or mutate signed history");
}
console.log("Aligned ordinary client deadline: delayed success, bounded abort, no replay, late result ignored.");