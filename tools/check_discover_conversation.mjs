// Real bundled OSM records, local ranking and explicit draft handoff; no external requests.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {webcrypto} from "node:crypto";
const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const rows=JSON.parse(readFileSync(new URL("../shared/together/search/index.json",import.meta.url),"utf8"));
const nodes=new Map(),node=sel=>{
  if(!nodes.has(sel))nodes.set(sel,{value:"",innerHTML:"",isConnected:true,dataset:{},focus(){},querySelector:s=>node(s),querySelectorAll:()=>[]});
  return nodes.get(sel);
};
let submitted=[],drafts=[],scope=1,route="",root="",opened=0,stopped=0,mapPoints=[],mapOptions,mapSelections=[],storedDraft=null;
const c=vm.createContext({
  crypto:webcrypto,n:{tab:"assistant"},dateReturn:null,beginDateHistory(){},finishDateHistory(){},Ue:{querySelectorAll:()=>[]},k:node,window:{},F:{open:false,close(){this.open=false;}},
  venueSearchContext:()=>scope,dateDraftKey:()=>String(scope),setTimeout,clearTimeout,AbortController,personalPage:(_t,html)=>{root=html;},personalRow:()=>"",
  pairReady:()=>true,storedDateDraft:()=>storedDraft,openExplorerDraft:()=>{c.H("plans");},courseBasket:new Map(),
  createSearchCourse(){},h:value=>String(value).replaceAll("<","&lt;").replaceAll(">","&gt;"),O:String,
  S:()=>"",u:()=>"",fe:()=>"2027-01-01",seoulDay:()=>"2027-01-01",_:s=>s,hasPoint:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng),
  transientDatePlace:p=>p.source==="KAKAO",courseRecommendationCards:places=>places.map(p=>'<li>'+p.id+'</li>').join(""),
  gt:(_m,q)=>submitted.push(q),H:t=>{if(t!==c.n.tab)c.n.stopDiscoverView?.();route=t;c.n.tab=t;},resetExplorer(){},E:()=>{opened++;c.F.open=true;c.n.dialogKey="discoverCourseMap";},
  appendToDate:(places,minutes,_review,_stay,initial)=>drafts.push({ids:places.map(p=>p.id),minutes:places.map(minutes),initial}),
  N(){},dateAddressLabel:()=>"주소",publicResultMap:(_t,_s,points,_initial,_valid,_fallback,options)=>{mapPoints=points.map(p=>p.id);mapOptions=options;const stop=()=>{stopped++;};stop.select=index=>mapSelections.push(index);return stop;},drawPlacesMap(){},ROWS:rows,
});
const core=read("legacy-core");
vm.runInContext(core.slice(0,core.indexOf("var Ua =")),c);
vm.runInContext("ot=ROWS.map(Ss)",c);
vm.runInContext(read("discover-preferences"),c);
vm.runInContext(read("tavily-web")+read("assistant-results")+read("discovery"),c);
const candidates=c.discoverPublicCandidates("hongdae");
assert(candidates.length>10&&candidates.every(p=>/^osm-[nwr]\d+$/.test(p.id)));
assert(c.discoverOrdinaryPlace("탕화쿵푸 구산역점"));
const demo=c.discoverCourseOptions("토요일에 연남동에서 5만원으로 실내 데이트하고 싶어");
assert.equal(demo.date,"2027-01-02");assert.equal(demo.cost,50000);assert.equal(demo.area,"hongdae");
const demoCourse=vm.runInContext('Sa(discoverPublicCandidates("hongdae"),"hongdae","",[],"실내 데이트",3,{date:"2027-01-02",cost:50000})',c);
assert(c.discoverCourseAllowed(demo,demoCourse.list));
assert(c.discoverRecommendationIntent("연남동에서 데이트하고 싶어"));
assert(!c.discoverOrdinaryPlace("우리 집 주소는 123456789"));
c.discoveryPage();
assert.match(root,/우리, 이번엔 어디 갈까/);assert.doesNotMatch(root,/공개 장소 후보로 추천해요|discover-chat-disclaimer/);assert.match(root,/<\/form><p class="discover-chat-warning">AI 답변은 검증이 필요해요\.<\/p>/);assert.equal((root.match(/class="discover-chat-warning"/g)||[]).length,1);assert.match(root,/<button type="submit" aria-label="보내기"><svg[^>]+aria-hidden="true"[^>]+focusable="false"/);assert.match(root,/<button type="submit" aria-label="보내기"><svg[^>]+fill="currentColor"><path d="M21\.5 2\.5[^>]+\/><\/svg><\/button>/);
assert.match(root,/class="discover-heart idle" role="img" aria-label="단둘이 하트 캐릭터"/);
assert.equal((root.match(/class="discover-heart idle"/g)||[]).length,1);
const avatar=node("#discover-companion");
assert.match(c.discoverHeart("thinking"),/discover-heart thinking/);
assert.match(c.discoverHeart("answer"),/discover-heart answer/);
assert.doesNotMatch(c.discoverHeart("rest"),/discover-heart-spark/);
assert.match(c.discoverHeart("idle"),/src="\.\/danduri-heart-body.webp"/);
assert.match(c.discoverHeart("idle"),/discover-heart-fallback/);
assert.match(c.discoverHeart("answer"),/discover-heart-face/);
assert.match(c.discoverHeart("idle",true,true),/discover-heart-gaze/);
for(const expression of ["idle","think","answer","rest"])assert.match(c.discoverHeart("idle",true,true),new RegExp("discover-heart-mouth-"+expression));
assert.match(c.discoverHeart("idle"),/discover-heart-mouth-idle/);assert.match(c.discoverHeart("answer"),/discover-heart-mouth-answer/);
let readyCount=0,onLoad=null;
const photo={complete:true,naturalWidth:0,addEventListener:(_event,handler)=>{onLoad=handler;}};
const media={querySelector:()=>photo,classList:{add:s=>{assert.equal(s,"ready");readyCount++;}}};
c.bindDiscoverHeartAssets({querySelectorAll:()=>[media]});assert.equal(readyCount,0,"decode failure leaves fallback");
photo.naturalWidth=384;onLoad();assert.equal(readyCount,1,"successful decode activates real asset");
const asset=readFileSync(new URL("../shared/together/danduri-heart-body.webp",import.meta.url));
assert.equal(asset.subarray(0,4).toString(),"RIFF");assert.equal(asset.subarray(8,12).toString(),"WEBP");assert(asset.length<30000);
const css=readFileSync(new URL("../shared/together/pocket.css",import.meta.url),"utf8");
assert.equal((css.match(/transition:\s*none\s*!important/g)||[]).length>=2,true,"both reduced-motion global rules disable transitions rather than creating phantom all-property transitions");
assert.doesNotMatch(css,/transition-duration:\s*\.01ms/);
assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.discover-heart[^}]+animation:none!important/);
assert.match(css,/grid-template-columns:38px minmax\(0,1fr\)/);
assert.match(css,/discover-heart-float 3s ease-in-out infinite/);
assert.match(css,/discover-scroll\{flex:1 1 0;min-height:0;min-width:0;overflow:auto/);
assert.doesNotMatch(root,/discover-import-list|data-discover-add|data-place-filter|discover-shortcuts|data-find|data-act="saved"|discover-action-card/);
assert.equal(drafts.length,0);
const send=async text=>{node("#discover-query").value=text;await node("#discover-search-form").onsubmit({preventDefault(){}});};
await send("탕화쿵푸 구산역점");assert.deepEqual(submitted,["탕화쿵푸 구산역점"]);
for(const privateQuery of ["우리 집 주소는 123456789","홍길동 생년월일 950101","홍길동 주민등록번호 앞자리 950101","홍길동 950101","김철수 회사 주소"])
  await send(privateQuery);
assert.equal(submitted.length,1);
await send("오롯");assert.equal(submitted.length,1);assert.match(node("#discover-conversation").innerHTML,/기기 안내/);
await send("장소 검색 오롯");assert.equal(submitted.at(-1),"오롯");
await send("토요일에 연남동에서 5만원으로 실내 데이트하고 싶어");
assert.match(node("#discover-conversation").innerHTML,/2027-01-02/);assert.match(node("#discover-conversation").innerHTML,/50,000원/);
assert.match(node("#discover-conversation").innerHTML,/코스 지도 보기/);assert.equal(avatar.dataset.state,"answer");assert.equal((node("#discover-conversation").innerHTML.match(/id="discover-reply-slot"/g)||[]).length,1);assert.equal(node(".discover-chat").dataset.active,"true");assert.doesNotMatch(node("#discover-conversation").innerHTML,/discover-heart thinking/);assert.equal(drafts.length,0);
await send("예산을 줄여줘");assert.match(node("#discover-conversation").innerHTML,/숫자로 알려/);
await send("오후 3시 출발");assert.match(node("#discover-conversation").innerHTML,/15:00/);
await send("영화를 포함해서 연남동 데이트 코스 추천");assert.match(node("#discover-conversation").innerHTML,/상영·공연·행사 정보/);
await send("주말에 성수 데이트 코스 추천");assert.match(node("#discover-conversation").innerHTML,/2027-01-02/);
await send("5만원으로 데이트 코스 추천");assert.match(node("#discover-conversation").innerHTML,/2027-01-02/);
await send("홍대 데이트 코스 2곳 추천");
const latestCourse=()=>node("#discover-conversation").innerHTML.split('data-course-turn=').at(-1);
const ids=()=>[...latestCourse().matchAll(/<li>(osm-[nwr]\d+)<\/li>/g)].map(m=>m[1]);
const initial=ids();assert.equal(initial.length,2,node("#discover-conversation").innerHTML);assert.equal(drafts.length,0);
await send("2번만 바꿔줘");const swapped=ids();assert.equal(initial[0],swapped[0]);assert.notEqual(initial[1],swapped[1]);
await send("9번만 바꿔줘");assert.deepEqual(ids(),swapped);
await send("홍대 1분 이내 데이트 코스 추천");assert.deepEqual(ids(),swapped);assert.match(node("#discover-conversation").innerHTML,/이전 추천/);
assert.equal(drafts.length,0);
const listButtons=[0,1].map(i=>({dataset:{mapStop:String(i)},attrs:{},setAttribute(k,v){this.attrs[k]=v;}}));
node("#discover-route-map").parentElement={querySelectorAll:()=>listButtons};node("#discover-route-fallback").hidden=true;
node("#discover-course-map").onclick();assert.equal(opened,1);assert.deepEqual([...mapPoints],swapped);
assert.equal(mapOptions.course,true);mapOptions.onPick(1);assert.equal(listButtons[1].attrs["aria-pressed"],"true");assert.equal(listButtons[0].attrs["aria-pressed"],"false");assert.equal(mapSelections.at(-1),1);
listButtons[0].onclick();assert.equal(mapSelections.at(-1),0);assert.equal(listButtons[0].attrs["aria-pressed"],"true");assert.equal(drafts.length,0);
c.n.closeDiscoverCourseMap();assert.equal(stopped,1);assert.equal(c.F.open,false);
const dialogBefore=node("#discover-conversation").innerHTML;
await send("지도 보여줘");assert.equal(opened,2);assert.deepEqual([...mapPoints],swapped);assert.equal(c.n.tab,"assistant");
c.n.closeDiscoverCourseMap();assert.equal(stopped,2);assert.equal(node("#discover-conversation").innerHTML,dialogBefore);assert.equal(drafts.length,0);
node("#discover-course-apply").onclick();assert.equal(drafts.length,1);assert.deepEqual([...drafts[0].ids],swapped);
scope++;node("#discover-course-apply").onclick();assert.equal(drafts.length,1,"stale account cannot apply");
c.discoveryPage();node("#discover-new-chat").onclick();assert.equal(node("#discover-conversation").innerHTML,"");assert.equal(drafts.length,1);
vm.runInContext("ot=[]",c);
let complete; c.ke=()=>new Promise(resolve=>{complete=resolve;});
const inFlight=send("홍대 데이트 코스 2곳 추천");
assert.match(node("#discover-conversation").innerHTML,/장소를 확인/);assert.equal(avatar.dataset.state,"thinking");assert.equal((node("#discover-conversation").innerHTML.match(/id="discover-reply-slot"/g)||[]).length,1);assert.doesNotMatch(node("#discover-conversation").innerHTML,/discover-heart answer/);
node("#discover-new-chat").onclick();
vm.runInContext("ot=ROWS.map(Ss)",c);complete();
await inFlight;assert.equal(node("#discover-conversation").innerHTML,"","reset wins over delayed catalog reply");assert.equal(avatar.dataset.state,"idle");assert.equal(node(".discover-chat").dataset.active,"false");
for(const [message,dest] of [["지도 보여줘","explore"],["장소 찾기","explore"],["영화 보여줘","movies"],["공연·행사 보여줘","events"],["저장한 장소 보여줘","saved"]]){
  c.n.tab="assistant";c.discoveryPage();await send(message);assert.equal(route,dest);assert.equal(drafts.length,1);
}
// Optional provider path, with no actual external or account access. The
// synthetic transport observes every field and never contacts Gemini.
c.window.DanduriWeb=true;c.window.location={protocol:"https:"};c.n.tab="assistant";scope++;
let calls=[],behavior="valid";
const testTicket="1234567890."+"a".repeat(64);
c.datePost=async payload=>{
  calls.push(JSON.parse(JSON.stringify(payload)));
  if(payload.capability){
    if(behavior==="404")throw Error("disabled");
    if(behavior==="stale"){scope++;return {ticket:testTicket};}
    return {ticket:testTicket};
  }
  if(behavior==="429")return {quotaReached:true};
  if(behavior==="invalid")return {index:99,reason:"short_route"};
  if(behavior==="extra")return {index:0,reason:"varied_stops",reply:"untrusted"};
  const lengths=payload.courses.map(rows=>c.discoverProviderMetres(rows.map(id=>c.ga(id))));
  return {index:lengths.indexOf(Math.min(...lengths)),reason:"short_route"};
};
c.discoveryPage();assert.equal(calls.length,0);
await send("탕화쿵푸 구산역점");assert.equal(calls.length,0);
await send("5만원으로 데이트 코스 추천");assert.equal(calls.length,0);
await send("토요일에 연남동에서 5만원으로 실내 데이트하고 싶어");assert.equal(calls.length,2);
assert.match(node("#discover-conversation").innerHTML,/Gemini가 검증된 공개 후보/);assert.doesNotMatch(node("#discover-conversation").innerHTML,/AI 아이디어 · 사실 확인 필요|workers-reply-label/);
assert.deepEqual(calls[0],{capability:true});
assert.deepEqual(Object.keys(calls[1]).sort(),["courses","intent","kind","ticket"]);
assert.equal(calls[1].kind,"choose_course");assert.equal(calls[1].intent,"indoors");
const providerCourses=calls[1].courses;
assert(providerCourses.length>=2&&providerCourses.length<=3);
assert.equal(new Set(providerCourses.map(x=>x.join("|"))).size,providerCourses.length);
assert(providerCourses.every(x=>x.length>=2&&x.length<=4&&x.every(id=>/^osm-[nwr]\d+$/.test(id))));
assert(providerCourses.every(ids=>{const rows=ids.map(id=>c.ga(id));return c.discoverCourseAllowed(demo,rows)&&c.Ke(rows)<=5000;}));
assert.equal(drafts.length,1);
await send("홍길동 주민등록번호 950101 홍대 데이트 코스 추천");assert.equal(calls.length,2);
// Missing region retains only a boolean new-course intent across a same-seat redraw.
// The eventual user-confirmed area triggers one capability + one ID-only request.
scope++;c.discoveryPage();calls=[];behavior="valid";
await send("눈 오니까 실내 데이트 코스 2곳 추천");assert.equal(calls.length,0);assert.equal(vm.runInContext("discoverSession.waiting.explicitCourse",c),true);
c.H("discover");c.n.tab="assistant";c.discoveryPage();assert.equal(vm.runInContext("discoverSession.waiting.explicitCourse",c),true);
await send("홍대");assert.equal(calls.length,2);assert.match(latestCourse(),/실내 우선/);assert.match(node("#discover-conversation").innerHTML,/Gemini가/);
assert.deepEqual(Object.keys(calls[1]).sort(),["courses","intent","kind","ticket"]);
assert.equal(new Set(calls[1].courses.map(course=>JSON.stringify([course.map(id=>c.ga(id).group),Math.floor(c.discoverProviderMetres(course.map(id=>c.ga(id)))/500)]))).size,calls[1].courses.length);
const chosenIds=ids(),writesBeforeChoice=drafts.length;assert(calls[1].courses.some(course=>JSON.stringify(course)===JSON.stringify(chosenIds)));
node("#discover-course-map").onclick();assert.deepEqual([...mapPoints],chosenIds);c.n.closeDiscoverCourseMap();assert.equal(drafts.length,writesBeforeChoice);
await send("2번만 바꿔줘");assert.equal(calls.length,2);assert.equal(ids()[0],chosenIds[0]);assert.equal(drafts.length,writesBeforeChoice);
assert.equal(vm.runInContext("discoverSession.waiting",c),null);
// Private interruption does not forward raw data or silently re-authorize an old pending course.
scope++;c.discoveryPage();calls=[];await send("실내 데이트 코스 2곳 추천");await send("우리 집 주소는 123456789");await send("홍대");assert.equal(calls.length,0);assert.match(node("#discover-conversation").innerHTML,/기기에서/);
// Cancellation/new seat cannot use a late ticket or retry automatically on return.
scope++;c.discoveryPage();calls=[];await send("실내 데이트 코스 2곳 추천");let delayedChoice;const normalPost=c.datePost;
c.datePost=(payload,signal)=>{calls.push(payload);delayedChoice={signal};return new Promise(()=>{});};
const cancelledChoice=send("홍대");assert.equal(calls.length,1);assert(delayedChoice&&!delayedChoice.signal.aborted);
c.H("discover");await cancelledChoice;assert(delayedChoice.signal.aborted);c.n.tab="assistant";c.discoveryPage();assert.equal(vm.runInContext("discoverSession.waiting.explicitCourse",c),false);
c.datePost=normalPost;await send("홍대");assert.equal(calls.length,1);assert.match(node("#discover-conversation").innerHTML,/기기에서/);
// Direct native and unpaired requests always stay local.
for(const native of [true,false]){scope++;c.window.DanduriNative=native;c.pairReady=()=>native;c.discoveryPage();calls=[];await send("실내 데이트 코스 2곳 추천");await send("홍대");assert.equal(calls.length,0);assert.match(node("#discover-conversation").innerHTML,/기기에서/);}
c.window.DanduriNative=false;c.pairReady=()=>true;
for(const mode of ["404","invalid","extra","429"]){
  behavior=mode;calls=[];scope++;c.discoveryPage();
  await send("홍대 데이트 코스 2곳 추천");
  assert.equal(calls.length,mode==="404"?1:2);
  assert.match(node("#discover-conversation").innerHTML,/기기에서/);
  assert.doesNotMatch(node("#discover-conversation").innerHTML,/Gemini가|workers-reply-label/);
  if(mode==="429"){await send("홍대 데이트 코스 2곳 추천");assert.equal(calls.length,2,"no retry after quota");}
}
behavior="stale";calls=[];scope++;c.discoveryPage();
await send("홍대 데이트 코스 2곳 추천");assert.equal(calls.length,1,"scope change after capability prevents actual provider call");
scope++;c.discoveryPage();let finishCapability;calls=[];
c.datePost=payload=>{calls.push(payload);return new Promise(resolve=>{finishCapability=resolve;});};
const providerPending=send("홍대 데이트 코스 2곳 추천");
assert.equal(calls.length,1);node("#discover-new-chat").onclick();finishCapability({ticket:testTicket});await providerPending;
assert.equal(calls.length,1);assert.equal(node("#discover-conversation").innerHTML,"","reset aborts late provider capability");
const vmCourses=vm.runInContext('discoverCourseAlternatives(discoverCourseOptions("홍대 데이트 코스 2곳 추천"),Sa(discoverPublicCandidates("hongdae"),"hongdae","",[],"홍대 데이트 코스 2곳 추천",2,{}).list,discoverPublicCandidates("hongdae"))',c);
let timeoutCalls=0,timeoutSignal;const controller=new AbortController();
const fallback=await c.discoverProviderChoose(vmCourses,"none",{signal:controller.signal,current:()=>true,quotaScope:"timeout-fixture",timeoutMs:10,post:(_payload,signal)=>{timeoutCalls++;timeoutSignal=signal;return new Promise(()=>{});}});
controller.abort();assert.equal(fallback,null);assert.equal(timeoutCalls,1);assert(timeoutSignal.aborted);
let blockedCalls=0;const invalidResult=await c.discoverProviderChoose([[{id:"kakao-1"}],vmCourses[0]],"none",{signal:new AbortController().signal,current:()=>true,quotaScope:"invalid-fixture",post:()=>{blockedCalls++;}});
assert.equal(invalidResult,null);assert.equal(blockedCalls,0);
let slowAnswerSignal,slowAnswerCalls=0;
const slowAnswer=await c.discoverProviderChoose(vmCourses,"none",{signal:new AbortController().signal,current:()=>true,quotaScope:"slow-answer",timeoutMs:10,post:(payload,signal)=>{slowAnswerCalls++;if(payload.capability)return Promise.resolve({ticket:testTicket});slowAnswerSignal=signal;return new Promise(()=>{});}});
assert.equal(slowAnswer,null);assert.equal(slowAnswerCalls,2);assert(slowAnswerSignal.aborted);
const identicalFeatures=vm.runInContext(`(()=>{const options=discoverCourseOptions("홍대 데이트 코스 2곳 추천"),candidates=discoverPublicCandidates("hongdae"),first=discoverRankedCourse(options,candidates).list;const other=candidates.map(p=>[first[0],p]).find(rows=>discoverProviderCourse(rows)&&discoverProviderKey(rows)!==discoverProviderKey(first)&&discoverProviderFeature(rows)===discoverProviderFeature(first)&&discoverCourseAllowed(options,rows));return [first,other];})()`,c);
assert(identicalFeatures[1],"real catalog includes indistinguishable coarse alternatives");
const pointless=await c.discoverProviderChoose(identicalFeatures,"none",{signal:new AbortController().signal,current:()=>true,quotaScope:"identical-fixture",post:()=>{blockedCalls++;}});
assert.equal(pointless,null);assert.equal(blockedCalls,0);

// Multi-turn continuity with actual bundled places. No real provider.
// Each accepted follow-up edits just the requested structured fields.
c.window.DanduriWeb=false;c.n.tab="assistant";scope++;c.discoveryPage();
const draftCount=drafts.length;
const conditions=()=>latestCourse().match(/<p class="meta discover-course-conditions">([^<]+)<\/p>/)?.[1]||"";
const accepted=()=>({conditions:conditions(),ids:ids()});
const assertLimits=(minutes=120)=>{
  assert(conditions().includes("전체 "+minutes+"분 이내"));
  assert.match(conditions(),/50,000원/);
};
await send("토요일에 연남동에서 5만원으로 2시간 데이트 코스 2곳 추천");
assert.match(conditions(),/hongdae · 2027-01-02 · 2곳/);assertLimits();
const first=accepted();
await send("성수로 바꿔줘");
assert.match(conditions(),/seongsu · 2027-01-02 · 2곳/);assertLimits();assert.notDeepEqual(ids(),first.ids);
const seongsu=accepted();
await send("일요일로 바꿔줘");
assert.match(conditions(),/seongsu · 2027-01-03 · 2곳/);assertLimits();assert.deepEqual(ids(),seongsu.ids,"date-only edit keeps valid places");
const twoPlaces=accepted();
await send("3곳으로 해줘");
assert.deepEqual(accepted(),twoPlaces,"infeasible 3-stop/2h request must keep old accepted plan");
assert.match(node("#discover-conversation").innerHTML,/이전 추천/);
await send("3시간 이내로 3곳 해줘");
assert.match(conditions(),/seongsu · 2027-01-03 · 3곳/);assertLimits(180);assert.equal(ids().length,3);
await send("실내 위주로");
assert.match(conditions(),/실내 우선/);assert.match(conditions(),/seongsu · 2027-01-03 · 3곳/);assertLimits(180);
assert(ids().every(id=>c.ga(id).group!=="walk"));
const indoor=accepted();
await send("산책은 빼줘");
assert.deepEqual(accepted(),indoor,"already excluded walk preserves all choices");
const original=accepted();
await send("토요일이나 일요일로 바꿔줘");assert.deepEqual(accepted(),original);
for(const ambiguous of ["예산 5만원에서 3만원으로 바꿔줘","2시간에서 3시간으로 늘려줘","3곳에서 2곳으로","오후 2시에서 오후 4시로","5만원이나 3만원으로"]){
  await send(ambiguous);assert.deepEqual(accepted(),original);assert.match(node("#discover-conversation").innerHTML,/조건을 하나로/);
}
assert.equal(c.discoverCourseOptions("실내 빼줘",{indoors:true,excluded:["walk"]}).indoors,false);
const banned=c.discoverCourseOptions("홍대 데이트 코스 추천 산책은 빼줘");
const indoorsLater=c.discoverCourseOptions("실내 위주로",banned);
const cleared=c.discoverCourseOptions("실내 빼줘",indoorsLater);
assert(!cleared.indoors&&cleared.excluded.includes("walk"),"separate explicit walk ban survives indoor removal");
const duplicates=[c.ga("osm-n13946954593"),c.ga("osm-n3949311381")];
assert(duplicates.every(Boolean));assert(!c.discoverCourseAllowed(c.discoverCourseOptions("홍대 데이트 코스 2곳 추천"),duplicates),"same physical venue cannot fill two stops");
await send("조용한 곳으로 바꿔줘");assert.deepEqual(accepted(),original);
await send("1분 이내로 해줘");assert.deepEqual(accepted(),original);assert.match(node("#discover-conversation").innerHTML,/이전 추천/);
await send("주말로 바꿔줘");assert.deepEqual(accepted(),original);assert.match(node("#discover-conversation").innerHTML,/방문할 요일/);
await send("토요일");assert.match(conditions(),/seongsu · 2027-01-02 · 3곳/);assertLimits(180);
await send("오후 3시 출발");assert.match(conditions(),/15:00/);assertLimits(180);
const previous=accepted();
await send("2번만 바꿔줘");assert.equal(ids()[0],previous.ids[0]);assert.equal(ids()[2],previous.ids[2]);assert.notEqual(ids()[1],previous.ids[1]);
const stable=accepted();
await send("탕화쿵푸 구산역점");assert.equal(submitted.at(-1),"탕화쿵푸 구산역점");assert.deepEqual(accepted(),stable);
for(const name of ["청담 오후","티앙팡 오후의 홍차","난이네실내포차","오후의 사진관"]){
  assert(c.discoverOrdinaryPlace(name),"actual catalog exact name: "+name);
  await send(name);assert.equal(submitted.at(-1),name);assert.deepEqual(accepted(),stable);
}
assert.equal(drafts.length,draftCount,"no auto draft on any edits");
node("#discover-course-apply").onclick();assert.equal(drafts.length,draftCount+1);assert.equal(drafts.at(-1).initial.date,"2027-01-02");assert.equal(drafts.at(-1).initial.start,"15:00");
scope++;node("#discover-course-apply").onclick();assert.equal(drafts.length,draftCount+1,"stale edits cannot apply");
// Same-seat ephemeral conversation survives ordinary browsing/redraw and
// canonical rehydration, while provider/automatic draft writes stay absent.
c.window.DanduriWeb=false;scope++;c.n.tab="assistant";c.discoveryPage();
const beforeSessionDrafts=drafts.length;
await send("토요일에 연남동에서 5만원으로 2시간 데이트 코스 2곳 추천");
const priorSession=accepted();assert.equal(priorSession.ids.length,2);
for(const [message,dest] of [["영화 보여줘","movies"],["저장한 장소 보여줘","saved"],["장소 찾기","explore"],["공연·행사 보여줘","events"]]){
  await send(message);assert.equal(route,dest);c.n.tab="assistant";c.discoveryPage();assert.deepEqual(accepted(),priorSession);
}
storedDraft={body:{stops:[]}};await send("작성 중인 일정 보여줘");assert.equal(route,"plans");c.n.tab="assistant";c.discoveryPage();assert.deepEqual(accepted(),priorSession);storedDraft=null;
c.discoveryPage();assert.deepEqual(accepted(),priorSession,"same-seat redraw retains accepted state");
await send("2번만 바꿔줘");assert.equal(ids()[0],priorSession.ids[0]);assert.notEqual(ids()[1],priorSession.ids[1]);
assert.equal(conditions(),priorSession.conditions);
const acceptedAfterSwap=accepted();
await send("홍길동 주민등록번호 950101");assert.doesNotMatch(node("#discover-conversation").innerHTML,/950101|홍길동/);
await send("영화 보여줘");c.n.tab="assistant";c.discoveryPage();assert.doesNotMatch(node("#discover-conversation").innerHTML,/950101|홍길동/);assert.deepEqual(accepted(),acceptedAfterSwap);
// Pending capability is cancelled by a same-seat redraw; never applied on
// the new DOM and never automatically restarted.
c.window.DanduriWeb=true;c.window.location={protocol:"https:"};
let lateResolve;let sessionCalls=0;
c.datePost=()=>{sessionCalls++;return new Promise(resolve=>{lateResolve=resolve;});};
const interrupted=send("홍대에서 새로 데이트 코스 2곳 추천");
assert.equal(sessionCalls,1,"fixture must have a pending capability call");
c.discoveryPage();assert.deepEqual(accepted(),acceptedAfterSwap);assert.match(node("#discover-conversation").innerHTML,/추천을 중단/);
lateResolve({ticket:testTicket});await interrupted;assert.equal(sessionCalls,1);assert.deepEqual(accepted(),acceptedAfterSwap);
// Real invalidation function, even if signed/seat/stub context is unchanged.
const stateSource=read("couple-api-state");
vm.runInContext('const venueRequests=new Map();let venueEpoch=0;'+stateSource.slice(stateSource.indexOf("function invalidateVenueSearch()"),stateSource.indexOf("function venueSearchContext()")),c);
c.invalidateVenueSearch();assert.equal(node("#discover-conversation").innerHTML,"");c.discoveryPage();assert.equal(ids().length,0);
assert.equal(drafts.length,beforeSessionDrafts,"navigation/refinement never writes draft");
// Catalogue load is shared but an obsolete view stops waiting immediately.
vm.runInContext("ot=[]",c);let finishCatalog;
c.ke=()=>new Promise(resolve=>{finishCatalog=resolve;});
const localPending=send("홍대 데이트 코스 2곳 추천");
assert.match(node("#discover-conversation").innerHTML,/장소를 확인/);
c.H("movies");c.n.tab="assistant";c.discoveryPage();assert.match(node("#discover-conversation").innerHTML,/추천을 중단/);
assert.equal(ids().length,0);vm.runInContext("ot=ROWS.map(Ss)",c);finishCatalog();await localPending;assert.equal(ids().length,0);
for(let i=0;i<12;i++)await send("오롯");
assert((node("#discover-conversation").innerHTML.match(/assistant-message/g)||[]).length<=20,"bounded in-memory transcript");
c.window.DanduriWeb=false;await send("홍대 데이트 코스 2곳 추천");node("#discover-new-chat").onclick();await send("영화 보여줘");c.n.tab="assistant";c.discoveryPage();assert.equal(node("#discover-conversation").innerHTML,"");
// Exact user feedback sequence: greetings and capability are local and
// cannot consume an incomplete area answer or run provider/place search.
scope++;c.n.tab="assistant";c.window.DanduriWeb=false;c.discoveryPage();
const searchesBefore=submitted.length;const draftsBefore=drafts.length;
await send("안녕");assert.match(node("#discover-conversation").innerHTML,/안녕하세요/);
await send("눈 오니까 실내 데이트 추천해줘");assert.match(node("#discover-conversation").innerHTML,/어느 동네/);
await send("너 ai 맞니");assert.match(node("#discover-conversation").innerHTML,/모든 대답이 AI로 생성되는 것은 아니/);
await send("고마워");assert.match(node("#discover-conversation").innerHTML,/언제든지/);
await send("오늘 뭐 먹었어");assert.equal(ids().length,0);
await send("연남동");assert(ids().length>=2);assert.match(conditions(),/실내 우선/);
assert.equal(submitted.length,searchesBefore);assert.equal(drafts.length,draftsBefore);
// Observer batch can report hidden then visible in one callback. Use latest
// entry and refresh after DOM reparenting, not stale first entry.
let observed,observerCallback,refreshes=0;
c.IntersectionObserver=class{constructor(cb){observerCallback=cb;}observe(el){observed=el;refreshes++;}unobserve(){}takeRecords(){return [];}disconnect(){}};
c.discoveryPage();observerCallback([{target:observed,isIntersecting:false},{target:observed,isIntersecting:true}]);assert.equal(avatar.dataset.visible,"true");
await send("안녕");assert(refreshes>=2);observerCallback([{target:observed,isIntersecting:false}]);assert.equal(avatar.dataset.visible,"false");
// Execute the real navigation/capture/context functions against a synthetic
// open editor, including a last-moment edit and a failed local draft write.
{
  const old={item:"",revision:0,body:{date:"2027-01-02",start:"14:00",stops:[{id:"osm-n1",minutes:45,cost:-1}]}};
  const latest={...old,body:{...old.body,start:"15:00"}};
  let stored=old,writes=0,fail=false,closed=0;
  const x=vm.createContext({n:{tab:"plans",dialogKey:"couplePlan",captureDateDraft:()=>latest},F:{open:true,close(){this.open=false;closed++;}},venueSearchContext:()=>1,dateDraftKey:()=>"fixture",pairReady:()=>true,
    storedDateDraft:()=>stored,writeDateDraft:value=>{if(fail)throw Error("synthetic storage");stored=value;writes++;},
    k:()=>({classList:{remove(){}}}),window:{scrollTo(){}},Ze:[],q(){},coupleState:{signed:true},
    N(){},cancelDateStopDrag(){},cancelVenueSearchTimer(){},finishDateHistory(){}});
  const source=read("discovery"),nav=read("legacy-maps-ui"),draftSource=read("planning-drafts");
  vm.runInContext(source.slice(source.indexOf("let discoverAssistantContext"),source.indexOf("function discoverContextIntent"))+
    "\n"+draftSource.slice(draftSource.indexOf("function captureDateDraft()"),draftSource.indexOf("function clearDateDraft()"))+
    "\n"+nav.slice(nav.indexOf("var Se ="),nav.indexOf("function Ee(")),x);
  fail=true;assert.equal(x.H("assistant",false,false),false);
  assert.equal(x.n.tab,"plans");assert.equal(x.F.open,true);assert.equal(stored,old);assert.equal(closed,0);assert.equal(writes,0);
  fail=false;x.H("assistant",false,false);
  assert.equal(x.n.tab,"assistant");assert.equal(x.F.open,false);assert.equal(writes,1);assert.equal(stored,latest);
  assert.equal(vm.runInContext("validDiscoverAssistantContext(discoverAssistantContext)",x),true);
  assert.match(vm.runInContext("discoverAssistantContext.draftStamp",x),/15:00/);
  // External hash navigation changes the URL first. Rejected editor entry
  // replaces only that current URL, without push/back or draft mutation.
  x.n.tab="plans";x.F.open=true;fail=true;
  const url={pathname:"/together/",search:"?fixture=1",hash:"#assistant"};
  let replaced=0,handler;
  x.location=url;x.Ze=["assistant","plans"];x.consumeIncoming=()=>false;
  x.history={state:{fixture:true},replaceState(state,_title,href){assert.equal(state,this.state);assert.equal(href,"/together/?fixture=1#plans");replaced++;url.hash="#plans";}};
  x.window.addEventListener=(_event,callback)=>{handler=callback;};
  const entry=read("app-entry");
  vm.runInContext(entry.slice(entry.indexOf('window.addEventListener("hashchange"'),entry.indexOf("var rs, is;")),x);
  handler();assert.equal(replaced,1);assert.equal(url.hash,"#plans");assert.equal(x.F.open,true);assert.equal(writes,1);

}
console.log("PASS final editor capture before context stamp; storage failure leaves editor and old draft intact");
// Current app context: canonical public pin, exact epoch/key/draft stamp,
// explicit local preview, no writes on cancel or stale state.
scope++;c.n.tab="assistant";c.window.DanduriWeb=false;c.discoveryPage();
const selected=c.discoverPublicCandidates("hongdae")[0];
c.explorer={stage:"detail",id:selected.id,busy:false,rows:[selected]};
storedDraft=null;c.captureDiscoverAssistantContext("explore");
c.discoveryPage();
assert.equal(node("#discover-local-context").hidden,false);assert.match(node("#discover-local-context").innerHTML,/선택한 장소/);
const directWrites=drafts.length;
node("#discover-local-open").onclick();assert.equal(route,"explore");assert.equal(drafts.length,directWrites);
c.n.tab="assistant";c.captureDiscoverAssistantContext("explore");c.discoveryPage();
const oldContextAction=node("#discover-local-open").onclick;
node("#discover-local-dismiss").onclick();assert.equal(node("#discover-local-context").hidden,true);
route="assistant";oldContextAction();assert.equal(route,"assistant");assert.equal(drafts.length,directWrites);
c.captureDiscoverAssistantContext("explore");c.discoveryPage();
const writesBeforeContext=drafts.length;
await send("여기 일정에 넣어줘");assert.match(node("#discover-conversation").innerHTML,/선택한 장소를 확인/);assert.equal(drafts.length,writesBeforeContext);
node("#discover-context-cancel").onclick();assert.equal(drafts.length,writesBeforeContext);
await send("여기 일정에 넣어줘");storedDraft={item:"test",revision:1,body:{date:"2027-01-02",start:"",stops:[]}};
node("#discover-context-apply").onclick();assert.equal(drafts.length,writesBeforeContext);assert.match(node("#discover-conversation").innerHTML,/연결 상태가 달라/);
storedDraft=null;c.captureDiscoverAssistantContext("explore");await send("여기 일정에 넣어줘");node("#discover-context-apply").onclick();assert.equal(drafts.length,writesBeforeContext+1);assert.deepEqual([...drafts.at(-1).ids],[selected.id]);
// Temporary Kakao rows or non-matching public rows cannot be captured.
c.explorer={stage:"detail",id:"kakao-123",busy:false,rows:[{...selected,id:"kakao-123",source:"KAKAO"}]};c.captureDiscoverAssistantContext("explore");await send("여기 일정에 넣어줘");assert.match(node("#discover-conversation").innerHTML,/연결된 장소나 일정이 없거나/);assert.equal(drafts.length,writesBeforeContext+1);
// Draft handoff is a review route; never silently replace a selected slot.
storedDraft={item:"test",revision:1,body:{date:"2027-01-02",start:"",stops:[selected,c.discoverPublicCandidates("hongdae")[1]]}};
c.captureDiscoverAssistantContext("plans");c.discoveryPage();
assert.equal(node("#discover-local-context").hidden,false);assert.match(node("#discover-local-context").innerHTML,/작성 중인 일정/);
const staleChipAction=node("#discover-local-open").onclick;
scope++;route="assistant";staleChipAction();assert.equal(route,"assistant");assert.equal(drafts.length,writesBeforeContext+1);
c.captureDiscoverAssistantContext("plans");c.discoveryPage();
node("#discover-local-open").onclick();assert.equal(route,"plans");assert.equal(drafts.length,writesBeforeContext+1);
c.n.tab="assistant";c.captureDiscoverAssistantContext("plans");c.discoveryPage();
c.captureDiscoverAssistantContext("plans");await send("두 번째 장소만 바꿔줘");assert.match(node("#discover-conversation").innerHTML,/일정 편집 열기/);node("#discover-context-apply").onclick();assert.equal(route,"plans");assert.equal(drafts.length,writesBeforeContext+1);
c.n.tab="assistant";c.discoveryPage();await send("데이트 신청하는 법");assert.match(node("#discover-conversation").innerHTML,/데이트 화면 열기/);node("#discover-context-apply").onclick();assert.equal(route,"plans");
c.n.tab="assistant";c.discoveryPage();await send("장소 어떻게 추가");assert.match(node("#discover-conversation").innerHTML,/장소 찾기 열기/);node("#discover-context-apply").onclick();assert.equal(route,"explore");
c.n.tab="assistant";c.discoveryPage();c.captureDiscoverAssistantContext("plans");c.invalidateVenueSearch();c.discoveryPage();await send("두 번째 장소만 바꿔줘");assert.match(node("#discover-conversation").innerHTML,/연결된 장소나 일정이 없거나/);assert.equal(drafts.length,writesBeforeContext+1);
console.log("Context preview: public pin, explicit confirmation, stale rejection, draft review and safe help routes passed.");
console.log("Basic conversation and latest visibility observation pass.");
console.log("Ephemeral Discover session: film/saved/explore/draft and same-seat redraw retain accepted constraints, redaction/clear and no automatic draft passed.");
console.log("Discover multi-turn continuation: real catalog area/date/count/indoor/slot edits, unchanged budget/time, failed/conflicting conditions, explicit draft and stale scope passed.");
console.log("Discover Gemini chooser: exact ID-only payload, explicit request, local fallback, quota block, private/stale/timeout/provider candidate guards passed.");
console.log("Discover conversation: real OSM catalog, exact name search, local privacy, no automatic draft, replacement stability and stale-seat guard passed.");

// Opt-in general AI uses the same composer; local app actions stay local.
// All transport calls are synthetic and inspect exact payload.
vm.runInContext(read("workers-chat"),c);
scope++;c.n.tab="assistant";c.window.DanduriWeb=true;c.window.location={protocol:"https:"};
const workerBodies=[];
const proof=()=>Math.floor(Date.now()/1000)+"."+"a".repeat(64);
c.fetch=async(path,request)=>{
  assert.equal(path,"/v1/workers-chat");assert.equal(request.mode,"same-origin");
  const body=JSON.parse(request.body);workerBodies.push(body);
  return {ok:true,json:async()=>body.capability?{ticket:proof()}:{reply:/이름이 뭐야|ai 맞니/.test(body.message)?"나는 단둘이 앱의 AI 비서 단둘이야.":"따뜻한 실내에서 대화하는 건 어때요?",historyProof:proof(),proposal:"none"}};
};
const flushWorkers=()=>new Promise(resolve=>setTimeout(resolve,0));
c.discoveryPage();await flushWorkers();
assert.equal(node("#workers-chat-connect").hidden,false);
assert.equal(node("#workers-chat-consent").hidden,false);
assert.deepEqual(workerBodies,[{capability:true}],"automatic readiness does not infer");
assert.match(root,/aria-label="AI 대화 설정"/);
assert.doesNotMatch(root,/>AI 대화 연결</);
await send("고마워");assert.equal(workerBodies.length,1);assert.equal(node("#workers-chat-allow").textContent,"동의하고 보내기");
node("#workers-chat-cancel").onclick();assert(node("#workers-chat-consent").hidden);assert.match(node("#discover-conversation").innerHTML,/보내지 않았어요/);
await send("고마워");assert.equal(workerBodies.length,1);assert.match(node("#discover-conversation").innerHTML,/언제든지/);
node("#workers-chat-toggle").onclick();assert(!node("#workers-chat-consent").hidden);
await send("안녕");assert.equal(workerBodies.length,1,"first typed message is only staged before consent");
await node("#workers-chat-allow").onclick();assert.equal(workerBodies.length,2,"explicit consent sends only the staged message");
assert.match(node("#discover-conversation").innerHTML,/<\/p><small class="workers-reply-label">AI 답변<\/small>/);assert.doesNotMatch(node("#discover-conversation").innerHTML,/AI 아이디어 · 사실 확인 필요|discover-chat-warning/);
assert.deepEqual(Object.keys(workerBodies[1]).sort(),["consent","consentVersion","conversation","historyVersion","message","proposalVersion","ticket"]);
await send("눈 오니까 실내 데이트 추천해줘");
assert.equal(workerBodies.length,3);assert.equal(vm.runInContext("discoverSession.waiting.field",c),"area");assert.doesNotMatch(node("#discover-conversation").innerHTML,/어느 동네/);assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"workers");
assert.equal(workerBodies[2].history.turns[0].user,"안녕");
await send("요즘 재미있는 취미가 뭐야?");assert.equal(workerBodies.length,4);
assert.equal(workerBodies[3].history.turns[1].user,"눈 오니까 실내 데이트 추천해줘");
await send("너 ai 맞니");assert.equal(workerBodies.length,5);assert.match(node("#discover-conversation").innerHTML,/AI 비서 단둘이야/);
await send("너 이름이 뭐야");assert.equal(workerBodies.length,6);assert.equal(workerBodies.at(-1).message,"너 이름이 뭐야");assert.match(node("#discover-conversation").innerHTML,/AI 비서 단둘이야/);
await send("내 이름은 테스트 이름이야");assert.equal(workerBodies.length,6);assert.doesNotMatch(node("#discover-conversation").innerHTML,/테스트 이름/);
await send("영화 보여줘");assert.equal(workerBodies.length,6);assert.equal(route,"movies");
c.n.tab="assistant";c.discoveryPage();await flushWorkers();assert(node("#workers-chat-consent").hidden);
await send("안녕");assert.equal(workerBodies.length,7,"view change preserves scoped consent");
assert.deepEqual(workerBodies[6].history.turns.map(p=>p.user),["너 ai 맞니","너 이름이 뭐야"],"only explicitly submitted model turns persist across same-seat navigation");
assert.equal(workerBodies[6].conversation,workerBodies[1].conversation);
node("#discover-new-chat").onclick();assert.equal(node("#discover-conversation").innerHTML,"");
await send("안녕");assert.equal(workerBodies.length,8,"new chat preserves scoped permission");
assert.deepEqual(Object.keys(workerBodies[7]).sort(),["consent","consentVersion","conversation","historyVersion","message","proposalVersion","ticket"]);
const beforeShort=workerBodies.length;
for(const query of ["배고파","심심해","고민돼","뭐가 좋을까?","응","그래","아니","음","오케이"]){await send(query);assert.equal(workerBodies.at(-1).message,query);}
assert.equal(workerBodies.length,beforeShort+9);
await send("오롯");assert.equal(workerBodies.length,beforeShort+10,"unknown bare word defaults to genuine AI");assert.equal(workerBodies.at(-1).message,"오롯");
await send("눈 오니까 실내 데이트 추천해줘");
const pendingGeneral=workerBodies.length;await send("뭐가 좋을까?");
assert.equal(workerBodies.length,pendingGeneral+1,"pending area question does not swallow general question");
assert.equal(workerBodies.at(-1).message,"뭐가 좋을까?");
const pendingBeforeNeutral=vm.runInContext("discoverSession.waiting.field",c);
for(const question of ["연인이란 뭐야","연인과 대화 주제 추천해줘","데이트 예산은 어떻게 정해?","데이트 시간은 어떻게 보내면 좋을까?","기분 전환할 만한 대화 주제 추천해줘","연인에게 어떤 질문을 하면 좋아?"]){
  const before=workerBodies.length;await send(question);
  assert.equal(workerBodies.length,before+1);
  assert.equal(workerBodies.at(-1).message,question);
  assert.equal(vm.runInContext("discoverSession.waiting.field",c),pendingBeforeNeutral);
}
const privateBefore=workerBodies.length;
for(const question of ["내 일정 알려줘","우리 예산은 5만원이야","여자친구 이름은 테스트야"])await send(question);
assert.equal(workerBodies.length,privateBefore,"private app context stays local");
assert(!c.discoverAbstractRecommendation("오롯 추천해줘"));assert(!c.discoverAbstractRecommendation("홍대 맛집 추천"));assert(!c.discoverAbstractRecommendation("데이트 코스 추천"));

