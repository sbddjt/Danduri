import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../frontend/pocket/'+name+'.js',import.meta.url),'utf8');
let plans=[],diaries=[],draft=null,paired=true,markup='',heading='',hidden=false,galleryCalls=0;
const row=(act,title)=>'<button data-act="'+act+'">'+title+'</button>';
const c=vm.createContext({pairReady:()=>paired,coupleState:{signed:true,space:{dateExperience:true}},seoulDay:()=>"2027-01-01",shortDay:s=>s,
  plansByDate:()=>plans.slice(),currentDestination:()=>null,memoryForPlan:p=>diaries.find(d=>d.body.from===p.id),storedDateDraft:()=>draft,
  upcomingPlan:()=>plans.find(p=>p.body.date>"2027-01-01"),dayValue:s=>new Date(s).getTime(),h:String,O:String,S:()=>'',
  u:row,personalRow:row,personalSection:(title,body,action='')=>'<section><h2>'+title+'</h2>'+action+body+'</section>',
  personalPage:(title,body,_act,hide)=>{heading=title;markup=body;hidden=hide;},
  diaryRows:()=>diaries,memoryButton:d=>row('sharedMemory',d.body.title),miniArt:()=>'',loadGalleryThumbnails:()=>galleryCalls++,Ue:{}});
const home=read('home');vm.runInContext(home.slice(home.indexOf('function homeDateCard()'),home.indexOf('function partnerUpdates(')),c);
const journey=read('journey');vm.runInContext(journey.slice(journey.indexOf('function memoryPage()'),journey.indexOf('// Shortest open path')),c);
let card=c.homeDateCard();assert.match(card,/다음에는 어디로 갈까요/);assert.match(card,/data-act="plans"/);assert.doesNotMatch(card,/home-date-label/);
draft={body:{title:'둘이 세운 계획',date:'2027-01-03',stops:[{}]}};card=c.homeDateCard();assert.match(card,/작성 중 · 아직 공유 전/);assert.match(card,/둘이 세운 계획/);assert.match(card,/data-act="resumeDateDraft"/);assert.doesNotMatch(card,/계획하던 데이트가 있어요/);
draft=null;plans=[{id:'future',body:{date:'2027-01-03',title:'우리 약속',start:'14:00',stops:[]}}];card=c.homeDateCard();assert.match(card,/우리 약속/);assert.match(card,/다음 데이트/);assert.match(card,/data-act="viewPlan"/);
plans=[];c.memoryPage();assert.equal(heading,'우리의 추억');assert(hidden);assert.match(markup,/함께한 날의 사진과 이야기/);assert.doesNotMatch(markup,/추억 남길 데이트|데이트를 완료하면/);assert.match(markup,/data-act="pastDates"/);assert.match(markup,/data-act="diary"/);
diaries=[{id:'diary',body:{from:'recorded',title:'기록한 추억'}}];c.memoryPage();assert.match(markup,/기록한 추억/);assert.doesNotMatch(markup,/추억 남길 데이트|함께한 날의 사진과 이야기/);
plans=[{id:'pending',body:{completed:true,title:'아직 기록 안 한 약속',date:'2026-12-31',stops:[]}}];c.memoryPage();assert.match(markup,/추억 남길 데이트/);assert.match(markup,/아직 기록 안 한 약속/);assert.match(markup,/data-act="pastDateMemory"/);assert.match(markup,/기록한 추억/);
diaries=[];c.memoryPage();assert.match(markup,/추억 남기기/);assert.doesNotMatch(markup,/함께한 날의 사진과 이야기/);assert.match(markup,/data-act="pastDates"/);
paired=false;c.memoryPage();assert.match(markup,/data-act="couplePartner"/);assert.match(markup,/data-act="diary"/);assert.equal(galleryCalls,5);
console.log('Title cleanup: Home empty/draft/real appointment actions retained; Memory empty/gallery/pending/unpaired and past search kept.');
