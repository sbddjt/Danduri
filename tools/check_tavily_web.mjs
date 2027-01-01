import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const ctx=vm.createContext({URL,AbortController,fetch:()=>{throw Error("unexpected network");}});
vm.runInContext(readFileSync(new URL("../frontend/pocket/tavily-web.js",import.meta.url),"utf8"),ctx);
assert.equal(ctx.tavilyPublicQuery("마포구","cafe"),"서울 마포구 카페");
assert.equal(ctx.tavilyPublicQuery("내 주소","cafe"),"");
assert.equal(ctx.tavilyPublicQuery("마포구","비밀번호"),"");
assert.equal(ctx.tavilyPropose("offer_web_search"),true);
assert.equal(ctx.tavilyPropose("open_explore","카페 검색해줘"),false);
assert.equal(ctx.tavilyPublicQuery("성동구","exhibition"),"서울 성동구 전시");
assert.equal(ctx.tavilyPropose("none","카페 검색해줘"),false);
assert.equal(ctx.tavilyPropose("open_explore","내 주소 찾아줘"),false);
// Actual shared privacy input guard, with synthetic local policy callbacks.
ctx.discoverChoicePrivate=()=>false;ctx.discoverSensitiveConstraint=()=>false;
vm.runInContext(readFileSync(new URL("../frontend/pocket/workers-chat.js",import.meta.url),"utf8"),ctx);
const now=10000, criteria=ctx.tavilyPublicContext("성수 전시",null,now);
assert.equal(criteria.district,"성동구");assert.equal(criteria.category,"exhibition");assert.equal(criteria.expires,now+120000);
assert.equal(ctx.tavilyPublicContext("성수에서 볼 만한 전시 있어?",null,now).category,"exhibition");
assert.equal(ctx.tavilyPublicContext("응 보여줘",criteria,now+1).expires,criteria.expires);
for(const statement of ["성수 카페 분위기가 참 좋아","홍대 카페는 예쁘네","성수 카페 어때","성수 카페가 있어","성수 카페 자주 가고 있어","성수 전시 말고","성수동료 전시","성수 카페 전시","홍대 성수 전시","내 주소 성수 카페","오늘 뭐해","."]){
  assert.equal(ctx.tavilyPublicContext(statement,criteria,now+1),null,statement);
  assert.equal(ctx.tavilyPublicContext("응 보여줘",ctx.tavilyPublicContext(statement,null,now),now+1),null,statement);
}

for(const url of ["javascript:alert(1)","http://seoul.go.kr","https://127.0.0.1","https://localhost",
  "https://x.local","https://map.naver.com/x","https://kko.to/x","https://x@seoul.go.kr","https://x.com:4433",
  "https://x.com\\a","https://a.com/a\n"])assert.equal(ctx.tavilySafeSourceUrl(url),"",url);
const proof=()=>Math.floor(Date.now()/1000)+"."+"a".repeat(32)+"."+"b".repeat(64);
const inputs={district:"마포구",category:"cafe",consent:true,signal:new AbortController().signal};
const calls=[];
const post=async(path,init)=>{calls.push({path,init,body:JSON.parse(init.body)});
 return {ok:true,json:async()=>calls.at(-1).body.mode==="preview"?{query:"서울 마포구 카페",ticket:proof()}:
 {query:"서울 마포구 카페",status:"ok",sources:[{title:"합성 출처",url:"https://tour.seoul.go.kr/fixture",snippet:"공개 안내"}]}};};
assert.equal((await ctx.tavilyWebRequest({...inputs,mode:"preview",consent:false,post})).status,"invalid");
assert.equal(calls.length,0);
const preview=await ctx.tavilyWebRequest({...inputs,mode:"preview",post});
assert.equal(preview.status,"ok");assert.equal(calls.length,1);
assert.deepEqual(calls[0].body,{mode:"preview",district:"마포구",category:"cafe",consent:true,consentVersion:1});
assert.equal(calls[0].path,"/v1/tavily-search");assert.equal(calls[0].init.redirect,"error");
assert.equal((await ctx.tavilyWebRequest({...inputs,mode:"search",post})).status,"invalid");
const search=await ctx.tavilyWebRequest({...inputs,mode:"search",ticket:preview.ticket,post});
assert.equal(search.status,"ok");assert.equal(search.sources.length,1);assert.equal(calls.length,2);
const rejected=await ctx.tavilyWebRequest({...inputs,mode:"preview",post:async()=>({ok:false,status:404,json:()=>{throw Error("must not read error body");}})});
assert.equal(rejected.status,"disabled");
const bad=ctx.tavilyValidateResult({query:"서울 마포구 카페",status:"ok",sources:[{title:"<script>",url:"https://seoul.go.kr",snippet:""}]},"search","서울 마포구 카페");
assert.equal(bad,null);
let resolve;
const abort=new AbortController();
const late=ctx.tavilyWebRequest({...inputs,mode:"preview",signal:abort.signal,post:()=>new Promise(r=>{resolve=r;})});
abort.abort();resolve({ok:true,json:()=>({query:"서울 마포구 카페",ticket:proof()})});
assert.equal((await late).status,"cancelled");
console.log("PASS strict optional public search intent, safe source validation, explicit consent, preview and confirmed dispatch, stale cancellation.");
const day="2027-01-01",district="마포구",category="exhibition";
const source={title:"  합성   전시  ",url:"https://culture.seoul.go.kr/event/detail?id=123#info",snippet:"신뢰하지 않는 임의 문구"};
const event={id:"a".repeat(20),title:"합성 전시",venue:"합성 행사장",district,kind:"전시",start:day,end:"2027-01-03",
  lat:37.55,lng:126.92,detail_url:"https://culture.seoul.go.kr/event/detail?id=123",url:"https://culture.seoul.go.kr",price:"무료",image:"https://not-allowed.com/foo"};
