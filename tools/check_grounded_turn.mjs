// Grounded event turn state machine (consent v2). Synthetic transport only.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const c=vm.createContext({window:{},n:{},URL,setTimeout,clearTimeout,AbortController,globalThis:{crypto:globalThis.crypto}});
vm.runInContext(["tavily-web","workers-chat","grounded-turn"].map(read).join("")+
  ";globalThis_={createGroundedTurn,groundedReply,groundedQuery,groundedOfferFromIntent,groundedValidResult,groundedActionFresh,createWorkersChat,groundedFailure,groundedErrors,groundedPost}",c);
const {createGroundedTurn,groundedReply,groundedQuery,groundedOfferFromIntent,groundedValidResult,groundedActionFresh,createWorkersChat,groundedFailure,groundedErrors,groundedPost}=c.globalThis_;
const plain=value=>JSON.parse(JSON.stringify(value));
const day="2027-01-01",start=1798772400000;

assert.equal(groundedQuery("마포구","event"),"서울 마포구 행사");
assert.equal(groundedQuery("부산","event"),"");
assert.equal(groundedQuery("마포구","cafe"),"");
const intent={type:"events",district:"성동구",category:"exhibition"};
assert.deepEqual(plain(groundedOfferFromIntent(intent)),{district:"성동구",category:"exhibition"});
for(const extra of [{need:"region"},{today:true},{range:{}},{unsupportedDate:true},{type:"places"},{district:""}])
  assert.equal(groundedOfferFromIntent({...intent,...extra}),null);
for(const text of ["응 찾아줘","찾아줘","네, 찾아 주세요","그래 검색해줘","응 비교해 줘!"])assert.equal(groundedReply(text),"confirm",text);
for(const text of ["응","좋아","네","그래","ㅇㅇ"])assert.equal(groundedReply(text),"ack",text);
for(const text of ["아니","취소","아니 취소해줘","됐어","괜찮아","찾지 마","싫어"])assert.equal(groundedReply(text),"decline",text);
for(const text of ["홍대 전시 찾아줘","응 근데 카페는?","찾아줘 말고 다른 거","안녕"])assert.equal(groundedReply(text),"other",text);

const card=(extra={})=>({id:"a".repeat(20),title:"합성 전시",venue:"합성 전시장",district:"성동구",kind:"전시",start:day,end:day,
  price:"무료",free:true,sourceUrl:"https://culture.seoul.go.kr/event/detail?id=101",rank:1,reasonText:"공식 안내에 무료로 표시돼 있어요.",...extra});
const good={status:"recommended",asOf:day,reply:"추천해요.",verified:[card()],independent:[],
  leads:[{status:"unverified",sourceUrl:"https://leads.synthetic-blog.com/1"}]};
const valid=body=>groundedValidResult(body,"성동구","exhibition",day);
assert(valid(good));
for(const bad of [
  {...good,asOf:"2026-12-31"},{...good,status:"no_verified"},{...good,reply:"<b>x</b>"},{...good,verified:[card({district:"마포구"})]},
  {...good,verified:[card({kind:"축제"})]},{...good,verified:[card({sourceUrl:"javascript:alert(1)"})]},{...good,verified:[card({rank:2})]},
  {...good,independent:[card()]},{...good,leads:[{status:"verified",sourceUrl:"https://leads.synthetic-blog.com/1"}]},
  {...good,verified:[card(),card({id:"b".repeat(20),rank:2}),card({id:"c".repeat(20),rank:3})],independent:[card({id:"d".repeat(20)})]},
])assert.equal(valid(bad),null,JSON.stringify(bad));

