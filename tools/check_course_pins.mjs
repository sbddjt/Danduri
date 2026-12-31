// Local VM provider mocks; no external requests or accounts.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const coords=[[37.554273,126.923346],[37.554257,126.923345],[37.554276,126.923324]];
const far=[[37.52,126.91],[37.58,126.96]];
function provider(){
  let overlays=[],sent=[],port,map,fit=0;
  const button=()=>({attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,f){this[k]=f;}});
  const c=vm.createContext({
    parent:{postMessage(){}},window:{addEventListener(){}},location:{hash:"#"+'a'.repeat(32),origin:"https://example.invalid"},
    document:{getElementById:()=>({clientWidth:320,clientHeight:240}),createElement:tag=>tag==="button"?button():{},head:{append:s=>s.onload()}},
    MessageChannel:class{constructor(){port=this.port1={postMessage:v=>sent.push(v)};this.port2={};}},
    ResizeObserver:class{observe(){}},
    kakao:{maps:{load:f=>f(),LatLng:class{constructor(a,b){this.a=a;this.b=b;this.getLat=()=>a;this.getLng=()=>b;}},
      LatLngBounds:class{extend(){}},Map:class{constructor(n,o){map=this;this.center=o.center;this.level=o.level;}
        getCenter(){return this.center;}getLevel(){return this.level;}setCenter(v){this.center=v;}
        setBounds(){fit++;}setLevel(v){this.level=v;}relayout(){}
        getProjection(){return {containerPointFromCoords:p=>({x:(p.b-126.9)*10000,y:(p.a-37.5)*10000})};}},
      CustomOverlay:class{constructor(o){this.o=o;overlays.push(this);}setMap(){overlays=overlays.filter(o=>o!==this);}},
      Marker:class{constructor(o){this.o=o;overlays.push(this);}setMap(){overlays=overlays.filter(o=>o!==this);}},
      event:{addListener:(o,k,f)=>o[k]=f}}}
  });
  vm.runInContext(read("backend/map_view.html").split("<script nonce=\"__MAP_NONCE__\">")[1].split("</script>")[0],c);
  const state=(points,active=0,rev=1,course=true)=>port.onmessage({data:[rev,37.55,126.92,5,active,points,...(course?[true]:[])]});
  return {state, get overlays(){return overlays},sent,get map(){return map},get fit(){return fit}};
}
const p=provider();
p.state(coords);
assert.equal(p.overlays.length,1);
assert.equal(p.overlays[0].o.content.textContent,"1·2·3");
assert.equal(p.overlays[0].o.position.a,coords[0][0]);assert.equal(p.overlays[0].o.position.b,coords[0][1]);
p.overlays[0].o.content.click();assert.deepEqual(Array.from(p.sent.at(-1)),["pick",1,1]);
p.map.center={getLat:()=>37.6,getLng:()=>126.94};p.map.level=7;p.map.idle();
p.state(coords,1,2);assert.equal(p.map.level,7);assert.equal(p.map.getCenter().getLat(),37.6);
p.overlays[0].o.content.click();assert.deepEqual(Array.from(p.sent.at(-1)),["pick",2,2]);
assert.equal(p.fit,1);
const q=provider();q.state(far);assert.deepEqual(q.overlays.map(o=>o.o.content.textContent),["1","2"]);
const old=provider();old.state(coords,0,1,false);assert.equal(old.overlays.length,3);assert.equal(old.fit,0);
const invalid=provider();invalid.state([coords[0]]);assert.deepEqual(Array.from(invalid.sent.at(-1)),["error"]);
const mapSource=read("frontend/pocket/legacy-storage.js");
const block=mapSource.slice(mapSource.indexOf("      if(this.coursePins){"),mapSource.indexOf("      b.sort("));
function osm(points,active="p0"){
  const b=points.map(([a,b],i)=>({i,p:{id:"p"+i},px:(b-126.9)*10000,py:(a-37.5)*10000}));
  const ctx=vm.createContext({b,C:[],m:[],h:x=>x});
  vm.runInContext("(function(){"+block+"}).call({coursePins:true,active:"+JSON.stringify(active)+"})",ctx);
  return ctx.C;
}
const osmNear=osm(coords);
assert.equal(osmNear.length,1);assert.match(osmNear[0],/>1·2·3<\/button>/);assert.match(osmNear[0],/data-place="p1"/);
assert.match(osm(coords,"p1")[0],/data-place="p2"/);
assert.equal(osm(far).length,2);
console.log("course pins: real colocated OSM coordinates, numbered groups, selection cycle, pose preservation, spread pins, legacy path and bounds guard passed");
