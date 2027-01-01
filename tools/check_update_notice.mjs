// Mock the real PWA readiness notification and inbox without a browser or network.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const listeners={}, registrationListeners={}, workerListeners={}, badge={hidden:true}, button={hidden:true,querySelector:()=>badge};
let title="",body="",dialog="",storageWrites=0, now=Date.now(), updateCalls=0, finishUpdate;
const documentListeners={},F={open:false},n={dialogKey:""};
const attrs={},checkButton={setAttribute:(k,v)=>attrs[k]=v,getAttribute:k=>attrs[k]};
const status={textContent:""},ready={hidden:true};
let inboxRenders=0;
const document={visibilityState:"visible",addEventListener:(e,fn)=>documentListeners[e]=fn};
const clock=class extends Date {static now(){return now;}};
const navigator={onLine:true,serviceWorker:{register:async()=>registration}};
const window={addEventListener:(e,fn)=>{(listeners[e]??=[]).push(fn);},
  dispatchEvent:e=>(listeners[e.type]||[]).forEach(fn=>fn(e))};
const worker={state:"installing",addEventListener:(e,fn)=>workerListeners[e]=fn};
const registration={active:{},waiting:null,installing:worker,addEventListener:(e,fn)=>registrationListeners[e]=fn,
  update(){updateCalls++;return new Promise((resolve,reject)=>finishUpdate={resolve,reject});}};
const ctx=vm.createContext({window,location:{hostname:"danduri-analysis-beta.onrender.com"},
  navigator,document,Date:clock,Event:class{constructor(type){this.type=type;}},
  h:String,F,n,k:s=>s==="#notification-toggle"?button:F.open&&n.dialogKey==="notifications"?({"#app-update-check":checkButton,"#app-update-status":status,"#app-update-ready-row":ready}[s]||null):null,coupleState:{signed:false},coupleInvite:null,coupleLastRefresh:Date.now(),
  localStorage:{getItem:()=>null,setItem(){storageWrites++;}},
  staleCoupleNotice:()=>"",personalRow:(act,label,detail)=>act+" "+label+" "+detail,
  E:(label,html,key)=>{title=label;body=html;dialog=key;F.open=true;n.dialogKey=key;inboxRenders++;},
  refreshCouple(){throw Error("App-update notice must not request account data");}});