function harness({expires=180}={}){
  const h={calls:[],phases:[],scope:true,consent:true,time:start,held:null,mode:"ok"};
  const offer=body=>({query:groundedQuery(body.district,body.category),ticket:"a".repeat(64),expiresAt:start/1000+expires,
    proposal:"offer_web_search",reply:"앱 제안",receipt:"1798772400."+"b".repeat(64)});
  h.turn=createGroundedTurn({current:()=>h.scope,consented:()=>h.consent,now:()=>h.time,today:()=>day,
    nonce:()=>String(h.calls.length).padStart(32,"0"),onChange:entry=>h.phases.push(entry.phase),
    post:async(body,signal)=>{
      h.calls.push({body:plain(body),signal});
      if(body.mode==="cancel")return {status:"cancelled"};
      if(h.mode==="hold")return new Promise(resolve=>{h.held=()=>resolve(body.mode==="offer"?offer(body):good);});
      if(typeof h.mode==="object")throw h.mode;
      return body.mode==="offer"?offer(body):good;
    }});
  h.entry=h.turn.propose({district:"성동구",category:"exhibition"});
  h.modes=()=>h.calls.map(call=>call.body.mode);
  return h;
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,5));
for(const [status,search,expected] of [[429,"quota","search_quota"],[429,"busy","search_busy"],
  [429,"rate_limited","search_rate"],[503,"credit_unavailable","search_credit"],
  [503,"quota","unavailable"],[429,"credit_unavailable","unavailable"],[429,"unknown","unavailable"],[429,"","unavailable"]]){
  assert.equal(groundedFailure({status,search}),expected);
  assert(groundedErrors[expected]);
}
assert.equal(groundedFailure({status:429,ai:"daily"}),"quota");
assert.equal(groundedFailure({status:429,ai:"minute"}),"busy");
assert(!groundedErrors.search_quota.includes("오늘"));
// The provider may already have been asked when this is reported, and the allowance may or may not be used up.
assert.equal(groundedErrors.search_credit,"검색 크레딧 또는 사용량 보호 확인 문제로 결과를 드릴 수 없어요. 소진 여부는 확인되지 않았어요.");
assert.equal(groundedFailure({status:429,ai:"daily",search:"busy"}),"unavailable");
let bodyReads=0;
for(const [status,search,expected] of [[429,"quota","search_quota"],[429,"busy","search_busy"],
  [429,"rate_limited","search_rate"],[503,"credit_unavailable","search_credit"],[429,"","unavailable"]]){
  c.fetch=async()=>({ok:false,status,headers:{get:k=>k==="X-Danduri-Search-Status"?search:null},
    json(){bodyReads++;throw Error("not read");}});
  try{await groundedPost({mode:"recommend"});assert.fail("expected failure");}
  catch(err){assert.equal(groundedFailure(err),expected);}
}
assert.equal(bodyReads,0);



// The request bodies are exactly those of GROUNDED_TOOL.md.
let h=harness();
assert.equal(h.entry.phase,"consent");assert.equal(h.calls.length,0,"nothing is sent before consent");
await h.turn.start(h.entry);
const first=h.calls[0].body;
assert.deepEqual(first,{mode:"offer",turn:h.entry.turn,district:"성동구",category:"exhibition",consent:true,consentVersion:1,
  chatConsent:true,chatConsentVersion:4,nativeToolsConsent:true,nativeToolsVersion:1,groundedConsent:true,groundedConsentVersion:2});
assert.equal(h.entry.phase,"offered");
assert.equal(await h.turn.confirm(),true);
assert.deepEqual(h.calls[1].body,{...first,mode:"recommend",confirmed:true,ticket:"a".repeat(64),receipt:"1798772400."+"b".repeat(64)});
assert.equal(h.entry.phase,"done");assert(!h.entry.ticket&&!h.entry.receipt,"single-use values are dropped");
assert.equal(h.entry.actionUntil,start+600000);assert(groundedActionFresh(h.entry,()=>start));
assert(!groundedActionFresh(h.entry,()=>start+600000));assert(!groundedActionFresh(h.entry,()=>start-1));
assert.equal(await h.turn.confirm(),false);assert.equal(h.turn.cancel(),false);
assert.deepEqual(h.modes(),["offer","recommend"]);

// Double confirm sends once.
h=harness();await h.turn.start(h.entry);h.mode="hold";
const one=h.turn.confirm(),two=h.turn.confirm();
assert.equal(await two,false);await tick();h.held();assert.equal(await one,true);
assert.deepEqual(h.modes(),["offer","recommend"]);

// Cancel aborts, tells the server once, and ignores the late reply.
for(const phase of ["offering","offered","running"]){
  h=harness();
  if(phase==="offering")h.mode="hold";
  const started=h.turn.start(h.entry);
  if(phase!=="offering")await started;
  if(phase==="running"){h.mode="hold";h.turn.confirm();}
  await tick();
  const signal=h.calls.at(-1).signal;
  assert.equal(h.entry.phase,phase);
  assert.equal(h.turn.cancel(),true);await tick();
  assert.equal(signal.aborted,true,"the request controller is aborted");
  h.held?.();await tick();
  assert.equal(h.entry.phase,"cancelled",phase);
  assert.deepEqual(h.calls.at(-1).body,{mode:"cancel",turn:h.entry.turn});
  assert.equal(h.modes().filter(mode=>mode==="cancel").length,1);
  assert.equal(await h.turn.confirm(),false);
}
// A new proposal cancels the pending one; one turn exists at a time.
h=harness();await h.turn.start(h.entry);
const next=h.turn.propose({district:"마포구",category:"event"});await tick();
assert.equal(h.entry.phase,"cancelled");assert.equal(h.turn.state(),next);
assert.deepEqual(h.modes(),["offer","cancel"]);

