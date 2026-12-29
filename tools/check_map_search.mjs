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
  $:()=>[],pe:[],navigator:{onLine:true},history:{state:null},location:{href:""},
  document:{activeElement:null,createElement:()=>element("panel-body")},
  h:String,O:String,S:()=>"",placeThumbnail:()=>"",u:()=>"",T:()=>"",_:()=>"",
  k:element,waitingRows:()=>"",personalSaved:()=>false,pairReady:()=>false,storedDateDraft:()=>null,
  ke:()=>Promise.resolve(records),clearTimeout,setTimeout,venueSearchContext:()=>0,F:{open:true},
  localStorage:{getItem:()=>null,setItem(){}},coupleState:{signed:true},
  coupleRequest:payload=>new Promise(resolve=>requests.push({payload,resolve})),
  E(_title,html,key){n.dialogKey=key;ctx.F.open=true;element("#search-sort").value="relevance";element("#search-district").value="";
    element("#place-search").value=html.match(/id="place-search"[^>]*value="([^"]*)"/)?.[1]||"";},
});
load(ctx,"frontend/pocket/journey.js");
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
const options=element("#j-ai");
let onToggle;
options.addEventListener=(type,listener)=>{if(type==="toggle")onToggle=listener;};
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
options.open=true;
const pending=onToggle();
assert.equal(requests.length,beforeAdd+1);
assert.deepEqual(JSON.parse(JSON.stringify(requests.at(-1).payload)),{action:"courseOptions"});
requests.at(-1).resolve({allowed:false});
await pending;
assert.match(element("#j-ai-content").innerHTML,/자동 추천을 사용할 수 없어요/);
await onToggle();
assert.equal(requests.length,beforeAdd+1,"Reopening the same optional panel must not repeat requests.");
ctx.showSuggestions(element("panel-body"),place);
const available=onToggle(); requests.at(-1).resolve({allowed:true,method:"nearby"}); await available;
assert.match(element("#j-ai-content").innerHTML,/name="minutes"/);
assert.match(element("#j-ai-content").innerHTML,/name="budget"/);
assert.equal(recommendationWires,1);
// A stale recommendation response cannot populate a different couple's screen.
ctx.showSuggestions(element("panel-body"),place);
const stale=onToggle(); scopeKey="other:2";
requests.at(-1).resolve({allowed:true}); await stale;
assert.equal(recommendationWires,1);
scopeKey="fixture:1";
ctx.showSuggestions(element("panel-body"),place);
element("#j-direct").onclick();
assert.equal(x.stage,"list");
assert.equal(localDraft.body.stops.length,1);
console.log("Map search runtime: nearest 40/75, text/category/aliases, radius/dedup, scope, stale replies, partial coverage, advanced search, reset, map expansion/return, local add/review, optional recommendation passed.");
