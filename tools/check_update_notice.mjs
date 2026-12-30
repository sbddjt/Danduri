// Mock the real PWA readiness notification and inbox without a browser or network.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const listeners={}, registrationListeners={}, workerListeners={}, badge={hidden:true}, button={hidden:true,querySelector:()=>badge};
let title="",body="",dialog="",storageWrites=0;
const window={addEventListener:(e,fn)=>{(listeners[e]??=[]).push(fn);},
  dispatchEvent:e=>(listeners[e.type]||[]).forEach(fn=>fn(e))};
const worker={state:"installing",addEventListener:(e,fn)=>workerListeners[e]=fn};
const registration={active:{},waiting:null,installing:worker,addEventListener:(e,fn)=>registrationListeners[e]=fn};
const ctx=vm.createContext({window,location:{hostname:"danduri-analysis-beta.onrender.com"},
  navigator:{serviceWorker:{register:async()=>registration}},Event:class{constructor(type){this.type=type;}},
  k:s=>s==="#notification-toggle"?button:null,coupleState:{signed:false},coupleInvite:null,coupleLastRefresh:Date.now(),
  localStorage:{getItem:()=>null,setItem(){storageWrites++;}},
  staleCoupleNotice:()=>"",personalRow:(act,label,detail)=>act+" "+label+" "+detail,
  E:(label,html,key)=>{title=label;body=html;dialog=key;},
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
assert.doesNotMatch(body,/skipWaiting|reload\(/);
registration.waiting=null;window.dispatchEvent({type:"pageshow"});
assert.equal(window.DanduriUpdateReady,false);assert(button.hidden);assert(badge.hidden);
registration.waiting=worker;window.dispatchEvent({type:"pageshow"});
assert(!badge.hidden,"A new ready cycle gets its own unread notice");
assert.doesNotMatch(read("shared/together/index.html"),/id="update-ready"/);
console.log("PWA update inbox: waiting badge/row, read state, save-first instructions, no account/network call or home banner passed.");