// Scope or consent lost: no execution, and a late reply changes nothing.
h=harness();await h.turn.start(h.entry);h.consent=false;
assert.equal(await h.turn.confirm(),false);assert.deepEqual(h.modes(),["offer"]);
h=harness();await h.turn.start(h.entry);h.mode="hold";const running=h.turn.confirm();await tick();h.scope=false;h.held();
assert.equal(await running,false);assert.notEqual(h.entry.phase,"done");
h=harness();await h.turn.start(h.entry);h.mode="hold";const revoked=h.turn.confirm();await tick();h.consent=false;h.held();
assert.equal(await revoked,false);assert.notEqual(h.entry.phase,"done");assert(!h.entry.result);

// Expiry: the timer ends the offer, and a stale confirm sends nothing.
h=harness();await h.turn.start(h.entry);h.time=start+180000;
assert.equal(await h.turn.confirm(),false);await tick();
assert.equal(h.entry.error,"expired");assert.deepEqual(h.modes(),["offer","cancel"]);
h=harness({expires:0});await h.turn.start(h.entry);
assert.equal(h.entry.phase,"failed","an already expired offer is not shown");

// Errors are reported once and never retried.
for(const [error,code] of [[{status:401},"login"],[{status:403},"expired"],[{status:404},"disabled"],[{status:409},"used"],
  [{status:429,ai:"daily"},"quota"],[{status:429,ai:"minute"},"busy"],[{status:503,ai:"answer_invalid"},"unavailable"],[{},"unavailable"]]){
  for(const step of ["offer","recommend"]){
    h=harness();
    if(step==="recommend")await h.turn.start(h.entry);
    h.mode=error;
    await(step==="offer"?h.turn.start(h.entry):h.turn.confirm());await tick();
    assert.equal(h.entry.phase,"failed");assert.equal(h.entry.error,code,step+code);
    assert.equal(h.modes().filter(mode=>mode===step).length,1);
    assert(!h.entry.result);
  }
}
console.log("PASS grounded turn: contract bodies, confirm words, single run, cancel, late, expiry, scope, errors");

// v3 consent: the chat turn carries the signed offer; nothing is sent until confirm.
const semantic=(query="서울 성동구 전시",extra={})=>({conversation:"c".repeat(32),turn:"d".repeat(32),
  offer:{query,ticket:"a".repeat(64),receipt:"1798772400."+"b".repeat(64),expiresAt:start/1000+180,...extra}});
h=harness();let bound;
const got=h.turn.receive(semantic(),entry=>bound=entry);await tick();
assert.equal(got,bound);assert.equal(got.phase,"offered");assert.deepEqual(h.calls,[]);
assert.equal(await h.turn.confirm(),true);
assert.deepEqual(h.calls.map(call=>call.body),[{mode:"recommend",confirmed:true,turn:"d".repeat(32),conversation:"c".repeat(32),
  semanticEventsVersion:1,query:"서울 성동구 전시",ticket:"a".repeat(64),receipt:"1798772400."+"b".repeat(64),consent:true,consentVersion:1,
  chatConsent:true,chatConsentVersion:4,nativeToolsConsent:true,nativeToolsVersion:1,groundedConsent:true,groundedConsentVersion:3}]);
for(const bad of [semantic("서울 부산구 전시"),semantic("서울 성동구 카페"),semantic(undefined,{expiresAt:start/1000})]){
  h=harness();const entry=h.turn.receive(bad);await tick();
  assert.equal(entry.phase,"failed");assert.equal(await h.turn.confirm(),false);
  assert.deepEqual(h.modes(),["cancel"]);
}
h=harness();h.consent=false;assert.equal(h.turn.receive(semantic()).phase,"cancelled");

