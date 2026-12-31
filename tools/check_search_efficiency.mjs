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
  input.addEventListener=(name,fn)=>{events[name]=fn;};
  form.classList={toggle(name,active){form.dataset[name]=String(active);}};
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
  const close=read("legacy-maps-ui").split("var Se = (skipDraftCapture = false) => {")[1].split("  He = [];")[0].trimEnd().replace(/,$/,";");
  vm.runInContext("var Se = (skipDraftCapture = false) => {"+close,c);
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
  for (const trailingInput of [false,true]) {
    v=setup(native);v.c.explorePage();
    const input=v.el("map-input");
    input.value="홍대 근처 카페";input.oninput({isComposing:true});
    await v.advance(500);assert.equal(v.requests.length,0);
    v.events.compositionend();
    if (trailingInput) input.oninput({isComposing:false});
    await v.advance(420);assert.equal(v.requests.length,1);
    assert.equal(v.requests[0].payload.query,input.value);
  }
  console.log(mode,"IME composition end with/without trailing input: one request");
  v=setup(native);
  let localReady;
  v.c.ke=()=>new Promise(resolve=>{localReady=resolve;});
  v.c.explorePage();v.mapType("가상 식당");v.mapEnter();await flush();
  v.requests[0].resolve({candidates:[],kakao:[record("kakao-101","가상 식당")],kakao_status:"ok",nextPage:2});
  await v.advance(5000);
  console.log(mode,"provider first",v.x.loaded,v.x.busy,v.x.remote.length);
  assert(v.x.loaded && !v.x.busy && v.x.partial && v.x.remote.length===1);
  assert.equal(v.x.providerNext,2);
  localReady([]);await flush();
  assert(!v.x.partial && v.x.remote.length===1 && v.requests.length===1);
  v=setup(native);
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

  // The advanced public search also uses one list with explicit link-only
  // actions, exact provider priority, no separate result grouping or external search.
  v=setup(native);v.c.gt("","가상 식당");await flush();
  v.requests[0].resolve({candidates:[record("independent","가상 식당 근처")],
    kakao:[{...record("kakao-555","가상 식당"),source:"KAKAO",address:"합성 주소"}],kakao_status:"ok",nextPage:2});
  await flush();
  const advanced=v.el("#search-results").innerHTML;
  assert.match(advanced,/data-kakao-save="kakao-555"/);
  assert.match(advanced,/data-venue-add="independent"/);
  assert(advanced.indexOf('data-kakao-save="kakao-555"')<advanced.indexOf('data-venue-add="independent"'));
  assert.match(advanced,/data-provider-more/);
  assert.match(advanced,/2곳/);
  assert.doesNotMatch(advanced,/provider-results|provider-count|카카오맵에서 직접 검색|data-venue-add="kakao-/);
  assert(!v.n.lastResults.some(p=>p.id==="kakao-555"));
  // The shared bridge works across map and advanced/date search entry points,
  // and a different page/center/group etc is never treated as an identical read.
  v=setup(native);v.c.explorePage();v.mapType("연남동 카페");await v.advance(420);
  v.c.gt("","연남동 카페");await flush();assert.equal(v.requests.length,1);
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  v.c.setupDatePlaceSearch(()=>{},[]);v.el("#date-place-query").value="연남동 카페";
  v.el("#date-place-query").onkeydown({key:"Enter",preventDefault(){}});v.el("#date-place-submit").onclick();await flush();
  assert.equal(v.requests.length,1);
  assert.match(v.el("#date-place-results").innerHTML,/연남동 카페/, "Local results must be usable while remote search is pending");
  assert.match(v.el("#date-place-results").innerHTML,/온라인 결과/, "Partial search must be explicitly indicated");
  await v.advance(5000);
  assert.match(v.el("#date-place-results").innerHTML,/연남동 카페/, "Local list remains usable through a five-second provider delay");
  v.requests[0].resolve(reply("new-date-place","온라인 가게"));await flush();
  assert.match(v.el("#date-place-results").innerHTML,/온라인 가게/);
  assert.equal(v.requests.length,1);
  // Results and an open map remain usable while the provider is slow.
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  const stops=[], out=v.el("#date-place-results"), add=v.el("date-local-add");
  add.dataset={dateAdd:0,placeId:"fixture"};
  out.querySelectorAll=sel=>sel==="[data-date-add]"?[add]:[];
  v.c.setupDatePlaceSearch(place=>stops.push(place),stops);
  v.el("#date-place-query").value="연남동 카페";v.el("#date-place-submit").onclick();await flush();
  assert.equal(typeof add.onclick,"function");
  add.onclick();assert.equal(stops[0].id,"fixture");assert.equal(add.disabled,true);
  out.contains=()=>true; // focused result is not replaced by a delayed online response
  v.requests[0].resolve(reply("online","온라인 카페"));await flush();
  assert.doesNotMatch(out.innerHTML,/온라인 카페/);
  assert.match(v.el("#date-search-pending").innerHTML,/전체 검색 결과 보기/);
  v.el("#date-search-update").onclick();
  assert.match(out.innerHTML,/온라인 카페/);
  assert.equal(stops.length,1);assert.equal(add.disabled,true);
  assert.equal(v.requests.length,1);
  // New query invalidates delayed online results; empty search isn't reported
  // until the provider has actually responded.
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  v.c.setupDatePlaceSearch(()=>{},[]);
  const dateInput=v.el("#date-place-query");
  dateInput.value="연남동 카페";v.el("#date-place-submit").onclick();await flush();
  dateInput.value="없는 장소";dateInput.oninput();v.el("#date-place-submit").onclick();await flush();
  v.requests[0].resolve(reply("stale-date","옛 검색 결과"));await flush();
  assert.doesNotMatch(v.el("#date-place-results").innerHTML,/옛 검색 결과/);
  v.requests[1].resolve({candidates:[],kakao:[],kakao_status:"ok"});await flush();
  assert.match(v.el("#date-place-results").innerHTML,/검색 결과가 없어요/);
  // A failed provider leaves usable local results and an accurate status.
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  v.c.setupDatePlaceSearch(()=>{},[]);
  v.el("#date-place-query").value="연남동 카페";v.el("#date-place-submit").onclick();await flush();
  v.requests[0].resolve(null);await flush();
  assert.match(v.el("#date-place-results").innerHTML,/연남동 카페/);
  assert.match(v.el("#date-place-results").innerHTML,/연결하지 못했어요/);
  // Provider-only matches are immediately visible in the same list, but never addable.
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  v.c.setupDatePlaceSearch(()=>{throw Error("transient place cannot be added");},[]);
  v.el("#date-place-query").value="탕화쿵푸 구산역점";v.el("#date-place-submit").onclick();await flush();
  v.requests[0].resolve({candidates:[],kakao:[{...record("kakao-901","탕화쿵푸 구산역점"),source:"KAKAO",address:"합성 주소"}],kakao_status:"ok",nextPage:2});await flush();
  const unified=v.el("#date-place-results").innerHTML;
  assert.match(unified,/탕화쿵푸 구산역점/);
  assert.match(unified,/data-date-pick="0"/);
  assert.match(unified,/data-kakao-save="kakao-901"/);
  assert.match(unified,/더 찾기/);
  assert.doesNotMatch(unified,/data-date-add|provider-results|provider-count|결과 지도 보기|지도에서 검색|검색 결과가 없어요/);
  // The inverse latency order matters too: an online exact match cannot wait
  // on the large local index. Page 2 and selection must survive that late index.
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  let dateIndex;
  v.c.ke=()=>new Promise(resolve=>{dateIndex=resolve;});
  const providerOnly=v.el("#date-place-results");
  const queryBox=v.el("#date-place-query");
  v.c.setupDatePlaceSearch(()=>{throw Error("transient place cannot be added");},[]);
  queryBox.value="탕화쿵푸 구산역점";v.el("#date-place-submit").onclick();await flush();
  v.requests[0].resolve({candidates:[],kakao:[{...record("kakao-901","탕화쿵푸 구산역점"),source:"KAKAO"}],kakao_status:"ok",nextPage:2});
  await v.advance(5000);
  assert.match(providerOnly.innerHTML,/탕화쿵푸 구산역점/,"Online result must show without waiting for local index");
  assert.match(providerOnly.innerHTML,/저장된 장소도 찾는 중/);
  assert.doesNotMatch(providerOnly.innerHTML,/data-date-add|검색 결과가 없어요/);
  v.el("[data-date-more]").onclick();await flush();
  assert.equal(v.requests[1].payload.page,2);
  dateIndex([record("public-late","탕화쿵푸 구산역점 별관")]);await flush();
  assert.doesNotMatch(providerOnly.innerHTML,/별관/,"Late local index must not destroy in-flight pagination");
  v.requests[1].resolve({candidates:[],kakao:[{...record("kakao-902","탕화쿵푸 구산역점 제2매장"),source:"KAKAO"}],kakao_status:"ok",nextPage:3});await flush();
  assert.match(providerOnly.innerHTML,/data-kakao-save="kakao-901"/);
  assert.match(providerOnly.innerHTML,/data-kakao-save="kakao-902"/);
  assert.match(providerOnly.innerHTML,/별관/);
  v.el("[data-date-more]").onclick();await flush();
  assert.equal(v.requests[2].payload.page,3,"Late local index must not reset provider pagination");
  v.requests[2].resolve({candidates:[],kakao:[],kakao_status:"ok"});await flush();
  assert.equal(v.requests.length,3);
  // Preserve an actively used list on local settlement; no new request.
  v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
  let focusedIndex;
  v.c.ke=()=>new Promise(resolve=>{focusedIndex=resolve;});
  v.c.setupDatePlaceSearch(()=>{},[]);
  v.el("#date-place-query").value="연남동 카페";v.el("#date-place-submit").onclick();await flush();
  v.requests[0].resolve(reply("provider-first","온라인 카페"));await flush();
  v.el("#date-place-results").contains=()=>true;
  focusedIndex([record("local-late","연남동 카페")]);await flush();
  assert.doesNotMatch(v.el("#date-place-results").innerHTML,/연남동 카페/);
  assert.match(v.el("#date-search-pending").innerHTML,/전체 검색 결과 보기/);
  v.el("#date-search-update").onclick();
  assert.match(v.el("#date-place-results").innerHTML,/연남동 카페/);
  assert.equal(v.requests.length,1);
  for(const quota of [false,true]){
    v=setup(native);v.n.dialogKey="couplePlan";v.F.open=true;
    let retryIndex;
    v.c.ke=()=>new Promise(resolve=>{retryIndex=resolve;});
    v.c.setupDatePlaceSearch(()=>{},[]);
    v.el("#date-place-query").value="탕화쿵푸 구산역점";v.el("#date-place-submit").onclick();await flush();
    v.requests[0].resolve({candidates:[],kakao:[{...record("kakao-901","탕화쿵푸 구산역점"),source:"KAKAO"}],kakao_status:"ok",nextPage:2});await flush();
    const more=v.el("[data-date-more]");
    more.onclick();await flush();
    retryIndex([record("late-public","탕화쿵푸 구산역점 별관")]);await flush();
    v.requests[1].resolve({candidates:[],kakao:[],kakao_status:quota?"quota_reached":"unavailable"});await flush();
    const results=v.el("#date-place-results").innerHTML;
    assert.match(results,/data-kakao-save="kakao-901"/);
    assert.match(results,/별관/);
    assert.equal(more.disabled,quota);
    more.onclick();await flush();
    if(quota) assert.equal(v.requests.length,2);
    else {
      assert.equal(v.requests[2].payload.page,2);
      v.requests[2].resolve({candidates:[],kakao:[],kakao_status:"ok"});await flush();
    }
  }
  console.log(mode+": date independent local/online settlement, pagination, focus, stale query, empty and offline passed.");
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


// Display-only selected-place map: verify exact handshake, escaped opaque
// origin, destruction, timeout/error, and native/manual no SDK transfer.
{
  let listeners={}, timer, frames=[], sent=[], removed=0, fallback=0, closed=0;
  const target={isConnected:true,append(frame){frames.push(frame);}};
  const status={textContent:""};
  const window={DanduriWeb:{},isSecureContext:true,addEventListener:(event,fn)=>listeners[event]=fn,
    removeEventListener:(event)=>delete listeners[event]};
  window.top=window;
  const ctx=vm.createContext({window,navigator:{onLine:true},document:{body:{},createElement(){
      return {contentWindow:{},setAttribute(k,v){this[k]=v;},classList:{add(k){this[k]=true;}},
        addEventListener(){},remove(){removed++;}};
    }},crypto:{getRandomValues:b=>b.fill(1)},MutationObserver:class{observe(){}disconnect(){}},
    transientDatePlace:p=>p.id.startsWith("kakao-"),datePublicPlace:()=>null,
    hasPoint:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng),
    setTimeout:fn=>{timer=fn;return 1;},clearTimeout(){timer=null;}});
  vm.runInContext(read("date-editor"),ctx);
  const place={id:"kakao-99",source:"KAKAO",lat:37.55,lng:126.92};
  const run=p=>ctx.dateResultMap(target,status,p,()=>true,()=>fallback++);
  let stop=run(place);
  const frame=frames[0];assert.equal(frame.sandbox,"allow-scripts");assert.equal(frame.referrerPolicy,"no-referrer");
  const port={postMessage:m=>sent.push(JSON.stringify(m)),close:()=>closed++};
  const event={origin:"null",source:frame.contentWindow,data:"danduri-map-view-1:"+("01".repeat(16)),ports:[port]};
  listeners.message({...event,source:{}});listeners.message({...event,origin:"https://example.com"});
  assert.equal(sent.length,0);
  listeners.message(event);
  assert.equal(sent[0],JSON.stringify([1,37.55,126.92,4,0,[[37.55,126.92]]]));
  port.onmessage({data:["tiles"]});assert.equal(frame.classList.ready,true);assert.equal(timer,null);
  stop();assert.equal(removed,1);assert.equal(closed,1);assert.equal(fallback,0);
  stop=run(place);timer();assert.equal(fallback,1);assert.equal(removed,2);
  run({id:"osm-n99",custom:true,source:"manual",lat:37.55,lng:126.92});
  assert.equal(fallback,2);assert.equal(frames.length,2);
  // Multiple public results use the same one channel. A stale revision or
  // out-of-range pin/pose cannot change the selected card or trigger a search.
  const second={...place,id:"kakao-100",lat:37.56};
  let picked=[],poses=[],readyCount=0;
  const multi=()=>ctx.publicResultMap(target,status,[place,second],{lat:37.55,lng:126.92,level:4,active:0},
    ()=>true,()=>fallback++,{onReady:()=>readyCount++,onPick:i=>picked.push(i),onPose:p=>poses.push(p)});
  stop=multi();const mframe=frames.at(-1);
  listeners.message({...event,source:mframe.contentWindow});
  assert.equal(sent.at(-1),JSON.stringify([1,37.55,126.92,4,0,[[37.55,126.92],[37.56,126.92]]]));
  port.onmessage({data:["tiles"]});assert.equal(readyCount,1);
  port.onmessage({data:["pick",0,1]});port.onmessage({data:["pick",1,9]});
  assert.deepEqual(picked,[]);
  port.onmessage({data:["pose",1,15,126.92,4]});assert.equal(poses.length,0);
  port.onmessage({data:["pose",1,37.56,126.93,5]});assert.equal(poses.length,1);
  port.onmessage({data:["pick",1,1]});assert.deepEqual(picked,[1]);
  stop.select(1);assert.equal(sent.at(-1),JSON.stringify([2,37.56,126.93,5,1,[[37.55,126.92],[37.56,126.92]]]));
  port.onmessage({data:["pick",1,0]});assert.deepEqual(picked,[1]);stop();
  const before=frames.length;
  ctx.publicResultMap(target,status,[place,{...second,id:"pin-private",custom:true,source:"manual"}],
    {lat:37.55,lng:126.92,level:4,active:0},()=>true,()=>fallback++);
  assert.equal(frames.length,before);
  window.DanduriNative={};run(place);assert.equal(fallback,4);assert.equal(frames.length,before);
  console.log("Selected date & public search map: opaque channel, bounded coordinate-only payload, stale pin/pose, detach, timeout, private/native fallback passed.");
}