assert.equal(drafts.length,writesBeforeContext+1);
console.log("Automatic readiness, one-time consent, no hidden inference, scoped route/new-chat permission, private/local intent guard passed.");
// Revoke during inference and internally abort initial readiness on navigation.
let workerLate;
c.fetch=(_path,request)=>{
  const body=JSON.parse(request.body);workerBodies.push(body);
  if(body.capability)return Promise.resolve({ok:true,json:async()=>({ticket:proof()})});
  return new Promise(resolve=>{workerLate=resolve;});
};
const unanswered=send("안녕");await flushWorkers();
assert.match(node("#discover-conversation").innerHTML,/AI 답변을 준비/);
node("#workers-chat-toggle").onclick();assert(!node("#workers-chat-options").hidden);
node("#workers-chat-revoke").onclick();await unanswered;
assert.match(node("#discover-conversation").innerHTML,/AI 답변을 중단/);
workerLate?.({ok:true,json:async()=>({reply:"늦게 온 답변",historyProof:proof(),proposal:"none"})});
await flushWorkers();assert.doesNotMatch(node("#discover-conversation").innerHTML,/늦게 온 답변/);
let cancelledSignal,cancelledResolve;const handshakeBodies=[];c.fetch=(_path,request)=>{cancelledSignal=request.signal;handshakeBodies.push(JSON.parse(request.body));return new Promise(resolve=>{cancelledResolve=resolve;});};
node("#workers-chat-toggle").onclick();await flushWorkers();
assert.deepEqual(handshakeBodies,[{capability:true}]);assert.doesNotMatch(root,/workers-chat-stop/);assert.match(root,/id="workers-chat-status" role="status" aria-live="polite" aria-atomic="true"/);
assert.match(node("#workers-chat-status").textContent,/AI 연결 확인 중/);assert(node("#workers-chat-toggle").disabled);
node("#workers-chat-toggle").onclick();await flushWorkers();assert.equal(handshakeBodies.length,1);
c.H("home");assert(cancelledSignal.aborted);cancelledResolve({ok:true,json:async()=>({ticket:proof()})});await flushWorkers();
assert(node("#workers-chat-consent").hidden);assert.equal(handshakeBodies.length,1);
console.log("PASS visible automatic connection status only, no cancel or duplicate probe, internal route-away abort and late proof ignored; in-flight revocation intact.");

