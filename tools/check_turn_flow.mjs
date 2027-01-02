// /v1/assistant v1 client: the server team's own synthetic examples, the single
// turn state and the saved consent. Mock transport only; nothing here measures
// how well a real model answers.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const {requests,responses}=JSON.parse(readFileSync(new URL("./assistant_turn_examples.json",import.meta.url),"utf8"));
const c=vm.createContext({window:{},n:{},URL,setTimeout,clearTimeout,AbortController,globalThis:{crypto:globalThis.crypto}});
vm.runInContext(["tavily-web","workers-chat","grounded-turn"].map(read).join("")+
  ";api={assistantBuild,assistantPost,turnTools,turnResults,turnSteps,readTurnReply,readTurnHello,createTurnFlow}",c);
const {assistantBuild,assistantPost,turnTools,turnResults,turnSteps,readTurnReply,readTurnHello,createTurnFlow}=c.api;
const copy=value=>JSON.parse(JSON.stringify(value)),tick=(ms=5)=>new Promise(resolve=>setTimeout(resolve,ms));
const turn="1".repeat(32),now=1798772410000,action=copy(responses.ready.body.action);

assert.equal(assistantBuild,false,"off in the source");

// Every documented response is read, and its text is passed on unchanged.
const runs=name=>name.startsWith("done")||name.endsWith("s_unavailable")||name==="official_unavailable";
const placeAction=copy(responses.ready_places.body.action);
const parse=(reply,step,act=action)=>readTurnReply(copy(reply),{turn,step,action:act,now});
for(const [name,reply] of Object.entries(responses)){
  if(name==="consent")continue;
  if(name==="hello"){assert(readTurnHello(copy(reply)));continue;}
  const act=reply.body.result?{...(reply.body.result.kind==="places"?placeAction:action),args:reply.body.result.query}:action,got=parse(reply,runs(name)?"run":"message",act);
  assert(got,name);assert.equal(got.text,reply.body.text);assert.equal(got.state,reply.body.state);
  if(reply.body.action)assert.deepEqual(copy(got.action),reply.body.action,"the action goes back whole");
  if(reply.body.historyProof)assert.deepEqual(copy(got.history),reply.body.historyProof);
  if(reply.body.result?.kind==="places"){
    assert.deepEqual(copy(got.result.items),reply.body.result.list.items,"every place value is the server's");
    assert.equal(got.result.explanation,reply.body.result.explanation.text);
  }else if(reply.body.result){
    assert.equal(got.result.official.status,reply.body.result.official.status);assert.equal(got.result.web.status,reply.body.result.web.status);
    got.result.verified.forEach((row,i)=>{for(const key of ["id","title","venue","district","kind","start","end","price","free","sourceUrl","rank","reasonText"])
      assert.equal(row[key],reply.body.result.official.items[i][key]);});
  }
  if(reply.body.error)assert.equal(got.code,reply.body.error.code);
}
assert.equal(parse(responses.ai_minute,"message").retryAfter,30);

