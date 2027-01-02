// Search authentication states with synthetic replies only. No network, account or stored record.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const flush=async()=>{for(let i=0;i<4;i++) await new Promise(resolve=>setImmediate(resolve));};
const LOCAL={id:"osm-fixture",name:"연남동 카페",group:"cafe",area:"mapo",lat:37.5624,lng:126.9257,address:"서울 마포구 합성로 1"};
const ONLINE={...LOCAL,id:"semas-fixture",name:"연남동 카페 온라인",source:"SEMAS"};
const KAKAO={id:"kakao-1",name:"연남동 카페 지도",group:"cafe",lat:37.563,lng:126.926,address:"서울 마포구 합성로 9"};
const ok={candidates:[ONLINE],kakao:[KAKAO],kakao_status:"ok",nextPage:2};
const denied={detail:"unauthorized"};
const NOTICE="로그인이 필요해요.", LOGIN='data-act="searchLogin"';
const NO_RESULT=/찾은 장소가 없어요|검색 결과가 없어요|맞는 장소가 없어요/;
const RETRY=/id="venue-retry"|id="j-retry"|다시 검색|다시 시도|연결하지 못/;
const count=(html,text)=>html.split(text).length-1;

function setup(native=false,index=Promise.resolve([LOCAL])) {
  const elements=new Map(), requests=[], writes=[], n={}, page={};
  const make=id=>{
    let html="";
    const node={id,value:"",isConnected:true,hidden:false,disabled:false,textContent:"",scrollTop:0,dataset:{},style:{},
      classList:{add(){},remove(){},toggle(){},contains:()=>false},
      querySelectorAll:()=>[],querySelector:s=>s.startsWith("#")||["button","span","input"].includes(s)?el(s):found(node,s),
      addEventListener(){},append(child){node.child=child;},remove(){},blur(){},setAttribute(){},removeAttribute(){},
      closest:()=>null,contains:()=>false,focus(){c.document.activeElement=node;}};
    Object.defineProperty(node,"innerHTML",{get:()=>html+(node.child?.innerHTML||""),
      set:value=>{html=value;node.child=null;node.parts=new Map();}});
    Object.defineProperty(node,"parentElement",{get:()=>el("parent-"+id)});
    node.parts=new Map();
    return node;
  };
  const el=s=>{if(!elements.has(s)) elements.set(s,make(s.replace(/^#/,"")));return elements.get(s);};
  // Only the selectors whose presence changes behaviour are looked up in the markup.
  const found=(node,s)=>{
    const key={".j-progress":"j-progress","[data-provider-more]":"data-provider-more","[data-date-more]":"data-date-more",
      ".search-login":'class="search-login"','[data-act="searchLogin"]':LOGIN}[s];
    if(!key || !node.innerHTML.includes(key)) return null;
    if(!node.parts.has(s)) {
      const part=make(s);
      Object.defineProperty(part,"outerHTML",{set:value=>{part.isConnected=false;
        node.innerHTML=node.innerHTML.replace(new RegExp("<button[^>]*"+key+"[^>]*>[^<]*</button>"),()=>value);}});
      node.parts.set(s,part);
    }
    return node.parts.get(s);
  };
  const window={addEventListener(){}};
  if(native) window.DanduriNative={remoteAnalysisAvailable:()=>true,coupleRequest:(id,raw)=>requests.push({
    payload:JSON.parse(raw),reply:value=>window.danduriCoupleResult(id,JSON.stringify(value)),raw:value=>window.danduriCoupleResult(id,value)})};
  else window.DanduriWeb={coupleRequest:payload=>new Promise((reply,fail)=>requests.push({payload,reply,fail}))};
  const store={getItem:()=>null,setItem:(...a)=>writes.push(a),removeItem:(...a)=>writes.push(a)};
  const c=vm.createContext({window,n,F:{open:false,addEventListener(){},querySelectorAll:()=>[]},we:make("we"),Ue:make("page"),k:el,
    document:{addEventListener(){},createElement:()=>make("created"),activeElement:null,body:{}},history:{state:null},location:{href:"",hash:""},
    navigator:{onLine:true},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,console,
    pe:[],f:{pins:[],directory:[],plans:[]},$:()=>[],Qt:new Map(),localStorage:store,sessionStorage:store,
    h:String,O:String,S:()=>"",T:()=>"",_:()=>"",N(){},placeThumbnail:()=>"",waitingRows:()=>"<i>waiting</i>",personalSaved:()=>false,
    u:(act,label)=>'<button data-act="'+act+'">'+label+'</button>',
    pairReady:()=>vm.runInContext("Boolean(coupleState?.signed&&coupleState.space?.people?.length===2)",c),
    placeInterests:()=>({mine:false}),storedDateDraft:()=>null,captureDateDraft:()=>true,transientDatePlace:p=>p.id.startsWith("kakao-"),publicPlaceLabel:()=>""});
  for(const name of ["legacy-core","couple-api-state","journey","seoul-search","date-editor"]) vm.runInContext(read(name),c);
  c.ke=()=>index;c.rememberSearch=()=>{};c.paintExplorer=async()=>{};c.offerWebMap=()=>{};c.ta=()=>{};c.renderCourseBasket=()=>{};
  page.signed=()=>{c.state={signed:true,space:{id:"synthetic",seat:1,people:[{},{}]}};vm.runInContext("coupleState=state",c);};
  const open=(key,query)=>{c.F.open=true;n.dialogKey=key;el(key==="search"?"#place-search":"#date-place-query").value=query;};
  const x=vm.runInContext("explorer",c);
  return Object.assign(page,{c,n,el,requests,writes,x,
    map:async(query="연남동 카페")=>{x.query=query;c.searchExplorer();await flush();return()=>el("#j-panel").innerHTML;},
    dialog:async(query="연남동 카페",pageNo=1)=>{open("search",query);c.aa(query,pageNo);await flush();return()=>el("#search-results").innerHTML;},
    date:async(query="연남동 카페")=>{open("couplePlan",query);page.editor||=c.setupDatePlaceSearch(()=>{},[]);el("#date-place-submit").onclick();await flush();return()=>el("#date-place-results").innerHTML;},
    answer:async(value,i=requests.length-1)=>{requests[i].reply(value);await flush();}});
}
let cases=0;
async function test(name,run) {
  try { await run(); cases++; } catch(error) { error.message=name+": "+error.message; throw error; }
}

for(const native of [false,true]) for(const surface of ["map","dialog","date"]) {
  const at=(native?"native ":"web ")+surface+" ";
  await test(at+"guest 401 keeps local rows and offers login once",async()=>{
    const v=setup(native), html=await v[surface]();
    assert.match(html(),/연남동 카페/);
    await v.answer(denied);
    assert.match(html(),/연남동 카페/);assert.equal(count(html(),NOTICE),1);assert.equal(count(html(),LOGIN),1);
    assert.match(html(),/role="status"/);assert.doesNotMatch(html(),NO_RESULT);assert.doesNotMatch(html(),RETRY);
    assert.equal(v.requests.length,1);assert.deepEqual(v.writes,[]);
  });
  await test(at+"401 without a local match is never an empty result",async()=>{
    const v=setup(native), html=await v[surface]("없는장소합성");
    await v.answer({error:"unauthorized"});
    assert.match(html(),/로그인이 필요해요\. 기기에 있는 장소에서는 찾지 못했어요\./);
    assert.doesNotMatch(html(),NO_RESULT);assert.doesNotMatch(html(),RETRY);assert.equal(v.requests.length,1);
  });
  await test(at+"503 is a connection state, not a login state",async()=>{
    for(const failure of [{detail:"couple_unavailable"},{status:"unavailable",reason:"provider_unavailable"},{error:"연결이 지연되고 있어요."},null]) {
      const v=setup(native), html=await v[surface]();
      await v.answer(failure);
      assert.match(html()+v.el("#j-panel").querySelector(".j-progress")?.textContent,/연결하지 못|다시 검색/);
      assert.match(html(),/연남동 카페/);assert.doesNotMatch(html(),/로그인/);assert.equal(v.requests.length,1);
    }
  });
  await test(at+"signed reply is unchanged",async()=>{
    const v=setup(native);v.signed();
    const html=await v[surface]();await v.answer(ok);
    if(surface==="map") v.c.showExplorerPanel();
    assert.match(html(),/연남동 카페 온라인/);assert.match(html(),/연남동 카페 지도/);assert.doesNotMatch(html(),/로그인/);
  });
  await test(at+"signed empty reply keeps the normal empty text",async()=>{
    const v=setup(native);v.signed();
    const html=await v[surface]("없는장소합성");await v.answer({candidates:[],kakao:[],kakao_status:"ok"});
    assert.match(html(),NO_RESULT);assert.doesNotMatch(html(),/로그인/);
  });
  await test(at+"late 401 cannot repaint a newer search or account",async()=>{
    const v=setup(native);let html=await v[surface]();
    html=await v[surface]("연남동");await v.answer(ok);const newer=html();
    await v.answer(denied,0);assert.equal(html(),newer);
    const w=setup(native), other=await w[surface]();const before=other();
    w.signed();await w.answer(denied);assert.equal(other(),before);assert.doesNotMatch(other(),/로그인/);
  });
}
await test("local index arriving after the 401 still shows its rows",async()=>{
  for(const surface of ["map","dialog","date"]) {
    let ready;const v=setup(false,new Promise(resolve=>{ready=resolve;})), html=await v[surface]();
    await v.answer(denied);assert.doesNotMatch(html(),NO_RESULT);assert.doesNotMatch(html(),/찾지 못했어요/);
    ready([LOCAL]);await flush();
    assert.match(html(),/연남동 카페/);assert.equal(count(html(),NOTICE),1);assert.doesNotMatch(html(),NO_RESULT);
  }
});
await test("expired session hides shared writes but keeps device actions",async()=>{
  const v=setup();v.signed();
  const html=await v.dialog();await v.answer(denied);
  assert.doesNotMatch(html(),/sharePersonal|data-pair-anchor/);assert.match(html(),/data-venue-add/);assert.match(html(),/venue-map-toggle/);
  const w=setup();w.signed();const map=await w.map();await w.answer(denied);
  w.x.id=LOCAL.id;w.x.stage="detail";w.c.showExplorerPanel();
  assert.doesNotMatch(map(),/sharePersonal/);assert.match(map(),/j-add/);
});
await test("expired session while paging keeps every row and stops paging",async()=>{
  const v=setup();v.signed();
  const html=await v.dialog();await v.answer(ok);v.dialog("연남동 카페",2);await flush();await v.answer(denied);
  for(const row of [ONLINE.name,KAKAO.name]) assert.ok(html().includes(row));
  assert.equal(count(html(),NOTICE),1);assert.doesNotMatch(html(),/data-provider-more/);assert.equal(v.requests.length,2);
  const d=setup();d.signed();
  const date=await d.date();await d.answer(ok);
  const more=d.el("#date-place-results").querySelector("[data-date-more]");d.c.document.activeElement=d.c.document.body;
  more.onclick();await flush();await d.answer(denied);
  for(const row of [ONLINE.name,KAKAO.name]) assert.ok(date().includes(row));
  assert.equal(count(date(),NOTICE),1);assert.doesNotMatch(date(),/data-date-more/);assert.equal(d.requests.length,2);
  assert.notEqual(d.c.document.activeElement,d.c.document.body);
});
await test("map page 401 ends paging, and the same reply as 503 still retries",async()=>{
  for(const [reply,login] of [[denied,true],[{detail:"couple_unavailable"},false]]) {
    const v=setup();v.signed();let got;
    const root={querySelectorAll:()=>[],querySelector:()=>root.more,more:{},isConnected:true};
    v.c.bindProvider(root,{action:"venueSearch",query:"연남동"},[KAKAO],2,1,()=>true,undefined,(...args)=>{got=args;});
    root.more.onclick();await flush();await v.answer(reply);
    assert.deepEqual(got.slice(1),login?[undefined,null,true]:["unavailable",2]);assert.equal(got[0].length,1);
  }
});
await test("a login scope change retains local results without auto retry",async()=>{
  for(const native of [false,true]){
    const v=setup(native),html=await v.map();await v.answer(denied);
    v.c.Ue.querySelectorAll=()=>[];v.c.explorePage();await flush();assert.equal(v.requests.length,1);
    v.signed();v.c.explorePage();await flush();assert.equal(v.requests.length,1);
    assert.equal(v.x.login,false);assert.match(html(),/연남동 카페/);
    assert.doesNotMatch(html(),/로그인이 필요해요/);
    assert.match(html(),/온라인 장소는 다시 검색해 주세요/);
    v.c.explorePage();await flush();assert.equal(v.requests.length,1);
    // A real explicit search can now dispatch exactly once.
    v.el("input").value=v.x.query;v.el("#j-query").onsubmit({preventDefault(){}});await flush();
    assert.equal(v.requests.length,2);await v.answer(ok);
    assert.equal(v.x.login,false);assert.equal(v.x.scopeChanged,false);
  }
});
await test("actual social-login refresh/navigation does not resend an old rejected search",async()=>{
  const v=setup(),html=await v.map();await v.answer(denied);
  const source=read("authentication"),start=source.indexOf("async function afterSocialLogin("),end=source.indexOf("window.danduriSocialReturn",start);
  let home=0;
  Object.assign(v.c,{refreshAfterChange:async()=>{v.signed();v.c.explorePage();await flush();},
    showWelcome(){},Se(){},restoreCoupleInvite:async()=>{},coupleInvite:null,H(tab){assert.equal(tab,"home");home++;},resumeLoginDraft(){}});
  v.c.document.body.classList={remove(){}};
  vm.runInContext("coupleError=false",v.c);
  vm.runInContext(source.slice(start,end),v.c);
  await v.c.afterSocialLogin();await flush();
  assert.equal(home,1);assert.equal(v.requests.length,1);
  assert.equal(v.x.login,false);assert.match(html(),/연남동 카페/);
  assert.deepEqual(v.writes,[]);
});
await test("auth change discards prior online rows and retains local results without dispatch",async()=>{
  const v=setup();v.signed();const html=await v.map();await v.answer(ok);
  assert.match(html(),/연남동 카페 온라인/);
  vm.runInContext("coupleState={signed:false}",v.c);
  v.c.explorePage();await flush();assert.equal(v.requests.length,1);
  assert.match(html(),/연남동 카페/);assert.doesNotMatch(html(),/연남동 카페 온라인|연남동 카페 지도/);
  assert.deepEqual(v.writes,[]);
});
await test("actual scoped draft lookup preserves same-seat draft and never shows prior account draft",async()=>{
  const v=setup();v.signed();
  // Actual functions from the saved-draft source, with an entirely synthetic store.
  const source=read("planning-drafts"),end=source.indexOf("function captureDateDraft");
  const aKey="danduri:date-draft:synthetic:1",bKey="danduri:date-draft:other-synthetic:2";
  const rows=new Map([[aKey,JSON.stringify({body:{stops:[LOCAL,ONLINE]}})]]);
  const store={getItem:k=>rows.get(k)||null,setItem:(k,val)=>rows.set(k,val),removeItem:k=>rows.delete(k)};
  v.c.window.localStorage=store;v.c.window.sessionStorage={getItem:()=>null};
  vm.runInContext(source.slice(0,end),v.c);
  const html=await v.map();await v.answer(denied);v.c.showExplorerPanel();
  assert.equal(v.c.dateDraftKey(),aKey);
  assert.equal(v.c.storedDateDraft().body.stops.length,2);
  assert.match(html(),/2곳 · 일정 확인/);
  v.c.explorePage();await flush();assert.equal(v.requests.length,1);
  assert.match(html(),/2곳 · 일정 확인/);
  vm.runInContext('coupleState={signed:true,space:{id:"other-synthetic",seat:2,people:[{},{}]}}',v.c);
  v.c.explorePage();await flush();
  assert.equal(v.c.dateDraftKey(),bKey);assert.equal(v.c.storedDateDraft(),null);
  assert.doesNotMatch(html(),/일정 확인|j-draft-review/);
  assert.equal(v.requests.length,1);assert.equal(JSON.parse(rows.get(aKey)).body.stops.length,2);
  rows.set(bKey,JSON.stringify({body:{stops:[LOCAL]}}));
  v.c.showExplorerPanel();assert.match(html(),/1곳 · 일정 확인/);
  assert.doesNotMatch(html(),/2곳 · 일정 확인/);assert.deepEqual(v.writes,[]);
});
await test("session expiry then same account re-login restores its own scoped draft without auto search",async()=>{
  const v=setup();v.signed();
  const source=read("planning-drafts"),end=source.indexOf("function captureDateDraft");
  const key="danduri:date-draft:synthetic:1",rows=new Map([[key,JSON.stringify({body:{stops:[LOCAL,ONLINE]}})]]);
  v.c.window.localStorage={getItem:k=>rows.get(k)||null,setItem(){},removeItem(){}};
  v.c.window.sessionStorage={getItem:()=>null};
  vm.runInContext(source.slice(0,end),v.c);
  const html=await v.map();await v.answer(denied);
  vm.runInContext("coupleState={signed:false}",v.c);v.c.explorePage();await flush();
  assert.equal(v.c.storedDateDraft(),null);assert.doesNotMatch(html(),/j-draft-review/);
  v.signed();v.c.explorePage();await flush();
  assert.equal(v.c.storedDateDraft().body.stops.length,2);assert.match(html(),/2곳 · 일정 확인/);
  assert.equal(v.requests.length,1);assert.equal(JSON.parse(rows.get(key)).body.stops.length,2);
});
await test("logout then another account hides old draft and late old search response",async()=>{
  const v=setup();v.signed();
  const source=read("planning-drafts"),end=source.indexOf("function captureDateDraft");
  const key="danduri:date-draft:synthetic:1",rows=new Map([[key,JSON.stringify({body:{stops:[LOCAL,ONLINE]}})]]);
  v.c.window.localStorage={getItem:k=>rows.get(k)||null,setItem(){},removeItem(){}};
  v.c.window.sessionStorage={getItem:()=>null};
  vm.runInContext(source.slice(0,end),v.c);
  const html=await v.map();assert.equal(v.requests.length,1);assert.match(html(),/2곳 · 일정 확인/);
  vm.runInContext("coupleState={signed:false}",v.c);v.c.explorePage();await flush();
  vm.runInContext('coupleState={signed:true,space:{id:"other-synthetic",seat:2,people:[{},{}]}}',v.c);
  v.c.explorePage();await flush();
  assert.equal(v.c.storedDateDraft(),null);assert.doesNotMatch(html(),/j-draft-review/);
  const before=html();await v.answer(ok);
  assert.equal(html(),before);assert.doesNotMatch(html(),/연남동 카페 온라인|연남동 카페 지도/);
  assert.equal(v.requests.length,1);assert.equal(JSON.parse(rows.get(key)).body.stops.length,2);
});
await test("offline and an unreadable native reply never claim a login problem",async()=>{
  const v=setup();v.c.navigator.onLine=false;
  const html=await v.dialog();assert.match(html(),/연남동 카페/);assert.doesNotMatch(html(),/로그인/);assert.equal(v.requests.length,0);
  const w=setup(true), native=await w.date();w.requests[0].raw("");await flush();
  assert.match(native(),/연남동 카페/);assert.doesNotMatch(native(),/로그인/);
});
await test("only an explicit unauthorized body without results needs login",()=>{
  const {c}=setup();
  for(const value of [denied,{error:"unauthorized"}]) assert.equal(c.needsLogin(value),true);
  for(const value of [null,undefined,{},{candidates:[],detail:"unauthorized"},{detail:"forbidden"},{detail:"invalid_action"},
    {detail:["unauthorized"]},{reason:"beta_access_required"},{kakao_status:"quota_reached"}]) assert.equal(c.needsLogin(value),false);
});
await test("cancelling login from search does not raise the welcome gate",async()=>{
  const source=read("authentication"), start=source.indexOf("async function openCoupleLogin(");
  const classes=new Set(), c=vm.createContext({coupleState:{signed:false},document:{body:{classList:{add:v=>classes.add(v)}}},
    showWelcome(){},saveLoginDraft(){},E(){},h:String,k:()=>null,loadKakaoLogin:async()=>{}});
  vm.runInContext(source.slice(start,source.indexOf("function openPasswordLogin",start)),c);
  await c.openCoupleLogin("",true);assert.equal(classes.size,0);
  await c.openCoupleLogin();assert.ok(classes.has("auth-gate"));
  assert.match(read("legacy-actions"),/case "searchLogin":\s+if \(captureDateDraft\(\)\) openCoupleLogin\("", true\);/);
});
console.log("search login: "+cases+" cases passed");
