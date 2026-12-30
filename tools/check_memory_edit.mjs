// Source runtime, synthetic records only. Exercise direct detail/edit/back and payloads.
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const read = name => readFileSync(new URL("../frontend/pocket/" + name + ".js", import.meta.url), "utf8");
const diary = {id:"d",body:{title:"데이트",date:"2026-12-30",stops:[]}};
const own = {id:"d~1",revision:7,body:{diary:"d",seat:1,note:"기존 기록",photo:true,mood:"좋음",next:"다음"}};
const partner = {id:"d~2",revision:2,body:{diary:"d",seat:2,note:"상대 기록",album:["b"]}};
let records = [own,partner], html, title, editButton, form, payload, sameScope, wires=0, requests=0;
const n={dialogKey:""};
const F={open:false};
const coupleState={space:{id:"s",seat:1,people:[{seat:1},{seat:2,nickname:"파트너"}]}};
const c=vm.createContext({n,F,coupleState,sharedItems:k=>k==="diary"?[diary]:k==="part"?records:[],
  E:(t,markup,key)=>{if(form)form.isConnected=false;if(editButton)editButton.isConnected=false;
    title=t;html=markup;n.dialogKey=key;F.open=true;
    form=markup.includes('id="couple-form"')?{isConnected:true,elements:{note:{value:"기존 기록"},photo:{files:[]}}}:null;
    editButton=markup.includes('id="memory-edit-own"')?{isConnected:true}:null;},
  k:s=>s==="#memory-edit-own"?editButton:s==="#couple-form"?form:null,
  we:{querySelectorAll:()=>[]},S:()=>"",Qe:()=>"",h:String,O:String,u:(_,label)=>label,N(){},
  coupleRequest:async()=>{requests++;return {ok:true,diary:"new"};},
  wireCoupleForm:(p,_,__,guard)=>{payload=p;sameScope=guard;wires++;},openSharedMemories(){}});
vm.runInContext(read("memories"),c);
c.memoryPhoto=async()=> "test-photo";
c.openMemory(null,diary);
assert.equal(title,"추억 기록");assert.match(html,/기존 기록/);assert.match(html,/상대 기록/);
assert.match(html,/data-memory-photo="d~1"/);assert.match(html,/data-memory-photo="b"/);
assert.match(html,/id="memory-edit-own"/);assert.doesNotMatch(html,/<details|id="couple-form"/);
assert.equal(wires,0);assert.equal(requests,0);
editButton.onclick();
assert.equal(title,"내 기록 수정");assert.match(html,/기존 기록/);assert.doesNotMatch(html,/상대 기록|data-memory-photo/);
assert.equal(wires,1);assert.equal(sameScope(),true);
form.elements.note.value="수정 기록";
let result=await payload(form);
assert.equal(result.revision,7);assert.equal(result.diary,"d");assert.equal(result.note,"수정 기록");assert.equal(result.album,undefined);
assert.equal(result.mood,"좋음");assert.equal(result.next,"다음");
form.elements.photo.files=[{}];
result=await payload(form);assert.deepEqual(Array.from(result.album),["d~1","test-photo"]);
assert.equal(requests,0);
const stalePayload=payload, staleForm=form, staleScope=sameScope;
assert.equal(c.returnToMemoryView(),true);assert.equal(title,"추억 기록");assert.equal(staleScope(),false);
await assert.rejects(stalePayload(staleForm),/기록 화면이 바뀌었어요/);
assert.match(html,/기존 기록/);assert.doesNotMatch(html,/수정 기록/);
editButton.onclick();coupleState.space.seat=2;
assert.equal(sameScope(),false);assert.equal(c.returnToMemoryView(),false);
coupleState.space.seat=1;
records=[{...own,body:{...own.body,album:["a","a2","a3"]}},partner];
c.openMemory(null,diary);editButton.onclick();form.elements.photo.files=[{}];
await assert.rejects(payload(form),/3장/);
form.elements.photo.files=[];form.elements.note.value="";
result=await payload(form);assert.equal(result.note,"");assert.equal(result.album,undefined);
records=[partner];c.openMemory(null,diary);
assert.equal(title,"추억 기록");assert.match(html,/id="couple-form"/);assert.doesNotMatch(html,/id="memory-edit-own"/);
assert.equal(requests,0);assert.equal(own.body.note,"기존 기록");
console.log("Memory edit: direct view, cancel, stale scope, legacy album preservation, 3-photo cap, existing first-entry flow, no automatic write passed.");