// One wrong field refuses the whole reply.
const change=(name,edit)=>{const reply=copy(responses[name]);edit(reply.body,reply);return reply;};
const wrong=[
  ["answered",b=>{b.execution="read";}],["answered",b=>{b.execution="saved";}],["done_official",b=>{b.execution="none";}],["done_official",b=>{b.execution="unknown";}],
  ["answered",b=>{b.turn="2".repeat(32);}],["answered",b=>{b.turn=null;}],["answered",b=>{b.v=2;}],["answered",b=>{b.state="saved";}],["answered",b=>{b.confirmed=true;}],
  ["answered",b=>{b.action=action;}],["answered",b=>{delete b.historyProof;}],["answered",b=>{b.historyProof="x";}],["answered",(b,r)=>{r.http=503;}],["login",(b,r)=>{r.http=200;}],
  ["login",b=>{delete b.error;}],["cancelled",(b,r)=>{r.http=503;}],["answered",b=>{b.text="";}],
  ["ready",b=>{b.action.trigger="user";}],["ready",b=>{b.action.reason="consent";}],["ready",b=>{b.action.web="once";}],["ready",b=>{delete b.action;}],
  ["ready",b=>{b.action.label="우리 집 전시";}],["ready",b=>{b.action.args.district="부산";}],["ready",b=>{b.action.args.place="집";}],["ready",b=>{b.action.receipt="x";}],
  ["ready",b=>{b.action.expiresAt=1798772400;}],["ready",b=>{b.action.confirmed=true;}],["confirm_web_once",b=>{b.action.trigger="auto";}],
  ["done_official",b=>{b.result.official.status="empty";}],["done_official",b=>{b.result.official.total=1;}],["done_official",b=>{b.result.query.district="마포구";}],
  ["done_official",b=>{b.result.official.items[0].rank=2;}],["done_official",b=>{b.result.official.items[0].reviews=10;}],["done_official",b=>{b.result.official.items[0].start="2027-13-01";}],
  ["done_official",b=>{b.result.official.items[1].id=b.result.official.items[0].id;}],["done_empty_web",b=>{b.result.web.items[0].verified=true;}],
  ["done_empty_web",b=>{b.result.web.items[0].host="culture.seoul.go.kr";}],["done_empty_web",b=>{b.result.web.items[0].url="javascript:alert(1)";}],["done_empty_web",b=>{b.result.web.items[0].rating=5;}]];
for(const [name,edit] of wrong)assert.equal(parse(change(name,edit),runs(name)?"run":"message"),null,name+" "+edit);
const place=(edit,name="done_places_explained",act=placeAction)=>parse(change(name,b=>edit(b.result.list,b.result)),"run",act);
for(const edit of [l=>{l.items[0].n=2;},l=>{l.items[0].rating=5;},l=>{l.items[0].id="n902";},l=>{l.items[0].sourceUrl="https://www.openstreetmap.org/node/1";},
  l=>{l.items[0].source="SEMAS";},l=>{l.items[0].source="KAKAO";},l=>{l.items[0].district="마포구";},l=>{l.items[0].category="food";},l=>{l.items[1]={...l.items[0],n:2};},
  l=>{l.items=[];},l=>{l.status="empty";},l=>{l.relaxed="no";},(l,r)=>{r.query.keyword="";},(l,r)=>{r.explanation.text="";},(l,r)=>{r.explanation.status="fallback";},
  (l,r)=>{r.explanation={status:"fallback",text:"x".repeat(2001)};},
  (l,r)=>{r.explanation={status:"skipped",text:" "};r.usage.modelCalls=0;},
  (l,r)=>{r.usage.modelCalls=0;},(l,r)=>{r.explanation={status:"limited",text:""};},
  (l,r)=>{r.usage.modelCalls=2;},(l,r)=>{r.reviews=[];}])assert.equal(place(edit),null,String(edit));
assert.equal(place(()=>{},"done_places_explained",action),null,"places never answer an event search");
for(const edit of [a=>{a.web="auto";},a=>{a.args.need="basic";},a=>{a.args.category="bar";},a=>{a.args.keyword="빵";},a=>{a.label="서울 마포구 카페 · 디저트";},a=>{a.unsupported=["date"];}])
  assert.equal(parse(change("ready_places",b=>edit(b.action)),"message"),null,String(edit));
// A failed, limited or skipped explanation keeps every place.
for(const status of ["fallback","limited","skipped"]){
  const kept=place((l,r)=>{r.explanation={status,text:""};r.usage.modelCalls=0;});
  assert.equal(kept.result.items.length,2);assert.equal(kept.result.explanation,"");
}
const semas=place(l=>{Object.assign(l.items[0],{id:"semas-MA01",source:"SEMAS",sourceLabel:"합성 출처",sourceUrl:"https://www.data.go.kr/data/1"});});
assert.equal(semas.result.items[0].source,"SEMAS");
assert.equal(place(l=>{l.items[0].address="";}).result.items.length,2,"an empty address is kept as empty");assert.equal(place(l=>{l.items[0].address=null;}),null);
assert.equal(place(l=>{l.relaxed=true;}).result.relaxed,true);
assert.equal(parse(responses.ready,"run"),null,"a run never asks for another run");assert.equal(parse(responses.done_official,"message"),null);
for(const edit of [b=>{b.consent.purposes.chat.granted="yes";},b=>{delete b.consent.purposes.web_auto;},b=>{b.notice.purposes.shift();},b=>{b.ticket="x";}])
  assert.equal(readTurnHello(change("hello",edit)),null);
