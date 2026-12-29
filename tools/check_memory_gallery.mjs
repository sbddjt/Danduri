// Actual source, synthetic private thumbnails and controlled pending transport.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../frontend/pocket/'+name+'.js',import.meta.url),'utf8');
const parts=Array.from({length:20},(_,i)=>({id:'part-'+i,revision:1,body:{diary:'diary-'+i,album:['photo-'+i]}}));
const profile={id:'profile',revision:2,body:{seat:1,hasPhoto:true}};
let scope={signed:true,profilePhotoUpload:true,space:{id:'fixture',seat:1,profilePhotos:true}},observer,peak=0,reads=[],held=[];
const n={tab:'memories'},F={open:false},listeners=new Map(),win={innerHeight:568,DanduriWeb:{coupleRequest(payload){
  if(payload.action==='logout')return Promise.resolve({ok:true});
  reads.push(payload);return new Promise(resolve=>{held.push({payload,resolve});peak=Math.max(peak,held.filter(r=>r.payload.action==='memoryPhoto').length);});
}},addEventListener(event,fn){listeners.set(event,fn);},removeEventListener(event){listeners.delete(event);}};
class Observer {constructor(cb,opts){this.cb=cb;this.opts=opts;observer=this;} observe(){} disconnect(){this.disconnected=true;} show(images){this.cb(images.map(target=>({target,isIntersecting:true})));} hide(images){this.cb(images.map(target=>({target,isIntersecting:false})));}}
const c=vm.createContext({n,F,window:win,IntersectionObserver:Observer,sharedItems:kind=>kind==='part'?parts:kind==='profile-photo'?[profile]:[],
 setTimeout,clearTimeout});
const api=read('couple-api-state');vm.runInContext(api.slice(0,api.indexOf('function refreshCouple()')),c);
c.fixtureScope=scope;vm.runInContext('coupleState=fixtureScope',c);
const src=read('couple-photos-feedback');vm.runInContext(src.slice(src.indexOf('const sharedThumbnails'),src.indexOf('function chooseCouplePhoto')),c);
const images=()=>parts.map((p,i)=>({dataset:{memoryThumb:p.body.album[0],memoryPart:p.id,memoryRevision:String(p.revision)},isConnected:true,
 hasAttribute(name){return !!this[name];},getBoundingClientRect(){return {top:i*200,bottom:i*200+180};}}));