const feed={status:"ok",source:"https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do",as_of:day,events:[event]};
const match=(s=source,f=feed,d=district,c=category,t=day)=>ctx.tavilyMatchOfficialEvent(s,f,d,c,t);
assert.equal(match().id,event.id);assert.equal(match().lat,event.lat);assert.equal(match().image,undefined);
assert.equal(match({...source,title:"different but same exact official event URL"}).id,event.id);
assert.equal(match({...source,title:"합성 전시 추천",url:"https://culture.seoul.go.kr"}),null);
assert.equal(match({...source,title:"합성",url:"https://culture.seoul.go.kr/event/detail?id=124"}),null);
assert.equal(match({...source,title:event.title,url:"https://culture.seoul.go.kr/event/detail?id=124"}),null,"same exact title with contradictory event ID never verifies");
assert.equal(match({...source,title:event.title,url:"https://culture.seoul.go.kr"}),null,"generic page never verifies");
assert.equal(match({...source,title:event.title,url:"https://culture.seoul.go.kr/event/detail?id=main"},{...feed,events:[{...event,detail_url:"https://culture.seoul.go.kr/event/detail?id=main"}]}),null);
assert.equal(match({...source,title:"전시회",url:"https://culture.seoul.go.kr/event/detail?id=124"},{...feed,events:[{...event,title:"전시회"}]}),null);
assert.equal(match(source,{...feed,events:[event,{...event,district:"종로구",id:"c".repeat(20)}]}),null,"shared URL is ambiguous across districts");
assert.equal(match(source,{...feed,events:[event,{...event,id:"b".repeat(20),lat:null}]}),null,"ambiguity must not be resolved by valid coordinates");
for(const f of [{...feed,stale:true},{...feed,as_of:"2026-12-31"},{...feed,status:"loading"},{...feed,source:"other"},
  ...[{lat:null},{lat:0},{end:"2026-12-31"},{start:"2027-02-30"},{district:"종로구"},{kind:"팝업"}].map(p=>({...feed,events:[{...event,...p}]}))])
  assert.equal(match(source,f),null);
assert.equal(match(source,feed,district,"cafe"),null);
const requests=[];
const args={source,district,category,today:day,signal:new AbortController().signal,post:async(path,init)=>{requests.push({path,init});return {ok:true,json:async()=>feed};}};
assert.equal((await ctx.tavilyLookupOfficialEvent(args)).id,event.id);
assert.equal(requests[0].path,"/v1/events?seoul_only=true");assert.equal(requests[0].init.method,"GET");assert.equal(requests[0].init.body,undefined);
const stale=new AbortController();stale.abort();
assert.equal(await ctx.tavilyLookupOfficialEvent({...args,signal:stale.signal}),null);assert.equal(requests.length,1);
console.log("PASS explicit canonical event lookup, unique exact event-specific URL, coordinate/date/category and ambiguity guards, link-only fallback, no snippet or query sent.");
// Actual official-only detail path must keep the canonical feed coordinates, skip
// catalog/OSM substitution, and require a current explicit date action.
const discovery=readFileSync(new URL("../frontend/pocket/discovery.js",import.meta.url),"utf8");
const detail=discovery.slice(discovery.indexOf("function eventVenueForPlan("),discovery.indexOf("\n}",discovery.indexOf("async function openEvent("))+2);
let valid=true,picked=null,transient=null,detailHtml="",searched=0,sheet="";
const detailNodes=new Map(),detailNode=id=>{
 if(!detailNodes.has(id))detailNodes.set(id,{isConnected:true,innerHTML:""});
 return detailNodes.get(id);
};
const detailCtx=vm.createContext({n:{},f:{pins:[]},F:{},B:{mapo:{name:district}},fe:()=>day,eventsSource:feed.source,
 coupleState:{signed:true,space:{people:[{},{}]}},eventsData:null,E:(_title,html,key)=>{sheet=key;detailHtml=html;detailCtx.n.dialogKey=key;},
 h:String,O:String,T:(url,label)=>label+" "+url,k:detailNode,wireEventImages(){},ta:p=>{transient=p;},
 ke:()=>{searched++;throw Error("forbidden catalog lookup");},pickPlanForPlace:(p,e,guard)=>{picked={p,e,guard};}});
