// Actual startup/auth gate + real web/native request adapters, simulated time
// and synthetic sessions only. Timings measure fixture phases, not production.
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const source=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const auth=source("authentication");
const helpers=auth.slice(auth.indexOf("let welcomeWait = null;"),auth.indexOf("function saveLoginDraft()"));
const startup=auth.slice(auth.indexOf("const welcomeStartedAt = performance.now();"),auth.indexOf("async function initWelcome()"));
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function fixture(mode,delay,outcome="signed",artDelay=120) {
  let now=0,nextId=0,banner=null,providers=0,authenticatedAt=null,renderedAt=null;
  const timers=new Map(), requests=[], statusChanges=[];
  const setTimeout=(fn,ms)=>{const id=++nextId;timers.set(id,{fn,at:now+ms});return id;};
  const clearTimeout=id=>timers.delete(id);
  async function advance(to) {
    await flush();
    for (;;) {
      const queued=[...timers].filter(([,item])=>item.at<=to).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];
      if(!queued)break;
      const [id,item]=queued;timers.delete(id);now=item.at;item.fn();await flush();
    }
    now=to;await flush();
  }
  const welcome={hidden:false},phone={inert:true},actions={inert:true};
  const status={value:"",get textContent(){return this.value;},set textContent(value){
    if(this.value!==value){this.value=value;statusChanges.push([now,value]);}
  }};
  const meta={};
  const top={after(node){banner=node;}};
  const events={};
  const document={
    hidden:false,body:{classList:{remove(){}}},
    addEventListener(name,fn){events[name]=fn;},
    createElement(){return {textContent:"",setAttribute(){},append(node){this.button=node;},remove(){if(banner===this)banner=null;}};},
    querySelectorAll(){return [];},
    fonts:{ready:null}
  };
  const window={addEventListener(name,fn){events[name]=fn;}};
  function result() {
    if (outcome==="guest")return {signed:false};
    if (outcome==="failed")return {detail:"unavailable"};
    return {signed:true,nickname:"합성",space:{id:"synthetic",seat:1,people:[1,2],items:[]},personal:[]};
  }
  function sent(resolve, payload) {
    requests.push({at:now,payload});
    setTimeout(()=>{
      authenticatedAt=now;
      document.fonts.ready=new Promise(r=>setTimeout(r,artDelay));
      resolve(result());
    },delay);
  }
  if(mode==="native")window.DanduriNative={remoteAnalysisAvailable:()=>true,setWelcomeChrome(){},
    coupleRequest:(id,payload)=>sent(value=>window.danduriCoupleResult(id,JSON.stringify(value)),payload)};
  else window.DanduriWeb={coupleRequest:payload=>new Promise(resolve=>sent(resolve,payload))};
  const DateShim=class extends Date {static now(){return now;}};
  const c=vm.createContext({window,document,navigator:{onLine:outcome!=="offline"},performance:{now:()=>now},
    Date:DateShim,setTimeout,clearTimeout,setInterval(){},requestAnimationFrame:fn=>setTimeout(fn,16),innerHeight:568,
    F:{open:false},n:{tab:"home",dialogKey:""},k:s=>({"#welcome":welcome,".phone":phone,".welcome-actions":actions,
      "#welcome-status":status,'meta[name="theme-color"]':meta,"#connection-banner":banner,".top":top})[s],
    us(){renderedAt=now;},accountPlaces:()=>[],syncDateDay(){},updateNotifications(){},Se(){},N(){},
    loadWelcomeProviders:async()=>{providers++;},restoreCoupleInvite:async()=>{},coupleInvite:""});
  vm.runInContext(source("couple-api-state")+helpers+startup,c);
  return {c,advance,welcome,phone,actions,status,requests,statusChanges,get banner(){return banner;},
    get providers(){return providers;},get renderedAt(){return renderedAt;},get authenticatedAt(){return authenticatedAt;},
    get now(){return now;}};
}
const measurements=[];
for(const bridge of ["web","native"]) for(const delay of [0,1000,5000,30000,60000]) {
  const f=fixture(bridge,delay);
  let finished=false;
  const done=f.c.openInitialScreen().then(()=>finished=true);
  await f.advance(0);
  assert.equal(f.requests.length,1);
  if(delay>0){assert(f.phone.inert);assert(f.actions.inert);assert.equal(f.status.textContent,"");}
  if(delay>=5000){
    await f.advance(3000);
    assert(f.phone.inert);assert(f.actions.inert);assert.equal(f.status.textContent,"");assert.equal(f.renderedAt,null);
    await f.advance(4999);
    assert.equal(f.status.textContent,"");
  }
  if(delay>5000){
    await f.advance(5010);
    assert.match(f.status.textContent,/연결을 확인하고 있어요/);
    assert(f.phone.inert);assert(f.actions.inert);assert.equal(f.banner,null);
    // A repeated ordinary refresh should share the same authentic request.
    f.c.refreshCouple();await f.advance(delay-1);
    assert.equal(f.requests.length,1);assert(f.phone.inert);assert.equal(f.renderedAt,null);
  }
  await f.advance(delay);
  assert.equal(f.authenticatedAt,delay);
  assert.equal(f.status.textContent,"");
  assert.equal(f.renderedAt,delay);
  // Find the actual state transition at millisecond precision.
  for(let t=Math.max(delay,0);t<=Math.max(650,delay)+1250&&!finished;t++)await f.advance(t);
  await done;
  assert(!f.phone.inert && f.welcome.hidden && f.actions.inert);
  assert.equal(f.requests.length,1);
  assert.equal(f.providers,0);assert.equal(f.banner,null);
  measurements.push({bridge,heldAuthMs:delay,shownHintAtMs:f.statusChanges.find(([,s])=>s)?.[0]??null,
    firstScreenMs:f.now,postAuthMs:f.now-delay,sessionGets:f.requests.length});
  // A warm visible-session refresh does not bring back the splash.
  await f.advance(f.now+3000);
  f.c.window.danduriResume();await f.advance(f.now);
  assert.equal(f.requests.length,2);assert(!f.phone.inert&&f.welcome.hidden);
  assert.equal(f.status.textContent,"");
  await f.advance(f.now+delay+5);
  assert.equal(f.requests.length,2);assert(!f.phone.inert&&f.welcome.hidden);
}
for(const bridge of ["web","native"]) for(const outcome of ["guest","failed","offline"]){
  const delay=outcome==="offline"?0:60000;
  const f=fixture(bridge,delay,outcome);
  const done=f.c.openInitialScreen();await f.advance(0);
  if(delay){await f.advance(5010);assert(f.phone.inert);assert(f.actions.inert);assert.match(f.status.textContent,/연결/);}
  await f.advance(delay+10);await done;
  assert.equal(f.status.textContent,"");
  assert.equal(f.requests.length,outcome==="offline"?0:1);
  if(outcome==="guest"){
    assert(!f.welcome.hidden&&f.phone.inert&&!f.actions.inert);assert.equal(f.providers,1);
    assert.equal(f.banner,null);
  }else{
    assert(f.welcome.hidden&&!f.phone.inert);assert.equal(f.providers,0);
    assert.equal(!!f.banner,outcome==="failed");
    if(f.banner)assert.match(f.banner.textContent,/지금은 함께 저장한 내용을 볼 수 없어요/);
  }
  await f.advance(100000);
  assert.equal(f.status.textContent,"");
}
// A slow decorative font is still capped exactly as before (auth already valid).
const slowDecor=fixture("web",1000,"signed",5000);
let finished=false;const slowDone=slowDecor.c.openInitialScreen().then(()=>finished=true);
await slowDecor.advance(1000);
assert(slowDecor.phone.inert);assert.equal(slowDecor.status.textContent,"");
await slowDecor.advance(2200);assert(!finished);
await slowDecor.advance(2300);await slowDone;
assert(!slowDecor.phone.inert);assert.equal(slowDecor.requests.length,1);
// Hiding the splash via a separate flow owns cancellation of that stale timer.
const closed=fixture("web",30000);
const closing=closed.c.openInitialScreen();await closed.advance(1000);
closed.c.showWelcome(false);await closed.advance(6000);
assert.equal(closed.status.textContent,"");
await closed.advance(32000);await closing;
assert.equal(closed.status.textContent,"");
console.table(measurements);
console.log("Startup status: 0/1/5/30/60s, exact 5s hint, verified auth gate, one GET, guest/failure/offline, warm refresh, decorative cap and timer cleanup passed.");