// User's actual Korean conversation, offline public catalogue only.
scope++;c.n.tab="assistant";c.window.DanduriWeb=false;c.discoveryPage();
const beforeNaturalDrafts=drafts.length,beforeNaturalWorkers=workerBodies.length;
await send("안녕");await send("밖에 눈이 많이 와서 실내 데이트를 하고싶어");await send("홍대로 가자");
assert(ids().length>=2);assert.match(conditions(),/hongdae/);assert.match(conditions(),/실내 우선/);
const categoryRequest="사람많이 없고 한적한 곳 카페 한곳이랑 편집샵도 가고싶어";
const parsedNatural=c.discoverCourseOptions(categoryRequest,c.discoverCourseOptions("홍대 실내 데이트 코스 추천"));
assert(!parsedNatural.conflictingQuantity);assert.equal(parsedNatural.groupCounts.cafe,1);assert.equal(parsedNatural.count,3);
await send(categoryRequest);assert.match(node("#discover-conversation").innerHTML,/혼잡도나 리뷰|혼잡도는/);
assert.equal(ids().filter(id=>c.ga(id).group==="cafe").length,1);assert(ids().some(id=>c.ga(id).group==="shop"));
const naturalFirst=ids();const dateBefore=conditions().match(/\d{4}-\d{2}-\d{2}/)[0];
await send("다른 코스 추천해줘 좀 걸어도 돼");assert.match(conditions(),/hongdae/);assert(conditions().includes(dateBefore));assert.match(conditions(),/실내 우선/);
assert(ids().some(id=>!naturalFirst.includes(id)));assert.equal(ids().filter(id=>c.ga(id).group==="cafe").length,1);assert(ids().some(id=>c.ga(id).group==="shop"));
assert.equal(drafts.length,beforeNaturalDrafts);assert.equal(workerBodies.length,beforeNaturalWorkers);
console.log("Actual Korean natural refinement: category count, cafe/shop, crowd limitation, alternate route and walking relaxation passed.");

const preservedOptions=c.discoverCourseOptions("다른 코스 추천해줘 좀 걸어도 돼",c.discoverCourseOptions("토요일 홍대에서 5만원으로 실내 데이트 코스 2곳 추천"));assert.equal(preservedOptions.area,"hongdae");assert.equal(preservedOptions.date,"2027-01-02");assert.equal(preservedOptions.cost,50000);assert.equal(preservedOptions.count,2);assert(preservedOptions.indoors);

