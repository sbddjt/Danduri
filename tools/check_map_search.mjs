// Local runtime checks for real OSM ranking + search UI handlers using synthetic fixtures.
// No browser, live provider, user record or network access is used.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const load = (context, file) => vm.runInContext(readFileSync(new URL(file,root),"utf8"),context);
const ids = rows => Array.from(rows,p=>p.id);
const ctx=vm.createContext({});
load(ctx,"frontend/pocket/legacy-core.js");
const bundled=JSON.parse(readFileSync(new URL("shared/together/search/index.json",root),"utf8")).map(ctx.Ss);
assert.equal(bundled.length,26973);
const summary=[];
for(const [district,group] of [
  ["mapo","food"],["eunpyeong","food"],["guro","food"],
  ["mapo","cafe"],["eunpyeong","cafe"],["guro","cafe"]]) {
  const [lng,lat]=ctx.B[district].center, center={lat,lng};
  const reference=ctx.Le(bundled.filter(p=>ctx.st(p,group)&&ctx.Q(center,p)<=5000)
    .sort((a,b)=>ctx.Q(center,a)-ctx.Q(center,b) || a.name.localeCompare(b.name,"ko")));
  const oldOrder=ctx.Mt(bundled,"","",group,300).filter(p=>ctx.Q(center,p)<=5000)
    .sort((a,b)=>ctx.Q(center,a)-ctx.Q(center,b));
  const start=performance.now();
  const actual=ctx.Mt(bundled,"","",group,40,{center,sort:"distance"});
  const duration=performance.now()-start;
  assert.deepEqual(ids(actual),ids(reference.slice(0,40)),district+" "+group+" nearest 40");
  const advanced=ctx.Mt(bundled,"","",group,150,{center,sort:"distance"}).slice(0,75);
  assert.deepEqual(ids(advanced),ids(reference.slice(0,75)),district+" "+group+" nearest 75");
  summary.push({district,group,oldCount:Math.min(40,oldOrder.length),newCount:actual.length,
    oldNearest:Math.round(ctx.Q(center,oldOrder[0])),newNearest:Math.round(ctx.Q(center,actual[0])),
    runtimeMs:Math.round(duration)});
}
console.table(summary);

const center={lat:37.55,lng:126.92};
const other={lat:37.48,lng:127.05};
const cafe=(id,name,position,extra={})=>({id,name,group:"cafe",area:"mapo",...position,...extra});
for (const [query,area,group,count] of [
  ["역촌동 근처 카페","eunpyeong","cafe",6],["진관동 주변 카페","eunpyeong","cafe",15],
  ["역삼동 인근 카페","gangnam","cafe",20],["여의도동 근처 카페","yeongdeungpo","cafe",19],
  ["홍대 근처 카페","mapo","cafe",10],["연남동 주변 맛집","mapo","food",45],
  ["성수동2가 인근 카페","seongdong","cafe",13],["망원동 근처 식당","mapo","food",45],
  ["서교동 주변 맛집","mapo","food",45],
]) {
  const rows=ctx.Mt(bundled,query,"","",45);
  assert.equal(rows.length,count,query);
  assert(rows.every(r=>r.area===area && r.group===group && !("distance_m" in r)));
}
for (const [area,count] of [["",37],["gangnam",21],["eunpyeong",16]]) {
  const rows=ctx.Mt(bundled,"신사동 주변 카페",area,"",45);
  assert.equal(rows.length,count);
  assert(rows.every(r=>r.neighborhood==="신사동" && (!area || area===r.area)));
}
assert.equal(ctx.Mt(bundled,"은평구 근처 카페","","",500).length,52);
assert.equal(ctx.Mt(bundled,"은평구 근처 카페","gangnam").length,0);
assert.equal(ctx.Mt(bundled,"성수동2가 근처 카페","eunpyeong").length,0);
for (const q of ["가상동 주변 카페","서울 근처 카페","서울 근처","카페 어니언 근처","가짜없는동 근처 카페","홍대 근처 가짜상호","강남구 연남동 근처 맛집"])
  assert.equal(ctx.Mt(bundled,q).length,0,q);
