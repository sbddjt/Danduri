import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const c=vm.createContext({AbortController});
for(const name of ["assistant-draft","assistant-chat"])vm.runInContext(readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8"),c);
const draft={item:"private-id",revision:1,body:{title:"비밀",note:"비공개 메모",stops:[{id:"semas-old",name:"기존 장소",group:"cafe",minutes:40}]}};
const p={id:"semas-a",name:"합성 전시",source:"SEMAS",group:"culture",area:"eunpyeong",lat:37.55,lng:126.92};
function setup(){
  let current={scope:"s",epoch:1,draft},applies=0,result,requests=[];
  const session=c.createDraftAssistantSession("s",1,draft,[p],id=>id===p.id?p:null);
  const controller=c.createAssistantChatController({session,getCurrent:()=>current,
    ask:(payload,signal)=>new Promise((resolve,reject)=>requests.push({payload,signal,resolve,reject})),
    applyDraft:next=>{applies++;result=next;current={...current,draft:next,epoch:2};return true;}});
  return {controller,requests,change:s=>{current=s},applied:()=>applies,result:()=>result};
}
const action={type:"replace",slot:1,candidateId:p.id};
let v=setup(),c1=v.controller;
assert.equal(await c1.send(""),false);
assert.equal(await c1.send("x".repeat(201)),false);
const pending=c1.send("전시회로 바꿔줘");
assert(c1.snapshot().pending);assert.equal(v.requests.length,1);
assert.equal(await c1.send("재요청"),false);assert.equal(v.requests.length,1);
assert.equal(c1.confirm(),false);
assert.doesNotMatch(JSON.stringify(v.requests[0].payload),/private-id|비밀|비공개|기존 장소|37\.55|scope/);
v.requests[0].resolve({reply:"좋아. <img onerror=alert(1)>",action});
assert(await pending);assert.equal(v.applied(),0);
let html=c.renderAssistantChat(c1.snapshot());
assert.match(html,/변경할 내용/);assert.match(html,/기존 장소 → 합성 전시/);
assert.doesNotMatch(html,/<img onerror/);assert.match(html,/&lt;img/);
assert.match(html,/적용하기/);
assert(c1.confirm());assert.equal(v.applied(),1);assert.equal(v.result().body.stops[0].id,p.id);
assert.equal(v.result().body.title,draft.body.title);assert.equal(c1.confirm(),false);
// Follow-up history is bounded and preview is replaced without mutation.
v=setup();c1=v.controller;
for(let turn=0;turn<4;turn++){
  const run=c1.send("다른 느낌 "+turn);
  v.requests.at(-1).resolve({reply:"합성 응답 "+turn,action});
  assert(await run);
}
assert.equal(v.requests.at(-1).payload.history.length,4);
assert.equal(v.applied(),0);c1.cancelPreview();assert.equal(c1.confirm(),false);
// A stale response after an edit or account change is never displayed or applied.
v=setup();c1=v.controller;
const late=c1.send("전시회로");
v.change({scope:"s",epoch:2,draft});
v.requests[0].resolve({reply:"늦은 응답",action});
assert.equal(await late,false);assert(c1.snapshot().expired);
assert.doesNotMatch(JSON.stringify(c1.snapshot().messages),/늦은 응답/);
assert.equal(c1.confirm(),false);assert.equal(v.applied(),0);
v=setup();c1=v.controller;
const closed=c1.send("전시회로");c1.close();assert(v.requests[0].signal.aborted);
v.requests[0].resolve({reply:"늦은 응답",action});assert.equal(await closed,false);
assert.equal(v.applied(),0);
v=setup();c1=v.controller;
const invalid=c1.send("전시회로");v.requests[0].resolve({reply:"변경",action:{type:"delete",slot:1}});
await invalid;assert.equal(c1.snapshot().preview,null);assert.equal(c1.confirm(),false);
console.log("Assistant chat: bounded user-submit history, one pending call, escaped dialogue, no preview writes, explicit apply, stale/close/error safety passed.");
for (const failure of ["offline","quota"]) {
  const fake=setup();
  const waiting=fake.controller.send("장소 순서 변경");
  fake.requests[0].reject(Error(failure));
  assert.equal(await waiting,false);
  assert(fake.controller.snapshot().error);
  assert.equal(fake.controller.confirm(),false);
  assert.equal(fake.applied(),0);
}