// Readiness is truthful and never silently starts external chat or auth.
const readyEnv={web:true,native:false,secure:true,paired:true,signed:true,transport:true};
assert(c.discoverWorkersReadiness(readyEnv).available);
for(const [patch,expected] of [[{paired:false,signed:false},"login"],[{paired:false},"partner"],[{native:true},""],[{secure:false},""],[{transport:false},""]]){
 const result=c.discoverWorkersReadiness({...readyEnv,...patch});assert(!result.available);assert.equal(result.action,expected);assert(result.reason.includes("AI"));
}
let loginClicks=0,partnerClicks=0;c.openCoupleLogin=()=>loginClicks++;c.openCouplePartner=()=>partnerClicks++;
c.window.DanduriWeb=true;c.window.DanduriNative=false;c.window.location={protocol:"https:"};c.pairReady=()=>false;c.coupleState={signed:false};scope++;c.discoveryPage();
assert.equal(node("#workers-chat-connect").hidden,true);assert.equal(node("#workers-chat-unavailable").hidden,false);assert.match(node("#workers-chat-unavailable-reason").textContent,/로그인/);assert.equal(loginClicks,0);
node("#workers-chat-unavailable-action").onclick();assert.equal(loginClicks,1);assert.equal(partnerClicks,0);
c.coupleState={signed:true};scope++;c.discoveryPage();assert.match(node("#workers-chat-unavailable-reason").textContent,/커플 연결/);node("#workers-chat-unavailable-action").onclick();assert.equal(partnerClicks,1);
c.pairReady=()=>true;scope++;c.discoveryPage();
assert.equal(node(".workers-chat-status-row").hidden,false);
assert.match(node("#workers-chat-status").textContent,/연결 확인/);
assert.doesNotMatch(root,/workers-chat-stop/);assert.match(root,/id="workers-chat-cancel"/);
assert.equal(node("#workers-chat-unavailable").hidden,true);
const floatMotion=css.split("@keyframes discover-heart-float")[1]?.split("@keyframes")[0]||"";assert(floatMotion.includes("rotate(-6deg)")&&floatMotion.includes("rotate(6deg)")&&floatMotion.includes("var(--heart-lift)"));assert(css.includes(".discover-heart.thinking .discover-heart-media{animation:discover-heart-think"));assert(css.includes(".discover-heart.answer .discover-heart-media{animation:discover-heart-answer"));assert.match(css,/42%,43%,85%,86%\{transform:scaleY\(\.12\)/);
console.log("AI readiness: guest/paired/native/security status and explicit existing auth actions; reduced-motion safe sway passed.");

// A verified same-scope membership change must update the live assistant.
// A join preserves the account's local conversation; losing the partner
// revokes consent and clears previous context even without changing the seat.
const refreshBody=stateSource.slice(stateSource.indexOf("async function refreshCoupleState()"),stateSource.indexOf("function refreshVisibleCouple()"));
let nextMembers=1,refreshError=false,discoverRedraws=0;
const membership=count=>({signed:true,space:{id:"same",seat:1,people:Array.from({length:count},(_,i)=>({seat:i+1}))}});
Object.assign(c,{coupleState:membership(1),coupleBusy:false,coupleLastRefresh:0,coupleError:false,
  coupleRequest:async()=>refreshError?null:membership(nextMembers),accountPlaces:()=>[],syncDateDay(){},
  updateNotifications(){},discoverRootPage(){discoverRedraws++;},k:sel=>{const e=node(sel);e.remove=()=>{};return e;}});
c.pairReady=()=>Boolean(c.coupleState?.signed&&c.coupleState.space?.people?.length===2);
vm.runInContext(refreshBody,c);
scope++;
c.discoveryPage();
await send("홍대 데이트 코스 2곳 추천");
const joinConversation=node("#discover-conversation").innerHTML,joinIds=ids();
assert(joinIds.length===2);
const localEpoch=vm.runInContext("venueEpoch",c);
const membershipWorkerCalls=workerBodies.length;
c.fetch=async(_path,request)=>{workerBodies.push(JSON.parse(request.body));return {ok:true,json:async()=>({ticket:proof()})};};
nextMembers=2;await c.refreshCoupleState();await flushWorkers();
assert.equal(vm.runInContext("venueEpoch",c),localEpoch,"join is not an account loss");
assert.equal(node("#workers-chat-connect").hidden,false);
assert.deepEqual(ids(),joinIds);
assert.match(node("#discover-conversation").innerHTML,/홍대 데이트 코스 2곳 추천/);
assert(joinConversation.length>0);
assert.equal(workerBodies.length,membershipWorkerCalls+1,"join checks capability once but does not authorize a model");
assert.deepEqual(workerBodies.at(-1),{capability:true});
const sameView=c.n.stopDiscoverView;
await c.refreshCoupleState();assert.equal(c.n.stopDiscoverView,sameView,"unchanged membership does not redraw");
refreshError=true;await c.refreshCoupleState();assert.equal(c.n.stopDiscoverView,sameView,"failed refresh does not falsely clear membership");refreshError=false;
let pendingMembershipSignal,lateMembership;
c.fetch=(_path,request)=>{
  const body=JSON.parse(request.body);workerBodies.push(body);
  if(body.capability)return Promise.resolve({ok:true,json:async()=>({ticket:proof()})});
  pendingMembershipSignal=request.signal;
  return new Promise(resolve=>{lateMembership=resolve;});
};
assert(!node("#workers-chat-consent").hidden);node("#workers-chat-allow").onclick();
const leavingRequest=send("안녕");
await new Promise(resolve=>setTimeout(resolve,0));
assert(pendingMembershipSignal&&!pendingMembershipSignal.aborted);
nextMembers=1;await c.refreshCoupleState();await leavingRequest;
assert(pendingMembershipSignal.aborted,"partner removal aborts old AI transport");
assert.equal(vm.runInContext("venueEpoch",c),localEpoch+1);
assert.equal(node("#workers-chat-connect").hidden,true);
assert.match(node("#workers-chat-unavailable-reason").textContent,/커플 연결/);
assert.equal(node("#discover-conversation").innerHTML,"");
lateMembership({ok:true,json:async()=>({reply:"이전 커플의 늦은 응답",historyProof:proof(),proposal:"none"})});
await new Promise(resolve=>setTimeout(resolve,0));
assert.equal(node("#discover-conversation").innerHTML,"");
nextMembers=2;await c.refreshCoupleState();await flushWorkers();
assert(!node("#workers-chat-consent").hidden,"rejoined partner must consent anew");
assert.equal(node("#discover-conversation").innerHTML,"");
// Leaving on another tab clears the retained assistant history as well.
node("#workers-chat-cancel").onclick();await send("고마워");assert.match(node("#discover-conversation").innerHTML,/언제든지/);c.H("discover");
nextMembers=1;await c.refreshCoupleState();
assert.equal(discoverRedraws,1);
assert.equal(vm.runInContext("discoverSession",c),null);
// The DOM double reuses nodes; a real personalPage replaces the log.
node("#discover-conversation").innerHTML="";
c.n.tab="assistant";c.discoveryPage();assert.equal(node("#discover-conversation").innerHTML,"");
console.log("Same-seat pair join/leave: retained local chat on join, no model authorization, unchanged/error refresh stable, pending AI abort and transcript clear on partner removal including off-tab.");
// Exact quantities are category constraints during ranking, not post-hoc filtering.
const groupQuantityCases=[
 ["홍대 카페2곳 데이트 코스 추천",{cafe:2}],
 ["홍대 카페 한곳 식당 두곳 데이트 코스 추천",{cafe:1,food:2}],
 ["홍대 카페 두곳 데이트 코스 추천",{cafe:2}],
 ["홍대 카페2곳 식당2곳 데이트 코스 추천",{cafe:2,food:2}]
];
for(const [query,expect] of groupQuantityCases){
 const parsed=c.discoverCourseOptions(query);assert.deepEqual(JSON.parse(JSON.stringify(parsed.groupCounts)),expect);
 const result=c.discoverRankedCourse(parsed,c.discoverPublicCandidates(parsed.area));
 assert(c.discoverCourseAllowed(parsed,result.list),query);for(const [group,count] of Object.entries(expect))assert.equal(result.list.filter(p=>p.group===group).length,count,query);
}
assert(c.discoverStructuredEdit("좀 걸어도 돼"));
const walkBase=c.discoverCourseOptions("토요일 홍대에서 10만원으로 실내만 데이트 코스 3곳 추천");
const walkOnly=c.discoverCourseOptions("좀 걸어도 돼",walkBase);
assert(walkOnly.indoors);assert.equal(walkOnly.date,walkBase.date);assert.equal(walkOnly.cost,walkBase.cost);assert.equal(walkOnly.count,3);
const outside=c.discoverCourseOptions("야외도 괜찮아",walkOnly);assert(!outside.indoors);assert(!outside.groups.includes("walk"));
const impossible=c.discoverCourseOptions("홍대 카페 두곳 식당 두곳 데이트 코스 3곳 추천");
assert.equal(c.discoverRankedCourse(impossible,c.discoverPublicCandidates(impossible.area)).list.length,0);
scope++;c.n.tab="assistant";c.window.DanduriWeb=false;c.discoveryPage();
const quantityDrafts=drafts.length,quantityWorkers=workerBodies.length;
await send("토요일 홍대에서 10만원으로 실내 데이트 코스 3곳 추천");
assert.equal(ids().length,3);await send("카페 한곳 식당 두곳으로 해줘");assert.equal(ids().filter(id=>c.ga(id).group==="cafe").length,1);assert.equal(ids().filter(id=>c.ga(id).group==="food").length,2);
const quantityFirst=ids(),quantityConditions=conditions();await send("좀 걸어도 돼");assert.deepEqual(ids(),quantityFirst);assert.equal(conditions(),quantityConditions);
await send("다른 코스 추천해줘 좀 걸어도 돼");assert(ids().some(id=>!quantityFirst.includes(id)));assert.equal(ids().filter(id=>c.ga(id).group==="cafe").length,1);assert.equal(ids().filter(id=>c.ga(id).group==="food").length,2);assert.match(conditions(),/실내 우선/);assert.match(conditions(),/2027-01-02/);assert.match(conditions(),/100,000|10만/);
const beforeImpossible=ids();await send("카페 두곳 식당 두곳으로 해줘");assert.deepEqual(ids(),beforeImpossible);assert.match(node("#discover-conversation").innerHTML,/최소 4곳/);
assert.equal(drafts.length,quantityDrafts);assert.equal(workerBodies.length,quantityWorkers);
console.log("Exact no-space/word quantities, real catalog constrained ranking, standalone walking and alternate indoor course continuity passed.");

// Actual user feedback: identity, waiting-area typo, weather and crowd preference.
scope++;c.n.tab="assistant";c.window.DanduriWeb=false;c.discoveryPage();
const followupDrafts=drafts.length,followupWorkers=workerBodies.length,followupSearches=submitted.length;
const log=()=>node("#discover-conversation").innerHTML;
await send("너누구야?");assert.match(log(),/데이트 도우미/);assert.equal(submitted.length,followupSearches);
await send("뭐하지");assert.match(log(),/기기 안내/);assert.equal(vm.runInContext("discoverSession.waiting",c),null);
await send("비가 와서 실내 데이트 코스 추천");assert.match(log(),/어느 동네/);
await send("홍댜");assert.match(log(),/혹시 ‘홍대’/);assert.equal(ids().length,0);assert.equal(submitted.length,followupSearches);
await send("홍대");assert(ids().length>=2);assert.match(conditions(),/hongdae/);assert.match(conditions(),/실내 우선/);
await send("성수로가자");assert.match(conditions(),/seongsu/);assert.match(conditions(),/실내 우선/);
const followupIds=ids(),followupConditions=conditions();
for(const query of ["사람없고 괜찮은곳","사람 없는 곳","한적한 데로"]){
 await send(query);assert.match(log(),/실제 혼잡도와 리뷰는 확인할 수 없어요/);assert.deepEqual(ids(),followupIds);assert.equal(conditions(),followupConditions);assert.equal(submitted.length,followupSearches);
}
await send("탕화쿵푸 구산역점");assert.equal(submitted.at(-1),"탕화쿵푸 구산역점");assert.deepEqual(ids(),followupIds);
// Broad district must use actual district records, never a different district.
assert.equal(c.discoverCourseArea("강남"),"gangnam");
assert.equal(c.discoverCourseArea("강남 가고 싶어"),"gangnam");
assert.equal(c.discoverCourseArea("강남에 가고 싶어요"),"gangnam");
const gangnamOptions=c.discoverCourseOptions("강남 실내 데이트 코스 추천"),gangnamCourse=c.discoverRankedCourse(gangnamOptions,c.discoverPublicCandidates("gangnam"));assert(c.discoverCourseAllowed(gangnamOptions,gangnamCourse.list));assert(gangnamCourse.list.every(p=>c.Dt(p,"gangnam")));
scope++;c.n.tab="assistant";c.discoveryPage();await send("데이트 코스 추천");await send("강남");assert.match(node("#discover-conversation").innerHTML,/알아서 추천/);await send("알아서 추천");assert(ids().length>=2);assert.match(conditions(),/gangnam/);await send("비와");assert.match(conditions(),/강남|gangnam/);assert.doesNotMatch(conditions(),/실내 우선/);await send("실내 위주로 바꿔줘");assert.match(conditions(),/실내 우선/);
scope++;c.n.tab="assistant";c.discoveryPage();await send("그래 오늘 좀 추워서 실내 데이트를 하고싶어");assert.match(log(),/어느 동네/);await send("강남 가고 싶어");assert(ids().length>=2);assert.match(conditions(),/gangnam/);assert.match(conditions(),/실내 우선/);assert.equal(vm.runInContext("discoverSession.waiting",c),null);
assert.equal(drafts.length,followupDrafts);assert.equal(workerBodies.length,followupWorkers);
assert.equal(c.discoverAreaSuggestion("홍댜"),"홍대");assert.equal(c.discoverAreaSuggestion("012345"),"");
console.log("Actual user followups: identity, contextual spelling clarification, district catalog, rain continuity, crowd honesty, exact place search and no side effects passed.");
// Each failed capability check provides useful public guidance without
// automatically authenticating, authorizing any model, or exposing a body.
c.coupleState=membership(2);c.n.tab="assistant";c.window.DanduriWeb=true;scope++;
const diagnosticRequests=[],diagnosticAuth=[loginClicks,partnerClicks];
let diagnosticStatus=404,diagnosticReads=0;
c.fetch=async(path,request)=>{
  assert.equal(path,"/v1/workers-chat");
  diagnosticRequests.push(JSON.parse(request.body));
  return {ok:false,status:diagnosticStatus,json(){diagnosticReads++;throw Error("provider-secret");}};
};
for(const [status,expected] of [[404,/설정되지 않았거나 꺼져/],[401,/다시 로그인/],[403,/커플 연결 및 보안 연결/],[429,/한도/],[503,/일시적으로 응답하지/],[422,/응답을 확인/]]){
  diagnosticStatus=status;
  if(status===404)c.discoveryPage();else node("#workers-chat-toggle").onclick();
  await flushWorkers();
  assert.match(node("#workers-chat-status").textContent,expected);
  assert.match(node("#workers-chat-status").textContent,/계속 사용할 수 있어요/);
  assert.doesNotMatch(node("#workers-chat-status").textContent,/provider-secret/);
  assert(!node("#workers-chat-toggle").hidden);
}
c.discoveryPage();await flushWorkers();
assert.deepEqual(diagnosticRequests,Array(6).fill({capability:true}),"same-scope redraw does not retry failures");
assert.equal(diagnosticReads,0);
assert.deepEqual([loginClicks,partnerClicks],diagnosticAuth);
await send("고마워");assert.match(node("#discover-conversation").innerHTML,/언제든지/);
assert.equal(diagnosticRequests.length,6,"local fallback never calls an unavailable model");
console.log("Capability failure UI: all actionable reason classes, no automatic login/partner actions, local chat remains usable.");

// First explicit message while capability is still warming: no inference
// until the separate consent click, and a scope transition discards it.
let warmResolve,warmSignal;const warmBodies=[];
c.fetch=(_path,request)=>{
  const body=JSON.parse(request.body);warmBodies.push(body);
  if(body.capability){warmSignal=request.signal;return new Promise(resolve=>{warmResolve=resolve;});}
  return Promise.resolve({ok:true,json:async()=>({reply:"외부 답변",historyProof:proof(),proposal:"none"})});
};
scope++;c.discoveryPage();await flushWorkers();await send("배고파");
assert.deepEqual(warmBodies,[{capability:true}]);assert.doesNotMatch(root,/workers-chat-stop/);assert.equal(node("#workers-chat-allow").textContent,"동의하고 보내기");assert(node("#workers-chat-allow").disabled);
warmResolve({ok:true,json:async()=>({ticket:proof()})});await flushWorkers();
assert.equal(warmBodies.length,1);assert(!node("#workers-chat-allow").disabled);
assert.equal(node("button[type=submit]").disabled,true,"waiting for explicit consent");
await node("#workers-chat-allow").onclick();assert.equal(warmBodies.length,2);assert.equal(warmBodies[1].message,"배고파");
assert.equal(node("button[type=submit]").disabled,false);
scope++;c.discoveryPage();await flushWorkers();await send("심심해");
const beforeInvalidation=warmBodies.length;const oldAllow=node("#workers-chat-allow").onclick;
c.invalidateVenueSearch();assert(warmSignal.aborted);
warmResolve({ok:true,json:async()=>({ticket:proof()})});await flushWorkers();await oldAllow();
assert.equal(warmBodies.length,beforeInvalidation,"old scope cannot authorize a staged message");
console.log("Warm capability staged first message and scoped cancellation: only exact informed send, no stale transmission.");

// New chat during the initial pending readiness preserves automatic setup
// while cancelling the exact old staged message. Late old proof is ignored.
const freshProbes=[],freshSends=[];
c.fetch=(_path,request)=>{
  const body=JSON.parse(request.body);
  if(body.capability)return new Promise(resolve=>freshProbes.push({signal:request.signal,resolve}));
  freshSends.push(body);return Promise.resolve({ok:true,json:async()=>({reply:"새 AI 답변",historyProof:proof(),proposal:"none"})});
};
scope++;c.discoveryPage();await flushWorkers();await send("배고파");
assert.equal(freshProbes.length,1);assert.equal(node("#workers-chat-allow").textContent,"동의하고 보내기");
node("#discover-new-chat").onclick();await flushWorkers();
assert(freshProbes[0].signal.aborted);assert.equal(freshProbes.length,2);assert.equal(freshSends.length,0);
assert.equal(node("#discover-conversation").innerHTML,"");
freshProbes[0].resolve({ok:true,json:async()=>({ticket:proof()})});await flushWorkers();
assert(node("#workers-chat-allow").disabled);assert.match(node("#workers-chat-status").textContent,/확인 중/);
freshProbes[1].resolve({ok:true,json:async()=>({ticket:proof()})});await flushWorkers();
assert(!node("#workers-chat-allow").disabled);assert.equal(node("#workers-chat-allow").textContent,"동의하고 사용");
await node("#workers-chat-allow").onclick();assert.equal(freshSends.length,0,"new chat never replays old message");
await send("심심해");assert.equal(freshSends.length,1);assert.equal(freshSends[0].message,"심심해");
node("#discover-new-chat").onclick();await flushWorkers();assert.equal(freshProbes.length,2,"authorized new chat reuses existing capability");
await send("고마워");assert.equal(freshSends.length,2);assert(!("prior" in freshSends[1]));assert(!("history" in freshSends[1]));assert.notEqual(freshSends[1].conversation,freshSends[0].conversation);
node("#workers-chat-toggle").onclick();node("#workers-chat-revoke").onclick();
node("#discover-new-chat").onclick();await flushWorkers();assert.equal(freshProbes.length,2,"declined AI is not checked again");
console.log("New chat during initial capability: superseded probe cannot authorize, one replacement check, no replay, retained consent and no recheck after revoke.");

scope++;c.n.tab="assistant";c.window.DanduriWeb=false;c.discoveryPage();
await send("홍대 실내 데이트 코스 3곳 추천");
const oldStops=ids();
assert.equal(oldStops.length,3);
await send("2곳만 추천해줌");
assert.equal(ids().length,2);
assert.match(conditions(),/실내 우선/);
assert.equal(node("#discover-conversation").innerHTML.split("data-course-turn=").length,3);
node("#discover-course-apply-1").onclick();
assert.deepEqual([...drafts.at(-1).ids],oldStops);
await send("성수 데이트 코스 추천");
assert.match(node("#discover-conversation").innerHTML,/알아서 추천/);await send("알아서 추천");
assert.match(conditions(),/seongsu/);
assert.doesNotMatch(conditions(),/실내 우선/);
assert.equal(ids().length,3);
for(let i=0;i<10;i++)await send("고마워");
assert.doesNotMatch(node("#discover-conversation").innerHTML,/data-course-turn=/);
console.log("PASS independent plans, earlier draft selection and bounded cards");

// Opt-in preference settings are device-only, separate from the short-lived
// conversation. Test UI saving, actual catalog rank, local override and clear.
const tasteStorage=new Map();
c.crypto=webcrypto;c.TextEncoder=TextEncoder;
c.window.localStorage={getItem:key=>tasteStorage.get(key)||null,setItem:(key,value)=>tasteStorage.set(key,value),removeItem:key=>tasteStorage.delete(key)};
c.coupleState={signed:true,space:{id:"11111111-1111-4111-8111-111111111111",seat:1,closed:null,people:[{seat:1},{seat:2}]}};
scope++;c.discoveryPage();
await c.verifyDiscoverPreferenceAccess(c.coupleState);
assert.equal(node("#discover-taste-settings").hidden,false);
assert.equal(tasteStorage.size,0,"opening chat must not write a profile");
let tasteSheet="";
c.E=(title,html,key)=>{c.F.open=true;c.n.dialogKey=key;tasteSheet=html;};
c.Se=()=>{c.F.open=false;c.n.dialogKey="";};
node("#discover-taste-settings").onclick();assert.match(tasteSheet,/이 기기에 저장/);
const tasteForm=node("#discover-taste-form");
tasteForm.querySelectorAll=()=>[{value:"cafe"}];tasteForm.elements={indoors:{checked:true},area:{value:"mapo"}};
tasteForm.onsubmit({preventDefault(){}});
assert.equal(tasteStorage.size,1);
node("#discover-new-chat").onclick();
await send("저장한 취향대로 추천");
assert.match(node("#discover-conversation").innerHTML,/저장한 취향/);assert.match(conditions(),/mapo.*실내 우선/);
assert.match(conditions(),/카페/);
await send("취향 없이 새 코스 추천");
assert.match(node("#discover-conversation").innerHTML,/어느 동네/);
node("#discover-new-chat").onclick();await send("성수 카페 데이트 코스 추천 야외도 괜찮아");assert.match(conditions(),/seongsu/);
assert.doesNotMatch(conditions(),/실내 우선/);
node("#discover-taste-settings").onclick();
assert.match(tasteSheet,/저장한 취향 삭제/);
node("#discover-taste-clear").onclick();
assert.equal(tasteStorage.size,0);
assert.equal(node("#discover-taste-settings").textContent,"내 취향");
console.log("PASS explicit taste UI save/delete, actual catalog default, new chat override and independent conversation");
// Integrated privacy guard: an explicit local preference may change the
// actual recommendation, but neither provider receives it or local history.
const integratedChatBodies=[],integratedChooserBodies=[];
c.window.DanduriWeb=true;
c.window.location={protocol:"https:"};
c.fetch=async(_path,request)=>{
  const body=JSON.parse(request.body);integratedChatBodies.push(body);
  return {ok:true,json:async()=>body.capability?{ticket:proof()}:{reply:"가볍게 간식을 먹어 볼까요?",historyProof:proof(),proposal:"none"}};
};
c.datePost=async body=>{integratedChooserBodies.push(body);return {ticket:proof()};};
scope++;c.discoveryPage();await c.verifyDiscoverPreferenceAccess(c.coupleState);await flushWorkers();
node("#discover-taste-settings").onclick();tasteForm.onsubmit({preventDefault(){}});
assert.equal(tasteStorage.size,1);
// Exact deployed complaint: unknown fused Korean and a fresh course ask
// are genuine chat turns even when a private device preference is present.
await node("#workers-chat-allow").onclick();
await send("안녕");await send("기분좋지");await send("오늘 뭐하지");
assert.deepEqual(integratedChatBodies.filter(b=>b.message).map(b=>b.message),["안녕","기분좋지","오늘 뭐하지"]);
assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"workers");
assert.equal(ids().length,0);assert.equal(vm.runInContext("discoverSession.waiting",c),null);
await send("데이트 코스 짜고싶어");assert.equal(integratedChatBodies.at(-1).message,"데이트 코스 짜고싶어");
assert.equal(vm.runInContext("discoverSession.waiting.field",c),"area");
assert.equal(ids().length,0);assert.doesNotMatch(log(),/장소 이름을 찾으려는 건가요|저장한 취향으로는 조건에 맞는 코스/);
assert.deepEqual(integratedChooserBodies,[]);
assert(integratedChatBodies.filter(b=>b.message).every(b=>!/mapo|내 취향|실내 우선|카페/.test(JSON.stringify(b))));
await send("홍대 최고야");assert.equal(integratedChatBodies.at(-1).message,"홍대 최고야");assert.equal(vm.runInContext("discoverSession.waiting.field",c),"area");assert.equal(ids().length,0);
await send("홍대");assert(ids().length>=2);
assert.match(log(),/저장한 취향/);
assert.deepEqual(integratedChooserBodies,[],"preference-derived course never calls either chooser");
const tastePlan=ids();
for(const query of ["기분좋지","오늘 기분 좀 바꿔줘","오늘 뭐하지","낯선단어"]){
  await send(query);assert.equal(integratedChatBodies.at(-1).message,query);assert.deepEqual(ids(),tastePlan);
}
assert.doesNotMatch(JSON.stringify(integratedChatBodies.at(-1)),/mapo|내 취향|실내 우선|카페|osm-/);
node("#discover-taste-settings").onclick();node("#discover-taste-clear").onclick();
assert.equal(tasteStorage.size,0);
console.log("Combined privacy: saved taste affects local course only, explicit consent sends no profile/local transcript to either AI.");

// The opted-in general model can choose a real public course, without
// forwarding conversation, preference data or a second model request.
const routeBodies=[],oldGemini=c.datePost;
c.datePost=async()=>{throw Error("second provider forbidden");};
c.fetch=async(path,request)=>{
  assert.equal(path,"/v1/workers-chat");
  const body=JSON.parse(request.body);routeBodies.push(body);
  return {ok:true,json:async()=>body.capability?{ticket:proof()}:
    body.kind==="choose_course"?{index:1,reason:"varied_stops",commentary:"두 분이 함께 여유롭게 즐겨 보세요."}:{reply:"좋아요",historyProof:proof(),proposal:"none"}};
};
scope++;c.discoveryPage();await flushWorkers();
await node("#workers-chat-allow").onclick();
await send("홍대 데이트 코스 2곳 추천");
const choices=routeBodies.filter(body=>body.kind==="choose_course");
assert.equal(choices.length,1);
assert.deepEqual(Object.keys(choices[0]).sort(),["consent","consentVersion","courses","intent","kind","narrativeVersion","ticket"]);
assert.equal(choices[0].consentVersion,3);assert.equal(choices[0].narrativeVersion,1);assert.match(node("#discover-conversation").innerHTML,/두 분이 함께 여유롭게 즐겨 보세요\.\nAI가 고른/);assert.doesNotMatch(node("#discover-conversation").innerHTML,/AI 한마디/);assert.doesNotMatch(vm.runInContext("JSON.stringify(discoverSession.workerHistory)",c),/여유롭게 즐겨/);
assert.deepEqual(ids(),choices[0].courses[1],"selected real course comes from validated index");
assert.match(node("#discover-conversation").innerHTML,/AI가 고른/);
assert.doesNotMatch(latestCourse(),/AI 아이디어 · 사실 확인 필요|workers-reply-label/);
assert(!routeBodies.some(body=>body.message));
// A new chat retains consent. Ask once, no model call before a useful answer.
const choicesCount=()=>routeBodies.filter(body=>body.kind==="choose_course").length;
const inferenceCount=()=>routeBodies.filter(body=>!body.capability).length;
node("#discover-new-chat").onclick();
let before=inferenceCount();await send("홍대 데이트 코스 추천");
assert.match(node("#discover-conversation").innerHTML,/알아서 추천/);assert.equal(inferenceCount(),before+1);assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"workers");
await send("카페랑 맛집");assert.equal(inferenceCount(),before+2);assert.equal(choicesCount(),2);
node("#discover-new-chat").onclick();
before=inferenceCount();await send("홍대에서 2시간 5만원 카페 데이트 추천");
assert.equal(inferenceCount(),before+1);assert.equal(choicesCount(),3);
assert.doesNotMatch(node("#discover-conversation").innerHTML,/알아서 추천/);
node("#discover-new-chat").onclick();
before=inferenceCount();await send("데이트 추천");assert.match(node("#discover-conversation").innerHTML,/필요한 정보: 동네/);assert.equal(inferenceCount(),before+1);
await send("홍대");assert.match(node("#discover-conversation").innerHTML,/알아서 추천/);assert.equal(inferenceCount(),before+2);
await send("알아서 추천");assert.equal(inferenceCount(),before+3);assert.equal(choicesCount(),4);
assert.equal(vm.runInContext("discoverSession.waiting",c),null);
// The actual offered option and the previous natural viewing wording both
// complete the same clarification instead of looping or searching a venue.
for(const answer of ["전시도 넣어줘","구경도 넣어줘"]){
  node("#discover-new-chat").onclick();before=inferenceCount();
  await send("홍대 데이트 코스 추천");
  assert.match(node("#discover-conversation").innerHTML,/장소 종류 또는 알아서 추천/);
  assert.equal(inferenceCount(),before+1);
  await send(answer);
  assert.equal(inferenceCount(),before+2);
  assert(ids().some(id=>c.ga(id).group==="culture"));
  assert.equal(vm.runInContext("discoverSession.waiting",c),null);
}
// Exact natural area answer must finish the pending plan and reach the
// opted-in Worker chooser once, without a draft/server write.
node("#discover-new-chat").onclick();
const beforeGangnamChoices=choicesCount(),beforeGangnamDrafts=drafts.length;
c.fetch=async(path,request)=>{
  assert.equal(path,"/v1/workers-chat");const body=JSON.parse(request.body);routeBodies.push(body);
  if(body.kind==="choose_course")assert.equal(body.intent,"indoors");
  return {ok:true,json:async()=>body.capability?{ticket:proof()}:body.kind==="choose_course"?
    {index:1,reason:"avoids_walk"}:{reply:"좋아요",historyProof:proof(),proposal:"none"}};
};
await send("실내 데이트 코스 2곳 추천");
assert.equal(vm.runInContext("discoverSession.waiting.field",c),"area");
assert.doesNotMatch(node("#discover-conversation").innerHTML,/어느 동네/);
await send("강남 가고 싶어");
assert.equal(choicesCount(),beforeGangnamChoices+1);
const gangnamChoice=routeBodies.filter(body=>body.kind==="choose_course").at(-1);
assert.deepEqual(ids(),gangnamChoice.courses[1]);
assert(ids().every(id=>c.Dt(c.ga(id),"gangnam")));
assert.match(conditions(),/실내 우선/);
assert.equal(drafts.length,beforeGangnamDrafts);
assert.equal(vm.runInContext("discoverSession.waiting",c),null);
c.datePost=oldGemini;
console.log("PASS opted-in Workers course selection, missing-criteria dialogue, no second provider, verified canonical rows and minimal payload");