assert.equal(ctx.Mt(bundled,"성수동2가 카페 어니언")[0].id,"osm-n5941351285");
assert.equal(ctx.Mt(bundled,"근처식당")[0].name,"근처식당");
const phrase="연남동 근처 카페";
const nearby=[
  cafe("near","가게",center,{neighborhood:"연남동"}),
  cafe("literal",phrase,{...center,lat:37.551}),
  cafe("wrong","연남동풍",center,{neighborhood:"합성동"}),
  cafe("far","먼 곳",other,{neighborhood:"연남동"}),
];
assert.deepEqual(ids(ctx.Mt(nearby,phrase,"","cafe",45,{center})),["literal","near"]);
assert.deepEqual(ids(ctx.Mt(nearby,phrase,"mapo","",45,{center,sort:"distance"})),["near","literal"]);
assert.equal(ctx.Mt(nearby,phrase,"gangnam").length,0);
assert.equal(ctx.Mt(nearby,phrase,"","food").length,0);
console.log("Area phrases: five OSM cases, literal priority, district, category and radius passed.");
const records=[
  ...Array.from({length:500},(_,i)=>cafe("far-"+i,"가까운 카페 "+i,other)),
  cafe("close","가까운 카페", {lat:37.5502,lng:126.92}),
  cafe("prefix","가까운 카페 지점", {lat:37.5504,lng:126.92}),
  cafe("alias","다른 이름", {lat:37.5501,lng:126.92},{aliases:["가까운 카페"]}),
  cafe("second","가까운 카페 별관",{lat:37.551,lng:126.92}),
  cafe("bad","가까운 카페",{lat:null,lng:126.92}),
  cafe("outside","가까운 카페",{lat:37.6,lng:126.92}),
  cafe("duplicate","가까운 카페",{lat:37.5512,lng:126.92}),
  cafe("duplicate","가까운 카페",other),
  cafe("food","가까운 카페",center,{group:"food"}),
];
const match=ctx.Mt(records,"가까운 카페","","cafe",5,{center,sort:"distance"});
assert.deepEqual(ids(match),["alias","close","prefix","second","duplicate"]);
assert.equal(ctx.Mt(records,"가까운 카페","","cafe",5,{center,sort:"relevance"})[0].id,"close");
assert.equal(ctx.Mt(records,"가까운 카페","","cafe",5,{center:other,sort:"distance"}).length,5);
const scoped=ctx.venueRadiusResults([
  cafe("same","검증",other),cafe("same","검증",center),
  cafe("invalid","검증",{lat:397.55,lng:126.92}),
  cafe("well","검증",{lat:37.56,lng:126.92})
],center);
assert.deepEqual(ids(scoped),["same","well"]);
assert.equal(scoped[0].distance_m,0);
assert.equal(ctx.venueRadiusResults([cafe("kakao-1","검증",other)],center,"distance",false).length,0);