// Chat client: v4 only with its own consent, exact body, strict shapes, cancel on drop.
const proof="1798772400."+"e".repeat(64),ticket=Math.floor(Date.now()/1000)+"."+"f".repeat(64);
const capability={ticket,proposalVersion:3,webSearch:true,webSearchVersion:1,nativeToolsVersion:1,groundedEventsVersion:1,groundedToolVersion:1};
async function chat({advertise=true,consent=true,answer,hold=false}){
  const sent=[],released=[];
  const permission={consent:false,ticket:"",status:"idle",declined:false};
  c.window.location={protocol:"https:"};
  const client=createWorkersChat({current:()=>true,permission,release:turn=>released.push(turn),post:body=>{
    if(body.capability)return {...capability,...(advertise?{semanticEventsVersion:1}:{})};
    sent.push(plain(body));return hold?new Promise(()=>{}):answer;
  }});
  assert.equal(await client.enable(true),"ok");
  assert.equal(permission.semanticConsent,undefined,"never inherited");
  permission.groundedConsent=true;
  if(consent)permission.semanticConsent=true;
  return {client,sent,released,permission};
}
const offer={query:"서울 성동구 전시",ticket:"a".repeat(64),receipt:proof,expiresAt:1798772580};
const good4={reply:"앱 제안 · 웹 출처 검색 · 실행 전",proposal:"offer_web_search",toolOnly:true,historyProof:proof,offer};
let t=await chat({answer:good4}),r=await t.client.send("성동구 전시 보고 싶어");
assert.equal(r.status,"ok");assert.deepEqual(plain(r.offer),offer);assert.equal(r.turn,t.sent[0].turn);
assert.deepEqual(Object.keys(t.sent[0]).sort(),["consent","consentVersion","conversation","groundedConsent","groundedConsentVersion",
  "historyVersion","message","nativeToolsConsent","nativeToolsVersion","proposalVersion","semanticEventsVersion","ticket","turn",
  "webSearchConsent","webSearchVersion"]);
assert.equal(t.sent[0].proposalVersion,4);assert.equal(t.sent[0].groundedConsentVersion,3);
for(const options of [{advertise:false},{consent:false}]){
  t=await chat({...options,answer:{reply:"좋아요.",proposal:"none",historyProof:proof}});
  assert.equal((await t.client.send("안녕")).status,"ok");
  assert.equal(t.sent[0].proposalVersion,3);assert(!("turn" in t.sent[0])&&!("groundedConsentVersion" in t.sent[0]));
}
const plain4={reply:"어느 구가 좋아요?",proposal:"none",toolOnly:false,historyProof:proof};
for(const answer of [plain4,{...plain4,toolOnly:true,clarification:"district"}]){
  t=await chat({answer});assert.equal((await t.client.send("전시 보고 싶어")).status,"ok");assert.equal(t.released.length,0);
}
for(const answer of [{...plain4,reply:"검색해 보겠습니다."},{...plain4,reply:"웹에서 검색을 진행할게요."},{...plain4,reply:"검색 결과가 나왔습니다."},{...plain4,reply:"지금 검색해 드릴게요."},{...plain4,toolOnly:true},{...good4,proposal:"none"},
  {...good4,offer:{...offer,district:"성동구"}},{...plain4,offer}]){
  t=await chat({answer});r=await t.client.send("성동구 전시 보고 싶어");await tick();
  assert.equal(r.status,"protocol",JSON.stringify(answer));assert(r.semantic);
  assert.equal(t.sent.length,1);assert.deepEqual(t.released,[t.sent[0].turn]);
}
t=await chat({hold:true});const waiting4=t.client.send("성동구 전시 보고 싶어");await tick();t.client.dispose(true);
assert.equal((await waiting4).status,"stale");await tick();assert.deepEqual(t.released,[t.sent[0].turn]);
// A capability refresh may not silently turn a semantic message into v3.
{
 const p={},history={},requests=[],released=[];let advertised=true,mode="ok";
 const post=async body=>{requests.push(plain(body));if(body.capability){
   if(mode==="unavailable")throw new (vm.runInContext("WorkersChatFailure",c))("unavailable");
   return {...capability,ticket:Math.floor(Date.now()/1000)+"."+"f".repeat(64),...(advertised?{semanticEventsVersion:1}:{})};
 }return plain4;};
 const make=()=>createWorkersChat({current:()=>true,permission:p,history,release:turn=>released.push(turn),post});
 let api=make();assert.equal(await api.enable(true),"ok");p.semanticConsent=true;
 assert.equal((await api.send("가벼운 이야기")).status,"ok");const signed=JSON.stringify(history);
 api.dispose(true,true);p.ticket=(Math.floor(Date.now()/1000)-241)+"."+"f".repeat(64);mode="unavailable";
 api=make();assert.equal(await api.check(),"unavailable");assert(api.canSend()&&!api.enabled());
 assert.equal(JSON.stringify(history),signed);const n=requests.length;
 mode="ok";advertised=false;const rejected=await api.send("다른 행사 추천해 줘");
 assert.equal(rejected.status,"protocol");assert(rejected.semantic);assert.equal(requests.length,n+1);
 assert.deepEqual(requests.at(-1),{capability:true});assert.equal(released.length,0);
}
console.log("PASS model-chosen offer: signed entry, own consent, v4 body and shapes, cancel on drop, no capability downgrade");
