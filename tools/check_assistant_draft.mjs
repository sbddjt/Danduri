import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const c=vm.createContext({});
vm.runInContext(readFileSync(new URL("../frontend/pocket/assistant-draft.js",import.meta.url),"utf8"),c);
const initial={item:"private-plan",revision:7,body:{title:"비밀 제목",date:"2027-01-02",start:"14:00",note:"비밀 메모",stops:[
 {id:"pin-private",name:"비공개 집",group:"cafe",lat:37.55,lng:126.92,minutes:35,cost:4000,custom:true},
 {id:"semas-old",name:"기존 공방",group:"experience",lat:37.56,lng:126.92,minutes:60,cost:30000}] }};
const gallery={id:"semas-gallery",name:"합성 전시",group:"culture",area:"eunpyeong",lat:37.551,lng:126.92,address:"합성 주소",source:"SEMAS"};
const cafe={id:"osm-n99",name:"합성 카페",group:"cafe",area:"eunpyeong",lat:37.55,lng:126.921,source:"OSM"};
const bad={...gallery,id:"kakao-123",source:"KAKAO"};
const forged={...gallery,id:"semas-fake"};
const allowed=new Map([[gallery.id,gallery],[cafe.id,cafe]]);
const makeSession=(epoch=1,draft=initial)=>c.createDraftAssistantSession("test-space:1",epoch,draft,[gallery,cafe,bad,forged],id=>allowed.get(id));
const session=makeSession();
assert(session);
const sent=JSON.stringify(session.context);
assert.match(sent,/semas-gallery/);assert.match(sent,/osm-n99/);
assert.doesNotMatch(sent,/private-plan|비밀|비공개 집|37\.55|test-space|kakao|semas-fake|합성 주소/);
const action={type:"replace",slot:2,candidateId:"semas-gallery"};
const proposal=session.propose(action,"test-space:1",1,initial);
const sibling=session.propose({type:"insert",slot:3,candidateId:"osm-n99"},"test-space:1",1,initial);
assert(proposal);assert.equal(proposal.preview.before,"기존 공방");
assert.equal(proposal.preview.after,"합성 전시");
assert.equal(initial.body.stops[1].name,"기존 공방");
const next=session.confirm(proposal,"test-space:1",1,initial);
assert(next);assert.equal(next.body.date,initial.body.date);assert.equal(next.body.note,initial.body.note);
assert.equal(JSON.stringify(next.body.stops[0]),JSON.stringify(initial.body.stops[0]));
assert.equal(next.body.stops[1].id,"semas-gallery");assert.equal(next.body.stops[1].cost,-1);
assert.equal(next.body.stops[1].minutes,60);
assert.equal(session.confirm(proposal,"test-space:1",1,initial),null,"single apply");
assert.equal(session.confirm(sibling,"test-space:1",1,initial),null,"all sibling proposals invalidated");
assert.equal(session.propose(action,"test-space:1",1,initial),null);
for(const [scope,epoch,draft] of [
 ["test-space:2",1,initial],["test-space:1",2,initial],
 ["test-space:1",1,{...initial,revision:8}],
 ["test-space:1",1,{...initial,body:{...initial.body,note:"changed"}}]]){
  const one=makeSession(),p=one.propose(action,"test-space:1",1,initial);
  assert.equal(one.confirm(p,scope,epoch,draft),null,"stale scope/epoch/draft");
  assert.equal(one.confirm(p,"test-space:1",1,initial),null,"restoring old snapshot cannot revive it");
}
const active=makeSession();
for(const badAction of [
 {type:"delete",slot:2},{type:"replace",slot:2,candidateId:"kakao-123"},
 {type:"replace",slot:0,candidateId:"semas-gallery"},
 {type:"replace",slot:2,candidateId:"semas-fake"},
 {type:"replace",slot:2,candidateId:"semas-gallery",lat:37.9},
 {type:"move",slot:2,to:3},{type:"insert",slot:4,candidateId:"osm-n99"}])
  assert.equal(active.propose(badAction,"test-space:1",1,initial),null);
const move=active.propose({type:"move",slot:2,to:1},"test-space:1",1,initial);
assert.equal(active.confirm(move,"test-space:1",1,initial).body.stops[0].id,"semas-old");
const fresh=makeSession(2);
const insert=fresh.propose({type:"insert",slot:3,candidateId:"osm-n99"},"test-space:1",2,initial);
assert.equal(fresh.confirm(insert,"test-space:1",2,initial).body.stops.length,3);
assert.equal(initial.body.stops.length,2);
const uncertain={...gallery,id:"custom-saved-1"};
const wrongCoords={...gallery,lat:37.7};
const verified=c.createDraftAssistantSession("s",1,initial,[uncertain,wrongCoords],id=>id===uncertain.id?uncertain:gallery);
assert.equal(verified.context.publicCandidateIds.length,0);
const circular={...initial};circular.self=circular;
assert.equal(makeSession(1,circular),null);
const cancelled=makeSession();const p=cancelled.propose(action,"test-space:1",1,initial);cancelled.invalidate();
assert.equal(cancelled.confirm(p,"test-space:1",1,initial),null);
console.log("Assistant draft actions: minimal public context, no side effects, one accepted edit per epoch, stale/account/ABA/cancel checks, canonical candidates, preserve other fields, no delete passed.");