// Actual showVenueMap orchestration (without SDK/network): repeated row
// selection reuses one controller, failure retains latest choice, and
// location-scoped searches never initialize the provider channel.
{
  const elements=new Map(), n={dialogKey:"search"}, F={open:true};
  const k=key=>{
    if(!elements.has(key))elements.set(key,{hidden:false,isConnected:true,value:"",innerHTML:"",textContent:"",
      classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},scrollIntoView(){},querySelectorAll(){return[];}});
    return elements.get(key);
  };
  let mounts=[],locals=[],selects=[],finishLocal;
  const ctx=vm.createContext({k,n,F,we:{querySelectorAll:()=>[]},window:{DanduriWeb:{},isSecureContext:true},
    navigator:{onLine:true},venueSearchContext:()=>"scope",h:String,O:String,he:p=>p.name,_:()=>"",
    hasPoint:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng),publicResultMapPoint:p=>p.source==="SEMAS",
    mapViewport:p=>({...p[0],scale:3}),
    publicResultMap(target,status,points,pose,current,fallback,options){
      const record={points,pose,current,fallback,options,stops:0};
      mounts.push(record);
      const stop=()=>record.stops++;stop.select=(index,center)=>selects.push([index,center]);return stop;
    },
    drawPlacesMap(target,status,points,select,current){
      locals.push({points,current});
      return new Promise(resolve=>{finishLocal=()=>{
        target.onclick=()=>{};n.routeMap={pose:{lat:37.55,lng:126.92},active:null,paint(){},recenter(){},destroy(){}};resolve();
      };});
    }});
  ctx.window.top=ctx.window;
  vm.runInContext(read("seoul-search"),ctx);
  const places=[{id:"semas-a",name:"첫 가게",lat:37.55,lng:126.92,source:"SEMAS"},
    {id:"semas-b",name:"두 번째",lat:37.56,lng:126.93,source:"SEMAS"}];
  assert(ctx.publicVenueMatches(places,places));
  assert(!ctx.publicVenueMatches([{...places[0],id:"semas-fabricated"}],places));
  assert(!ctx.publicVenueMatches([{...places[0],lat:37.6}],places));
  ctx.showVenueMap(places,"semas-a",true);
  assert.equal(mounts.length,1);
  ctx.showVenueMap(places,"semas-b",true);
  assert.equal(mounts.length,1);
  assert.deepEqual(selects,[[1,true]]);
  assert.match(k("#venue-map-card").innerHTML,/두 번째/);
  mounts[0].options.onReady();
  assert.equal(k("#venue-map-here").hidden,false);
  mounts[0].fallback();assert.equal(k("#venue-map-here").hidden,true);
  assert.equal(locals.length,1);
  ctx.showVenueMap(places,"semas-b",true);assert.equal(mounts.length,1);assert.equal(locals.length,1);
  finishLocal();await flush();assert.match(k("#venue-map-card").innerHTML,/두 번째/);
  assert.equal(k("#venue-map-here").hidden,false);
  vm.runInContext("venueCenter={lat:37.55,lng:126.92};Ja++",ctx);
  ctx.showVenueMap([...places],"semas-a",true);
  assert.equal(mounts.length,1);assert.equal(locals.length,2);
  console.log("Advanced map controller: single SDK per search, selected-row fallback, and private center isolation passed.");
}