// Model proposals are view-local, fixed navigation capabilities. No private
// surface/context or draft content is in the request, nor automatic navigation.
const navBodies=[];let proposal="open_movies";
c.fetch=async(path,request)=>{
  assert.equal(path,"/v1/workers-chat");const body=JSON.parse(request.body);navBodies.push(body);
  return {ok:true,json:async()=>body.capability?{ticket:proof()}:
    {reply:"같이 영화 보는 건 어때요?",historyProof:proof(),proposal}};
};
scope++;c.n.tab="assistant";c.discoveryPage();await flushWorkers();
await node("#workers-chat-allow").onclick();
const beforeNavDrafts=drafts.length;
route="assistant";
await send("심심해");assert.equal(route,"assistant");
assert.match(node("#discover-conversation").innerHTML,/영화 열기/);
const oldApply=node("#discover-context-apply").onclick;
const request=navBodies.at(-1);
assert.deepEqual(Object.keys(request).sort(),["consent","consentVersion","conversation","historyVersion","message","proposalVersion","ticket"]);
assert.equal(request.consentVersion,4);
node("#discover-context-cancel").onclick();oldApply();assert.equal(route,"assistant");
await send("다른 것도 알려줘");assert.equal(route,"assistant");
assert.equal(navBodies.at(-1).history.turns[0].reply,"같이 영화 보는 건 어때요?");
assert(!("proposal" in navBodies.at(-1).history.turns[0]));
oldApply();assert.equal(route,"assistant","old proposal cannot activate a new proposal");
node("#discover-context-apply").onclick();assert.equal(route,"movies");assert.equal(drafts.length,beforeNavDrafts);
c.n.tab="assistant";c.discoveryPage();await flushWorkers();route="assistant";
await send("심심해");const staleApply=node("#discover-context-apply").onclick;
scope++;c.discoveryPage();staleApply();assert.equal(route,"assistant");assert.equal(drafts.length,beforeNavDrafts);
await flushWorkers();await node("#workers-chat-allow").onclick();proposal="delete_all";
await send("심심해");assert.equal(route,"assistant");assert.doesNotMatch(node("#discover-conversation").innerHTML,/delete_all|영화 열기/);
assert.equal(drafts.length,beforeNavDrafts);
console.log("PASS explicit model navigation, static payload, signed plain reply history, cancel/stale/unknown no action");

// User's actual Galaxy dialogue: ordinary phrasing uses the same signed
// provider session, one reply only, and no accidental venue lookup.
const naturalBodies=[];let naturalFailure=false;
const fixtureReplies={
 "안녕":"안녕, 나는 단둘이야.",
 "잘보내고 있지":"그럼, 잘 지내고 있어. 오늘은 어떤 하루였어?",
 "실내데이트가 하고싶어":"따뜻한 실내 데이트 좋지. 어느 지역에서 만나고 싶어?",
 "음 어디갈지모르겠어":"편안한 카페나 전시부터 생각해 볼까?"
};
c.fetch=async(path,request)=>{
 assert.equal(path,"/v1/workers-chat");const body=JSON.parse(request.body);naturalBodies.push(body);
 if(body.capability)return {ok:true,json:async()=>({ticket:proof()})};
 if(naturalFailure)return {ok:false,status:503,json(){throw Error("must not read provider body");}};
 return {ok:true,json:async()=>({reply:fixtureReplies[body.message],historyProof:proof(),proposal:body.message==="음 어디갈지모르겠어"?"open_explore":"none"})};
};
scope++;c.n.tab="assistant";route="assistant";c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();
const beforeNaturalSearch=submitted.length,beforeNaturalPlans=drafts.length;
for(const query of ["안녕","잘보내고 있지","실내데이트가 하고싶어","음 어디갈지모르겠어"]){
 const before=naturalBodies.length;const count=vm.runInContext("discoverSession.messages.length",c);
 await send(query);assert.equal(naturalBodies.length,before+1);assert.equal(naturalBodies.at(-1).message,query);
 assert.equal(vm.runInContext("discoverSession.messages.length",c),count+2);
 assert.equal(vm.runInContext("discoverSession.messages.at(-1).text",c),fixtureReplies[query]);
 assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"workers");
}
assert.equal(naturalBodies[2].history.turns[0].user,"안녕");
assert.equal(vm.runInContext("discoverSession.waiting.field",c),"area");
assert.doesNotMatch(node("#discover-conversation").innerHTML,/장소 이름을 찾으려는 건가요|어느 동네에서 데이트할까요/);
assert.match(node("#discover-conversation").innerHTML,/장소 찾기 열기/);assert.equal(route,"assistant");
assert.equal(submitted.length,beforeNaturalSearch);assert.equal(drafts.length,beforeNaturalPlans);
naturalFailure=true;const beforeFail=naturalBodies.length,countFail=vm.runInContext("discoverSession.messages.length",c);
await send("음 어디갈지모르겠어");assert.equal(naturalBodies.length,beforeFail+1);
assert.equal(vm.runInContext("discoverSession.messages.length",c),countFail+2);
assert.match(vm.runInContext("discoverSession.messages.at(-1).text",c),/AI 답변을 받지 못했어요/);
assert.equal(vm.runInContext("discoverSession.waiting.field",c),"area");
assert.equal(drafts.length,beforeNaturalPlans);assert.equal(route,"assistant");
console.log("PASS exact Galaxy dialogue, signed same session, single model reply, safe optional navigation and honest failure while pending");

// The user's next explicit message, not a reconnect button or hidden rerun,
// recovers after a known temporary provider/local capacity limit.
let recoveryClock=Date.now(),capacityMode="ok",recoveryBodies=[];
c.Date=class extends Date{static now(){return recoveryClock;}};
const recoveryProof=()=>Math.floor(recoveryClock/1000)+"."+"a".repeat(64);
c.fetch=async(_path,request)=>{const body=JSON.parse(request.body);recoveryBodies.push(body);
 if(body.capability)return {ok:true,json:async()=>({ticket:recoveryProof()})};
 if(capacityMode!=="ok")return {ok:false,status:capacityMode==="busy"?503:429,headers:{get:key=>key==="Retry-After"?"2":capacityMode==="busy"?"busy":"minute"},json(){throw Error("private");}};
 return {ok:true,json:async()=>({reply:"좋아요, 계속 이야기해요.",historyProof:recoveryProof(),proposal:"none"})};};
scope++;c.n.tab="assistant";c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();await send("안녕");
const recoveryHistory=vm.runInContext("JSON.stringify(discoverSession.workerHistory)",c),beforeRecoveryDrafts=drafts.length;
capacityMode="busy";await send("심심해");assert.equal(recoveryBodies.length,3);assert.match(node("#workers-chat-status").textContent,/새 메시지/);assert(node("#workers-chat-retry").hidden);assert.equal(vm.runInContext("JSON.stringify(discoverSession.workerHistory)",c),recoveryHistory);assert.equal(vm.runInContext("discoverSession.workerPermission.consent",c),true);
await send("고마워");assert.equal(recoveryBodies.length,3);assert.match(node("#discover-conversation").innerHTML,/요청이 몰렸어요/);
c.H("discover");c.n.tab="assistant";c.discoveryPage();await flushWorkers();assert.equal(recoveryBodies.length,3);assert(node("#workers-chat-retry").hidden);assert.match(node("#workers-chat-status").textContent,/새 메시지/);
recoveryClock+=2000;capacityMode="ok";await send("너 이름이 뭐야");assert.equal(recoveryBodies.length,4);assert.deepEqual(recoveryBodies.at(-1).history.turns.map(turn=>turn.user),["안녕"]);assert.equal(recoveryBodies.at(-1).message,"너 이름이 뭐야");assert.equal(node("#workers-chat-status").textContent,"");
capacityMode="rate_limit";await send("심심해");const oldPermission=vm.runInContext("discoverSession.workerPermission",c);assert(oldPermission.cooldown);c.clearDiscoverSession();assert(!oldPermission.cooldown);assert.equal(oldPermission.consent,false);assert.equal(drafts.length,beforeRecoveryDrafts);c.Date=Date;
console.log("PASS transient conversation recovery without reconnect, scoped navigation and invalidation");

// Optional Worker prose never changes the selected canonical option or Gemini schema.
for(const commentary of ["https://fixture.invalid","홍대에서 쉬어 보세요.","가격은 3만원이에요.","두 분이\n함께 즐겨 보세요.","카페에서 즐겨 보세요."]){
 if(commentary==="카페에서 즐겨 보세요.")assert(!c.discoverSafeCourseCommentary(commentary,[{group:"food"}]));
 else assert(!c.discoverSafeCourseCommentary(commentary,[{group:"cafe"}]));
}
const validCommentary="두 분이 함께 여유롭게 즐겨 보세요.";
const narrativeCourses=vm.runInContext('(()=>{const options=discoverCourseOptions("홍대 데이트 코스 2곳 추천"), candidates=discoverPublicCandidates("hongdae");return discoverCourseAlternatives(options,discoverRankedCourse(options,candidates).list,candidates);})()',c);
assert(narrativeCourses.length>=2);
const narrativeSelect=async(commentary,narrative)=>c.discoverProviderChoose(narrativeCourses,"none",{signal:new AbortController().signal,current:()=>true,quotaScope:"narrative-fixture",narrative,post:async body=>body.capability?{ticket:testTicket}:({index:0,reason:"short_route",commentary})});
const reasonRows=narrativeCourses.map(rows=>c.discoverProviderMetres(rows));
const safeSelection=await c.discoverProviderChoose(narrativeCourses,"none",{signal:new AbortController().signal,current:()=>true,quotaScope:"safe-narrative",narrative:true,post:async body=>body.capability?{ticket:testTicket}:({index:reasonRows.indexOf(Math.min(...reasonRows)),reason:"short_route",commentary:validCommentary})});
assert.equal(safeSelection.commentary,validCommentary);
const unsafeSelection=await c.discoverProviderChoose(narrativeCourses,"none",{signal:new AbortController().signal,current:()=>true,quotaScope:"unsafe-narrative",narrative:true,post:async body=>body.capability?{ticket:testTicket}:({index:reasonRows.indexOf(Math.min(...reasonRows)),reason:"short_route",commentary:"가게 가격은 3만원이에요."})});
assert(unsafeSelection.rows.length>=2);assert(!( "commentary" in unsafeSelection));
assert.equal(await narrativeSelect(validCommentary,false),null,"Gemini rejects unexpected narration field");
console.log("PASS optional Worker commentary guarded independently, Gemini schema unchanged");

for(const [text,groups] of [["식사를 하고 카페에서 커피를 마시며 이야기를 나눠 보세요.",["food","cafe"]],["식사 후 카페에서 이야기를 나눠 보세요.",["food","cafe"]],["카페에서 잠깐 쉬어 가면 어때요?",["cafe"]],["전시를 보고 함께 차를 마시며 쉬어 보세요.",["culture","cafe"]],["카페에서 함께 얘기를 나누면 좋겠어요.",["cafe"]]])assert(c.discoverSafeCourseCommentary(text,groups.map(group=>({group}))),text);
for(const [text,groups] of [["식사를 하고 카페에서 커피를 마시며 이야기를 나눠 보세요.",["cafe","food"]],["식사 후 쉬어 보세요.",["food"]],["먼저 카페에서 쉬어 보세요.",["food","cafe"]]])assert(!c.discoverSafeCourseCommentary(text,groups.map(group=>({group}))),text);

// Actual user-facing daily quota message distinguishes only observed reason;
// same-seat return retains fixed reason without auto-inference or raw diagnostics.
scope++;c.n.tab="assistant";const quotaBodies=[];let quotaCause="seat_day";
c.fetch=async(_path,request)=>{const body=JSON.parse(request.body);quotaBodies.push(body);return body.capability?{ok:true,json:async()=>({ticket:proof()})}:{ok:false,status:429,headers:{get:key=>key==="X-Danduri-AI-Status"?"daily":key==="X-Danduri-AI-Reason"?quotaCause:"123"},json(){throw Error("private");}};};
c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();await send("안녕");
assert.equal(quotaBodies.length,2);assert.match(node("#workers-chat-status").textContent,/내 AI 요청 한도.*오전 9시/);assert.match(node("#discover-conversation").innerHTML,/내 AI 요청 한도.*오전 9시/);
c.H("discover");c.n.tab="assistant";c.discoveryPage();await flushWorkers();assert.equal(quotaBodies.length,2);assert.match(node("#workers-chat-status").textContent,/내 AI 요청 한도/);
const oldQuota=vm.runInContext("discoverSession.workerPermission",c);c.clearDiscoverSession();assert(!("quotaReason" in oldQuota));
console.log("PASS actual quota reason display and scope-bound no automatic inference");

// Actual screenshot sequence: ordinary AI questions with temporal words
// must never mutate the accepted course or duplicate its visible card.
scope++;c.n.tab="assistant";c.window.DanduriWeb=true;route="assistant";
let boundaryMode="ok",boundaryBodies=[];
const boundaryReplies={
 "안녕":"나는 단둘이야. 오늘 어떤 기분이야?",
 "기분좋지 데이트 코스 짜고싶어":"좋아요. 어느 동네에서 데이트할까요?",
 "성수?":"성수 좋죠. 식사와 카페 아니면 전시나 체험도 해 볼까요?",
 "리뷰 많은 곳으로 해줘 조용한 곳이면 좋겠어":"후기 수는 직접 확인할 수 없지만 조용하게 쉬고 싶다면 전시와 카페를 비교해 보는 건 어때요?",
 "오늘 뭐해":"두 분의 이야기를 듣고 있어요.",
 "그렇구나 오늘 날씨는어때":"실시간 날씨를 확인할 수 없어요. 외출 전에 예보를 확인해 보세요.",
 "오늘 날씨는 어떠냐":"실시간 날씨는 알 수 없어요.",
 "내일 비 와?":"실시간 예보는 확인할 수 없어요.",
 "내일 시간 있어?":"여기서 언제든 대화할 수 있어요."
};
c.fetch=async(path,request)=>{
 assert.equal(path,"/v1/workers-chat");const body=JSON.parse(request.body);boundaryBodies.push(body);
 if(body.capability)return {ok:true,json:async()=>({ticket:proof()})};
 if(body.kind==="choose_course")return {ok:false,status:503,headers:{get:()=>null},json(){throw Error("private");}};
 if(boundaryMode!=="ok")return {ok:false,status:boundaryMode==="quota"?429:503,headers:{get:key=>key==="X-Danduri-AI-Reason"?"seat_day":boundaryMode==="busy"?(key==="X-Danduri-AI-Status"?"busy":key==="Retry-After"?"2":null):null},json(){throw Error("private");}};
 return {ok:true,json:async()=>({reply:boundaryReplies[body.message],historyProof:proof(),proposal:body.message.startsWith("리뷰")?"open_explore":"none"})};
};
c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();
await send("안녕");await send("기분좋지 데이트 코스 짜고싶어");
assert.match(log(),/어느 동네/);
await send("성수?");assert.match(log(),/알아서 추천/);
await send("알아서 추천");assert.equal(ids().length,3);assert.match(conditions(),/seongsu/);
const boundaryPlan=accepted(),boundaryDrafts=drafts.length,boundarySearches=submitted.length;
const boundaryCards=()=>vm.runInContext("discoverSession.messages.filter(m=>m.course).length",c);
const cardsBefore=boundaryCards();
for(const query of ["리뷰 많은 곳으로 해줘 조용한 곳이면 좋겠어","오늘 뭐해","그렇구나 오늘 날씨는어때","오늘 날씨는 어떠냐","내일 비 와?","내일 시간 있어?"]){
 const before=boundaryBodies.length;
 await send(query);assert.equal(boundaryBodies.length,before+1,query);
 assert.equal(boundaryBodies.at(-1).message,query);
 assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"workers");
 assert.deepEqual(accepted(),boundaryPlan);assert.equal(boundaryCards(),cardsBefore);
 assert.equal(drafts.length,boundaryDrafts);assert.equal(submitted.length,boundarySearches);
}
assert.match(log(),/후기 수는 직접 확인할 수 없/);assert.match(log(),/리뷰·혼잡도는 확인하지 못했어요/);
assert.match(log(),/실시간 날씨를 확인할 수 없/);assert.equal((log().match(/실시간 날씨는 확인하지 못했어요/g)||[]).length,3);
assert(!boundaryBodies.some(body=>body.history?.turns.some(pair=>pair.user==="알아서 추천")));assert(boundaryBodies.some(body=>body.message==="성수?"));
const beforeDateEdit=boundaryBodies.length;
await send("내일로 바꿔줘");assert.equal(boundaryBodies.length,beforeDateEdit);
assert.match(conditions(),/2027-01-02/);assert.deepEqual(ids(),boundaryPlan.ids);
const afterDateEdit=accepted(),afterDateCards=boundaryCards();
const boundaryClock=Date.now();let clock=boundaryClock;
c.Date=class extends Date{static now(){return clock;}};
boundaryMode="busy";const beforeBusy=boundaryBodies.length;
await send("그렇구나 오늘 날씨는어때");assert.equal(boundaryBodies.length,beforeBusy+1);
assert.deepEqual(accepted(),afterDateEdit);assert.equal(boundaryCards(),afterDateCards);assert.match(log(),/요청이 몰렸어요/);
await send("오늘 뭐해");assert.equal(boundaryBodies.length,beforeBusy+1,"no automatic repeat during cooldown");
assert.deepEqual(accepted(),afterDateEdit);
clock+=2000;boundaryMode="quota";
await send("리뷰 많은 곳으로 해줘 조용한 곳이면 좋겠어");assert.deepEqual(accepted(),afterDateEdit);
assert(boundaryCards()>=1&&boundaryCards()<=afterDateCards,"old card may age out, no duplicated card");assert.match(log(),/한도/);
const afterQuota=boundaryBodies.length;
await send("그렇구나 오늘 날씨는어때");assert.equal(boundaryBodies.length,afterQuota);
assert.deepEqual(accepted(),afterDateEdit);assert(boundaryCards()>=1&&boundaryCards()<=afterDateCards);assert.equal(drafts.length,boundaryDrafts);c.Date=Date;
// Separate unavailable-session case must not repeat the old plan either.
scope++;c.n.tab="assistant";c.window.DanduriWeb=false;c.discoveryPage();
await send("성수 데이트 코스 3곳 추천");const offlinePlan=accepted(),offlineCards=boundaryCards();
await send("오늘 날씨는 어때");assert.deepEqual(accepted(),offlinePlan);assert.equal(boundaryCards(),offlineCards);
assert.match(log(),/실시간 날씨를 확인할 수 없어요/);
assert.equal(drafts.length,boundaryDrafts);
console.log("PASS exact active-course screenshot dialogue, genuine review/quiet guidance, temporal questions, explicit date edit, no phantom cards, quota/offline preservation");