// Names this build does not know: the sentence only, never a run.
let got=parse(change("ready",b=>{b.action={name:"search_unknown"};}),"message");assert.equal(got.state,"answered");assert.equal(got.action,undefined);
got=parse(change("done_official",b=>{b.result={kind:"unknown"};}),"run");assert.equal(got.state,"done");assert.equal(got.result,null);
assert.deepEqual([Object.keys(turnTools),Object.keys(turnResults)],[["search_events","search_places"],["events","places"]]);
for(const list of Object.values(turnSteps))for(const next of list)assert(Object.hasOwn(turnSteps,next));

function harness({granted=["chat","official_auto","web_auto","places_auto"],epoch=0,note="",slowMs=2000,read}={}){
  const h={calls:[],phases:[],consents:[],scope:true,now,note,replies:[],held:null,memory:{},slow:0,rev:0};
  const purposes=Object.fromEntries(["chat","official_auto","web_auto","places_auto"].map(id=>[id,{granted:granted.includes(id),version:granted.includes(id)||epoch?1:0,epoch}]));
  const state=()=>({rev:String(h.rev).padStart(32,"c"),purposes:copy(purposes)});
  h.post=async(op,fields)=>{
    h.calls.push([op,copy(fields)]);
    if(op==="cancel")return copy(responses.cancelled);
    const next=op==="hello"?h.hello:op==="consent"?h.consent:h.replies.shift();
    if(next==="hold")return new Promise(resolve=>{h.held=reply=>{const r=copy(reply);r.body.turn=fields.turn;resolve(r);};});
    if(next?.code)throw next;
    if(next){const r=copy(next);if(r.body.turn&&!r.keep)r.body.turn=fields.turn;return r;}
    if(op==="hello"){const r=copy(responses.hello);r.body.consent=state();return r;}
    assert.equal(op,"consent");
    for(const [id,on] of Object.entries(fields.choices))purposes[id]={granted:on,version:1,epoch:purposes[id].epoch+1};
    h.rev++;return {http:200,body:{v:1,kind:"consent",consent:state()}};
  };
  h.flow=createTurnFlow({post:h.post,current:()=>h.scope,memory:h.memory,now:()=>h.now,slowMs,onSlow:()=>{h.slow++;},...(read?{read}:{}),
    local:{get:()=>h.note,set:value=>{h.note=value;}},onChange:(_e,phase)=>{if(phase==="consent")h.consents.push(h.flow.consent().state);else h.phases.push(phase);}});
  h.count=op=>h.calls.filter(call=>call[0]===op).length;
  return h;
}
// Consent: nothing ticked or sent for the user, only differences are sent, and a change shows only after 200.
let h=harness({granted:[]});await h.flow.check();
assert.equal(h.flow.phase(),"consent");assert.equal(await h.flow.send("안녕"),false);
assert.equal(await h.flow.save({chat:true,official_auto:true,web_auto:false}),true);
assert.deepEqual(h.calls.at(-1),["consent",{noticeVersion:2,consentRev:"c".repeat(31)+"0",choices:{chat:true,official_auto:true}}]);
assert(h.flow.ready());assert.equal(h.count("message"),0);
h=harness();await h.flow.check();assert(h.flow.ready(),"a saved choice is not asked again");
h=harness({granted:[],epoch:2});await h.flow.check();assert.equal(h.flow.consent().state,"off","a withdrawal is not asked again");
h=harness({granted:[]});await h.flow.check();h.flow.later();assert.equal(h.count("consent"),0);await h.flow.check();assert.equal(h.flow.consent().state,"off");assert(!h.flow.ready());
h=harness({granted:[]});await h.flow.check();h.consent={code:"network"};assert.equal(await h.flow.save({chat:true}),false);assert(!h.flow.ready());assert.match(h.flow.consent().note,/확인하지 못했어요/);
// A stop that was not confirmed: off here, not reported as withdrawn, not resent by itself, still off after a restart.
h=harness();await h.flow.check();h.consent={code:"network"};await h.flow.save({web_auto:false});
assert(!h.flow.ready()&&h.note==="stop"&&h.flow.consent().state==="paused");await h.flow.check();assert(!h.flow.ready());assert.equal(h.count("consent"),1);
h.consent=null;assert.equal(await h.flow.save({web_auto:false}),true);assert(h.flow.ready()&&h.note==="");
for(const code of ["consent_changed","notice_changed"]){
  h=harness({granted:["chat"]});await h.flow.check();h.consent=change("already_used",(b,r)=>{b.turn=null;b.error.code=code;r.keep=true;});
  assert.equal(await h.flow.save({web_auto:true}),false);assert.equal(h.count("hello"),2);assert.equal(h.count("consent"),1);assert.match(h.flow.consent().note,/바뀌어/);
}
h=harness();const late=h.flow.check();h.scope=false;await late;h.scope=true;assert(!h.flow.ready(),"an answer for another account is dropped");