const container=rows=>({contains:image=>rows.includes(image),querySelectorAll:()=>rows});
const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const complete=async(action='memoryPhoto',result={image:'data:image/jpeg;base64,AAAA'})=>{const i=held.findIndex(r=>r.payload.action===action);assert(i>=0);held.splice(i,1)[0].resolve(result);await tick();};
const count=()=>reads.filter(r=>r.action==='memoryPhoto').length;
let old=images();c.loadGalleryThumbnails(container(old));assert.equal(observer.opts.rootMargin,'100px 0px');
observer.show(old.slice(0,4));await tick();assert.equal(count(),2);assert.equal(peak,2);
// Exact same keys rerendered while both requests pending: neither is repeated.
old.forEach(i=>i.isConnected=false);let rows=images();c.loadGalleryThumbnails(container(rows));observer.show(rows.slice(0,4));await tick();assert.equal(count(),2);
await complete();await complete();await complete();await complete();
assert.equal(count(),4);assert.equal(peak,2);assert.equal(rows.filter(i=>i.src).length,4);assert.equal(old.filter(i=>i.src).length,0);
assert.equal(new Set(reads.map(r=>r.part)).size,4);
// Leaving visible area drops unstarted rows; distant scroll only fetches newly visible photos.
observer.hide(rows.slice(0,4));observer.show(rows.slice(9,13));await tick();assert.equal(count(),6);
observer.hide(rows.slice(9,13));observer.show(rows.slice(17,19));await tick();await complete();await complete();
// Only 9/10 already issued; 11/12 never issued, 17/18 now complete.
await complete();await complete('memoryPhoto',{error:'offline'});
assert.equal(count(),8);assert(!reads.some(r=>['photo-11','photo-12'].includes(r.part)));
assert(rows[17].src);assert(!rows[18].src);assert.equal(peak,2);
observer.hide(rows.slice(17,19));observer.show(rows.slice(17,19));await tick();assert.equal(count(),8,'Failure must not auto-retry');
// Current-scope rerender does not retry a failed image, and cached success appears.
rows.forEach(i=>i.isConnected=false);rows=images();c.loadGalleryThumbnails(container(rows));observer.show(rows.slice(17,19));await tick();assert.equal(count(),8);assert(rows[17].src);assert(!rows[18].src);
assert(vm.runInContext('galleryCache.size',c)<=8);
// Profile does not wait for gallery slots; no gallery activity on cold home.
observer.show(rows.slice(4,8));await tick();assert.equal(count(),10);
const profileImage={dataset:{profileSeat:'1',photoRevision:'2'},isConnected:true};c.loadCoupleThumbnails(container([profileImage]));
assert.equal(reads.at(-1).action,'readProfilePhoto');await complete('readProfilePhoto');await profileImage.thumbnailReady;assert(profileImage.src);
// A sheet stops unstarted reads; stale in-flight results cannot paint underlying DOM.
F.open=true;c.stopGalleryThumbnails(false);const before=count();await complete();await complete();assert.equal(count(),before);assert(!rows[4].src&&!rows[5].src);
F.open=false;c.loadGalleryThumbnails(container(rows));observer.show(rows.slice(4,8));await tick();assert(rows[4].src&&rows[5].src);assert.equal(count(),before+2);
// Seat changes in the same couple: old in-flight slots settle without painting
// and resolved cache is cleared. New seat uses separate keys even for same ID.
const oldSeat=rows;oldSeat.forEach(i=>i.isConnected=false);scope={...scope,space:{...scope.space,seat:2}};c.fixtureScope=scope;vm.runInContext('coupleState=fixtureScope;venueSearchContext()',c);
rows=images();c.loadGalleryThumbnails(container(rows));observer.show(rows.slice(6,8));await tick();const beforeSeat=count();await complete();await complete();assert(!oldSeat[6].src&&!oldSeat[7].src);assert.equal(count(),beforeSeat+2);await complete();await complete();assert(rows[6].src&&rows[7].src);
// Same part new revision forces a fresh keyed read. No stale revision paint.
parts[6].revision++;rows.forEach(i=>i.isConnected=false);rows=images();c.loadGalleryThumbnails(container(rows));observer.show([rows[6]]);await tick();assert.equal(count(),beforeSeat+3);
parts[6].revision++;await complete();assert(!rows[6].src);rows.forEach(i=>i.isConnected=false);rows=images();c.loadGalleryThumbnails(container(rows));observer.show([rows[6]]);await tick();await complete();assert(rows[6].src);
// Logout while request pending invalidates cache immediately, no old paint.
observer.show([rows[19]]);await tick();assert.equal(held.length,1);await c.coupleRequest({action:'logout'});await complete();assert(!rows[19].src);assert.equal(vm.runInContext('galleryCache.size',c),0);
// Deterministic older-WebView fallback: viewport-only + scroll listener cleanup.
c.IntersectionObserver=undefined;scope={...scope,space:{...scope.space,id:'next'}};c.fixtureScope=scope;vm.runInContext('coupleState=fixtureScope;venueSearchContext()',c);
rows=images();const fallbackBefore=count();c.loadGalleryThumbnails(container(rows));await tick();assert.equal(count(),fallbackBefore+2);await complete();await complete();await complete();await complete();assert.equal(count(),fallbackBefore+4);assert(listeners.has('scroll'));
n.tab='home';c.stopGalleryThumbnails();assert(!listeners.has('scroll'));assert(!listeners.has('resize'));assert.equal(held.length,0);
console.log('Memory gallery: old baseline 20 initial / 40 after rerender with 20 duplicates; new initial 2 active, 4 visible total, 0 duplicates; scroll, failure/placeholder, 8 cache, profile priority, sheet pause, seat/revision/logout isolation and fallback passed.');
