// No network, browser, real provider key, or app account. Exercise the exact
// independent page script with a synthetic SDK and DOM.
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const key=Array.from({length:16},(_,i)=>i.toString(16)).join("").repeat(2);
const source=readFileSync(new URL("../backend/map_test_page.html",import.meta.url),"utf8")
  .split('<script nonce="__MAP_NONCE__">')[1].split('</script>')[0].replace("__MAP_JS_KEY__",key);
function scenario(){
  let appended=[],timers=[],tile;
  const element=()=>({hidden:false,disabled:false,dataset:{},attrs:{},addEventListener(name,fn){this[name]=fn;},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];}});
  const E=Object.fromEntries(['free','load','status','map','placeholder'].map(x=>[x,element()]));
  E.load.disabled=true;E.map.hidden=true;
  const buttons=['ROADMAP','SKYVIEW','HYBRID'].map((x,i)=>Object.assign(element(),{dataset:{type:x},disabled:true,attrs:{'aria-pressed':String(!i)}}));
  const context=vm.createContext({document:{getElementById:x=>E[x],querySelectorAll:()=>buttons,createElement:()=>({}),head:{append:s=>appended.push(s)}},window:{addEventListener(){}},setTimeout:f=>(timers.push(f),timers.length),clearTimeout(){}});
  vm.runInContext(source,context);
  assert.equal(appended.length,0);
  E.load.click();assert.equal(appended.length,0);
  E.free.checked=true;E.free.change();assert.equal(E.load.disabled,false);assert.equal(appended.length,0);
  E.free.checked=false;E.free.change();E.load.click();assert.equal(appended.length,0);
  E.free.checked=true;E.free.change();E.load.click();assert.equal(appended.length,1);
  assert.equal(appended[0].src,"https://dapi.kakao.com/v2/maps/sdk.js?appkey="+key+"&autoload=false");
  E.load.click();assert.equal(appended.length,1);
  return {E,buttons,context,appended,timers,setTile:f=>tile=f,fireTile:()=>tile()};
}
let s=scenario(), type, point;
s.context.window.kakao=s.context.kakao={maps:{load:f=>f(),LatLng:function(a,b){point=[a,b]},Map:function(){this.setMapTypeId=x=>type=x;},Marker:function(){},event:{addListener:(m,n,f)=>{assert.equal(n,'tilesloaded');s.setTile(f)}},MapTypeId:{HYBRID:'hybrid'}}};
s.appended[0].onload();s.fireTile();assert.deepEqual(point,[37.5665,126.978]);assert.equal(s.E.status.dataset.state,'ready');
s.buttons[2].click();assert.equal(type,'hybrid');s.fireTile();assert.equal(s.buttons[2].getAttribute('aria-pressed'),'true');assert.equal(s.E.status.dataset.state,'ready');
s=scenario();s.appended[0].onerror();assert.equal(s.E.status.dataset.state,'error');assert.equal(s.E.map.hidden,true);assert.equal(s.buttons[0].disabled,true);
s=scenario();s.timers[0]();assert.equal(s.E.status.dataset.state,'error');s.appended[0].onload();assert.equal(s.E.map.hidden,true);
console.log('Map test mock: opt-in, no prefetch, exact SDK URL, static coords, map type, tile event, error/timeout fallback, no retry passed.');