// Talk, question, then a clear search: one message, one run, no extra tap or field.
h=harness();await h.flow.check();h.replies=[responses.answered,responses.asking,responses.ready,responses.done_official];
for(const text of ["안녕","전시 보고 싶어","성동구"])await h.flow.send(text);
assert.deepEqual(h.phases,["waiting","answered","waiting","asking","waiting","ready","searching","done"]);
assert.deepEqual(["hello","message","run","cancel"].map(h.count),[1,3,1,0]);
const [message,run]=h.calls.slice(-2).map(call=>call[1]),keys=value=>Object.keys(value).sort();
const wire=name=>keys(requests[name]).filter(key=>!["v","op"].includes(key));
assert.deepEqual(message.tools,requests.message_places.tools);assert.deepEqual(keys(message),[...wire("message_followup"),"tools"].sort());assert.deepEqual(keys(run),wire("run"));assert.deepEqual(keys(h.calls[1][1]),wire("message_places"));
assert.deepEqual(run.action,action);assert.deepEqual(run.history,responses.ready.body.historyProof);assert.equal(run.turn,message.turn);assert.equal(run.conversation,message.conversation);
assert.equal(new Set(h.calls.filter(x=>x[0]==="message").map(x=>x[1].turn)).size,3);assert.equal(new Set(h.calls.slice(1).map(x=>x[1].conversation)).size,1);
assert.doesNotMatch(JSON.stringify(h.calls),/confirmed/);
// An old ticket is renewed; an old history is left out.
h.now+=600000;h.hello=null;h.replies=[responses.answered];await h.flow.send("안녕");assert.equal(h.count("hello"),2);assert.equal(h.calls.at(-1)[1].history,undefined);

// A confirm step runs only from confirm(), once.
h=harness();await h.flow.check();h.replies=[responses.confirm_web_once,"hold"];await h.flow.send("웹에서 찾아줘");
assert.equal(h.flow.phase(),"confirm");assert.equal(h.count("run"),0);
const first=h.flow.confirm();assert.equal(await h.flow.confirm(),false);await tick();
h.held(change("done_empty_web",b=>{b.result.query.need="web";}));assert.equal(await first,true);assert.equal(await h.flow.confirm(),false);assert.equal(h.count("run"),1);
h=harness();await h.flow.check();h.replies=[responses.confirm_no_auto_consent];await h.flow.send("전시");h.now+=181000;
assert.equal(await h.flow.confirm(),false);assert.equal(h.flow.entry().code,"expired");assert.equal(h.count("run"),0);