// Entry-point interaction test: actual handlers with DOM and request doubles.
const els=new Map(), requests=[];
const element=selector=>{
  if(!els.has(selector)) els.set(selector,{value:"",innerHTML:"",textContent:"",isConnected:true,
    hidden:false,scrollTop:0,dataset:{},
    parentElement:{dataset:{}},classList:{remove(){},toggle(){}},setAttribute(){},addEventListener(){},
    querySelectorAll(){return [];},querySelector:sel=>element(sel),append(){},blur(){},focus(){},select(){},contains(){return false;}});
  return els.get(selector);
};
const groupButtons=["cafe","food","experience"].map(group=>Object.assign(element("chip-"+group),{dataset:{group}}));
const form=element("#j-query"), input=element("input");
form.querySelector=()=>input;
form.querySelectorAll=()=>groupButtons;
const n={}, Ue={querySelectorAll:()=>groupButtons};
Object.assign(ctx,{
  n,Ue,we:element("sheet"),Qt:new Map(),f:{pins:[],directory:[]},
  $:()=>[],pe:[],window:{},navigator:{onLine:true},history:{state:null},location:{href:""},
  document:{activeElement:null,createElement:()=>element("panel-body")},
  h:String,O:String,S:()=>"",placeThumbnail:()=>"",u:()=>"",T:()=>"",_:()=>"",
  k:element,waitingRows:()=>"",personalSaved:()=>false,pairReady:()=>false,storedDateDraft:()=>null,
  ke:()=>Promise.resolve(records),clearTimeout,setTimeout,venueSearchContext:()=>0,F:{open:true},needsLogin:()=>false,
  localStorage:{getItem:()=>null,setItem(){}},coupleState:{signed:true},
  coupleRequest:payload=>new Promise(resolve=>requests.push({payload,resolve})),
  E(_title,html,key){n.dialogKey=key;ctx.F.open=true;element("#search-sort").value="relevance";element("#search-district").value="";
    element("#place-search").value=html.match(/id="place-search"[^>]*value="([^"]*)"/)?.[1]||"";},
});
load(ctx,"frontend/pocket/journey.js");
const actualPlaceLine=ctx.placeLine;
load(ctx,"frontend/pocket/seoul-search.js");
// The app loads index asynchronously; replace only the map painting and display-art dependencies.
ctx.dateStopPayload=p=>ctx.couplePlacePayload(p);ctx.cancelDateStopDrag=()=>{};ctx.miniArt=()=>"";ctx.paintExplorer=()=>{};ctx.placeLine=()=>"";ctx.ke=()=>Promise.resolve(records);
ctx.ta=()=>{};
const x=vm.runInContext("explorer",ctx);
const settle=()=>new Promise(resolve=>setImmediate(resolve));
ctx.explorePage();
x.pose={...center,scale:3};
element("#j-here").onclick();
await settle();
assert.equal(requests.length,1);
assert.deepEqual(JSON.parse(JSON.stringify(requests[0].payload)),
  {action:"venueSearch",query:"",group:"",...center,sort:"distance"});
groupButtons[0].onclick();
await settle();
assert.equal(requests[1].payload.group,"cafe");
assert.equal(requests[1].payload.lat,center.lat);
assert.equal(x.pose.scale,3);
input.value="가까운 카페";
input.oninput({isComposing:false});
form.onsubmit({preventDefault(){}});
await settle();
assert.equal(requests.length,3);
assert.equal(requests[2].payload.query,"가까운 카페");
assert.equal(requests[2].payload.lng,center.lng);
assert.equal(x.center.lng,center.lng);
assert.deepEqual(ids(x.rows),ids(match));
requests[0].resolve({candidates:[cafe("stale","이전 결과",center)]});
await settle();
assert(!ids(x.rows).includes("stale"));
requests[1].resolve({candidates:[cafe("stale-chip","이전 필터",center)]});
await settle();
assert(!ids(x.rows).includes("stale-chip"));
requests[2].resolve(null);
await settle();
assert.equal(x.partial,false);
assert.equal(x.offline,true);
assert.match(element(".j-progress").textContent,/일부 장소만 보여요/);

