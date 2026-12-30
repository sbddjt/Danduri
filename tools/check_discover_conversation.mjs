// Real bundled OSM records, local ranking and explicit draft handoff; no external requests.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const rows=JSON.parse(readFileSync(new URL("../shared/together/search/index.json",import.meta.url),"utf8"));
const nodes=new Map(),node=sel=>{
  if(!nodes.has(sel))nodes.set(sel,{value:"",innerHTML:"",isConnected:true,focus(){},querySelector:s=>node(s),querySelectorAll:()=>[]});
  return nodes.get(sel);
};
let submitted=[],drafts=[],scope=1,route="",root="",opened=0,stopped=0,mapPoints=[];
const c=vm.createContext({
  n:{tab:"discover"},dateReturn:null,beginDateHistory(){},finishDateHistory(){},Ue:{querySelectorAll:()=>[]},k:node,window:{},F:{open:false,close(){this.open=false;}},
  venueSearchContext:()=>scope,dateDraftKey:()=>String(scope),setTimeout,clearTimeout,personalPage:(_t,html)=>{root=html;},personalRow:()=>"",
  pairReady:()=>true,storedDateDraft:()=>null,courseBasket:new Map(),
  createSearchCourse(){},h:value=>String(value).replaceAll("<","&lt;").replaceAll(">","&gt;"),O:String,
  S:()=>"",u:()=>"",fe:()=>"2027-01-01",seoulDay:()=>"2027-01-01",_:s=>s,hasPoint:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng),
  transientDatePlace:p=>p.source==="KAKAO",courseRecommendationCards:places=>places.map(p=>'<li>'+p.id+'</li>').join(""),
  gt:(_m,q)=>submitted.push(q),H:t=>{route=t;c.n.tab=t;},resetExplorer(){},E:()=>{opened++;c.F.open=true;c.n.dialogKey="discoverCourseMap";},
  appendToDate:(places,minutes,_review,_stay,initial)=>drafts.push({ids:places.map(p=>p.id),minutes:places.map(minutes),initial}),
  N(){},publicResultMap:(_t,_s,points)=>{mapPoints=points.map(p=>p.id);return ()=>{stopped++;};},drawPlacesMap(){},ROWS:rows,
});
const core=read("legacy-core");
vm.runInContext(core.slice(0,core.indexOf("var Ua =")),c);
vm.runInContext("ot=ROWS.map(Ss)",c);
vm.runInContext(read("discovery"),c);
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
assert.match(root,/우리, 이번엔 어디 갈까/);
assert.match(root,/class="discover-heart idle" role="img" aria-label="단둘이 하트 캐릭터"/);
assert.match(c.discoverHeart("thinking"),/discover-heart thinking/);
assert.match(c.discoverHeart("answer"),/discover-heart answer/);
assert.doesNotMatch(c.discoverHeart("rest"),/discover-heart-spark/);
const css=readFileSync(new URL("../shared/together/pocket.css",import.meta.url),"utf8");
assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.discover-heart[^}]+animation:none!important/);
assert.match(css,/grid-template-columns:38px minmax\(0,1fr\)/);
assert.doesNotMatch(root,/discover-import-list|data-discover-add|data-place-filter/);
assert.equal(drafts.length,0);
const send=async text=>{node("#discover-query").value=text;await node("#discover-search-form").onsubmit({preventDefault(){}});};
await send("탕화쿵푸 구산역점");assert.deepEqual(submitted,["탕화쿵푸 구산역점"]);
for(const privateQuery of ["우리 집 주소는 123456789","홍길동 생년월일 950101","홍길동 주민등록번호 앞자리 950101","홍길동 950101","김철수 회사 주소"])
  await send(privateQuery);
assert.equal(submitted.length,1);
await send("오롯");assert.equal(submitted.length,1);assert.match(node("#discover-conversation").innerHTML,/장소 이름으로 검색하기/);
node("#discover-confirm-search").onclick();assert.equal(submitted.at(-1),"오롯");
await send("토요일에 연남동에서 5만원으로 실내 데이트하고 싶어");
assert.match(node("#discover-conversation").innerHTML,/2027-01-02/);assert.match(node("#discover-conversation").innerHTML,/50,000원/);
assert.match(node("#discover-conversation").innerHTML,/코스 지도 보기/);assert.match(node("#discover-conversation").innerHTML,/discover-heart answer/);assert.doesNotMatch(node("#discover-conversation").innerHTML,/discover-heart thinking/);assert.equal(drafts.length,0);
await send("예산을 줄여줘");assert.match(node("#discover-conversation").innerHTML,/숫자로 알려/);
await send("오후 3시 출발");assert.match(node("#discover-conversation").innerHTML,/15:00/);
await send("영화를 포함해서 연남동 데이트 코스 추천");assert.match(node("#discover-conversation").innerHTML,/상영·공연·행사 정보/);
await send("주말에 성수 데이트 코스 추천");assert.match(node("#discover-conversation").innerHTML,/2027-01-02/);
await send("5만원으로 데이트 코스 추천");assert.match(node("#discover-conversation").innerHTML,/2027-01-02/);
await send("홍대 데이트 코스 2곳 추천");
const ids=()=>[...node("#discover-conversation").innerHTML.matchAll(/<li>(osm-[nwr]\d+)<\/li>/g)].map(m=>m[1]);
const initial=ids();assert.equal(initial.length,2,node("#discover-conversation").innerHTML);assert.equal(drafts.length,0);
await send("2번만 바꿔줘");const swapped=ids();assert.equal(initial[0],swapped[0]);assert.notEqual(initial[1],swapped[1]);
await send("9번만 바꿔줘");assert.deepEqual(ids(),swapped);
await send("홍대 1분 이내 데이트 코스 추천");assert.deepEqual(ids(),swapped);assert.match(node("#discover-conversation").innerHTML,/이전 추천/);
assert.equal(drafts.length,0);
node("#discover-course-map").onclick();assert.equal(opened,1);assert.deepEqual([...mapPoints],swapped);
c.n.closeDiscoverCourseMap();assert.equal(stopped,1);assert.equal(c.F.open,false);
node("#discover-course-apply").onclick();assert.equal(drafts.length,1);assert.deepEqual([...drafts[0].ids],swapped);
scope++;node("#discover-course-apply").onclick();assert.equal(drafts.length,1,"stale account cannot apply");
c.discoveryPage();node("#discover-new-chat").onclick();assert.equal(node("#discover-conversation").innerHTML,"");assert.equal(drafts.length,1);
vm.runInContext("ot=[]",c);
let complete; c.ke=()=>new Promise(resolve=>{complete=resolve;});
const inFlight=send("홍대 데이트 코스 2곳 추천");
assert.match(node("#discover-conversation").innerHTML,/장소를 확인/);assert.match(node("#discover-conversation").innerHTML,/discover-heart thinking/);assert.doesNotMatch(node("#discover-conversation").innerHTML,/discover-heart answer/);
node("#discover-new-chat").onclick();
vm.runInContext("ot=ROWS.map(Ss)",c);complete();
await inFlight;assert.equal(node("#discover-conversation").innerHTML,"","reset wins over delayed catalog reply");
node("#discover-map").onclick();assert.equal(route,"explore");
console.log("Discover conversation: real OSM catalog, exact name search, local privacy, no automatic draft, replacement stability and stale-seat guard passed.");