// Model-led v2 proposal: no action params; only the scoped explicit user tap may request one chooser.
const proposalBodies=[];let selectedProposal="preview_course";
c.window.DanduriWeb=true;c.window.location={protocol:"https:"};c.fetch=async(path,request)=>{
 assert.equal(path,"/v1/workers-chat");const body=JSON.parse(request.body);proposalBodies.push(body);
 assert(!body.kind||body.kind==="choose_course");
 if(body.kind==="choose_course"){
   assert.deepEqual(Object.keys(body).sort(),["consent","consentVersion","courses","intent","kind","narrativeVersion","ticket"]);
   const rows=body.courses[1].map(id=>c.ga(id));
   const reason=new Set(rows.map(p=>p.group)).size>=2?"varied_stops":"short_route";
   return {ok:true,json:async()=>({index:1,reason})};
 }
 return body.capability?{ok:true,json:async()=>({ticket:proof()})}:{ok:true,json:async()=>({reply:"코스를 미리 볼까요?",historyProof:proof(),proposal:selectedProposal})};
};
scope++;c.n.tab="assistant";c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();
const proposalDrafts=drafts.length;
await send("홍대 데이트 코스 추천");assert.equal(proposalBodies.length,2);assert.equal(proposalBodies.at(-1).proposalVersion,2);
assert.equal(ids().length,0);assert.match(log(),/코스 미리보기/);assert.equal(drafts.length,proposalDrafts);
const oldProposalApply=node("#discover-context-apply").onclick;
await node("#discover-context-apply").onclick();assert(ids().length>=2);assert.equal(proposalBodies.length,4);assert.equal(drafts.length,proposalDrafts);
assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"workers");
assert.deepEqual(ids(),proposalBodies.at(-1).courses[1],"preview requires deliberate tap, then exactly one validated nonfirst AI choice");
const acceptedProposal=accepted();
oldProposalApply();assert.deepEqual(accepted(),acceptedProposal);
await send("오늘 뭐해");assert.equal(proposalBodies.length,5);assert.deepEqual(accepted(),acceptedProposal);assert.doesNotMatch(log(),/id="discover-context-apply"/);
node("#discover-new-chat").onclick();await send("홍대 데이트 코스 추천");
await send("노래 추천해줘");assert.equal(ids().length,0);assert.doesNotMatch(log(),/id="discover-context-apply"/);
assert.equal(vm.runInContext("discoverSession.waiting.field",c),"preference");
node("#discover-new-chat").onclick();await send("홍대 데이트 코스 추천");const staleProposal=node("#discover-context-apply").onclick;
scope++;c.discoveryPage();staleProposal();assert.equal(ids().length,0);assert.equal(drafts.length,proposalDrafts);
await flushWorkers();await node("#workers-chat-allow").onclick();await send("홍대 데이트 코스 추천");
const expiringApply=node("#discover-context-apply").onclick,expiryCalls=proposalBodies.length;
const expiryClock=Date.now();c.Date=class extends Date{static now(){return expiryClock+120001;}};
await expiringApply();c.Date=Date;
assert.equal(ids().length,0);assert.equal(proposalBodies.length,expiryCalls);assert.equal(drafts.length,proposalDrafts);
node("#discover-new-chat").onclick();await send("홍대 데이트 코스 추천");
vm.runInContext("ot=[]",c);let finishPreviewCatalog;c.ke=()=>new Promise(resolve=>{finishPreviewCatalog=resolve;});
const pendingPreview=node("#discover-context-apply").onclick();
node("#workers-chat-toggle").onclick();node("#workers-chat-revoke").onclick();
vm.runInContext("ot=ROWS.map(Ss)",c);finishPreviewCatalog();await pendingPreview;
assert.equal(ids().length,0);assert.equal(drafts.length,proposalDrafts);


console.log("PASS model-first v2 explicit course proposal, zero automatic second inference, deliberate tap selects real AI course, stale/ordinary action guard");

// Explicit alternate and fixed-slot recommendation both compare verified options
// using a single chosen provider and never silently write the draft.
scope++;c.n.tab="assistant";c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();
const stage2Bodies=[];let stage2Mode="valid",finishStage2;
c.datePost=async()=>{throw Error("no second provider");};
c.fetch=async(path,request)=>{
  assert.equal(path,"/v1/workers-chat");const body=JSON.parse(request.body);stage2Bodies.push(body);
  if(body.capability)return {ok:true,json:async()=>({ticket:proof()})};
  assert.equal(body.kind,"choose_course");
  assert.deepEqual(Object.keys(body).sort(),["consent","consentVersion","courses","intent","kind","narrativeVersion","ticket"]);
  if(stage2Mode==="quota"||stage2Mode==="minute")return {ok:false,status:429,headers:{get:key=>key==="X-Danduri-AI-Status"&&stage2Mode==="minute"?"minute":key==="Retry-After"?"30":null},json(){throw Error("private");}};
  if(stage2Mode==="hold")return new Promise(resolve=>{finishStage2=()=>resolve({ok:true,json:async()=>({index:1,reason:"varied_stops"})});});
  const rows=body.courses[1].map(id=>c.ga(id));
  const reason=new Set(rows.map(p=>p.group)).size>=2?"varied_stops":"short_route";
  return {ok:true,json:async()=>({index:stage2Mode==="invalid"?99:1,reason})};
};
const stage2Count=()=>stage2Bodies.filter(body=>body.kind==="choose_course").length;
const stage2Drafts=drafts.length;
await send("홍대 식사와 카페 데이트 코스 3곳 추천");
assert.equal(stage2Count(),1);assert.deepEqual(ids(),stage2Bodies.at(-1).courses[1]);
const initialStage2=ids();
await send("다른 코스 추천해줘");assert.equal(stage2Count(),2);
assert.deepEqual(ids(),stage2Bodies.at(-1).courses[1]);assert(ids().some(id=>!initialStage2.includes(id)));
const previousStage2=ids();
const criteriaStage2=vm.runInContext("discoverSession.options",c);
const currentRows=previousStage2.map(id=>c.ga(id)),availableRows=c.discoverPublicCandidates(criteriaStage2.area);
const findSlot=()=>{
 for(let slot=0;slot<currentRows.length;slot++){
   const accepts=rows=>rows.length===currentRows.length&&rows.every((r,i)=>i===slot?r.group===currentRows[i].group&&!previousStage2.includes(r.id):r.id===currentRows[i].id);
   const first=availableRows.filter(p=>p.group===currentRows[slot].group&&!previousStage2.includes(p.id)).map(p=>currentRows.map((r,i)=>i===slot?p:r)).find(rows=>c.discoverCourseAllowed(criteriaStage2,rows));
   if(first&&c.discoverCourseAlternatives(criteriaStage2,first,availableRows,accepts,[slot]).length>=2)return slot;
 }
 return -1;
};
const slotStage2=findSlot();assert(slotStage2>=0,"actual alternate route has a feature-distinct fixed-slot choice");
await send((slotStage2+1)+"번만 바꿔줘");
assert.equal(stage2Count(),3);assert.deepEqual(ids(),stage2Bodies.at(-1).courses[1]);
assert(ids().every((id,i)=>i===slotStage2?id!==previousStage2[i]:id===previousStage2[i]));
assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"workers");
assert.equal(drafts.length,stage2Drafts);
stage2Mode="invalid";await send("다른 코스 추천해줘");assert.equal(stage2Count(),4);
assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"");assert.match(log(),/기기에서/);
stage2Mode="hold";const savedStage2=ids(),inflightStage2=send("다른 코스 추천해줘");
for(let i=0;i<20&&!finishStage2;i++)await flushWorkers();
assert(finishStage2);node("#workers-chat-toggle").onclick();node("#workers-chat-revoke").onclick();
finishStage2();await inflightStage2;assert.deepEqual(ids(),savedStage2);assert.equal(drafts.length,stage2Drafts);
const revokedStage2=stage2Count();await send("다른 코스 추천해줘");assert.equal(stage2Count(),revokedStage2);
console.log("PASS stage2 validated nonfirst alternate/slot/preview, unchanged slots/order, malformed local fallback, one provider, consent revocation");

scope++;c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();
stage2Mode="minute";const beforeMinute=stage2Count();
await send("홍대 식사와 카페 데이트 코스 3곳 추천");assert.equal(stage2Count(),beforeMinute+1);
await send("다른 코스 추천해줘");assert.equal(stage2Count(),beforeMinute+1,"cooldown suppresses chooser, no provider switch");
scope++;c.discoveryPage();await flushWorkers();await node("#workers-chat-allow").onclick();
stage2Mode="quota";const beforeQuota=stage2Count();
await send("홍대 식사와 카페 데이트 코스 3곳 추천");assert.equal(stage2Count(),beforeQuota+1);
await send("다른 코스 추천해줘");assert.equal(stage2Count(),beforeQuota+1,"known daily chooser quota suppresses retry");
assert.equal(vm.runInContext("discoverSession.messages.at(-1).source",c),"");
assert.equal(drafts.length,stage2Drafts);
console.log("PASS stage2 shared cooldown/daily chooser gate, honest local result, no second provider");

// A negotiated v3 server. Synthetic responses only, actual app form, catalogue and chooser.
const v3Requests=[],v3Writes=drafts.length,v3Search=submitted.length;
let v3Proposal="none",v3Mode="",releaseV3;
const v3Chooser=c.fetch;
c.fetch=async(path,req)=>{
  assert.equal(path,"/v1/workers-chat");
  const body=JSON.parse(req.body);
  if(body.capability)return {ok:true,json:()=>({ticket:proof(),proposalVersion:3,webSearch:true,webSearchVersion:1})};
  v3Requests.push(body);
  if(body.kind==="choose_course")return v3Chooser(path,req);
  assert.equal(body.proposalVersion,3);assert.equal(body.webSearchVersion,1);
  assert(Object.keys(body).every(k=>["ticket","consent","message","history","historyVersion","proposalVersion","consentVersion","conversation","webSearchVersion"].includes(k)));
  if(v3Mode==="hold")await new Promise(resolve=>{releaseV3=resolve;});
  if(["minute","busy"].includes(v3Mode))return {ok:false,status:v3Mode==="minute"?429:503,
    headers:{get:key=>key==="Retry-After"?"5":key==="X-Danduri-AI-Status"?v3Mode:null}};
  if(v3Mode==="quota")return {ok:false,status:429,headers:{get:()=>null}};
  if(v3Mode==="unavailable")return {ok:false,status:503,headers:{get:()=>null}};
  if(v3Mode==="answer_invalid")return {ok:false,status:503,headers:{get:key=>key==="X-Danduri-AI-Status"?"answer_invalid":null}};
  if(v3Mode==="network")throw Error("synthetic offline");
  if(v3Mode==="scope")return {ok:false,status:403,headers:{get:()=>null}};
  const payload={reply:"우리 같이 생각해 봐요.",proposal:v3Proposal,historyProof:proof()};
  if(v3Mode==="args")payload.args={url:"invalid"};
  return {ok:true,json:()=>payload};
};
stage2Mode="valid";
const v3Start=async()=>{ c.clearDiscoverSession();
  scope++;c.n.tab="assistant";c.discoveryPage();await flushWorkers();
  await node("#workers-chat-allow").onclick();
};
const offerShown=()=>log().includes('id="discover-context-apply"');
const tapOffer=()=>node("#discover-context-apply").onclick();
const v3Turn=async(message,proposal="none",offer=false)=>{
  const count=v3Requests.length,before=ids();v3Proposal=proposal;
  await send(message);
  assert.equal(v3Requests.length,count+1,message);
  assert.equal(v3Requests.at(-1).message,message);
  assert.deepEqual(ids(),before,message);
  assert.equal(offerShown(),offer,message);
  assert.equal(drafts.length,v3Writes);
};
await v3Start();
await c.verifyDiscoverPreferenceAccess(c.coupleState);
node("#discover-taste-settings").onclick();tasteForm.onsubmit({preventDefault(){}});
assert.equal(tasteStorage.size,1);
for(const phrase of ["안녕","기분좋지"])await v3Turn(phrase,"preview_course");
await v3Turn("데이트 코스 짜고싶어","ask_course");
await v3Turn("홍대에서 카페랑 맛집","preview_course",true);
assert.equal(submitted.length,v3Search);
assert.equal(ids().length,0);
assert(!/mapo|내 취향|실내 우선|저장한|osm-/.test(JSON.stringify(v3Requests)));
assert.equal(v3Requests.at(-1).history.turns.length,2);
const expiredV3=node("#discover-context-apply").onclick;
await v3Turn("오늘 날씨는어때","preview_course");
await expiredV3();assert.equal(ids().length,0);
await v3Turn("리뷰 많고 조용한","open_explore");
await v3Turn("기분좋지","open_movies");
node("#discover-taste-settings").onclick();node("#discover-taste-clear").onclick();
await v3Turn("홍대 식사와 카페 데이트 코스 3곳 추천","preview_course",true);
const beforeV3Tap=v3Requests.length;
await tapOffer();assert.equal(v3Requests.length,beforeV3Tap+1);
assert.deepEqual(ids(),v3Requests.at(-1).courses[1]);
await v3Turn("다른 코스 추천해줘","preview_course",true);
await tapOffer();assert.deepEqual(ids(),v3Requests.at(-1).courses[1]);
const v3Old=ids();
await v3Turn((slotStage2+1)+"번만 바꿔줘","preview_course",true);
await tapOffer();
assert(ids().every((id,i)=>i===slotStage2?id!==v3Old[i]:id===v3Old[i]));
await v3Turn("다른 코스 추천해줘","none");
await v3Turn("영화 보여줘","open_movies",true);
assert.equal(c.n.tab,"assistant");
// Actual discoveryPage web offer, with a minimal DOM fixture and mock
// transport; no live queries, private context, or source navigation.
let webSection=null;
const createElement=tag=>({tag,children:[],textContent:"",isConnected:true,
  append(...children){this.children.push(...children);},setAttribute(key,value){this[key]=value;}});
c.document={hidden:false,createElement,createTextNode:value=>value};
c.URL=URL;
const webLog=node("#discover-conversation");
let previousHtml=webLog.innerHTML;
Object.defineProperty(webLog,"innerHTML",{get:()=>previousHtml,set:value=>{
  previousHtml=value;if(webSection)webSection.isConnected=false;webSection=null;
},configurable:true});
webLog.append=child=>{webSection=child;};
const children=value=>[value,...(value?.children||[]).flatMap(children)];
const element=(tag,text)=>children(webSection).find(x=>x?.tag===tag&&(text===undefined||x.textContent===text));
const webCalls=[],priorFetch=c.fetch;
const webProof=Math.floor(Date.now()/1000)+"."+"b".repeat(32)+"."+"a".repeat(64);
c.fetch=async(path,req)=>{
  if(path!=="/v1/tavily-search")return priorFetch(path,req);
  const data=JSON.parse(req.body);webCalls.push(data);
  assert.equal(req.mode,"same-origin");assert.equal(req.redirect,"error");
  return {ok:true,json:async()=>data.mode==="preview"?{query:"서울 성동구 전시",ticket:webProof}:
    {query:"서울 성동구 전시",status:"ok",sources:[{title:"합성 공개 출처",url:"https://tour.seoul.go.kr/fake",snippet:"공개 안내"}]}};
};
// Synthetic natural query, with no literal "search" keyword; the model enum
// alone offers the bounded public search. A separate fresh-view fixture
// below verifies the preceding four-turn conversation without aging out the
// existing 20-message bounded course-history test.
await v3Turn("지금 이 지역에서 볼 만한 전시가 있나요?","offer_web_search",false);
assert.equal(webCalls.length,0);assert(webSection);assert.equal(drafts.length,v3Writes);
element("button","웹 출처도 찾아보기").onclick();
await element("button","보낼 검색어 확인").onclick();assert.equal(webCalls.length,0);
const selects=children(webSection).filter(x=>x?.tag==="select");
selects[0].value="성동구";selects[0].onchange();selects[1].value="exhibition";selects[1].onchange();
element("input").checked=true;element("input").onchange();
await element("button","보낼 검색어 확인").onclick();
assert.deepEqual(webCalls,[{mode:"preview",district:"성동구",category:"exhibition",consent:true,consentVersion:1}]);
assert(element("strong","서울 성동구 전시"));assert(!element("a","원문 보기 ↗"));
const confirmWeb=element("button","웹 검색과 서울시 행사 확인");
await confirmWeb.onclick();
assert.deepEqual(webCalls[1],{mode:"search",district:"성동구",category:"exhibition",consent:true,consentVersion:1,ticket:webProof});
assert.equal(element("a","원문 보기 ↗").href,"https://tour.seoul.go.kr/fake");
assert.equal(element("a","원문 보기 ↗").rel,"noopener noreferrer");
assert.equal(drafts.length,v3Writes);
await confirmWeb.onclick();assert.equal(webCalls.length,2,"stale confirmation cannot re-send");
element("button","닫기").onclick();assert.equal(webSection,null);
await v3Turn("합성 카페 검색해줘","open_explore",true);assert.equal(webSection,null);
assert.equal(submitted.length,v3Search);await tapOffer();assert.equal(submitted.at(-1),"합성 카페");
c.fetch=priorFetch;
console.log("PASS model-offered public web source search: separate consent, local preview, single confirmed dispatch, safe link and no save");
await v3Turn("홍대 코스 추천","preview_course",true);
const beforeExpiry=v3Requests.length;
c.Date=class extends Date{static now(){return Date.now()+120001;}};
await tapOffer();c.Date=Date;assert.equal(v3Requests.length,beforeExpiry);
await v3Turn("홍대 코스 추천","preview_course",true);
const abandoned=node("#discover-context-apply").onclick;
node("#workers-chat-revoke").onclick();await abandoned();assert.equal(v3Requests.length,beforeExpiry+1);
const afterRevoke=v3Requests.length;
await send("기분좋지");assert.equal(v3Requests.length,afterRevoke);
assert.match(node("#workers-chat-status").textContent,/꺼져/);
await v3Start();
const beforePrivate=v3Requests.length;
for(const phrase of ["내 메모 좀 알려줘","우리집 주소는 어디야","작성 중인 일정 보여줘"]){
  await send(phrase);assert.equal(v3Requests.length,beforePrivate);
}
// An exact date/time/budget is never exported as a conversational message.
await v3Start();
await v3Turn("데이트 코스 짜고싶어","ask_course");
const privateCriteriaCount=v3Requests.length;
for(const text of ["5월 3일","14:30","3시로 바꿔줘","5만원으로","2월 30일","5 월 4 일"]){
  await send(text);
  assert.equal(v3Requests.length,privateCriteriaCount,text);
  assert.equal(ids().length,0,text);
  assert(!offerShown(),text);
  assert.match(node("#workers-chat-status").textContent,/앱 안에서만|외부 AI에 보내지 않았어요/);
  if(text==="2월 30일"||text==="5 월 4 일")assert.match(node("#workers-chat-status").textContent,/외부 AI에 보내지 않았어요/);
}
await v3Turn("홍대 최고야","preview_course");
await v3Turn("오늘 기분 좀 바꿔줘","preview_course");
await v3Turn("홍대에서 카페랑 맛집","preview_course",true);
assert(!/5월 3일|14:30|3시로|5만원|2월 30일|5 월 4 일/.test(JSON.stringify(v3Requests.slice(privateCriteriaCount))));
const explicitPrivateTap=v3Requests.length;
await tapOffer();assert.equal(drafts.length,v3Writes);
assert(ids().length>=2);assert.match(conditions(),/2027-05-03/);assert.match(conditions(),/14:30/);
assert(v3Requests.slice(explicitPrivateTap).every(body=>body.kind==="choose_course"&&!body.message));
await v3Start();
const privateMessages=v3Requests.filter(body=>body.message).length;
for(const text of ["5월 3일 홍대 데이트 코스 추천","오늘 홍대 데이트 코스 2곳 추천","모레 홍대 데이트 코스 2곳 추천"]){
  await send(text);assert.equal(v3Requests.filter(body=>body.message).length,privateMessages);
}
assert.match(conditions(),/2027-01-03/,"모레 is parsed locally, not silently today");
assert.equal(drafts.length,v3Writes);
await v3Start();
await v3Turn("홍대 코스 추천","preview_course",true);
const wrongSeat=node("#discover-context-apply").onclick;
const beforeSeat=v3Requests.length;
scope++;await wrongSeat();assert.equal(v3Requests.length,beforeSeat);
for(const mode of ["args","quota","invalid"]){
  await v3Start();v3Mode=mode;
  await v3Turn("홍대 코스 추천",mode==="invalid"?"save":"preview_course");
  assert(!vm.runInContext("discoverSession.workerHistory.turns",c));
}
await v3Start();v3Mode="hold";v3Proposal="preview_course";
const submitV3=node("button[type=submit]"),draftV3=node("#discover-query");
const heldReply=send("홍대 코스 추천");await flushWorkers();
assert.equal(submitV3.disabled,true);
const heldCount=v3Requests.length;
await send("다음에 보낼 문장");
assert.equal(v3Requests.length,heldCount);
releaseV3();await heldReply;
assert.equal(submitV3.disabled,false);
assert.equal(draftV3.value,"다음에 보낼 문장");
v3Mode="network";await send("안녕");
assert.equal(submitV3.disabled,false);
assert.equal(node(".workers-chat-status-row").hidden,true);
assert.match(log(),/discover-turn-notice.*연결에 실패해/);
await v3Start();v3Mode="hold";
const revokedReply=send("안녕");await flushWorkers();
assert(submitV3.disabled);
node("#workers-chat-revoke").onclick();releaseV3();await revokedReply;
assert.equal(submitV3.disabled,false);
await v3Start();
const v3Pending=send("홍대 코스 추천");
await flushWorkers();assert(submitV3.disabled);c.clearDiscoverSession();
assert.equal(submitV3.disabled,false);
releaseV3();await v3Pending;
assert.equal(log(),"");assert.equal(drafts.length,v3Writes);
console.log("PASS v3 model-first dialogue, private taste, explicit actions, slots, expiry, quota and logout");