// More-search inherits the same map center, category and distance sort.
element("#j-more").onclick();
await settle();
assert.equal(requests[3].payload.group,"cafe");
assert.equal(requests[3].payload.sort,"distance");
assert.equal(requests[3].payload.lat,center.lat);
requests[3].resolve({candidates:[
  cafe("remote-match","서버만 아는 별칭",{lat:37.55005,lng:126.92}),
  cafe("remote-far","서버 결과",other),
],kakao:[cafe("kakao-1","외부 지역",other)]});
await settle();
assert.equal(n.lastResults[0].id,"remote-match");
assert(!ids(n.lastResults).includes("remote-far"));
assert(n.lastResults.every(p=>ctx.Q(center,p)<=5000));
assert.equal(element("#venue-scope-clear").hidden,false);
element("#venue-scope-clear").onclick();
await settle();
assert.equal(requests[4].payload.query,"가까운 카페");
assert.equal(requests[4].payload.group,"cafe");
assert.equal(requests[4].payload.sort,"relevance");
assert(!("lat" in requests[4].payload));
assert.equal(element("#venue-scope-clear").hidden,true);
element("#j-more").onclick();
await settle();
assert("lat" in requests[5].payload);
element("#search-district").value="guro";
element("#search-district").onchange();
ctx.aa(element("#place-search").value,1); // Mirrors the existing delegated change listener.
await settle();
assert.equal(requests[6].payload.district,"guro");
assert.equal(requests[6].payload.sort,"relevance");
assert(!("lat" in requests[6].payload));
// Explicit scope reset keeps the user's text and category; clear-all drops both as well.
element("#j-all").onclick();
await settle();
assert.equal(requests[7].payload.query,"가까운 카페");
assert.equal(requests[7].payload.group,"cafe");
assert.equal(requests[7].payload.sort,"relevance");
assert(!("lat" in requests[7].payload));
element("#j-reset").onclick();
await settle();
assert.equal(x.center,null);
assert.equal(x.group,"");
assert.equal(x.query,"");
assert.equal(requests.length,8);
// Larger map/list control changes presentation only and retains the old map pose and list scroll.
const place=cafe("semas-demo","테스트 카페",center);
let localDraft=null, reviews=0, recommendationWires=0, scopeKey="fixture:1";
const options=element("#j-ai-start");
const requestRecommendation=()=>options.onclick();
Object.assign(ctx,{
  window:{}, dateDraftKey:()=>scopeKey, pairReady:()=>true, storedDateDraft:()=>localDraft,
  sharedItems:()=>[], writeDateDraft:value=>{localDraft=value;},
  couplePlacePayload:value=>value, seoulDay:()=>"2026-12-29",
  H:(tab,remember,refresh)=>{assert.equal(tab,"plans");assert(remember);assert.equal(refresh,false);n.tab=tab;},
  resumeDateDraft:()=>{reviews++;}, placeInterests:()=>({mine:false}),
  publicPlaceLabel:()=>"", N:()=>{}, analysisBridge:()=>({recommendCourse(){}}),
  isPublicPlace:()=>true, wireCourseAI:()=>{recommendationWires++;},
});
n.tab="explore";x.rows=[place];x.stage="list";x.id=null;x.pose={...center,scale:8};x.scroll=0;
ctx.showExplorerPanel();
assert.match(element("#j-panel").innerHTML,/목록 크게 보기/);
element("button").onclick();
assert.equal(x.listExpanded,true);
assert.equal(element("span").textContent,"지도 크게 보기");
element("#j-panel").scrollTop=57;
ctx.selectExplorer(place.id);
assert.equal(x.stage,"detail");
assert.equal(x.scroll,57);
assert.equal(x.listPose.scale,8);
assert.match(element("#j-panel").innerHTML,/검색 결과로/);
ctx.exploreBack();
assert.equal(x.stage,"list");
assert.equal(x.pose.scale,8);
assert.equal(element("#j-panel").scrollTop,57);
assert.equal(x.listExpanded,true);
ctx.selectExplorer(place.id);
const beforeAdd=requests.length;
ctx.addExplorerStop(place);
assert.equal(x.stage,"added");
assert.equal(localDraft.body.stops[0].id,place.id);
assert.match(element("panel-body").innerHTML,/데이트에 담았어요/);
assert.match(element("panel-body").innerHTML,/아직 공유 전/);
assert.match(element("panel-body").innerHTML,/id="j-edit"[^>]*>일정 확인하기/);
assert.match(element("panel-body").innerHTML,/id="j-ai-start"/);
assert.doesNotMatch(element("panel-body").innerHTML,/<details id="j-ai"/);
assert.equal(requests.length,beforeAdd,"Adding a place must not call the server.");
const beforeReview=JSON.stringify(localDraft);
element("#j-edit").onclick();
assert.equal(reviews,1);
assert.equal(n.tab,"plans");
assert.equal(x.stage,"list");
assert.equal(JSON.stringify(localDraft),beforeReview);
assert.equal(requests.length,beforeAdd,"Reviewing the draft must not share it or request recommendations.");
// Explicitly return to Discover and the optional recommendation stage.
n.tab="explore";x.stage="added";x.id=place.id;ctx.showExplorerPanel();
const pending=requestRecommendation();
assert.equal(requests.length,beforeAdd+1);
assert.deepEqual(JSON.parse(JSON.stringify(requests.at(-1).payload)),{action:"courseOptions"});
requests.at(-1).resolve({allowed:false});
await pending;
assert.match(element("#j-ai-content").innerHTML,/자동 추천을 사용할 수 없어요/);
await requestRecommendation();
assert.equal(requests.length,beforeAdd+1,"Pressing the same direct action must not repeat requests.");
ctx.showSuggestions(element("panel-body"),place);
const available=requestRecommendation(); requests.at(-1).resolve({allowed:true,method:"nearby"}); await available;
assert.match(element("#j-ai-content").innerHTML,/name="minutes"/);
assert.match(element("#j-ai-content").innerHTML,/name="budget"/);
assert.equal(recommendationWires,1);
// A stale recommendation response cannot populate a different couple's screen.
ctx.showSuggestions(element("panel-body"),place);
const stale=requestRecommendation(); scopeKey="other:2";
requests.at(-1).resolve({allowed:true}); await stale;
assert.equal(recommendationWires,1);
scopeKey="fixture:1";
ctx.showSuggestions(element("panel-body"),place);
const staleView=requestRecommendation();
element("#j-ai-content").isConnected=false;
requests.at(-1).resolve({allowed:true}); await staleView;
assert.equal(recommendationWires,1);
element("#j-ai-content").isConnected=true;
ctx.showSuggestions(element("panel-body"),place);
element("#j-direct").onclick();
assert.equal(x.stage,"list");
assert.equal(localDraft.body.stops.length,1);
// Loaded Kakao pages survive a public place detail/back repaint. They remain
// transient and never enter the public catalog or itinerary.
const provider1=cafe("kakao-101","가상 카페 1",center);
const provider2=cafe("kakao-102","가상 카페 2",center);
const provider3=cafe("kakao-103","가상 카페 3",center);
let providerScope="fixture:1";
ctx.venueSearchContext=()=>providerScope;
Object.assign(x,{stage:"list",id:null,rows:[place],remote:[provider1],providerNext:2,
  providerStatus:"ok",providerExpanded:false,partial:false,busy:false,pendingResults:null,
  query:"가상 카페",center,scroll:0});
