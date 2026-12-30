import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const ctx=vm.createContext({AbortController});
for(const file of ["date-transport","date-assistant"])vm.runInContext(read(file),ctx);
const plain=x=>JSON.parse(JSON.stringify(x));
for(const [text,expected] of [
 ["카페 한 곳 추가해 줘!",{kind:"insert",group:"cafe"}],
 ["맛집 하나 더 추천해 줄래요?",{kind:"insert",group:"food"}],
 ["산책로 좀 찾아줘",{kind:"insert",group:"walk"}],
 ["2번째 장소 대신 카페 추천해줘",{kind:"replace",slot:2,group:"cafe"}],
 ["1번을 밥집으로 바꿔 줄래?",{kind:"replace",slot:1,group:"food"}],
 ["다른 데 보여줘",{kind:"again"}],
 ["다른 곳으로",{kind:"again"}],
 ["다른 장소 추천해 주세요.",{kind:"again"}],
 ["개인 휴대폰 010-0000-0000 카페 추천해줘",null],
 ["카페 추천해줘 서울시 개인집주소",null],
 ["카페 추천하지 말아줘",null],
 ["2번 삭제해줘",null],
 ["https://example.com 카페 추천",null]
])assert.deepEqual(plain(ctx.dateSuggestionIntent(text)),expected,text);
const stops=[{slot:1,category:"food"},{slot:2,category:"cafe"},{slot:3,category:"walk"}];
for(const [text,action] of [
 ["2번째를 1번째로 옮겨 줄래요?",{type:"move",slot:2,to:1}],
 ["카페부터 가고 싶어!",{type:"move",slot:2,to:1}],
 ["산책로 먼저 가자",{type:"move",slot:3,to:1}],
 ["2번하고 3번을 바꿔줘",undefined],
 ["전화번호 010-0000-0000 카페 먼저",undefined]
])assert.deepEqual(plain({action:ctx.localDateOrder({message:text,context:{stops}}).action}),action?{action}:{},text);
let requests=0;
ctx.fetch=async(_u,opt)=>{
 requests++;
 const body=JSON.parse(opt.body);
 if(body.capability)return {ok:true,json:()=>({ticket:"1234567890."+"a".repeat(64)})};
 return {status:429,ok:false};
};
const t=ctx.dateConversation({anchor:"osm-n1",rows:[{id:"osm-n2",group:"cafe"}]},
 {context:{publicCandidateIds:["osm-n2"]}});
const signal=new AbortController().signal;
await t.check(signal,()=>true);
assert(t.enabled());
assert.match((await t.ask({message:"카페 추천해줘",context:{stops}},signal)).reply,/무료 이용 한도/);
assert(!t.enabled());
assert.match((await t.ask({message:"카페 추천해줘",context:{stops}},signal)).reply,/추천에 연결되지/);
assert.equal(requests,2,"No repeated provider requests after quota exhausted");
console.log("Date intent: safe anchored conversational Korean, ambiguity/privacy rejection, quota fallback passed.");