vm.runInContext(read("frontend/pocket/notifications.js"),ctx);
vm.runInContext(read("shared/together/web-app.js"),ctx);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(window.DanduriUpdateReady,false);
assert(button.hidden);assert(badge.hidden);assert.equal(ctx.noticesForAccount().length,0);
worker.state="installed";registration.waiting=worker;registration.installing=null;workerListeners.statechange();
assert.equal(window.DanduriUpdateReady,true);assert(!button.hidden);assert(!badge.hidden);
await ctx.openNotifications();assert.equal(title,"알림");assert.match(body,/appUpdateNotice 새 버전이 준비됐어요/);
assert(badge.hidden);assert.equal(storageWrites,0);
ctx.showAppUpdateNotice();assert.equal(dialog,"appUpdateNotice");
assert.match(body,/작성 중인 내용을 저장한 뒤/);
assert.match(body,/필요한 내용은 먼저 복사/);
assert.doesNotMatch(body,/skipWaiting|reload\(/);
registration.waiting=null;window.dispatchEvent({type:"pageshow"});
assert.equal(window.DanduriUpdateReady,false);assert(button.hidden);assert(badge.hidden);
registration.waiting=worker;window.dispatchEvent({type:"pageshow"});
assert(!badge.hidden,"A new ready cycle gets its own unread notice");
// An existing app document must discover updates on resume without navigation.
// Check once per five minutes, only while visible/online, no forced activation.
const flush=()=>new Promise(resolve=>setImmediate(resolve));
registration.waiting=null;
window.dispatchEvent({type:"pageshow"});
await flush();assert.equal(updateCalls,0);
now+=5*60_000;
document.visibilityState="hidden";
documentListeners.visibilitychange();
window.dispatchEvent({type:"online"});
await flush();assert.equal(updateCalls,0);
document.visibilityState="visible";navigator.onLine=false;
documentListeners.visibilitychange();
await flush();assert.equal(updateCalls,0);
navigator.onLine=true;
window.dispatchEvent({type:"online"});
window.dispatchEvent({type:"pageshow"});
documentListeners.visibilitychange();
await flush();assert.equal(updateCalls,1,"Resume/reconnect must coalesce");
now+=5*60_000;
documentListeners.visibilitychange();
await flush();assert.equal(updateCalls,1,"Slow update cannot overlap");
registration.waiting=worker;
finishUpdate.resolve();
await flush();
assert.equal(window.DanduriUpdateReady,true);
window.dispatchEvent({type:"pageshow"});
await flush();assert.equal(updateCalls,1,"Waiting update should not fetch again");
registration.waiting=null;
window.dispatchEvent({type:"pageshow"});
await flush();assert.equal(updateCalls,2);
finishUpdate.reject(Error("synthetic offline"));
await flush();
window.dispatchEvent({type:"online"});
await flush();assert.equal(updateCalls,2,"Failure is throttled until next eligible event");
now+=5*60_000;
documentListeners.visibilitychange();
await flush();assert.equal(updateCalls,3);
finishUpdate.resolve();
await flush();
assert.equal(storageWrites,0,"Update discovery never touches user data");
// Manual checks work in an already-open inbox, bypass the automatic interval,
// coalesce with an existing request, and mutate only the status/ready row.
ctx.coupleState.signed=true;
ctx.coupleLastRefresh=now;
await ctx.openNotifications();
assert.match(body,/새 버전 확인/);
assert.equal(ready.hidden,true);
const opened=inboxRenders;
navigator.onLine=false;
checkButton.onclick();await flush();
assert.equal(updateCalls,3);assert.equal(window.DanduriUpdateStatus,"offline");
assert.match(status.textContent,/인터넷 연결/);
navigator.onLine=true;
checkButton.onclick();checkButton.onclick();await flush();
assert.equal(updateCalls,4);assert.equal(window.DanduriUpdateStatus,"checking");
assert.equal(attrs["aria-disabled"],"true");
window.dispatchEvent({type:"pageshow"});await flush();assert.equal(updateCalls,4);
finishUpdate.resolve();await flush();
assert.equal(window.DanduriUpdateStatus,"none");assert.match(status.textContent,/현재 확인된 업데이트가 없어요/);
checkButton.onclick();await flush();assert.equal(updateCalls,5);
finishUpdate.reject(Error("synthetic failure"));await flush();assert.equal(window.DanduriUpdateStatus,"error");
checkButton.onclick();await flush();assert.equal(updateCalls,6);
worker.state="installing";registration.installing=worker;registrationListeners.updatefound();
finishUpdate.resolve();await flush();assert.equal(window.DanduriUpdateStatus,"installing");
worker.state="installed";registration.installing=null;registration.waiting=worker;workerListeners.statechange();
assert.equal(window.DanduriUpdateStatus,"ready");assert.equal(ready.hidden,false);
assert.equal(inboxRenders,opened,"must not replace an open inbox");
checkButton.onclick();await flush();assert.equal(updateCalls,6);
assert.equal(storageWrites,0);
registration.waiting=null;
window.dispatchEvent({type:"pageshow"});
checkButton.onclick();await flush();assert.equal(updateCalls,7);
worker.state="installing";registration.installing=worker;registrationListeners.updatefound();
worker.state="redundant";registration.installing=null;workerListeners.statechange();
finishUpdate.resolve();await flush();
assert.equal(window.DanduriUpdateStatus,"error","failed install must not report no update");
assert.equal(storageWrites,0);
assert.doesNotMatch(read("shared/together/index.html"),/id="update-ready"/);
console.log("PWA update inbox: bounded resume/reconnect check, coalescing, offline/failure, waiting badge, save-first, no account call or home banner passed.");