const more=element("[data-provider-more]");
const distanceRows=ctx.explorerResults({center,query:"",rows:[{...place,...other,distance_m:undefined}],
  remote:[{...provider1,...center,distance_m:0}]});
assert.deepEqual(Array.from(distanceRows,r=>r.p.id),[provider1.id,place.id]);
const mixed=ctx.explorerResults({query:provider1.name,rows:[{...place,address:"동일 주소"}],
  remote:[provider1,{...provider2,name:place.name,address:"동일 주소"},{...provider3,name:place.name,address:"다른 주소"}]});
assert.deepEqual(Array.from(mixed,r=>r.p.id),[provider1.id,place.id,provider3.id]);
assert.equal(mixed[0].link,true);
assert.equal(ctx.explorerResults({rows:[{...place,address:""}],remote:[{...provider1,name:place.name,address:""}]}).length,2);
// Synthetic equivalents of city-name, shop-name spacing and missing-floor mismatches.
// Do not copy live provider data into test fixtures.
const duplicateLocal={...place,name:"가상 카페",address:"서울특별시 가상구 가상로3길 24 1층",...center};
const duplicateRemote={...provider1,name:"가상카페",address:"서울 가상구 가상로3길 24",...center};
const duplicateResults=(local,remote)=>ctx.explorerResults({rows:[local],remote:[remote]}).map(row=>row.p.id);
assert.deepEqual(Array.from(duplicateResults(duplicateLocal,duplicateRemote)),[place.id],"same road address, spacing and one missing floor");
assert.deepEqual(Array.from(duplicateResults({...duplicateLocal,address:"서울시 가상구 가상로3길 24"},duplicateRemote)),[place.id],"city aliases");
assert.equal(duplicateResults(duplicateLocal,{...duplicateRemote,address:"서울 가상구 가상로3길 24 2층"}).length,2,"different floors");
assert.equal(duplicateResults(duplicateLocal,{...duplicateRemote,address:"서울 가상구 가상로3길 25"}).length,2,"different buildings");
assert.equal(duplicateResults(duplicateLocal,{...duplicateRemote,...other}).length,2,"conflicting coordinates");
assert.equal(duplicateResults(duplicateLocal,{...duplicateRemote,lat:undefined}).length,2,"unknown coordinates");
assert.equal(duplicateResults(duplicateLocal,{...duplicateRemote,group:"food"}).length,2,"different category");
assert.equal(duplicateResults({...duplicateLocal,address:"서울특별시 가상구 가상동 24"},{...duplicateRemote,address:"서울 가상구 가상동 24"}).length,2,"do not guess lot addresses");
const mockedPlaceLine=ctx.placeLine;
ctx.placeLine=actualPlaceLine;
assert.equal(ctx.explorerLinkLine({...duplicateRemote,categoryLabel:"음식점 > 카페 > 커피전문점"}),"카페 · 서울 가상구 가상로3길 24");
ctx.placeLine=mockedPlaceLine;
// A text search prefers provider relevance within match quality; matched independent
// records retain their saveable ID, and a map-distance search retains distance order.
const primaryLocal={...duplicateLocal,name:"가상카페",address:"서울특별시 가상구 가상로3길 24 1층"};
const fallbackLocal={...place,id:"semas-fallback",name:"가상카페 별점",address:"서울 가상구 가상로3길 50"};
const primaryA={...provider2,name:"가상카페 북쪽점",address:"서울 가상구 가상로3길 30"};
const primaryB={...duplicateRemote,name:"가상카페"};
const primaryC={...provider3,name:"가상카페 남쪽점",address:"서울 가상구 가상로3길 32"};
const preferred=ctx.explorerResults({query:"가상카페",rows:[fallbackLocal,primaryLocal],remote:[primaryA,primaryB,primaryC]});
assert.deepEqual(Array.from(preferred,row=>row.p.id),[place.id,provider2.id,provider3.id,fallbackLocal.id],"Kakao rank and local saveable duplicate before independent fallback");
assert.equal(preferred[0].link,false);
const providerOrder=ctx.explorerResults({query:"가상",rows:[fallbackLocal,primaryLocal],remote:[primaryA,primaryB,primaryC]});
assert.deepEqual(Array.from(providerOrder,row=>row.p.id),[provider2.id,place.id,provider3.id,fallbackLocal.id],"provider order remains even when rendered as independent record");