// Reproduce the deployed screenshot: one genuine response, a transient
// provider failure, then ordinary course/review requests continue via AI.
await v3Start();v3Mode="";
await v3Turn("안녕");
const retainedV3=JSON.stringify(vm.runInContext("discoverSession.workerHistory",c));
v3Mode="answer_invalid";await v3Turn("기분 좋지");
assert.match(log(),/대화 연결은 유지/);
assert.equal(JSON.stringify(vm.runInContext("discoverSession.workerHistory",c)),retainedV3);
assert.equal(vm.runInContext("discoverSession.workerPermission.consent",c),true);
assert.equal(ids().length,0);
assert.match(log(),/다시 보내기/);
const invalidRetry=node("#discover-retry-turn").onclick,invalidCount=v3Requests.length;
draftV3.value="별도 입력";draftV3.oninput();
v3Mode="";await Promise.all([invalidRetry(),invalidRetry()]);
assert.equal(v3Requests.length,invalidCount+1);
assert.equal(v3Requests.at(-1).message,"기분 좋지");
assert.equal(draftV3.value,"별도 입력");
assert.doesNotMatch(log(),/답변 미수신|다시 보내기/);
v3Mode="";await v3Turn("데이트코스 짜고싶어","ask_course");
assert.equal(v3Requests.at(-1).history.turns.at(-1).user,"기분 좋지");
assert.doesNotMatch(log(),/어느 동네에서 데이트할까요|기기 안내/);
await v3Turn("너가 막 고르지말고 네이버 리뷰 많은거로 추천좀","none");
assert.equal(ids().length,0);assert.equal(drafts.length,v3Writes);
v3Mode="args";await v3Turn("또 알려줘");
assert(!vm.runInContext("discoverSession.workerHistory.turns",c));
assert.equal(vm.runInContext("discoverSession.workerPermission.consent",c),true);
v3Mode="network";await v3Turn("안녕");
v3Mode="";await v3Turn("고마워");
assert(!v3Requests.at(-1).history);
v3Mode="scope";await v3Turn("다시 추천해줘");
assert.equal(vm.runInContext("discoverSession.workerPermission.consent",c),false);
const afterTerminal=v3Requests.length;
await send("데이트코스 짜고싶어");
assert.equal(v3Requests.length,afterTerminal);assert.equal(ids().length,0);
assert.match(node("#workers-chat-status").textContent,/로그인|보안 연결/);
console.log("PASS deployed v3 screenshot recovery: one explicit new inference, preserved valid history, invalid history cleared, terminal scope never sends or silently plans");

// Reopening a consented conversation can fail its expired-ticket probe.
// A new explicit message, not a redraw or old message, reconnects once.
await v3Start();v3Mode="";await v3Turn("안녕");
{
  const beforeHistory=JSON.stringify(vm.runInContext("discoverSession.workerHistory",c));
  const savedFetch=c.fetch;let unavailable=true,probes=0;
  c.fetch=async(path,req)=>{
    if(path==="/v1/workers-chat"&&JSON.parse(req.body).capability){
      probes++;if(unavailable)return {ok:false,status:503,headers:{get:()=>null}};
    }
    return savedFetch(path,req);
  };
  vm.runInContext('discoverSession.workerPermission.ticket=(Math.floor(Date.now()/1000)-241)+"."+"a".repeat(64)',c);
  c.discoveryPage();await flushWorkers();
  assert.equal(probes,1);
  assert.equal(vm.runInContext("discoverSession.workerPermission.status",c),"unavailable");
  assert.equal(vm.runInContext("discoverSession.workerPermission.consent",c),true);
  assert.equal(JSON.stringify(vm.runInContext("discoverSession.workerHistory",c)),beforeHistory);
  c.discoveryPage();await flushWorkers();assert.equal(probes,1);
  unavailable=false;const n=v3Requests.length;
  await send("고마워");await flushWorkers();
  assert.equal(probes,2);assert.equal(v3Requests.length,n+1);
  assert.equal(v3Requests.at(-1).message,"고마워");
  assert.equal(v3Requests.at(-1).history.turns.at(-1).user,"안녕");
  assert.equal(vm.runInContext("discoverSession.workerPermission.status",c),"ok");
  assert.equal(drafts.length,v3Writes);c.fetch=savedFetch;
}
console.log("PASS same-seat expired readiness recovery: no redraw probe, one explicit new turn, signed history and no draft write");
// The five-second gate is local. A timer can update controls but cannot send.
await v3Start();v3Mode="";v3Proposal="none";
let nowV3=Date.now(),tickV3;
c.Date=class extends Date{static now(){return nowV3;}};
c.setTimeout=(fn,ms)=>ms===1000?(tickV3=fn,undefined):setTimeout(fn,ms);
await send("안녕");await send("데이트코스 짜줘");
v3Mode="minute";await send("너 이름이 뭐야?");
const blockedV3=v3Requests.length,failedLog=log(),retryName=node("#discover-retry-turn").onclick;
assert.match(failedLog,/답변 미수신/);assert.match(failedLog,/다시 보내기/);
assert.match(node("#workers-chat-status").textContent,/5초/);
for(const draft of ["나 성수 가보고싶어","안녕","안녕"]){
  await send(draft);assert.equal(draftV3.value,draft);assert(submitV3.disabled);
  assert.equal(log(),failedLog);
}
await retryName();assert.equal(v3Requests.length,blockedV3);
draftV3.value="5만원으로";draftV3.oninput();assert(!submitV3.disabled);
draftV3.value="나 성수 가보고싶어";draftV3.oninput();assert(submitV3.disabled);
nowV3+=4000;tickV3();assert.match(node("#workers-chat-status").textContent,/1초/);
nowV3+=1000;tickV3();assert(!submitV3.disabled);assert.equal(v3Requests.length,blockedV3);
assert.equal(log(),failedLog);assert(!node("#discover-retry-turn").disabled);
v3Mode="";await Promise.all([retryName(),retryName()]);
assert.equal(v3Requests.length,blockedV3+1);
assert.equal(v3Requests.at(-1).message,"너 이름이 뭐야?");
assert.deepEqual(v3Requests.at(-1).history.turns.map(t=>t.user),["안녕","데이트코스 짜줘"]);
assert.equal(draftV3.value,"나 성수 가보고싶어");
assert.equal(log().split("너 이름이 뭐야?").length,2);
assert.doesNotMatch(log(),/답변 미수신|다시 보내기/);
await v3Start();v3Mode="";v3Proposal="ask_course";
await send("데이트 코스 짜줘");
v3Mode="minute";await send("너 이름이 뭐야?");
const beforeLocal=v3Requests.length,oldRetry=node("#discover-retry-turn").onclick;
const statusV3=()=>node("#workers-chat-status").textContent;
await send("5만원으로");
assert.equal(draftV3.value,"");assert.match(statusV3(),/앱 안에서만.*5초/);
const detailV3=statusV3().split(" AI 요청")[0];
draftV3.value="나 성수 가보고싶어";draftV3.oninput();
assert(submitV3.disabled);assert.match(statusV3(),/5초/);
nowV3+=4000;tickV3();assert.equal(statusV3(),detailV3+" AI 요청이 많아요. 1초 뒤에 보낼 수 있어요.");
nowV3+=1000;tickV3();await oldRetry();
assert.equal(statusV3(),detailV3);assert(!submitV3.disabled);
assert.equal(draftV3.value,"나 성수 가보고싶어");assert.equal(v3Requests.length,beforeLocal);
v3Mode="";v3Proposal="none";await send(draftV3.value);
assert.equal(v3Requests.length,beforeLocal+1);assert.equal(statusV3(),"");
assert(!JSON.stringify(v3Requests.at(-1)).includes("5만원"));
for(const event of ["new","revoke","seat","terminal","logout"]){
  await v3Start();v3Mode="busy";await send("안녕");
  const stale=node("#discover-retry-turn").onclick;
  assert.match(log(),/다시 보내기/);nowV3+=5000;tickV3();
  if(event==="new")node("#discover-new-chat").onclick();
  if(event==="revoke")node("#workers-chat-revoke").onclick();
  if(event==="seat")scope++;
  if(event==="terminal"){v3Mode="scope";await send("새 질문");assert.doesNotMatch(log(),/다시 보내기/);}
  if(event==="logout")c.clearDiscoverSession();
  const unchanged=v3Requests.length;await stale();assert.equal(v3Requests.length,unchanged);
}
c.setTimeout=setTimeout;c.Date=Date;
console.log("PASS v3 cooldown preflight, explicit single retry, draft, signed history, stale/terminal guards");

c.placeThumbnail=()=>"<span></span>";c.T=url=>url;
v3Mode="";await v3Start();
for(const query of ["안녕","공부도 하고","추워서 실내 데이트","은평구 구산동 쪽","응응 보여줘"])await v3Turn(query);
await v3Turn("카페 먼저 보여줘","open_explore",true);
await v3Turn("한옥?","open_explore",true);
await v3Turn("너가 리뷰 보고 좋은 곳 몇 개 추천 좀 해줘","open_explore",true);
const placeCalls=v3Requests.length;
await tapOffer();
assert.equal(placeCalls,v3Requests.length);
assert.match(log(),/이름에 ‘한옥’/);assert.doesNotMatch(log(),/near-add-/);
assert.match(log(),/다른 후보 보기/);await tapOffer();assert.equal(placeCalls,v3Requests.length);
const nearIndex=vm.runInContext("discoverSession.messages.length-1",c);
const nearbyIds=Array.from(vm.runInContext("discoverSession.messages.at(-1).nearby.ids",c));
assert.equal(nearbyIds.length,3);
assert(nearbyIds.every(id=>rows.some(p=>p[0]===id&&p[3]==="cafe"&&p[2]==="eunpyeong")));
node("#discover-course-map-near-"+nearIndex).onclick();
assert.deepEqual(Array.from(mapPoints),nearbyIds);c.n.closeDiscoverCourseMap();
const stalePick=node("#near-add-"+nearIndex+"-0").onclick;
await v3Turn("카페 먼저 보여줘","open_explore",true);await tapOffer();
assert(Array.from(vm.runInContext("discoverSession.messages.at(-1).nearby.ids",c)).every(id=>!nearbyIds.includes(id)));
scope++;stalePick();assert.equal(drafts.length,v3Writes);
await v3Start();
for(const query of ["오롯 식당가보고 싶어","오롯 데이트 만들어줘","앱에 오롯 식당을 가는 데이트 만들어줘"])await v3Turn(query,"open_explore",true);
await tapOffer();assert.equal(submitted.at(-1),"오롯");assert.equal(drafts.length,v3Writes);
assert.match(log(),/같은 이름이 없어요/);
await v3Start();await v3Turn("오롯이김밥 식당 가보고 싶어","open_explore",true);await tapOffer();
assert.deepEqual(Array.from(vm.runInContext("discoverSession.messages.at(-1).nearby.ids",c)),["osm-n13930543847"]);
// Independent synthetic transcripts. Only a previously offered action may be tapped.
{
  const seed=async()=>{
    await v3Start();
    await v3Turn("안국");
    await v3Turn("식당 보여줘","open_explore",true);
    return node("#discover-context-apply").onclick;
  };
  const silent=async(text,proposal="open_explore")=>{
    const before=[submitted.length,webCalls.length];
    await v3Turn(text,proposal);
    assert.equal(vm.runInContext("discoverSession.messages.at(-1).text",c),"우리 같이 생각해 봐요.");
    assert.equal(webSection,null);
    assert.deepEqual([submitted.length,webCalls.length],before);
    assert.doesNotMatch(log(),/near-add-|지역 기준점에서 직선거리순/);
  };
  const requests=[
    "향수공방 가고 싶어","애견카페 가고 싶어","키즈카페 가고 싶어","방탈출카페 추천해줘","방탈출카페 갈래",
    "향수 공방에 가 볼래요","도자기공방 좀 알려줘","가죽 공방 가자","반지공방을 추천해 주세요",
    "방 탈출 카페로 가고 싶다","보드 게임 카페에 가 보고 싶어","만화 카페 갈까?",
    "고양이 카페 가고 싶어요","드로잉카페 보여줘","VR 체험 하러 가자","유리 불기 체험 해 보고 싶어",
    "실내 양궁장 가고 싶어","클라이밍 하고 싶어","암벽 등반 해볼래","도예 수업 듣고 싶어",
    "채식식당 추천 좀","비건맛집 가볼래","북카페가고싶다","금속 세공 공방 가고싶어요",
    "안국 향수공방 추천해줘","식당 말고 수채화공방 갈래","키즈카페는 싫어","애견 카페 안 갈래",
    "방탈출카페 가지 말자","마술 카페로 바꿔줘","꽃꽂이 공방 어때?","보드게임카페가볼래"
  ];
  for(const request of requests){
    const stale=await seed();
    await silent(request);
    await stale();
    assert.doesNotMatch(log(),/near-add-|지역 기준점에서 직선거리순/);
    await silent("응 보여줘");
  }
  for(const proposal of ["none","preview_course","ask_course","offer_web_search"]){
    await seed();
    await silent("안국 유리공방 추천해줘",proposal);
  }
  for(const proposal of ["offer_web_search","none"]){
    await seed();
    await silent("안국 조향공방 검색해줘",proposal);
  }
  for(const [request,group] of [["카페 갈래","카페"],["음식점 가보고 싶어","맛집"],
      ["안국 카페에 가고 싶어","카페"],["안국에서 식당 가고 싶어","맛집"],["근처 카페 보여줘","카페"]]){
    await seed();
    await v3Turn(request,"open_explore",true);
    assert(log().includes("안국 근처 "+group),request);
  }
  await seed();
  await silent("보드게임 카페 가자");
  await v3Turn("안국 식당 갈래","open_explore",true);
  await v3Start();await v3Turn("달빛정원 식당 가보고 싶어","open_explore",true);
  assert.match(log(),/달빛정원 · 지점 확인/);
  await seed();
  await v3Turn("안국 조향공방 검색해줘","open_explore",true);
  const count=submitted.length;
  await tapOffer();
  assert.equal(submitted.length,count+1);
  assert.equal(submitted.at(-1),"안국 조향공방");
  console.log("PASS",requests.length,"qualified turns with stale callbacks, corrections and exact manual lookup");
}
// Observations only. Don't require the two independent defects to persist.
{
  const before=submitted.length;
  await v3Start();
  await v3Turn("안국");
  v3Proposal="preview_course";
  await send("안국에서 활쏘기와 카페 데이트 코스 추천해줘");
  if(offerShown()&&log().includes("코스 미리보기")){
    await tapOffer();
    console.log("K2 synthetic course groups",ids().map(id=>c.ga(id).group),
      "activity in title",ids().some(id=>/활쏘기|양궁/.test(c.ga(id).name)));
  }
  await v3Start();
  await v3Turn("안국");
  v3Proposal="open_explore";
  await send("근사한 식당 가보고 싶어");
  console.log("K3 synthetic adjective treated as name",log().includes("근사한 · 지점 확인"));
  assert.equal(submitted.length,before);
  assert.equal(drafts.length,v3Writes);
}
for(const term of ["방탈출","볼링장","클라이밍","유리공예","판화제작","가상서핑체험","천문관측"]){
  await v3Start();
  await v3Turn(term+" 껴있는 데이트하고싶어","ask_course");
  const count=submitted.length;
  await v3Turn("성수?","preview_course",true);
  assert.equal(submitted.length,count);assert.doesNotMatch(log(),/코스 미리보기/);
  await tapOffer();assert.equal(submitted.at(-1),"성수 "+term);
}
for(const phrase of ["데이트를 하고 싶어","사담을 하고 싶어","오늘은 공부를 하고 싶어"]){
  assert.equal(c.discoverRequiredSearch(phrase),null);
}
await v3Start();await v3Turn("그거 포함","ask_course");
await v3Turn("성수 유리공예 검색해줘","open_explore",true);
await tapOffer();assert.equal(submitted.at(-1),"성수 유리공예");
await v3Start();await v3Turn("판화제작 포함","ask_course");
await v3Turn("은평구 구산동 쪽","open_explore",true);
await tapOffer();assert.equal(submitted.at(-1),"구산동 판화제작");
for(const phrase of ["그거 꼭 포함해줘","장소 포함","공방이랑 영화관 포함","친구 집 포함","개인정보 넣어줘","회사주소 포함","1234 포함","어딘가 필수"]){
  assert.equal(c.discoverRequiredSearch(phrase)?.keyword,"",phrase);
}
for(const phrase of ["그거 포함","어딘가 필수","공방이랑 영화관 포함"]){
  const before=submitted.length;await v3Start();await v3Turn(phrase,"ask_course");
  await v3Turn("성수?","preview_course");assert.equal(submitted.length,before);
}
for(const event of ["new","cancel","revoke","expire","seat"]){
  await v3Start();await v3Turn("유리공예를 포함한 코스","ask_course");
  await v3Turn("성수?","preview_course",true);
  const old=node("#discover-context-apply").onclick,before=submitted.length;
  if(event==="new")node("#discover-new-chat").onclick();
  if(event==="cancel")node("#discover-context-cancel").onclick();
  if(event==="revoke")node("#workers-chat-revoke").onclick();
  if(event==="seat")scope++;
  if(event==="expire")c.Date=class extends Date{static now(){return Date.now()+120001;}};
  await old();c.Date=Date;assert.equal(submitted.length,before);
}
await v3Start();await v3Turn("도자기체험 넣어줘","ask_course");
await v3Turn("성수?","preview_course",true);
const oldTerm=node("#discover-context-apply").onclick;
await v3Turn("홍대?","open_explore",true);
const beforeSwitch=submitted.length;await oldTerm();assert.equal(submitted.length,beforeSwitch);
await tapOffer();assert.match(submitted.at(-1),/^홍대 도자기체험$/);
await v3Start();await v3Turn("은평구 구산동 쪽");await v3Turn("팝업 보여줘","open_explore",true);
await tapOffer();assert.match(log(),/찾지 못했어요/);assert.doesNotMatch(log(),/near-add-/);
await v3Start();await v3Turn("은평구 구산동 쪽");
v3Mode="quota";await v3Turn("카페 보여줘","open_explore");v3Mode="";
await v3Start();v3Proposal="none";
const catalogueBefore=c.$(),loadBefore=c.ke;
vm.runInContext("ot=[]",c);c.ke=async()=>{throw Error("synthetic offline");};
await v3Turn("은평구 구산동 쪽");
assert.match(node("#workers-chat-status").textContent,/장소 목록/);
c.ke=loadBefore;c.fixtureCatalogue=catalogueBefore;vm.runInContext("ot=fixtureCatalogue",c);
for(const event of ["expired","revoke","cancel","tab","new","seat"]){
  await v3Start();await v3Turn("은평구 구산동쪽");await v3Turn("카페 보여줘","open_explore",true);
  const old=node("#discover-context-apply").onclick;
  if(event==="expired")c.Date=class extends Date{static now(){return Date.now()+120001;}};
  if(event==="revoke")node("#workers-chat-revoke").onclick();
  if(event==="cancel")node("#discover-context-cancel").onclick();
  if(event==="tab")c.H("plans");
  if(event==="new")node("#discover-new-chat").onclick();
  if(event==="seat")scope++;
  await old();c.Date=Date;assert.doesNotMatch(log(),/near-add-/);
}
await v3Start();await v3Turn("은평구 구산동 쪽");await v3Turn("카페 보여줘","none");
await v3Turn("카페 보여줘","open_explore",true);await tapOffer();
const idx=vm.runInContext("discoverSession.messages.length-1",c);
node("#near-add-"+idx+"-1").onclick();assert.deepEqual(Array.from(drafts.at(-1).ids),[nearbyIds[1]]);
console.log("PASS model-selected local places, names, map IDs, scoped draft and cancellation");

