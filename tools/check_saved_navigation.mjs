// Execute the actual Saved and shared shelf renderers against synthetic records.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../frontend/pocket/'+name+'.js',import.meta.url),'utf8');
const privatePlace={id:'private',name:'나만의 식당',group:'food',area:'test'};
const sharedPlace={id:'shared',name:'상대방 카페',group:'cafe',area:'test'};
const elements=new Map();
const k=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',value:'',open:false});return elements.get(s);};
let page='',sheet='',title='',reads=0,other=0,mapCalls=0;
const n={tab:'saved'},coupleState={signed:true,space:{id:'couple',seat:1,people:[{seat:1},{seat:2}]}};
const row=(action,t,sub)=>`<button data-act="${action}">${t} ${sub||''}</button>`;
const c=vm.createContext({n,coupleState,k,document:{activeElement:null},Ue:{addEventListener(){}},we:{querySelectorAll:()=>[],addEventListener(){}},
  savedPlaces:()=>[],accountPlaces:()=>[privatePlace],sharedPlaces:()=>[sharedPlace],sharedItems:kind=>kind==='heart'?[{body:{seat:2,place:sharedPlace}}]:[],
  f:{imports:[]},T:(url,label)=>`<a href="${url}">${label}</a>`,U:()=>null,he:p=>p.name,h:String,O:String,ye:s=>s.toLowerCase(),_:s=>s,placeNote:()=>({}),le:{food:'음식점'},
  personalPage:(t,html)=>{page=html;},personalSection:(t,html)=>`<section>${t}${html}</section>`,personalRow:row,u:row,
  savedPlaceRow:p=>p.name,eventOptions:(options,selected)=>options.map(([value,label])=>`<option ${selected===value?'selected':''}>${label}</option>`).join(''),
  showKakaoLinks(){},openSavedMap(){mapCalls++;},roomBack:()=>row('sharedSpace','둘만의 공간으로'),coupleGate:()=>'',staleCoupleNotice:()=>'',
  E:(t,html)=>{title=t;sheet=html;},refreshSharedPosts(){reads++;},openSharedSpace(){other++;}});
const places=read('saved-places');
vm.runInContext(places.slice(0,places.indexOf('we.addEventListener("input"')),c);
const saved=read('saved-page');vm.runInContext(saved.slice(0,saved.indexOf('function Qe(')),c);
c.$s();
assert.match(page,/data-act="sharedShelf".*함께 갈 곳/);
assert.match(page,/내 장소 · 나만 보기/);
assert.match(page,/다른 저장 항목.*관심 영화·행사.*저장한 카카오맵 링크/);
assert.equal(k('#personal-place-list').innerHTML,privatePlace.name);
assert.match(page,/data-act="devicePosts".*0건/);
c.openDevicePosts();assert.equal(title,'이 기기에 담은 게시물');
assert.match(sheet,/없어요/);assert.equal(reads,0);
c.f.imports.push({id:'test-post',url:'https://example.invalid/test',note:'장소 단서',place:''});
c.$s();assert.match(page,/data-act="devicePosts".*1건/);
assert.doesNotMatch(page,/example.invalid|장소 단서|<details id="personal-posts"/);
c.openDevicePosts();assert.match(sheet,/장소 단서/);assert.match(sheet,/data-act="editImport"/);
assert.match(sheet,/data-act="removeLink"/);assert.equal(c.f.imports.length,1);assert.equal(reads,0);
k('#personal-search').value='나만의';k('#personal-search').oninput();
k('#personal-category').value='food';k('#personal-category').onchange();
assert.equal(k('#personal-place-list').innerHTML,privatePlace.name);
c.openSharedShelf();
assert.equal(title,'함께 갈 곳');assert.match(sheet,/data-act="close".*내 장소로/);
assert.match(sheet,/상대방 카페/);assert.doesNotMatch(sheet,/나만의 식당/);assert.equal(reads,1);assert.equal(other,0);
c.$s();assert.match(page,/value="나만의"/);assert.match(page,/selected>음식점/);
assert.equal(k('#personal-place-list').innerHTML,privatePlace.name);
k('#personal-map').onclick();assert.equal(mapCalls,1);
n.tab='home';c.openSharedShelf();assert.match(sheet,/data-act="sharedSpace".*둘만의 공간으로/);assert.equal(reads,2);
coupleState.space=null;c.$s();assert.doesNotMatch(page,/saved-shared-shortcut/);assert.match(page,/내 장소 · 나만 보기/);
c.openSharedShelf();assert.equal(other,1);assert.equal(reads,2);
console.log('Saved navigation: paired-only shortcut, separate private/shared records, retained query/category/map, return origin, existing read-only listing, unpaired gate passed.');