for(const id of [provider2.id,provider3.id]) element('[data-kakao-save="'+id+'"]').closest=()=>null;
ctx.showExplorerPanel();
more.disabled=false;
const page2=more.onclick();
assert.equal(requests.at(-1).payload.page,2);
requests.at(-1).resolve({kakao:[provider2,provider1],kakao_status:"ok",kakaoNextPage:3});
await page2;
assert.deepEqual(ids(x.remote),[provider1.id,provider2.id]);
assert.equal(x.providerNext,3);
assert.equal(x.providerExpanded,true);
assert.equal(x.rows.length,1);
assert.equal(localDraft.body.stops.length,1);
ctx.selectExplorer(place.id);
ctx.exploreBack();
assert.equal(x.stage,"list");
assert.match(element("panel-body").innerHTML,/가상 카페 2/);
assert.doesNotMatch(element("panel-body").innerHTML,/provider-count|provider-results/);
assert.equal(element("panel-body").innerHTML.match(/data-provider-more/g).length,1);
assert.match(element("panel-body").innerHTML,/data-link-place="kakao-102"/);
assert.doesNotMatch(element("panel-body").innerHTML,/data-pick="kakao-/);
more.disabled=false;
const failedPage3=more.onclick();
assert.equal(requests.at(-1).payload.page,3,"Returning must not request page 2 again");
requests.at(-1).resolve(null);
await failedPage3;
assert.deepEqual(ids(x.remote),[provider1.id,provider2.id]);
assert.equal(x.providerNext,3,"A transient failure allows an explicit retry");
more.disabled=false;
const stalePage3=more.onclick();
providerScope="fixture:2";
requests.at(-1).resolve({kakao:[provider3],kakao_status:"ok"});
await stalePage3;
assert.deepEqual(ids(x.remote),[provider1.id,provider2.id],"An old account response must not append");
providerScope="fixture:1";
more.disabled=false;
const page3=more.onclick();
requests.at(-1).resolve({kakao:[provider3],kakao_status:"ok"});
await page3;
assert.deepEqual(ids(x.remote),[provider1.id,provider2.id,provider3.id]);
assert.equal(x.providerNext,null);
assert.equal(localDraft.body.stops.length,1);
Object.assign(x,{remote:[provider1],providerNext:2,providerStatus:"ok"});
ctx.showExplorerPanel();
more.disabled=false;
const quota=more.onclick();
requests.at(-1).resolve({kakao_status:"quota_reached"});
await quota;
assert.equal(x.providerNext,null,"Quota limit must stop pagination");
assert.deepEqual(ids(x.remote),[provider1.id]);
Object.assign(x,{providerNext:2,providerStatus:"ok"});
ctx.showExplorerPanel();
more.disabled=false;
const staleQuery=more.onclick();
ctx.resetExplorer();
requests.at(-1).resolve({kakao:[provider2],kakao_status:"ok",kakaoNextPage:3});
await staleQuery;
assert.deepEqual(ids(x.remote),[]);
assert.equal(x.providerNext,null);
assert.equal(x.providerExpanded,false);
console.log("Kakao pagination: page 2→detail/back→page 3, transient failure retry, account scope guard, no itinerary mutation and reset passed.");
// A slow GPS result must not override a district or sorting choice made
// after the request. Test only synthetic coordinates; never access location.
const geo=[];
ctx.navigator.geolocation={getCurrentPosition: (success,error)=>geo.push({success,error})};
ctx.gt("","",null,"");
const sort=element("#search-sort"), district=element("#search-district"), locate=element("#venue-locate");
const position=element("#venue-position");
const point={coords:{latitude:37.55,longitude:126.92,accuracy:20}};
sort.value="distance";sort.onchange();
assert.equal(geo.length,1);
district.value="guro";district.onchange();
ctx.aa(element("#place-search").value);
await settle();
const districtRequest=requests.at(-1);
assert.equal(districtRequest.payload.district,"guro");
let beforeGps=requests.length;
geo[0].success(point);
await settle();
assert.equal(requests.length,beforeGps,"Stale GPS must not start another search");
assert.equal(district.value,"guro");
assert.equal(sort.value,"relevance");
assert.equal(locate.disabled,false);
assert.match(position.textContent,/자치구/);
districtRequest.resolve({candidates:[],kakao:[]});
await settle();
sort.value="distance";sort.onchange();
assert.equal(geo.length,2);
sort.value="relevance";sort.onchange();
await settle();
beforeGps=requests.length;
geo[1].error({code:1});
geo[1].success(point);
await settle();
assert.equal(requests.length,beforeGps);
assert.equal(sort.value,"relevance");
assert.equal(locate.disabled,false);
assert.doesNotMatch(position.textContent,/권한이 꺼져/);
requests.at(-1).resolve({candidates:[],kakao:[]});
await settle();
sort.value="distance";sort.onchange();
geo[2].success(point);
await settle();
assert.equal(requests.at(-1).payload.lat,37.55);
assert.equal(requests.at(-1).payload.lng,126.92);
assert.equal(district.value,"");
assert.equal(sort.value,"distance");
assert.equal(locate.disabled,false);
requests.at(-1).resolve({candidates:[],kakao:[]});
await settle();
ctx.gt("","",null,"");
sort.value="distance";sort.onchange();
const priorScope=providerScope;
providerScope="fixture:changed";
beforeGps=requests.length;
geo[3].success(point);
await settle();
assert.equal(requests.length,beforeGps,"A location callback from another account cannot search");
providerScope=priorScope;
ctx.gt("","",null,"");
sort.value="distance";sort.onchange();
ctx.F.open=false;
beforeGps=requests.length;
geo[4].success(point);
await settle();
assert.equal(requests.length,beforeGps,"Closed search ignores location results");
ctx.gt("","",null,"");
assert.equal(locate.disabled,false);
console.log("GPS scope: late success/error ignored after district/sort/account/close; fresh location still works.");
console.log("Map search runtime: nearest 40/75, text/category/aliases, radius/dedup, scope, stale replies, partial coverage, advanced search, reset, map expansion/return, local add/review, optional recommendation passed.");

// Server-only public anchors, independent of the bundled index and provider UI.
{
 const a={id:"semas-TEST01",name:"가상 식당",source:"SEMAS",address:"서울 가상로 1",lat:37.61,lng:126.91,group:"food"};
 const b={...a,id:"semas-TEST02",name:"가상 카페",group:"cafe",lng:126.912,address:"서울 가상로 2"};
 const d={...b,id:"semas-TEST03",name:"다른 카페",lng:126.914,address:"서울 가상로 3"};
 const remote={...b,id:"kakao-101",source:"KAKAO"};
 const blocked=[remote,{...b,source:"KAKAO"},{...b,id:"kakao-888"},{...b,custom:true},{...b,lng:129},{...b,lat:NaN},{...b,group:"food"},null];
 assert.deepEqual(ids(ctx.publicCourseChoices(a,[...blocked,d,b,b])),[b.id,d.id]);
 assert.deepEqual(ids(ctx.publicCourseChoices(b,[a])),[a.id]);
 assert.deepEqual(ids(ctx.publicCourseChoices(remote,[a])),[]);
 let current=true,lookups=0,writes=0,finish;
 const more={isConnected:true},add={isConnected:true};
 const panel={querySelector:s=>s==="[data-next-pair]"?more:add};
 const button=()=>({isConnected:true,closest:()=>({querySelector:()=>panel})});
 ctx.pairReady=()=>true;
 ctx.coupleRequest=p=>{
   assert.deepEqual({...p},{action:"nearbyCatalog",lat:a.lat,lng:a.lng,group:"cafe",offset:0});
   lookups++;return new Promise(r=>{finish=r;});
 };
 ctx.appendToDate=(stops,minutes,review)=>{
   assert.deepEqual(ids(stops),[a.id,d.id]);assert.equal(review,true);writes++;return true;
 };
 await ctx.previewPublicPair(remote,button(),()=>current);assert.equal(lookups,0);
 const stale=ctx.previewPublicPair(a,button(),()=>current);current=false;
 finish({candidates:[d]});await stale;assert.equal(panel.innerHTML,undefined);current=true;
 for(const response of [null,{candidates:[]},{candidates:blocked}]){
   const empty=ctx.previewPublicPair(a,button(),()=>current);finish(response);await empty;
   assert.match(panel.textContent,/불러오지 못|찾지 못/);assert.equal(writes,0);
 }
 const trigger=button(),pending=ctx.previewPublicPair(a,trigger,()=>current);
 await ctx.previewPublicPair(a,trigger,()=>current);finish({candidates:[remote,d,b,b]});await pending;
 assert.match(panel.innerHTML,/가상 카페/);more.onclick();assert.match(panel.innerHTML,/다른 카페/);
 assert.doesNotMatch(panel.innerHTML,/data-next-pair/);assert.equal(lookups,5);assert.equal(writes,0);
 current=false;add.onclick();assert.equal(writes,0);current=true;add.onclick();add.onclick();assert.equal(writes,1);
 console.log("PASS verified public server pair, no provider rows, scope, empty, no repeat, explicit draft");
}
