// Actual Discover -> Date transition and navigation renderer, synthetic state.
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
let draft=null, paired=true, scope="space:1", writes=0, gets=0, reviews=0, openedConflict=0;
const rows=[{id:"semas-one",name:"합성 식당",group:"food"},{id:"semas-two",name:"합성 카페",group:"cafe"}];
const n={tab:"explore",searchMode:"",map:null}, Ue={dataset:{},querySelectorAll:()=>[]};
const els=new Map(), k=sel=>{
  if(!els.has(sel))els.set(sel,{scrollTop:57,innerHTML:"",hidden:false,classList:{remove(){}},focus(){},scrollIntoView(){}});
  return els.get(sel);
};
let title="", sections="", hiddenHeading=false, plan=null;
const location={hash:"#explore",pathname:"/together/"};
const c=vm.createContext({n,Ue,k,location,He:[],history:{replaceState(_a,_b,path){location.hash=path.includes("#")?"#"+path.split("#")[1]:"";}},
  window:{DanduriNative:{},scrollTo(){}},Ze:["home","discover","explore","plans","saved","us","memories"],
  Hs:[["home","홈","home"],["discover","둘러보기","search"],["plans","데이트","calendar"],["memories","추억","image"]],
  pairReady:()=>paired,dateDraftKey:()=>scope,storedDateDraft:()=>draft,
  writeDateDraft:value=>{draft=JSON.parse(JSON.stringify(value));writes++;},coupleState:{signed:true},
  sharedItems:()=>plan?[plan]:[],seoulDay:()=>"2027-01-01",dateStopPayload:p=>p,
  refreshCouple(){gets++;},Se(){},eo(){},clearTimeout(){},N(){},
  resumeDateDraft(){reviews++;if(draft.item && draft.revision!==plan?.revision)openedConflict++;},
  S:()=>"",h:String,O:String,u:(act,label)=>'<button data-act="'+act+'">'+label+'</button>',
  personalPage:(t,body,_action,hide)=>{title=t;sections=body;hiddenHeading=Boolean(hide);},
  personalSection:(t,b)=>'<section>'+t+b+'</section>',personalOptions:(t,b)=>'<details><summary>'+t+'</summary>'+b+'</details>',
  personalRow:(act,label,sub)=>'<button data-act="'+act+'">'+label+' '+sub+'</button>',
  f:{plans:[]},upcomingPlan:()=>plan,us(){},$s(){},Js(){},memoryPage(){},eventsPage(){},Zs(){},Xs(){},
});
vm.runInContext(read("journey")+read("seoul-search"),c);
const nav=read("legacy-maps-ui");
vm.runInContext(nav.slice(nav.indexOf("function H(e"),nav.indexOf("function Ee(")),c);
const q=read("legacy-import-view");
vm.runInContext(q.slice(q.indexOf("function q()"),q.indexOf("var Fe =")),c);
const saved=read("saved-page");
vm.runInContext(saved.slice(saved.indexOf("function Qs()"),saved.indexOf("function openDeviceRecords()")),c);
vm.runInContext(read("discovery").slice(read("discovery").indexOf("function discoveryPage()"),read("discovery").indexOf("function loadEvents()")),c);
c.planPage=p=>{title=p.body.title;sections=p.body.stops.map(s=>s.name).join(",");};
c.explorePage=()=>{};
const x=vm.runInContext("explorer",c);
x.query="합성";x.group="cafe";x.pose={lat:37.55,lng:126.9,scale:3};x.listPose={lat:37.56,lng:126.91,scale:9};
x.rows=rows;x.stage="added";x.id=rows[0].id;x.scroll=22;x.loaded=true;
draft={item:"",revision:0,body:{title:"준비 중",date:"2027-01-01",stops:[rows[0]]}};
c.q();assert.match(k("#tabs").innerHTML,/data-act="discover" aria-current="page"/);
assert(c.openExplorerDraft());
assert.equal(n.tab,"plans");
assert.match(k("#tabs").innerHTML,/data-act="plans" aria-current="page"/);
assert.equal(reviews,1);assert.equal(gets,0);assert.equal(writes,0);
assert.equal(x.query,"합성");assert.equal(x.group,"cafe");assert.equal(x.scroll,22);assert.equal(x.pose.scale,9);assert.equal(x.stage,"list");
assert.equal(title,"준비 중");
c.H("explore");assert.equal(n.tab,"explore");assert.equal(x.query,"합성");assert.equal(gets,0);
c.H("plans");assert.equal(gets,1,"Normal Date-tab navigation still refreshes");
c.H("discover");assert.match(sections,/dateReviewDraft/);assert.match(sections,/1곳/);
assert.match(sections,/외부에서 가져오기/);
c.H("explore");assert(c.appendToDate([rows[1]],45,true));
assert.equal(n.tab,"plans");assert.equal(gets,1);assert.equal(writes,1);
assert.deepEqual(draft.body.stops.map(p=>p.id),["semas-one","semas-two"]);
// Stale revisions open review/conflict, not append places or overwrite the draft.
plan={id:"old",revision:2,body:{title:"기존 일정",stops:[rows[0]]}};
draft={item:"old",revision:1,body:{title:"작성 중",stops:[rows[0]]}};
const before=JSON.stringify(draft);
c.H("explore");assert(!c.appendToDate([rows[1]],45,true));assert.equal(openedConflict,1);
assert.equal(JSON.stringify(draft),before);assert.equal(writes,1);
paired=false;n.planFocus="";c.H("discover");assert.doesNotMatch(sections,/dateReviewDraft/);
c.H("plans");assert.match(sections,/내 코스 만들기/);assert(hiddenHeading);
paired=true;draft=null;plan=null;n.planFocus="";
c.Qs();assert.equal(title,"데이트");assert(hiddenHeading);assert.match(sections,/날짜부터 일정 만들기/);assert.match(sections,/장소부터 고르기/);
assert.match(sections,/우리 캘린더/);assert.match(sections,/<details><summary>코스 추천 \(선택\)<\/summary>.*조건 맞춰 추천받기/);
console.log("Discover/date: actual active tab, explicit no-GET handoff, normal Date refresh, preserved map, scoped local draft append/conflict, root and unpaired hierarchy passed.");