// Cancel, account change, withdrawal and a new chat all drop the late answer.
for(const how of ["cancel","scope","save","forget"])for(const step of ["message","run"]){
  h=harness();await h.flow.check();h.replies=step==="message"?["hold"]:[responses.ready,"hold"];
  const waiting=h.flow.send("성동구 전시");await tick();assert.equal(await h.flow.send("또"),false);
  if(how==="scope")h.scope=false;else await h.flow[how](how==="save"?{chat:false}:undefined);
  h.held(step==="run"?responses.done_official:responses.answered);await waiting;await tick();
  assert(!h.phases.includes("done")&&!h.phases.includes("answered"),how+step);assert.equal(h.count("cancel"),how==="scope"?0:1);
}
// Nothing to cancel while idle; the cue comes once, after the wait.
h=harness({slowMs:30});await h.flow.check();assert.equal(h.flow.cancel(),false);h.replies=["hold",responses.answered];
const slow=h.flow.send("안녕");await tick(10);assert.equal(h.slow,0);await tick(40);assert(h.flow.slow());assert.equal(h.slow,1);
h.held(responses.answered);await slow;assert.equal(h.flow.cancel(),false);await h.flow.send("응");await tick(50);assert.equal(h.slow,1);

// Failures: the server's sentence, no resend, and login only for the login code.
for(const [reply,code,again,hellos] of [[responses.login,"login",false,1],[responses.account_unavailable,"account_unavailable",true,1],[responses.consent_required,"consent_required",false,2],
  [responses.already_used,"already_used",true,1],[responses.ai_minute,"ai_minute",true,1],[{code:"network"},"network",true,1],[change("answered",b=>{b.execution="saved";}),"protocol",true,1]]){
  h=harness();await h.flow.check();h.replies=[reply];await h.flow.send("안녕");await tick();
  assert.deepEqual([h.flow.phase(),h.flow.entry().code,h.flow.entry().again,h.count("hello"),h.count("message"),h.count("run")],["failed",code,again,hellos,1,0]);
  if(reply.body&&code!=="protocol")assert.equal(h.flow.entry().text,reply.body.text);
}
h=harness();await h.flow.check();h.replies=[responses.ready,responses.official_unavailable];await h.flow.send("성동구 전시");
assert.equal(h.flow.entry().text,responses.official_unavailable.body.text);assert.equal(h.flow.entry().stage,"searching");

// Places use the same states, run and proof as events; an unreadable list is a failure, not "none".
h=harness();await h.flow.check();h.replies=[responses.ready_places,responses.done_places_no_explanation,responses.confirm_places,responses.done_places_explained,responses.ready_places,responses.places_unavailable];
await h.flow.send("성동구 디저트 카페 찾아줘");assert.deepEqual(h.phases,["waiting","ready","searching","done"]);
assert.deepEqual(keys(h.calls.at(-1)[1]),wire("run_places"));assert.deepEqual(h.calls.at(-1)[1].action,placeAction);assert.equal(h.flow.entry().result.items.length,2);
await h.flow.send("카페 찾아볼까");assert.equal(h.count("run"),1);await h.flow.confirm();assert.equal(h.flow.entry().result.explanation,responses.done_places_explained.body.result.explanation.text);
await h.flow.send("성동구 디저트 카페 찾아줘");assert.equal(h.flow.phase(),"failed");assert.equal(h.flow.entry().text,responses.places_unavailable.body.text);assert.deepEqual([h.count("message"),h.count("run")],[3,3]);

// The real request function, against a fake fetch: fixed path, body as documented.
let sent=null;c.fetch=async(url,options)=>{sent={url,options};return {status:200,json:async()=>({})};};
for(const [name,{op,v,...fields}] of Object.entries(requests)){await assistantPost(op,fields);assert.equal(sent.url,"/v1/assistant");assert.deepEqual(JSON.parse(sent.options.body),requests[name]);}
assert.equal(sent.options.headers.Authorization,undefined);assert.equal(sent.options.credentials,"same-origin");
console.log("PASS /v1/assistant v1 examples, refusals, single state, consent, events and places; off in the build");