vm.runInContext(detail,detailCtx);
const canonical=match();
await detailCtx.openEvent(canonical.id,{verified:canonical,valid:()=>valid});
assert.equal(searched,0);assert.equal(picked,null);assert.equal(transient.lat,canonical.lat);assert.equal(transient.lng,canonical.lng);
assert.match(detailHtml,/합성 행사장/);assert.doesNotMatch(detailHtml,/event-poster|관심 행사 저장/);
assert.match(detailNode("#event-nearby").innerHTML,/37\.55,126\.92/);
detailNode("#event-plan").onclick();assert.equal(picked.p.id,"pin-event-"+event.id);assert.equal(picked.e.start,day);assert(picked.guard());
valid=false;picked=null;detailNode("#event-plan").onclick();assert.equal(picked,null);
console.log("PASS actual official detail, canonical coordinates, no silent OSM substitution and explicit scoped date handoff.");
// Deferred picker actions must be connected/current and never invent dates.
const saved=readFileSync(new URL("../frontend/pocket/saved-places.js",import.meta.url),"utf8");
const picker=saved.slice(saved.indexOf("function pickPlanForPlace("),saved.indexOf("\n}",saved.indexOf("function pickPlanForPlace("))+2);
let edits=[],pickerCurrent=true,planChoices=[{id:"a",body:{title:"기간 안",date:day,stops:[]}},{id:"b",body:{title:"기간 밖",date:"2027-01-04",stops:[]}}];
const chooseButton={dataset:{addPlan:"a"},isConnected:true},newButton={isConnected:true};
const pickerCtx=vm.createContext({n:{dialogKey:"event"},coupleState:{signed:true},pairReady:()=>true,seoulDay:()=>day,
 plansByDate:()=>planChoices,dateStopPayload:p=>p,he:p=>p.name,h:String,O:String,
 E:(_title,html,key)=>{pickerCtx.n.dialogKey=key;assert.match(html,/기간 안/);assert.doesNotMatch(html,/기간 밖/);},
 we:{querySelectorAll:()=>[chooseButton]},k:()=>newButton,editCouplePlan:(item,opts)=>edits.push({item,opts})});
