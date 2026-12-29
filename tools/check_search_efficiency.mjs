// Exercise actual app search handlers and web/native bridge wrapper with a
// deterministic virtual clock and synthetic pending responses. No network.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setup(native) {
  let now=0, tid=0;
  const timers=new Map(), elements=new Map(), requests=[], events={}, n={};
  const el=selector=>{
    if (!elements.has(selector)) elements.set(selector,{
      id:selector.replace(/^#/,""),value:"",isConnected:true,hidden:false,textContent:"",innerHTML:"",scrollTop:0,dataset:{},
      querySelectorAll(){return[];},querySelector:s=>el(s),addEventListener(){},replaceChildren(){},
      blur(){},focus(){},contains(){return false;},setAttribute(){},remove(){}
    });return elements.get(selector);
  };
  const form=el("#j-query"), input=el("map-input"),
    buttons=["food","cafe","experience"].map(group=>Object.assign(el("chip-"+group),{dataset:{group}}));
  form.querySelector=()=>input;form.querySelectorAll=()=>buttons;
  const window={addEventListener(){}};
  const F={open:false,addEventListener(){},querySelectorAll(){return[];},close(){this.open=false;}};
  if (native) window.DanduriNative={
    remoteAnalysisAvailable:()=>true,
    coupleRequest:(id,payload)=>requests.push({payload:JSON.parse(payload),
      resolve:result=>window.danduriCoupleResult(id,JSON.stringify(result))})
  };
  else window.DanduriWeb={coupleRequest:payload=>new Promise((resolve,reject)=>requests.push({payload,resolve,reject}))};
  const c=vm.createContext({window,n,F,we:{addEventListener:(type,fn)=>events[type]=fn},Ue:{querySelectorAll:()=>buttons},
    k:el,document:{addEventListener(){},activeElement:null},history:{state:null},location:{href:""},navigator:{onLine:true},
    setTimeout:(fn,delay)=>{timers.set(++tid,{fn,at:now+delay});return tid;},clearTimeout:id=>timers.delete(id),setInterval:()=>0,
    pe:[],f:{pins:[],directory:[]},$:()=>[],Qt:new Map(),localStorage:{getItem:()=>null,setItem(){}},
    h:String,O:String,S:()=>"",placeThumbnail:()=>"",u:()=>"",T:()=>"",_:()=>"",waitingRows:()=>"",personalSaved:()=>false,pairReady:()=>false,
    storedDateDraft:()=>null,captureDateDraft(){},
    E(_title,html,key){
      const old=elements.get("#place-search");if(old) old.isConnected=false;elements.delete("#place-search");
      n.dialogKey=key;F.open=true;
      el("#place-search").value=html.match(/id="place-search"[^>]*value="([^"]*)"/)?.[1]||"";
      el("#search-sort").value="relevance";el("#search-district").value="";
    }
  });
  for (const name of ["legacy-core","couple-api-state","journey","seoul-search","date-editor"]) vm.runInContext(read(name),c);
  c.ke=()=>Promise.resolve([{id:"fixture",name:"연남동 카페",group:"cafe",area:"mapo",lat:37.5624,lng:126.9257}]);
  c.ta=()=>{};c.showExplorerPanel=()=>{};
  const legacy=read("legacy-actions"), start=legacy.indexOf('we.addEventListener("input",');
  vm.runInContext(legacy.slice(start,legacy.indexOf('we.addEventListener("change",',start)),c);
  const app=read("app-entry"), change=app.indexOf('we.addEventListener("change",');
  vm.runInContext(app.slice(change,app.indexOf("window.danduriNavigate",change)),c);
  const close=read("legacy-maps-ui").split("var Se = () => {")[1].split("  He = [];")[0].trimEnd().replace(/,$/,";");
  vm.runInContext("var Se = () => {"+close,c);
  const x=vm.runInContext("explorer",c);
  async function advance(ms) {
    const end=now+ms;
    for (;;) {
      const next=[...timers].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if (!next) break;
      now=next[1].at;timers.delete(next[0]);next[1].fn();await flush();
    }
    now=end;await flush();
  }
  return {c,n,F,x,el,requests,buttons,events,advance,
    state:state=>{c.syntheticState=state;vm.runInContext("coupleState=syntheticState",c);},
    mapType:value=>{input.value=value;input.oninput({isComposing:false});},
    mapEnter:()=>form.onsubmit({preventDefault(){}}),
    type:value=>{const target=el("#place-search");target.value=value;events.input({target,isComposing:false});},
    enter:()=>el("#venue-form").onsubmit({preventDefault(){}})
  };
}
const record=(id,name)=>({id,name,group:"cafe",lat:37.56,lng:126.92});
const reply=(id,name)=>({candidates:[record(id,name)],kakao:[]});
const query={action:"venueSearch",query:"연남동 카페"};