// A pending web lookup may finish after abort, scope change or navigation;
// it must never render in the new view, and user actions cannot resend.
for(const event of ["new","seat","logout","revoke","tab"]){
  const workersFetch=c.fetch;let releaseWeb,webCount=0;
  c.fetch=async(path,req)=>{
    if(path!=="/v1/tavily-search")return workersFetch(path,req);
    webCount++;const data=JSON.parse(req.body);
    if(data.mode==="preview")return {ok:true,json:async()=>({query:"서울 마포구 카페",ticket:webProof})};
    await new Promise(resolve=>{releaseWeb=resolve;});
    return {ok:true,json:async()=>({query:"서울 마포구 카페",status:"ok",
      sources:[{title:"이전 화면 출처",url:"https://tour.seoul.go.kr/stale",snippet:"늦은 응답"}]})};
  };
  const writesBeforeWeb=drafts.length;
  await v3Start();v3Proposal="offer_web_search";await send("합성 카페 검색해줘");
  assert(!offerShown());assert.equal(drafts.length,writesBeforeWeb);
  element("button","웹 출처도 찾아보기").onclick();
  const inputs=children(webSection).filter(x=>x?.tag==="select");
  inputs[0].value="마포구";inputs[0].onchange();inputs[1].value="cafe";inputs[1].onchange();
  element("input").checked=true;element("input").onchange();
  await element("button","보낼 검색어 확인").onclick();
  const staleButton=element("button","이 검색어로 웹 검색");
  const inFlight=staleButton.onclick();
  for(let i=0;i<10&&!releaseWeb;i++)await flushWorkers();
  assert(releaseWeb);assert.equal(webCount,2);
  if(event==="new")node("#discover-new-chat").onclick();
  if(event==="seat"){scope++;c.discoveryPage();}
  if(event==="logout")c.clearDiscoverSession();
  if(event==="revoke")node("#workers-chat-revoke").onclick();
  if(event==="tab")c.H("plans");
  releaseWeb();await inFlight;await staleButton.onclick();
  assert.equal(webCount,2,event);assert(!element("strong","이전 화면 출처"),event);
  c.fetch=workersFetch;
}
console.log("PASS web search pending response cancellation on new chat, seat change, logout, consent revoke, and tab navigation");


// Synthetic multi-turn current-exhibition conversation in a fresh chat. A plain recovery
// result cannot trigger the separate web action, even when available.
await v3Start();
const writesBeforeNaturalWeb=drafts.length;
const callsBeforeNaturalWeb=v3Requests.length;
for(const message of ["안녕하세요","오늘 즐거운 날이야","이 동네에서 실내 데이트 하고 싶어"]){
  v3Proposal="none";await send(message);assert.equal(webSection,null);
}
const currentExhibition="지금 이 지역에서 볼 만한 전시가 있나요?";
v3Proposal="none";await send(currentExhibition);assert.equal(webSection,null);
v3Proposal="offer_web_search";await send(currentExhibition);
assert(element("button","웹 출처도 찾아보기"));
assert.equal(v3Requests.length,callsBeforeNaturalWeb+5);
assert.equal(drafts.length,writesBeforeNaturalWeb);
element("button","취소").onclick();
assert.equal(webSection,null);
console.log("PASS synthetic current exhibition dialogue, negotiated offer only, plain fallback none, no automatic search");

// Separate canonical public event lookup only after clicking a result.
await v3Start();
const eventWrites=drafts.length;
const officialDay=c.seoulDay(),officialEvent={id:"d".repeat(20),title:"합성 전시",venue:"합성 전시장",district:"마포구",kind:"전시",
  start:officialDay,end:officialDay,lat:37.554,lng:126.923,detail_url:"https://culture.seoul.go.kr/event/detail?id=123",price:"무료"};
let eventReads=0,eventPreview=null,eventWebUrl=officialEvent.detail_url,eventRows=[officialEvent];
const previousOpenEvent=c.openEvent;
c.openEvent=(id,options)=>{eventPreview={id,options};};
c.fetch=async(path,req)=>{
  if(path==="/v1/events?seoul_only=true"){
    eventReads++;assert.equal(req.method,"GET");assert.equal(req.body,undefined);
    return {ok:true,json:async()=>({status:"ok",source:"https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do",as_of:officialDay,events:eventRows})};
  }
  if(path!=="/v1/tavily-search")return priorFetch(path,req);
  const data=JSON.parse(req.body);
  return {ok:true,json:async()=>data.mode==="preview"?{query:"서울 마포구 전시",ticket:webProof}:
    {query:"서울 마포구 전시",status:"ok",sources:[{title:"합성 전시",url:eventWebUrl,snippet:"공개 안내"}]}};
};
v3Proposal="offer_web_search";await send("지금 볼 만한 합성 전시가 있나요?");
assert(webSection);assert(!offerShown());
element("button","웹 출처도 찾아보기").onclick();
const eventSelects=children(webSection).filter(x=>x?.tag==="select");
eventSelects[0].value="마포구";eventSelects[0].onchange();eventSelects[1].value="exhibition";eventSelects[1].onchange();
element("input").checked=true;element("input").onchange();
await element("button","보낼 검색어 확인").onclick();
assert.equal(eventReads,0);assert.equal(eventPreview,null);
await element("button","웹 검색과 서울시 행사 확인").onclick();
assert(element("small","웹 출처와 공식 링크 일치"));
assert.equal(eventReads,1);assert.equal(eventPreview,null);assert.equal(drafts.length,eventWrites);
element("button","상세·지도 보기").onclick();
assert.equal(eventPreview.id,officialEvent.id);assert.equal(eventPreview.options.verified.lat,37.554);assert(eventPreview.options.valid());
element("button","닫기").onclick();assert(!eventPreview.options.valid(),"dismiss invalidates verified selection");
assert.equal(drafts.length,eventWrites);
// Generic link has no identity match, but the already fetched public feed
// may show separately labeled official date candidates without any more calls.
eventWebUrl="https://culture.seoul.go.kr/";eventPreview=null;
eventRows=[officialEvent,{...officialEvent,id:"e".repeat(20),title:"독립 전시",detail_url:"https://culture.seoul.go.kr/event/detail?id=456",venue:"다른 공식 전시장"}];
v3Proposal="offer_web_search";await send("다른 공개 전시 정보도 찾아볼까요?");
assert(webSection);assert(!offerShown());
element("button","웹 출처도 찾아보기").onclick();
const alternativeSelects=children(webSection).filter(x=>x?.tag==="select");
alternativeSelects[0].value="마포구";alternativeSelects[0].onchange();alternativeSelects[1].value="exhibition";alternativeSelects[1].onchange();
element("input").checked=true;element("input").onchange();
await element("button","보낼 검색어 확인").onclick();
assert.equal(eventReads,1);
await element("button","웹 검색과 서울시 행사 확인").onclick();
assert.equal(eventReads,2);assert.equal(eventPreview,null);
assert(element("span","확인된 행사 2건"));assert(!element("small","웹 출처와 공식 링크 일치"));
assert.equal(children(webSection).filter(x=>x?.tag==="small"&&x.textContent.includes("웹 일치 미확인")).length,2);
const independentButtons=children(webSection).filter(x=>x?.tag==="button"&&x.textContent==="상세·지도 보기");
assert.equal(independentButtons.length,2);
independentButtons[0].onclick();const firstSelection=eventPreview;
assert(firstSelection.options.valid());
independentButtons[1].onclick();assert.equal(eventPreview.id,eventRows[1].id);
assert(!firstSelection.options.valid());assert(eventPreview.options.valid());
assert.equal(eventReads,2);assert.equal(drafts.length,eventWrites);
element("button","닫기").onclick();assert(!eventPreview.options.valid());
c.openEvent=previousOpenEvent;
c.fetch=priorFetch;
console.log("PASS negotiated official event source and independent candidates, explicit selection/date guard, no extra reads or saves");

// Screenshot-shaped dialogue with genuine but actionless model responses.
// Only the user's verified public enums survive a short affirmative followup.
const fallbackFetch=c.fetch,fallbackCalls=[],fallbackWrites=drafts.length;
c.fetch=async(path,req)=>{
  if(path!=="/v1/tavily-search")return fallbackFetch(path,req);
  const data=JSON.parse(req.body);fallbackCalls.push(data);
  return {ok:true,json:async()=>data.mode==="preview"?{query:"서울 성동구 전시",ticket:webProof}:
    {query:"서울 성동구 전시",status:"ok",sources:[{title:"합성 전시",snippet:"공개 안내",url:"https://culture.seoul.go.kr/fixture"}]}};
};
await v3Start();v3Proposal="none";
const fallbackBefore=v3Requests.length;
await send("안녕");await send("추워서 실내 데이트 하고 싶어");await send("성수 전시 검색해줘");
assert.equal(v3Requests.length,fallbackBefore+3);
assert(webSection);assert(children(webSection).some(x=>x?.tag==="p"&&x.textContent.includes("아직 검색하지 않았어요")));
assert.equal(fallbackCalls.length,0);
const detached=element("button","조건 변경").onclick;
await send("응 보여줘");
assert(webSection);assert.equal(fallbackCalls.length,0);
await detached();assert.equal(fallbackCalls.length,0);
assert(element("button","조건 변경"));
element("button","조건 변경").onclick();
const fallbackSelects=children(webSection).filter(x=>x?.tag==="select");
assert.equal(fallbackSelects[0].value,"성동구");assert.equal(fallbackSelects[1].value,"exhibition");assert.equal(fallbackSelects[2].value,"none");
assert.equal(element("input").checked,false);
await element("button","보낼 검색어 확인").onclick();assert.equal(fallbackCalls.length,0);
element("input").checked=true;element("input").onchange();
await element("button","보낼 검색어 확인").onclick();assert.equal(fallbackCalls.length,1);
assert.equal(fallbackCalls[0].mode,"preview");assert.equal(fallbackCalls[0].district,"성동구");
await element("button","웹 검색과 서울시 행사 확인").onclick();
assert.equal(fallbackCalls.length,2);assert.equal(fallbackCalls[1].mode,"search");
assert.equal(fallbackCalls[1].category,"exhibition");assert.equal(drafts.length,fallbackWrites);
assert(!JSON.stringify(fallbackCalls).includes("응 보여줘"));
for(const unrelated of ["오늘 기분 어때","성수 전시 말고","그만","내 일정","홍대 성수 전시","성수 전시 카페","성수동료 전시",".","성수 카페 분위기가 참 좋아","홍대 카페는 예쁘네"]){
  await v3Start();v3Proposal="none";await send("성수 전시 검색해줘");assert(webSection);
  await send(unrelated);assert.equal(webSection,null,unrelated);
}
for(const ordinary of ["성수 카페 분위기가 참 좋아","홍대 카페는 예쁘네","성수 카페가 있어","성수 카페 자주 가고 있어"]){
  await v3Start();v3Proposal="none";await send(ordinary);assert.equal(webSection,null,ordinary);
  await send("응 보여줘");assert.equal(webSection,null,ordinary);
}
await v3Start();v3Proposal="none";await send("성수에서 볼 만한 전시 있어?");
assert(webSection);
await send("응 보여줘");assert(webSection);
await v3Start();v3Proposal="none";v3Mode="answer_invalid";
await send("성수 전시 검색해줘");
assert(webSection);assert.match(log(),/답변 확인 실패/);assert.match(log(),/discover-turn-notice.*확인하지 못해/);assert.doesNotMatch(log(),/workers-reply-label|assistant-message reply/);
assert.equal(fallbackCalls.length,2);v3Mode="";
const badPrior=c.tavilyPublicContext("응",{district:"private fixture",category:"private",expires:Date.now()+5000});
assert.equal(badPrior.district,"");assert.equal(badPrior.category,"");
assert.equal(c.tavilyPublicContext("응",{district:"성동구",category:"exhibition",expires:Date.now()-1}),null);
await v3Start();v3Proposal="none";await send("성수 전시 검색해줘");assert(webSection);
node("#discover-new-chat").onclick();assert.equal(webSection,null);
await send("응 보여줘");assert.equal(webSection,null);
await v3Start();v3Proposal="none";await send("성수 전시 검색해줘");assert(webSection);
const staleFallback=element("button","조건 변경").onclick;scope++;c.discoveryPage();
await staleFallback();assert.equal(fallbackCalls.length,2);
c.fetch=fallbackFetch;
console.log("PASS actionless model screenshot dialogue, explicit public criteria CTA, consent, no inferred query and scope cleanup");


// Review-oriented public search: choose the bounded preference explicitly;
// never manufacture review count, rating or a popularity ranking.
await v3Start();
const reviewWrites=drafts.length,reviewReads=[];
const reviewQuery="서울 마포구 카페 방문자 후기 추천";
const reviewFetchBefore=c.fetch;
c.fetch=async(path,req)=>{
  if(path!=="/v1/tavily-search")return reviewFetchBefore(path,req);
  const data=JSON.parse(req.body);reviewReads.push(data);
  return {ok:true,json:async()=>data.mode==="preview"?{query:reviewQuery,ticket:webProof}:
    {query:reviewQuery,status:"ok",sources:[{title:"합성 후기 출처",url:"https://tour.seoul.go.kr/fixture",snippet:"공개 방문자 언급"}]}};
};
v3Proposal="offer_web_search";await send("후기가 많은 카페를 찾아볼까요?");
assert(webSection);assert(!offerShown());assert.equal(reviewReads.length,0);
element("button","웹 출처도 찾아보기").onclick();
const reviewSelects=children(webSection).filter(x=>x?.tag==="select");
assert.equal(reviewSelects.length,3);assert.equal(reviewSelects[2].value,"none");
reviewSelects[0].value="마포구";reviewSelects[0].onchange();
reviewSelects[1].value="cafe";reviewSelects[1].onchange();
reviewSelects[2].value="reviews";reviewSelects[2].onchange();
await element("button","보낼 검색어 확인").onclick();assert.equal(reviewReads.length,0);
element("input").checked=true;element("input").onchange();
await element("button","보낼 검색어 확인").onclick();
assert(element("strong",reviewQuery));assert.equal(reviewReads.length,1);
assert.deepEqual(reviewReads[0],{mode:"preview",district:"마포구",category:"cafe",consent:true,consentVersion:1,preference:"reviews"});
await element("button","이 검색어로 웹 검색").onclick();
assert.deepEqual(reviewReads[1],{...reviewReads[0],mode:"search",ticket:webProof});
assert.equal(reviewReads.length,2);assert.equal(drafts.length,reviewWrites);
assert(children(webSection).some(x=>x?.tag==="p"&&x.textContent.includes("후기 수, 평점, 인기도를 검증하거나 순위를 매긴 결과는 아니에요")));
assert.equal(element("a","원문 보기 ↗").href,"https://tour.seoul.go.kr/fixture");
assert.equal(c.n.tab,"assistant");
element("button","앱에서 장소 찾기").onclick();
assert.equal(route,"explore");assert.equal(drafts.length,reviewWrites);
c.fetch=reviewFetchBefore;
console.log("PASS review-oriented public source intent, explicit preview/consent, honest source label, independent app map, no save");


// Cross-feature: strict app-owned fallback, explicit review preference,
// preview/confirmation, and independently verified official event selection.
await v3Start();v3Proposal="none";
const crossFetch=c.fetch,crossWrites=drafts.length,crossCalls=[];
let crossEventReads=0,crossSelected=null;
const crossQuery="서울 마포구 전시 방문자 후기 추천";
c.openEvent=(id,options)=>{crossSelected={id,options};};
c.fetch=async(path,req)=>{
  if(path==="/v1/events?seoul_only=true"){
    crossEventReads++;assert.equal(req.method,"GET");assert.equal(req.body,undefined);
    return {ok:true,json:async()=>({status:"ok",source:"https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do",as_of:officialDay,events:[officialEvent]})};
  }
  if(path!=="/v1/tavily-search")return crossFetch(path,req);
  const data=JSON.parse(req.body);crossCalls.push(data);
  return {ok:true,json:async()=>data.mode==="preview"?{query:crossQuery,ticket:webProof}:
    {query:crossQuery,status:"ok",sources:[{title:officialEvent.title,url:officialEvent.detail_url,snippet:"합성 공개 방문자 언급"}]}};
};
await send("마포구 카페가 예뻐");assert.equal(webSection,null);assert.equal(crossCalls.length,0);
await send("마포구 전시 검색해줘");
assert(webSection);assert(children(webSection).some(x=>x?.tag==="p"&&x.textContent.includes("아직 검색하지 않았어요")));
assert.equal(crossCalls.length,0);assert.equal(crossEventReads,0);
element("button","조건 변경").onclick();
const crossSelects=children(webSection).filter(x=>x?.tag==="select");
assert.equal(crossSelects[0].value,"마포구");assert.equal(crossSelects[1].value,"exhibition");
assert.equal(crossSelects[2].value,"none");crossSelects[2].value="reviews";crossSelects[2].onchange();
assert.equal(element("input").checked,false);
await element("button","보낼 검색어 확인").onclick();assert.equal(crossCalls.length,0);
element("input").checked=true;element("input").onchange();
await element("button","보낼 검색어 확인").onclick();assert(element("strong",crossQuery));
assert.equal(crossEventReads,0);assert.deepEqual(crossCalls,[{mode:"preview",district:"마포구",category:"exhibition",consent:true,consentVersion:1,preference:"reviews"}]);
await element("button","웹 검색과 서울시 행사 확인").onclick();
assert.deepEqual(crossCalls[1],{...crossCalls[0],mode:"search",ticket:webProof});
assert.equal(crossCalls.length,2);assert.equal(crossEventReads,1);assert.equal(crossSelected,null);
assert(children(webSection).some(x=>x?.tag==="p"&&x.textContent.includes("후기 수, 평점, 인기도를 검증하거나 순위를 매긴 결과는 아니에요")));
assert(element("small","웹 출처와 공식 링크 일치"));
assert.equal(crossEventReads,1);assert.equal(crossSelected,null);
element("button","상세·지도 보기").onclick();
assert.equal(crossSelected.id,officialEvent.id);assert(crossSelected.options.valid());
assert.equal(drafts.length,crossWrites);
element("button","닫기").onclick();assert(!crossSelected.options.valid());
assert.equal(crossCalls.length,2);assert.equal(crossEventReads,1);assert.equal(drafts.length,crossWrites);
c.openEvent=previousOpenEvent;c.fetch=crossFetch;
console.log("PASS strict app fallback plus explicit review search and independently verified event selection, no automatic provider/read/save");

{
  const t=Date.now();
  for(const query of ["성수에서 즐길 전시 알려줘","성수에서 지금 열리는 전시","성수 전시"]){
    const offered=c.tavilyPublicContext(query,null,t);
    assert.equal(offered.district,"성동구");assert.equal(offered.category,"exhibition");
    assert.equal(c.tavilyPublicContext("응 검색해줘",offered,t+500).expires,offered.expires);
  }
  const missing=c.tavilyPublicContext("지금 볼 만한 전시 있어?",null,t);
  assert.equal(missing.district,"");assert.equal(missing.category,"exhibition");
  for(const area of ["성수?","성동구","서울숲에서"]){
    const follow=c.tavilyPublicContext(area,missing,t+20);
    assert.equal(follow.district,"성동구");assert.equal(follow.expires,missing.expires);
  }
  for(const unrelated of ["안녕","우리 집 근처","개인 기록","성수 홍대","어제 봤어","전시 말고","아니"]){
    assert.equal(c.tavilyPublicContext(unrelated,missing,t+40),null);
  }
  assert.equal(c.tavilyPublicContext("성수?",missing,t+120001),null);
  console.log("PASS public event category, no inferred region, bounded follow-up and expiry");
}
