import assert from "node:assert/strict";
import vm from "node:vm";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../frontend/pocket/"+f+".js",import.meta.url),"utf8");
const context=vm.createContext({
  discoverGroupPatterns:{cafe:/카페/,food:/맛집/,walk:/산책/,culture:/전시/},
  discoverGroupWords:{cafe:"카페",food:"맛집",walk:"산책",culture:"전시"},
  // A network method would always fail: preference storage must be local.
  fetch(){throw Error("unexpected network");},
});
vm.runInContext(read("discover-preferences"),context);
const state=(seat=1)=>({signed:true,space:{id:"11111111-1111-4111-8111-111111111111",seat,closed:null,people:[{seat:1},{seat:2}]}});
assert.equal(context.discoverPreferenceScope(state(),false),"");
assert.equal(context.discoverPreferenceScope({signed:true,space:null},true),"");
assert.equal(context.discoverPreferenceScope({...state(),signed:false},true),"");
assert.equal(context.discoverPreferenceScope({signed:true,space:{...state().space,closed:1}},true),"");
assert.equal(context.discoverPreferenceScope({signed:true,space:{...state().space,people:[{seat:2},{seat:2}]}},true),"");
const oldEpoch=context.discoverPreferenceReadEpoch();
context.beginDiscoverPreferenceAuth();assert.equal(context.discoverPreferenceReadEpoch(),null);
assert.equal(context.validDiscoverPreferenceRead(oldEpoch),false);
context.endDiscoverPreferenceAuth();assert.equal(context.validDiscoverPreferenceRead(oldEpoch),false);
const postEpoch=context.discoverPreferenceReadEpoch();assert.equal(context.validDiscoverPreferenceRead(postEpoch),true);
context.setDiscoverPreferenceSocialPending(true);assert.equal(context.discoverPreferenceReadEpoch(),null);
context.setDiscoverPreferenceSocialPending(false);assert.equal(context.validDiscoverPreferenceRead(postEpoch),false);
const a=context.discoverPreferenceScope(state(),true);
const b=context.discoverPreferenceScope(state(2),true);
assert.notEqual(a,b);
let scope="",writes=0,reads=0,deny=false;
const mem=new Map(),storage=()=>{
  if(deny)throw Error("denied");
  return {getItem(key){reads++;return mem.get(key);},setItem(key,value){writes++;mem.set(key,value);},removeItem(key){mem.delete(key);}};
};
const hash=async value=>createHash("sha256").update(value).digest("hex");
const make=()=>context.createDiscoverPreferenceStore({scope:()=>scope,storage,hash});
const taste={v:1,groups:["cafe","culture"],indoors:true,area:"mapo"};
const first=make();
assert.equal(await first.refresh(),false);assert.equal(reads,0);
assert.equal(first.save(taste),false);assert.equal(writes,0);
scope=a;assert.equal(await first.refresh(),true);assert.equal(first.profile,null);assert.equal(writes,0);
assert.equal(first.save({...taste,raw:"private transcript"}),false);
assert.equal(first.save({...taste,groups:["cafe","cafe"]}),false);
assert.equal(first.save({...taste,groups:["walk"]}),false);
assert.equal(first.save(taste),true);assert.equal(writes,1);
const [key,value]=[...mem][0];
assert.match(key,/^danduri:ai-tastes:v1:[a-f0-9]{64}$/);
assert(!key.includes(a));assert.deepEqual(JSON.parse(value),taste);
const reload=make();assert.equal(await reload.refresh(),true);
assert.deepEqual(JSON.parse(JSON.stringify(reload.profile)),taste);
scope=b;
assert.equal(reload.profile,null);assert.equal(reload.save(taste),false);
assert.equal(await reload.refresh(),true);assert.equal(reload.profile,null);
assert.equal(reload.save({...taste,groups:["food"],area:"jongno"}),true);
scope="";assert.equal(reload.profile,null);reload.reset();assert.equal(await reload.refresh(),false);
scope=a;await reload.refresh();assert.deepEqual(JSON.parse(JSON.stringify(reload.profile)),taste);
assert.equal(reload.clear(),true);assert.equal(reload.profile,null);assert.equal(mem.size,1);
scope=b;await reload.refresh();assert.deepEqual([...reload.profile.groups],["food"]);
mem.set([...mem.keys()][0],'{bad');await reload.refresh();assert.equal(reload.profile,null);
mem.set([...mem.keys()][0],JSON.stringify({...taste,userId:"should-not-be-read"}));await reload.refresh();assert.equal(reload.profile,null);
deny=true;assert.equal(await reload.refresh(),false);assert.equal(reload.save(taste),false);deny=false;
// Late async digest after logout or another verified seat cannot hydrate old preferences.
let finish;
scope=a;
const slow=context.createDiscoverPreferenceStore({scope:()=>scope,storage,hash:()=>new Promise(resolve=>{finish=resolve;})});
const pending=slow.refresh();scope=b;slow.reset();finish("a".repeat(64));assert.equal(await pending,false);assert.equal(slow.profile,null);
const parsed={area:"",groups:[],groupCounts:{},excluded:[],explicitExcluded:[],indoors:false,text:"",count:3,providerAllowed:true};
let picked=context.discoverWithPreferences(parsed,"데이트 코스 추천",taste);
assert.equal(picked.options.area,"mapo");assert.equal(picked.options.indoors,true);assert.deepEqual([...picked.options.groups],["cafe","culture"]);assert.equal(picked.options.providerAllowed,false);
picked=context.discoverWithPreferences({...parsed,area:"jongno",groups:["walk"],text:"산책"},"종로에서 산책",taste);
assert.equal(picked.options.area,"jongno");assert.equal(picked.options.indoors,false);assert.deepEqual([...picked.options.groups],["walk"]);assert.equal(picked.labels.length,0);assert.equal(picked.options.providerAllowed,true);
picked=context.discoverWithPreferences(parsed,"취향 없이 새 코스 추천",taste);assert.equal(picked.labels.length,0);
assert.equal(parsed.area,"");assert.equal(parsed.groups.length,0);assert.equal(parsed.providerAllowed,true);
console.log("Explicit save only, hashed active seat scope, reload, partner isolation, logout, race, delete, corrupt/denied storage, local-only defaults and overrides passed");