vm.runInContext(picker,pickerCtx);
pickerCtx.pickPlanForPlace(transient,canonical,()=>pickerCurrent);
assert.equal(edits.length,0);
chooseButton.onclick();assert.equal(edits.length,1);assert.equal(edits[0].item.id,"a");
chooseButton.isConnected=false;chooseButton.onclick();assert.equal(edits.length,1);
pickerCurrent=false;newButton.onclick();assert.equal(edits.length,1);
pickerCurrent=true;pickerCtx.n.dialogKey="different";newButton.onclick();assert.equal(edits.length,1);
planChoices=[];pickerCtx.pickPlanForPlace(transient,{...canonical,start:"2027-01-02"},()=>pickerCurrent);
assert.equal(edits.at(-1).opts.date,"2027-01-02");
console.log("PASS deferred connected picker, scoped cancellation and date-limited candidate choices.");
const alternative={...event,id:"b".repeat(20),title:"독립 공식 전시",detail_url:"https://culture.seoul.go.kr/event/detail?id=456"};
const candidates=(rows)=>ctx.tavilyIndependentOfficialEvents({...feed,events:rows},district,category,day);
assert.equal(candidates([]).length,0);
assert.equal(candidates([alternative]).length,1);
assert.equal(candidates([event,alternative,{...event,id:"c".repeat(20),lat:0}]).length,2);
assert.equal(candidates([event,event]).length,0,"duplicate canonical ID is ambiguous");
assert.equal(candidates([event,alternative,{...event,id:"c".repeat(20)},{...event,id:"d".repeat(20)}]).length,3);
assert.equal(ctx.tavilyIndependentOfficialEvents({...feed,stale:true},district,category,day).length,0);
const generic={...source,url:"https://culture.seoul.go.kr/"};
const priorReads=requests.length;
const result=await ctx.tavilyLookupOfficialEvent({...args,source:generic,includeCandidates:true});
assert.equal(result.match,null);assert.equal(result.candidates.length,1);assert.equal(requests.length,priorReads+1);
const exact=await ctx.tavilyLookupOfficialEvent({...args,includeCandidates:true});
assert.equal(exact.match.id,event.id);assert.equal(exact.candidates.length,0);assert.equal(requests.length,priorReads+2);
console.log("PASS independent canonical candidates: 0/1/3 caps, corrupt/duplicate/stale rejection, one lookup, exact path unchanged.");
const ambiguous=await ctx.tavilyLookupOfficialEvent({...args,includeCandidates:true,post:async()=>({ok:true,json:async()=>({...feed,events:[event,{...alternative,detail_url:event.detail_url}]})})});
assert.equal(ambiguous.match,null);
{
  const reads=[];
  const multi=await ctx.tavilyOfficialResults({...args,sources:[source,source,generic],post:async(path,init)=>{
    reads.push(path);
    assert.equal(init.method,"GET");assert.equal(init.body,undefined);
    assert(!JSON.stringify(init).includes(source.title));
    return {ok:true,json:async()=>({...feed,events:[alternative,event]})};
  }});
  assert.deepEqual(reads,["/v1/events?seoul_only=true"]);
  assert.equal(multi.matched.length,1);assert.equal(multi.matched[0].id,event.id);
  assert.equal(multi.candidates.length,1);assert.equal(multi.candidates[0].id,alternative.id);
  const noSource=await ctx.tavilyOfficialResults({...args,sources:[]});
  assert.equal(noSource.matched.length,0);assert.equal(noSource.candidates[0].id,event.id);
  const duplicate=await ctx.tavilyOfficialResults({...args,sources:[source],post:async()=>({
    ok:true,json:async()=>({...feed,events:[event,{...alternative,id:event.id}]})})});
  assert.equal(duplicate.matched.length+duplicate.candidates.length,0);
  const aborted=new AbortController();
  const cancelled=await ctx.tavilyOfficialResults({...args,signal:aborted.signal,sources:[source],
    post:async()=>({ok:true,json:async()=>{aborted.abort();return feed;}})});
  assert.equal(cancelled,null);
  console.log("PASS single official request, no web content transmitted, unique IDs, independent-only results and abort");
}
assert.equal(ambiguous.candidates.length,2,"shared URL remains two independent canonical candidates, not one asserted match");


// Review preference is bounded and cannot claim verified counts or rankings.
assert.equal(ctx.tavilyPublicQuery("마포구","cafe","reviews"),"서울 마포구 카페 방문자 후기 추천");
assert.equal(ctx.tavilyPublicQuery("마포구","cafe","none"),"서울 마포구 카페");
for(const preference of ["reviews private","",null,true,["reviews"]])
  assert.equal(ctx.tavilyPublicQuery("마포구","cafe",preference),"");
const reviewCalls=[],reviewQuery="서울 마포구 카페 방문자 후기 추천";
const reviewPost=async(path,init)=>{
  reviewCalls.push({path,body:JSON.parse(init.body)});
  return {ok:true,json:async()=>reviewCalls.at(-1).body.mode==="preview"?{query:reviewQuery,ticket:proof()}:
    {query:reviewQuery,status:"ok",sources:[{title:"합성 후기 출처",url:"https://tour.seoul.go.kr/fixture",snippet:"웹 언급"}]}};
};
assert.equal((await ctx.tavilyWebRequest({...inputs,mode:"preview",preference:"reviews private",post:reviewPost})).status,"invalid");
assert.equal(reviewCalls.length,0);
const reviewPreview=await ctx.tavilyWebRequest({...inputs,mode:"preview",preference:"reviews",post:reviewPost});
assert.equal(reviewPreview.status,"ok");
assert.deepEqual(reviewCalls[0].body,{mode:"preview",district:"마포구",category:"cafe",consent:true,consentVersion:1,preference:"reviews"});
const reviewSearch=await ctx.tavilyWebRequest({...inputs,mode:"search",preference:"reviews",ticket:reviewPreview.ticket,post:reviewPost});
assert.equal(reviewSearch.status,"ok");assert.equal(reviewCalls.length,2);
assert.deepEqual(reviewCalls[1].body,{...reviewCalls[0].body,mode:"search",ticket:reviewPreview.ticket});
assert.equal((await ctx.tavilyWebRequest({...inputs,mode:"preview",preference:"reviews",post})).status,"unavailable",
  "default query response cannot be accepted for review preview");
console.log("PASS bounded review preference, exact preview binding, default compatibility and no arbitrary query.");
