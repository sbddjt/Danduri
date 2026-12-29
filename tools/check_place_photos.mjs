import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync,statSync} from "node:fs";
const from=(name)=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const credits=JSON.parse(from("shared/together/photos/photo-credits.json"));
const storage=from("frontend/pocket/legacy-storage.js");
const entry=storage.slice(storage.indexOf("var Ge = ["),storage.indexOf("var Wa ="));
const listeners={};
const c=vm.createContext({S:icon=>"<svg>"+icon+"</svg>",O:String,h:String,T:(url,label)=>"<a href='"+url+"'>"+label+"</a>",
  Wa:{food:true,cafe:true,walk:true,culture:true,pin:true},document:{addEventListener:(type,fn,capture)=>{assert(capture);listeners[type]=fn;}}});
vm.runInContext(entry+from("frontend/pocket/place-photos.js"),c);
assert.equal(JSON.stringify(c.Ge),JSON.stringify(credits));
const ids=[
 ["seoul-museum-of-craft-art","서울공예박물관","culture","anguk-craft-museum.webp"],
 ["osm-w237615585","서울공예박물관","culture","anguk-craft-museum.webp"],
 ["mmca-seoul","국립현대미술관 서울","culture","anguk-mmca-exterior.webp"],
 ["osm-w421742876","국립현대미술관 서울관","culture","anguk-mmca-exterior.webp"],
 ["seoul-forest","서울숲","walk","seongsu-seoul-forest.webp"],
 ["gyeongui-line-forest-yeonnam","경의선숲길 연남동 구간","walk","yeonnam-gyeongui-forest.webp"],
 ["seoul-park-5e402eac1739","서울식물원","walk","gangseo-botanic-skywalk.webp"],
 ["osm-w357948956","학림다방","cafe","hakrim-dabang.webp"],
 ["osm-n4459966889","이문설농탕","food","imun-seolnongtang.webp"],
];
for(const [id,name,group,file] of ids) {
  const place={id,name,group};
  assert.equal(c.ea(place).file,file);
  assert(c.placeThumbnail(place).includes('src="./photos/'+file+'"'));
  assert(c.placeThumbnail(place).includes('aria-hidden="true"'));
  assert(c.placeThumbnail(place).includes('alt=""'));
  assert(c.placePhotoDetail(place).includes(c.ea(place).credit));
  assert(c.placePhotoDetail(place).includes(c.ea(place).licenseUrl));
  for(const wrong of [
    {...place,id:"unknown"}, {...place,id:"kakao-123",source:"KAKAO"},
    {...place,source:"KAKAO"}, {...place,custom:true}, {...place,source:"manual"},
    {...place,name:"다른 매장"}, {...place,group:"other"},
    {...place,id:"unknown",photoFile:file}
  ]) { assert.equal(c.ea(wrong),undefined); assert(!c.placeThumbnail(wrong).includes("<img")); }
}
assert(!c.placeThumbnail({id:"wrong",name:"경의선숲길 파스타",group:"food",area:"hongdae",photoFile:"seongsu-yeonmujang.webp"}).includes("<img"));
c.bindPlacePhotos();
let loaded=false,removed=false;
const image={matches:()=>true,naturalWidth:500,classList:{add:v=>{assert.equal(v,"loaded");loaded=true;}},remove:()=>removed=true};
listeners.load({target:image,type:"load"});assert(loaded);
listeners.error({target:image,type:"error"});assert(removed);
// Every static file retains attribution and license; no arbitrary URL may become an image.
const manifest=JSON.parse(from("shared/together/shell-assets.js").split("self.DANDURI_SHELL = ")[1].trim().slice(0,-1));
for(const row of credits) {
  assert(row.sourceUrl.startsWith("https://commons.wikimedia.org/"));
  assert(row.licenseUrl.startsWith("https://"));assert(row.author&&row.changes&&row.dateTaken);
  assert(statSync(new URL("../shared/together/photos/"+row.file,import.meta.url)).size>0);
  assert(manifest.lazy["photos/"+row.file]);
  assert(!manifest.assets["photos/"+row.file]);
}
console.log("Place photos: 9 exact known IDs, unknown/mismatched/Kakao/custom/fake photoFile all fall back, image load/error, credits/source and lazy manifest passed.");

// Actual advanced basket functions: collapsed choices, unpaired primary, exact
// draft handoff, 10-place capacity, and clearing never makes another search.
const elements=new Map();
const selector=s=>{
  if(!elements.has(s)) elements.set(s,{innerHTML:"",hidden:false,focus(){},scrollIntoView(){}});
  return elements.get(s);
};
const items=ids.slice(-2).map(([id,name,group])=>({id,name,group}));
const addButtons=items.map(p=>({dataset:{venueAdd:p.id},textContent:"",setAttribute(){}}));
let paired=true,draft=null,requests=0,scheduled=[];
const b=vm.createContext({n:{searchMode:""},k:selector,h:String,O:String,S:()=>"",u:(_action,label)=>'<button>'+label+'</button>',
  he:p=>p.name,pairReady:()=>paired,storedDateDraft:()=>draft,we:{querySelectorAll:()=>addButtons},
  U:id=>items.find(p=>p.id===id),N(){},localStorage:{getItem:()=>null},coupleRequest:()=>requests++});
vm.runInContext(from("frontend/pocket/seoul-search.js"),b);
b.appendToDate=(places,minutes,reviewInDate)=>{assert.equal(minutes,45);assert(reviewInDate);scheduled=places;return true;};
b.toggleCoursePlace(items[0]);
assert(selector("#venue-basket").innerHTML.includes('aria-expanded="false"'));
assert(selector("#venue-basket").innerHTML.includes("데이트 일정 만들기"));
assert(selector("#venue-basket-options").hidden);
selector("#venue-basket-toggle").onclick();
assert(!selector("#venue-basket-options").hidden);
assert(selector("#venue-basket-options").innerHTML.includes("학림다방"));
assert(selector("#venue-basket-options").innerHTML.includes("코스만 저장"));
assert(selector("#venue-basket-options").innerHTML.includes("주변 코스 추천"));
b.toggleCoursePlace(items[1]);
assert(selector("#venue-basket-options").innerHTML.includes("이문설농탕"));
assert(!selector("#venue-basket-options").innerHTML.includes("주변 코스 추천"));
selector("#venue-clear-course").onclick();
assert.equal(selector("#venue-basket").innerHTML,"");
assert.equal(requests,0);
assert(addButtons.every(btn=>btn.textContent==="코스에 추가"));
paired=false;
b.toggleCoursePlace(items[0]);
assert(selector("#venue-basket").innerHTML.includes('id="venue-create-course"'));
assert(!selector("#venue-basket").innerHTML.includes('id="venue-schedule"'));
for(const mode of ["import","saved"]){
  b.n.searchMode=mode;b.renderCourseBasket();
  assert.equal(selector("#venue-basket").innerHTML,"");
  assert.equal(vm.runInContext("courseBasket.size",b),1);
}
b.n.searchMode="";
paired=true;draft={body:{stops:[]}};
b.renderCourseBasket();
assert(selector("#venue-basket").innerHTML.includes("작성 중인 일정에 추가"));
selector("#venue-schedule").onclick();
assert.equal(scheduled[0].id,items[0].id);
assert.equal(vm.runInContext("courseBasket.size",b),0);
console.log("Course basket: compact count/primary, disclosure, one-stop recommendation, unpaired action, clear without request, and draft handoff passed.");