for (const native of [false,true]) {
  const mode=native?"native":"web";
  let v=setup(native);
  v.c.explorePage();v.mapType("연");await v.advance(150);v.mapType("연남");await v.advance(150);
  v.mapType("연남동 카페");await v.advance(300);assert.equal(v.requests.length,0);
  v.mapEnter();await v.advance(500);assert.equal(v.requests.length,1);
  v=setup(native);v.c.explorePage();v.mapType("연남동 카페");await v.advance(420);v.mapEnter();await flush();
  assert.equal(v.requests.length,1,"Delayed Enter shares the pending debounced search");
  v.requests[0].resolve(reply("fresh","최근 결과"));await flush();
  assert(v.x.rows.some(p=>p.id==="fresh"),"Latest handler still receives the shared success");
  v.mapEnter();await flush();assert.equal(v.requests.length,2,"Completed results are never cached");
  v.requests[1].resolve(null);await flush();assert.equal(v.x.offline,true);
  v.el(".j-progress").onclick();await flush();assert.equal(v.requests.length,3,"Explicit failed-search retry is fresh");

  v=setup(native);v.c.explorePage();v.x.pose={lat:37.5624,lng:126.9257,scale:3};
  v.el("#j-here").onclick();v.el("#j-here").onclick();await flush();assert.equal(v.requests.length,1);
  v=setup(native);v.c.explorePage();v.buttons[0].onclick();v.buttons[1].onclick();v.buttons[0].onclick();await flush();
  assert.equal(v.requests.length,2,"A→B→A maps to two keys");
  v.requests[1].resolve(reply("stale","이전 카페"));await flush();assert(!v.x.rows.some(p=>p.id==="stale"));
  v.requests[0].resolve(reply("food","현재 맛집"));await flush();assert(v.x.rows.some(p=>p.id==="food"));

  v=setup(native);v.c.gt();v.type("연남동 카페");await v.advance(350);v.enter();await flush();
  assert.equal(v.requests.length,1,"Advanced delayed Enter shares one pending request");
  v=setup(native);v.c.gt();v.type("연남동 카페");v.el("#search-category").value="cafe";
  v.events.change({target:v.el("#search-category")});await v.advance(350);
  assert.equal(v.requests.length,1,"Explicit filter change cancels obsolete debounce");
  v=setup(native);v.c.gt();v.type("오래된 검색");v.c.gt("","새로운 검색");await v.advance(350);
  assert.equal(v.requests.length,1);assert.equal(v.requests[0].payload.query,"새로운 검색");
  v.requests[0].resolve(reply("new","새 결과"));await flush();assert(v.n.lastResults.some(p=>p.id==="new"));
  v=setup(native);v.c.gt();v.type("닫힌 검색");v.c.Se();await v.advance(350);assert.equal(v.requests.length,0);
  v=setup(native);v.c.gt();v.type("자연 닫힘");v.F.open=false;await v.advance(350);assert.equal(v.requests.length,0);
  v=setup(native);v.c.gt();v.type("이전 계정 검색");v.state({signed:true,space:{id:"new",seat:1}});
  await v.advance(350);assert.equal(v.requests.length,0,"Queued input may not cross scope");

  // The shared bridge works across map and advanced/date search entry points,
  // and a different page/center/group etc is never treated as an identical read.
  v=setup(native);v.c.explorePage();v.mapType("연남동 카페");await v.advance(420);
  v.c.gt("","연남동 카페");await flush();assert.equal(v.requests.length,1);
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  v.c.setupDatePlaceSearch(()=>{},[]);v.el("#date-place-query").value="연남동 카페";
  v.el("#date-place-query").onkeydown({key:"Enter",preventDefault(){}});v.el("#date-place-submit").onclick();await flush();
  assert.equal(v.requests.length,1);
  v=setup(native);
  const same=v.c.coupleRequest(query);
  const normalized=v.c.coupleRequest({action:"venueSearch",query:"  연남동   카페 ",district:"",group:"",sort:"relevance",page:1});
  assert.equal(same,normalized);
  const distinct=[{group:"food"},{district:"mapo"},{page:2},{lat:37.55,lng:126.92,sort:"distance"},
                  {lat:37.550001,lng:126.92,sort:"distance"}].map(extra=>v.c.coupleRequest({...query,...extra}));
  await flush();assert.equal(v.requests.length,6);
  v.requests.forEach(r=>r.resolve({candidates:[]}));await Promise.all([same,normalized,...distinct]);
  assert.equal(vm.runInContext("venueRequests.size",v.c),0);

  // Rejection/bridge timeout evicts the promise just like a successful response.
  v=setup(native);
  const failed=v.c.coupleRequest(query);
  const observed=failed.catch(()=>null);
  await flush();
  if (native) await v.advance(7000);
  else v.requests[0].reject(Error("synthetic transport failure"));
  await observed;
  assert.equal(vm.runInContext("venueRequests.size",v.c),0);
  const retry=v.c.coupleRequest(query);await flush();assert.equal(v.requests.length,2);
  v.requests[1].resolve({candidates:[]});await retry;
  v=setup(native);v.state({signed:true,space:{id:"same",seat:1}});
  const old=v.c.coupleRequest(query);await flush();
  v.state({signed:true,space:{id:"same",seat:2}});
  const changed=v.c.coupleRequest(query);await flush();assert.equal(v.requests.length,2);
  v.requests[0].resolve(reply("old","이전 좌석"));v.requests[1].resolve(reply("new","새 좌석"));
  assert.equal(await old,null);assert.equal((await changed).candidates[0].id,"new");
  const oldAuth=v.c.coupleRequest(query);await flush();
  const logout=v.c.coupleRequest({action:"logout"});await flush();
  const after=v.c.coupleRequest(query);await flush();assert.equal(v.requests.length,5);
  v.requests[2].resolve(reply("old-auth","이전 로그인"));v.requests[3].resolve({ok:true});v.requests[4].resolve(reply("new-auth","새 로그인"));
  assert.equal(await oldAuth,null);await logout;assert.equal((await after).candidates[0].id,"new-auth");
  const a=v.c.coupleRequest({action:"plan",id:"fixture"}), b=v.c.coupleRequest({action:"plan",id:"fixture"});
  await flush();assert.equal(v.requests.length,7,"Mutating calls are never coalesced.");
  v.requests[5].resolve({ok:true});v.requests[6].resolve({ok:true});await Promise.all([a,b]);

  v=setup(native);v.state({signed:true,space:{id:"s",seat:1}});
  v.c.gt("","옛 검색");await flush();v.type("새 검색");await v.advance(350);
  v.requests[0].resolve({detail:"invalid_action"});await flush();
  assert.equal(v.requests.length,2,"Stale request must not start legacy fallback");
  v.requests[1].resolve({detail:"invalid_action"});await flush();
  assert.equal(v.requests.length,3);assert.equal(v.requests[2].payload.action,"searchCatalog");
  assert.equal(v.requests[2].payload.query,"새 검색");
  v.requests[2].resolve(reply("fallback","대체 결과"));await flush();
  assert(v.n.lastResults.some(p=>p.id==="fallback"));
  console.log(mode+": delayed Enter 2→1, same area 2→1, A→B→A 3→2, advanced filter 2→1, stale reopen 2→1; fresh retry, scope isolation, distinct reads, mutation independence and current-only fallback passed.");
}
