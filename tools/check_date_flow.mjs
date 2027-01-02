// Exercise the actual date editor/calendar functions with local test doubles.
// This is a runtime logic test, not a browser layout or accessibility test.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const elements = new Map();
const store = () => {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key) };
};
let focused, markup, submitPayload, deleteRequest;
const n = {};
const localStorage = store(), sessionStorage = store();
let calendarItems;
const item = {id:"plan", revision:3, body:{title:"저장된 일정", date:"2026-12-29", stops:[]}};
calendarItems = [item];
const element = selector => {
  if (!elements.has(selector)) elements.set(selector, {textContent:"", innerHTML:"", hidden:false,
    setAttribute(){}, classList:{add(){},remove(){}}, focus(){focused=selector;}, addEventListener(){}, querySelector(){return element("status");},
    querySelectorAll(){return [];}, replaceChildren(){}});
  return elements.get(selector);
};
const fakeForm = () => ({elements:Object.assign(Object.fromEntries(["title","date","start","note"].map(name =>
  [name,{value: name === "date" ? markup.match(/name="date"[^>]*value="([^"]*)"/)?.[1] || "" :
    name === "title" ? markup.match(/name="title"[^>]*value="([^"]*)"/)?.[1] || "" : "",
    focus(){focused=name;}}])), {namedItem:()=>element("save")}), addEventListener(){}, isConnected:true,
  querySelector(){throw new Error("The sticky footer isn't inside the form");}});
const context = vm.createContext({
  n, coupleState:{space:{id:"fixture", seat:1, people:[1,2], planDeletion:true}},
  coupleMonth:"", fe:()=>"2026-12-29", seoulDay:()=>"2026-12-29",
  sharedItems:()=>calendarItems, shortDay:s=>s.slice(5), memoryForPlan:()=>null,
  sharedPlaces:()=>[], accountPlaces:()=>[], savedPlaces:()=>[], coupleGate:()=>null,
  staleCoupleNotice:()=>"", roomBack:()=>"", personalSection:(_,s)=>s, personalOptions:(_,s)=>s, personalRow:(_act,title)=>title,
  personalPage:(_,html)=>{markup=html;}, S:()=>"", dateBudgetLabel:()=>"", f:{plans:[]},
  le:{cafe:"카페"}, _:()=>"", U:()=>null, ta:()=>{},pe:[],ga:()=>null,he:p=>p.name,Qt:new Map(),
  h:String, O:String, u:(_,s)=>s, kt:(_,s)=>s, window:{localStorage, sessionStorage, addEventListener(){}},
  localStorage, sessionStorage, we:{scrollTop:0}, F:{open:false, close(){context.F.open=false;}, addEventListener(){},
    querySelector:selector=>element(selector), querySelectorAll:()=>[]},
  k:selector=>selector==="#couple-stop-select" ? null :
    selector==="#couple-form" && n.dialogKey!=="couplePlan" ? null : element(selector),
  E(title,html,key,calendarOrigin=null){
    context.captureDateDraft?.();
    n.dialogKey=key;
    n.dateCalendarReturn=calendarOrigin;
    context.F.open=true;
    context.we.scrollTop=0;
    markup=html;
    if(key==="couplePlan") elements.set("#couple-form",fakeForm());
  },
  N(){}, crypto:{randomUUID:()=>"fixture-plan"}, wireCoupleForm:fn=>{submitPayload=fn;},
  wirePlanCompletion(){}, queueMicrotask:fn=>fn(), refreshCouple:async()=>{},
  coupleRequest:async payload=>{deleteRequest=payload;return {ok:true};},
  Se(){n.dialogKey=""; n.dateCalendarReturn=null; context.F.open=false;}, pairReady:()=>true,
});
for(const file of ["planning-drafts.js","calendar.js","date-editor.js","journey.js"])
  vm.runInContext(readFileSync(new URL("../frontend/pocket/"+file,import.meta.url),"utf8"),context);
context.setupDatePlaceSearch=()=>()=>{};
context.drawVisitDetails=()=>{};
const seSource=readFileSync(new URL("../frontend/pocket/legacy-maps-ui.js",import.meta.url),"utf8")
  .split("var Se = (skipDraftCapture = false) => {")[1].split("  He = [];")[0].trimEnd().replace(/,$/,";");
vm.runInContext("var Se = (skipDraftCapture = false) => {" + seSource,context);
const backSource=readFileSync(new URL("../frontend/pocket/app-entry.js",import.meta.url),"utf8")
  .split("window.danduriBack =")[1].split('X("visit");')[0];
vm.runInContext("window.danduriBack =" + backSource, context);

assert.equal(context.calendarSelectedDay(),"2026-12-29");
context.changeSharedMonth(1);
assert.equal(context.calendarSelectedDay(),"");
assert.match(markup,/data-act="coupleNewPlan" disabled/);
context.selectCalendarDay("2027-01-12");
assert.equal(context.calendarSelectedDay(),"2027-01-12");
assert.equal(element(".calendar-selection").textContent,"1월 12일 · 일정 0개");
assert.match(markup,/2027년 1월/);
context.showCalendarSavedNotice("2027-01-12");
assert.match(element(".calendar-selection").textContent,/1월 12일 일정 저장했어요/);
context.selectCalendarDay("2027-01-12");
assert.equal(element(".calendar-selection").textContent,"1월 12일 · 일정 0개");
assert.equal(element('#sheet [data-act="coupleNewPlan"]').disabled,false);
assert.match(context.sharedPlansPage(),/data-id="2027-01-12" aria-pressed="true"/);
assert.doesNotMatch(context.sharedPlansPage(),/data-act="coupleNewPlan" disabled/);

// Real calendar renderer: 3 populated dates, 2 stops on one day and an
// empty selected day; unrelated notes never enter the day-view DOM.
calendarItems=[item,
  {id:"morning",body:{date:"2027-01-12",start:"09:00",title:"오전 약속"}},
  {id:"evening",body:{date:"2027-01-12",start:"18:00",title:"저녁 약속"}},
  {id:"other",body:{date:"2027-01-13",title:"다른 날 약속"}},
  {id:"third",body:{date:"2027-01-16",title:"세 번째 약속"}}];
context.selectCalendarDay("2027-01-12");
assert.match(element("#calendar-day-agenda").innerHTML,/오전 약속.*저녁 약속/);
assert.doesNotMatch(context.sharedPlansPage(),/다른 날 약속|세 번째 약속|저장된 일정/);
assert.match(context.sharedPlansPage(),/이달 전체 · 4개/);
assert.doesNotMatch(context.sharedPlansPage(),/<details id="calendar-month-agenda"/);
element("#calendar-view-month").onclick();
assert.match(element("#calendar-day-agenda").innerHTML,/오전 약속.*저녁 약속.*다른 날 약속.*세 번째 약속/);
assert.equal(context.calendarSelectedDay(),"2027-01-12");
assert.match(context.sharedPlansPage(),/id="calendar-view-month"[^>]+aria-pressed="true"/);
context.refreshSharedCalendar();
assert.match(markup,/다른 날 약속/);
context.editCouplePlan(calendarItems[3]);
assert.equal(n.dateCalendarReturn.view,"month");
assert.equal(context.returnToDateCalendar(),true);
assert.match(markup,/다른 날 약속/);
assert.match(markup,/id="calendar-view-month"[^>]+aria-pressed="true"/);
context.changeSharedMonth(1);
assert.match(markup,/이달에는 아직 일정이 없어요/);
assert.match(markup,/id="calendar-view-month"[^>]+aria-pressed="true"/);
context.changeSharedMonth(-1);
context.selectCalendarDay("2027-01-12");
assert.match(element("#calendar-day-agenda").innerHTML,/오전 약속.*저녁 약속/);
assert.doesNotMatch(element("#calendar-day-agenda").innerHTML,/다른 날 약속/);
context.selectCalendarDay("2027-01-14");
assert.match(element("#calendar-day-agenda").innerHTML,/이날은 아직 일정이 없어요/);
context.selectCalendarDay("2027-01-12");
context.we.scrollTop=34;
calendarItems[1].body.title="상대방 수정 약속";
context.refreshSharedCalendar();
assert.equal(context.we.scrollTop,34);
assert.equal(context.calendarSelectedDay(),"2027-01-12");
assert.match(markup,/상대방 수정 약속/);
assert.doesNotMatch(markup,/다른 날 약속/);
calendarItems=[item];
console.log("Selected calendar agenda: date-specific rows, sorted time, empty, single day/month view, editor Back, month navigation and refreshed selection passed.");

context.we.scrollTop=87;
context.editCouplePlan(null,{date:context.calendarSelectedDay()});
assert.equal(n.dateCalendarReturn.month,"2027-01");
assert.equal(n.dateCalendarReturn.date,"2027-01-12");
assert.equal(n.dateCalendarReturn.scroll,87);
let form=element("#couple-form");
assert.equal(form.elements.date.value,"2027-01-12");
context.captureDateDraft();
assert.equal(context.storedDateDraft(),null,"Unchanged blank editor must not create an empty draft.");
form.elements.title.value="작성 중";
form.elements.note.value="보존할 메모";
context.captureDateDraft();
assert.throws(()=>submitPayload(form),/방문할 장소/);
assert.equal(focused,"#date-place-query");
const previous=JSON.stringify(context.storedDateDraft());
// An old form cannot overwrite the other seat's draft even before the dialog is replaced.
let editorSpace=context.coupleState.space;
context.coupleState.space={...editorSpace,seat:2};
const otherSeat={item:"other",revision:1,body:{title:"다른 계정 초안",stops:[]}};
context.writeDateDraft(otherSeat);
context.captureDateDraft();
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),otherSeat);
context.coupleState.space=editorSpace;
assert.equal(JSON.stringify(context.storedDateDraft()),previous);
// Android Back uses this handler; the editor must not share or discard the draft.
element("save").disabled=true;
assert.equal(context.window.danduriBack(),true);
assert.equal(n.dialogKey,"couplePlan","Back during a save must not replace the editor.");
element("save").disabled=false;
assert.equal(context.window.danduriBack(),true);
assert.equal(n.dialogKey,"sharedCalendar");
assert.equal(context.calendarSelectedDay(),"2027-01-12");
assert.equal(context.we.scrollTop,87);
assert.equal(JSON.stringify(context.storedDateDraft()),previous);
assert.equal(deleteRequest,undefined);
context.selectCalendarDay("2027-01-13");
context.editCouplePlan(null,{date:"2027-01-13"});
assert.equal(n.dialogKey,"draftPending");
assert.equal(JSON.stringify(context.storedDateDraft()),previous,"New entry must preserve the prior draft.");
const staleDiscard=element("#replace-date-draft").onclick;
const originalSpace=context.coupleState.space;
context.coupleState.space={...originalSpace,seat:2};
const isolated={item:"other",revision:1,body:{title:"다른 계정 초안",stops:[]}};
context.writeDateDraft(isolated);
staleDiscard();
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),isolated);
context.coupleState.space=originalSpace;
assert.equal(JSON.stringify(context.storedDateDraft()),previous);
assert.equal(context.returnToDateCalendar(),true,"Draft warning has the same calendar return destination.");
assert.equal(context.calendarSelectedDay(),"2027-01-13");
assert.equal(JSON.stringify(context.storedDateDraft()),previous);
context.editCouplePlan(null,{date:"2027-01-13"});
context.resumeDateDraft();
assert.match(markup,/작성 중/);
assert.match(markup,/보존할 메모/);
assert.equal(n.dateCalendarReturn.date,"2027-01-13","Resume retains the calendar's selected date, not the draft date.");

// Model the real input fields after the resumed markup is rendered.
form=element("#couple-form");
form.elements.note.value="보존할 메모";
context.editCouplePlan(null,{date:"2027-01-13"});
assert.equal(n.dialogKey,"draftPending");
element("#replace-date-draft").onclick();
assert.equal(element("#couple-form").elements.date.value,"2027-01-13");
assert.equal(context.storedDateDraft(),null);
context.editCouplePlan(item);
assert.match(markup,/저장하면 두 사람의 캘린더에 바로 반영/);
element("#plan-delete").onclick();
element("#plan-delete-cancel").onclick();
assert.equal(element("#plan-delete-confirm").hidden,true);
element("#plan-delete").onclick();
await element("#plan-delete-apply").onclick();
assert.deepEqual(JSON.parse(JSON.stringify(deleteRequest)),
  {action:"deletePlan", space:"fixture", id:"plan", revision:3});
// Same-scope close/reopen while deleting: the old response cannot erase the new draft.
context.editCouplePlan(item);
const oldDelete=element("#plan-delete-apply").onclick;
const originalRequest=context.coupleRequest;
let finishDelete, deleteCalls=0;
context.coupleRequest=()=>{deleteCalls++;return new Promise(resolve=>{finishDelete=resolve;});};
const deleting=oldDelete();
context.Se();
context.editCouplePlan(null,{date:"2027-01-14"});
const newForm=element("#couple-form");
newForm.elements.title.value="새로 작성한 일정";
context.captureDateDraft();
const newDraft=JSON.stringify(context.storedDateDraft());
finishDelete({ok:true});
await deleting;
assert.equal(JSON.stringify(context.storedDateDraft()),newDraft);
assert.equal(context.F.open,true);assert.equal(element("#couple-form"),newForm);
await oldDelete();
assert.equal(deleteCalls,1,"Detached delete callback cannot send another request.");
context.coupleRequest=originalRequest;
context.clearDateDraft();
deleteRequest=null;
context.Se();
context.planPage(item);
element("#j-plan-save").onclick();
assert.equal(n.dialogKey,"couplePlan");
assert.equal(context.returnToDateCalendar(),false,"Direct plan review has no calendar origin.");
assert.equal(context.window.danduriBack(),true);
assert.equal(context.F.open,false,"Direct review Back retains dismiss behavior.");
assert.equal(deleteRequest,null,"Opening review must not send a request.");
// Real Se leaves the previous DOM/callback until the next E. It must not capture into a new seat.
assert.equal(n.dialogKey,"couplePlan");
const sameSpace=context.coupleState.space;
context.coupleState.space={...sameSpace,seat:2};
context.E("다른 계정 화면","","other");
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),otherSeat);
context.coupleState.space=sameSpace;
context.Se();
const missingDraft={item:"missing",revision:1,body:{title:"이전 공간 초안",stops:[]}};
context.writeDateDraft(missingDraft);
context.resumeDateDraft();
assert.equal(n.dialogKey,"draftConflict");
const staleCopy=element("#draft-copy").onclick;
context.coupleState.space={...sameSpace,seat:2};
staleCopy();
assert.equal(n.dialogKey,"draftConflict");
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),otherSeat);
context.coupleState.space=sameSpace;
context.Se();
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),missingDraft);
context.clearDateDraft();
// Test the real detached-footer function with minimal DOM doubles.
const footerSource=readFileSync(new URL("../frontend/pocket/instagram-import.js",import.meta.url),"utf8").split("\n\n")[0];
let currentFooter=null;
const mockFooter=selector=>({selector,remove(){currentFooter=null;}});
const footerContext=vm.createContext({
  F:{querySelector:()=>currentFooter,append:footer=>{currentFooter=footer;}},
  we:{querySelector:mockFooter}
});
vm.runInContext(footerSource,footerContext);
for(const [view,selector] of [["sharedCalendar",".calendar-footer"],["couplePlan",".plan-footer"],["import",".import-footer"]]){
  footerContext.placeSheetFooter(view);
  assert.equal(currentFooter.selector,selector);
}
footerContext.placeSheetFooter("search");assert.equal(currentFooter.selector,"#venue-basket");
footerContext.placeSheetFooter("other");assert.equal(currentFooter,null);
// The actual refresh function closes stale draft dialogs before replacing the old couple state.
const refreshSource=readFileSync(new URL("../frontend/pocket/couple-api-state.js",import.meta.url),"utf8")
  .split("async function refreshCoupleState()")[1].split("function refreshVisibleCouple()")[0];
for(const [dialogKey,newSpace,shouldClose] of [
  ["draftPending",{id:"different",seat:1},true],
  ["draftConflict",{id:"same",seat:2},true],
  ["draftPending",{id:"same",seat:1},false]
]){
  let closes=0,resets=0,baskets=0,redraw=0;
  const scope=vm.createContext({
    coupleState:{signed:true,space:{id:"same",seat:1}},n:{dialogKey,tab:"explore",planFocus:"old"},
    F:{open:true},coupleBusy:false,coupleError:false,coupleLastRefresh:0,k:()=>null,
    coupleRequest:async()=>({signed:true,space:newSpace}),venueSearchContext:()=>0,
    Se(){assert.equal(scope.coupleState.space.id,"same");assert.equal(scope.coupleState.space.seat,1);
      closes++;scope.F.open=false;},resetExplorer(){resets++;},
    courseBasket:{clear(){baskets++;}},accountPlaces:()=>[],syncDateDay(){},updateNotifications(){},
    explorePage(){redraw++;}
  });
  vm.runInContext("async function refreshCoupleState()" + refreshSource,scope);
  await scope.refreshCoupleState();
  assert.equal(closes,Number(shouldClose));
  assert.equal(resets,Number(shouldClose));
  assert.equal(baskets,Number(shouldClose));
  assert.equal(redraw,Number(shouldClose));
  assert.equal(scope.coupleState.space.id,newSpace.id);
  assert.equal(scope.coupleState.space.seat,newSpace.seat);
  assert.equal(scope.n.planFocus,shouldClose?"":"old");
}
// Run the actual submit wiring with a deferred response. A completed old-space request cannot
// clear a new space's local draft, close its dialog, or trigger the old UI callback.
const wireSource=readFileSync(new URL("../frontend/pocket/authentication.js",import.meta.url),"utf8")
  .split("function wireCoupleForm(payload, after, onConflict, contextValid = null)")[1];
let key="old:1",handler,resolveRequest,requests=0,clears=0,closes=0,afters=0,refreshes=0;
let resolveRefresh, deferRefresh=false;
const button={disabled:false,setAttribute(){},removeAttribute(){}};
const formDouble={isConnected:true,elements:{namedItem:()=>button},addEventListener:(_,fn)=>{handler=fn;}};
let currentForm=formDouble;
const wireContext=vm.createContext({
  n:{dialogKey:"couplePlan",tab:"explore"},dateDraftKey:()=>key,
  k:()=>currentForm,F:{open:true,querySelector:()=>({textContent:""})},setTimeout,clearTimeout,
  coupleRequest:()=>{requests++;return new Promise(resolve=>{resolveRequest=resolve;});},
  clearDateDraft(){clears++;},Se(){closes++;wireContext.F.open=false;},
  refreshAfterChange:async()=>{refreshes++;if(deferRefresh) await new Promise(resolve=>{resolveRefresh=resolve;});},
});
vm.runInContext("function wireCoupleForm(payload, after, onConflict, contextValid = null)"+wireSource,wireContext);
wireContext.wireCoupleForm(()=>({action:"plan",space:"old"}),()=>{afters++;});
key="other:2";
await handler({preventDefault(){}});
assert.equal(requests,0);
key="old:1";
const submitting=handler({preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
assert.equal(requests,1);
key="other:2";
resolveRequest({ok:true});
await submitting;
assert.equal(clears+closes+afters+refreshes,0);
assert.equal(button.disabled,false);
key="old:1";
// Old same-scope response after closing and reopening a different form.
const oldSubmit=handler({preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
wireContext.F.open=false;
currentForm={...formDouble};wireContext.F.open=true;
resolveRequest({ok:true});
await oldSubmit;
assert.equal(clears+closes+afters+refreshes,0);
await handler({preventDefault(){}});
assert.equal(requests,2,"Stale form callback cannot send another request.");
// An editor dismissed without reopening must not clear the stored draft either.
currentForm=formDouble;
const closedSubmit=handler({preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
wireContext.F.open=false;
resolveRequest({ok:true});await closedSubmit;
assert.equal(clears+closes+afters+refreshes,0);
wireContext.F.open=true;
const normalSubmit=handler({preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
resolveRequest({ok:true});
await normalSubmit;
assert.equal(requests,4);
assert.equal(clears,1);assert.equal(closes,1);assert.equal(afters,1);assert.equal(refreshes,1);
// Even after an otherwise successful save closed its own form, a new editor
// opened during the refresh must not be replaced by the previous calendar.
wireContext.F.open=true;deferRefresh=true;
const delayedNavigation=handler({preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
resolveRequest({ok:true});
await new Promise(resolve=>setImmediate(resolve));
assert.equal(clears,2);assert.equal(closes,2);assert.equal(wireContext.F.open,false);
currentForm={...formDouble};wireContext.F.open=true;
resolveRefresh();await delayedNavigation;
assert.equal(afters,1);assert.equal(refreshes,2);assert.equal(wireContext.F.open,true);
// Memory-edit optional identity guard also blocks old-space/form responses.
deferRefresh=false;
wireContext.n.dialogKey="memoryEdit";
currentForm=formDouble;wireContext.F.open=true;
let memoryScope=true;
const priorRequests=requests, priorCloses=closes, priorAfters=afters, priorRefreshes=refreshes;
wireContext.wireCoupleForm(()=>({action:"contribute",space:"old"}),()=>{afters++;},undefined,
  ()=>memoryScope && currentForm===formDouble && wireContext.n.dialogKey==="memoryEdit");
const memorySubmit=handler({preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
assert.equal(requests,priorRequests+1);
memoryScope=false;
resolveRequest({ok:true});await memorySubmit;
assert.equal(closes,priorCloses);assert.equal(afters,priorAfters);assert.equal(refreshes,priorRefreshes);
await handler({preventDefault(){}});assert.equal(requests,priorRequests+1);
memoryScope=true;
const memoryNormal=handler({preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
resolveRequest({ok:true});await memoryNormal;
assert.equal(closes,priorCloses+1);assert.equal(afters,priorAfters+1);assert.equal(refreshes,priorRefreshes+1);
// Source-level synthetic social signup and account linking preserve their own
// submit path (which must not depend on date-editor state).
const socialSource=readFileSync(new URL("../frontend/pocket/authentication.js",import.meta.url),"utf8")
  .split("async function finishSocial()")[1].split("async function afterSocialLogin(")[0];
for(const existing of [false,true]) {
  const socialButton={disabled:false}, socialStatus={textContent:""}, calls=[];
  const socialForm={querySelector:sel=>sel==="button"?socialButton:socialStatus,
    elements:{nickname:{value:"  가상 사용자  "},avatar:{checked:false}}};
  let afterLinking;
  const socialContext=vm.createContext({
    coupleState:{signed:existing},document:{body:{classList:{add(){}}}},showWelcome(){},
    socialNames:{kakao:"카카오"},h:String,O:String,E(){},k:sel=>sel==="#social-finish"?socialForm:{},
    fetch:async (path,options)=>{calls.push({path,options});return {status:200,json:async()=>
      path==="/v1/social/profile"?{provider:"kakao",nickname:"가상 사용자",existing}:{ok:true}};},
    afterSocialLogin:async linking=>{afterLinking=linking;},setTimeout,clearTimeout,
    userFacingError:e=>e,
  });
  vm.runInContext("async function finishSocial()"+socialSource,socialContext);
  await socialContext.finishSocial();
  await socialForm.onsubmit({preventDefault(){}});
  assert.equal(calls.length,2);assert.equal(calls[1].path,"/v1/social/finish");
  assert.deepEqual(JSON.parse(calls[1].options.body),{consent:"2026-12-social-v1",nickname:"가상 사용자",useAvatar:false});
  assert.equal(afterLinking,existing);assert.equal(socialButton.disabled,false);assert.equal(socialStatus.textContent,"");
}
// Actual shared reorder handler with local pointer/keyboard doubles.
const moves=[], focusMoves=[];
const fakeRow = i => {
  const attributes=new Map();
  const grip={disabled:false,focus(){focusMoves.push(i);},setAttribute(k,v){attributes.set(k,v);},
    setPointerCapture(){},closest(){return row;}};
  const buttons=[-1,1].map(step=>({dataset:{step:String(step)},disabled:i+step<0||i+step>=2}));
  const menu={hidden:true,querySelectorAll:()=>buttons};
  const classes=new Set();
  const row={dataset:{stop:String(i)},classList:{add:(...v)=>v.forEach(k=>classes.add(k)),
    remove:(...v)=>v.forEach(k=>classes.delete(k)),toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
    querySelector:sel=>sel===".j-grip"?grip:menu,grip,menu,buttons,attributes,classes,closest:()=>row};
  return row;
};
const rows=[fakeRow(0),fakeRow(1)];
let target=rows[1], intercept;
context.document={elementFromPoint:()=>target};
const timeline={querySelectorAll:()=>rows,contains:r=>rows.includes(r),addEventListener:(_,fn)=>intercept=fn};
const move=(i,j)=>moves.push([i,j]);
context.bindDateStopReorder(timeline,move);
const event=(id,x,y)=>({pointerId:id,pointerType:"touch",isPrimary:true,clientX:x,clientY:y});
rows[0].grip.onclick();
assert.equal(rows[0].menu.hidden,false);
rows[0].buttons[1].onclick();
assert.deepEqual(moves.pop(),[0,1]);
rows[1].grip.onkeydown({key:"ArrowUp",altKey:true,preventDefault(){}});
assert.deepEqual(moves.pop(),[1,0]);
rows[0].grip.onpointerdown(event(7,10,10));
rows[0].grip.onpointermove(event(7,10,28));
assert(rows[1].classes.has("j-drop"));
rows[0].grip.onpointerup(event(7,10,30));
assert.deepEqual(moves.pop(),[0,1]);
assert.equal(rows[1].classes.size,0);
let prevented=false;
intercept({detail:1,target:{closest:()=>rows[0].grip},preventDefault(){prevented=true;},stopImmediatePropagation(){}});
assert(prevented,"A synthetic click after drag must not reveal the menu.");
target={dataset:{stop:"1"},closest(){return this;}}; // A different list or outside the list.
rows[0].grip.onpointerdown(event(8,10,10));rows[0].grip.onpointerup(event(8,10,30));
assert.equal(moves.length,0);
target=rows[1];
rows[0].grip.onpointerdown(event(9,10,10));rows[0].grip.onpointermove(event(9,10,30));
rows[0].grip.onpointercancel();rows[0].grip.onpointerup(event(9,10,30));
assert.equal(moves.length,0);assert.equal(rows[1].classes.size,0);
rows[0].grip.onkeydown({key:"Escape",preventDefault(){},stopPropagation(){}});
assert.equal(rows[0].menu.hidden,true);

// Stationary touch edge scroll: deterministic RAF clock and scrolling geometry.
const edgeRows=Array.from({length:10},(_,i)=>fakeRow(i));
const frames=new Map();let frameId=0,now=0;
context.requestAnimationFrame=fn=>{frames.set(++frameId,fn);return frameId;};
context.cancelAnimationFrame=id=>frames.delete(id);
function tickFrames(count) {
  for(let i=0;i<count;i++){
    const queued=[...frames];frames.clear();now+=16.7;
    queued.forEach(([,fn])=>fn(now));
  }
}
const scroller={scrollTop:0,scrollHeight:1000,clientHeight:300,isConnected:true,
  getBoundingClientRect:()=>({left:0,right:320,top:100,bottom:400})};
const edgeList={isConnected:true,querySelectorAll:()=>edgeRows,contains:r=>edgeRows.includes(r),addEventListener(){},
  closest:()=>scroller,getBoundingClientRect:()=>({left:12,right:308,top:130-scroller.scrollTop,bottom:930-scroller.scrollTop})};
context.document={hidden:false,elementFromPoint:(_x,y)=>edgeRows[Math.floor((y+scroller.scrollTop-130)/80)]||null};
context.F.open=true;
context.bindDateStopReorder(edgeList,move);
const start=edgeRows[0].grip;
start.onpointerdown(event(11,250,155));start.onpointermove(event(11,250,394));
tickFrames(40);
assert(scroller.scrollTop>200,"Holding a stationary pointer must scroll down.");
assert.equal(moves.length,0,"No reorder before a valid drop.");
assert(edgeRows.some(row=>row.classes.has("j-drop")));
start.onpointerup(event(11,250,394));
assert(moves.pop()[1]>3);
assert.equal(frames.size,0);
const lower=edgeRows[7].grip,before=scroller.scrollTop;
lower.onpointerdown(event(12,250,280));lower.onpointermove(event(12,250,104));
tickFrames(20);assert(scroller.scrollTop<before);
lower.onpointercancel(event(12,250,104));
const cancelled=scroller.scrollTop;tickFrames(30);assert.equal(scroller.scrollTop,cancelled);
assert.equal(moves.length,0);assert.equal(frames.size,0);
start.onpointerdown(event(13,250,200));start.onpointermove(event(13,250,395));tickFrames(3);
context.cancelDateStopDrag();assert.equal(frames.size,0);
start.onpointerup(event(13,250,395));assert.equal(moves.length,0);
start.onpointerdown(event(14,250,200));start.onpointermove(event(14,250,395));tickFrames(2);
context.bindDateStopReorder(edgeList,move);assert.equal(frames.size,0);
const gripAgain=edgeRows[0].grip;
gripAgain.onpointerdown(event(15,250,200));gripAgain.onpointermove(event(15,250,395));tickFrames(2);
context.document.hidden=true;tickFrames(1);assert.equal(frames.size,0);
context.document.hidden=false;assert.equal(moves.length,0);
assert.equal(context.dateDragEdge(scroller,edgeList,500,395),0);
scroller.scrollTop=630;assert.equal(context.dateDragEdge(scroller,edgeList,250,395),0);
console.log("Date reorder edge: stationary down, valid drop, stationary up, cancel, close, rebind, visibility and bounded scroll passed.");

// Exercise actual editor mutations, including immediate persisted account-scoped draft.
context.Se();context.clearDateDraft();
let editorMove;
context.bindDateStopReorder=(_,fn)=>{editorMove=fn;};
const stops=Array.from({length:10},(_,i)=>({id:"semas-stop"+i,source:"SEMAS",name:"긴 가상 장소 이름 "+i,group:"cafe",address:"긴 한글 주소 "+i,minutes:i+15,cost:i*1000}));
context.editCouplePlan(null,{title:"열 곳",date:"2027-01-12",stops,resume:true});
assert.match(markup,/date-stop-count/);
const editorList=element("#couple-stops");
assert.match(editorList.innerHTML,/data-stop="9"/);
assert.match(editorList.innerHTML,/긴 한글 주소 9/);
assert.match(markup,/id="date-place-add" class="date-add-panel">/);
editorMove(0,1);
let draft=context.storedDateDraft();
assert.equal(draft.body.stops[1].id,"semas-stop0");
assert.equal(draft.body.stops[1].minutes,15);
assert.equal(draft.body.stops[0].cost,1000);
editorMove(0,-1);
assert.equal(context.storedDateDraft().body.stops[0].id,"semas-stop1");
let scope=context.coupleState.space;
context.coupleState.space={...scope,seat:2};
const otherDraft=JSON.stringify(context.storedDateDraft());
editorMove(0,1);
assert.equal(JSON.stringify(context.storedDateDraft()),otherDraft);
context.coupleState.space=scope;
const removeButton={dataset:{remove:"1"},closest(){return this;}};
editorList.contains=button=>button===removeButton;
editorList.onclick({target:removeButton});
assert.equal(context.storedDateDraft().body.stops.length,9);
assert.equal(element("#date-stop-undo").hidden,false);
element("#date-undo-remove").onclick();
draft=context.storedDateDraft();
assert.equal(draft.body.stops[1].id,"semas-stop0");
assert.equal(draft.body.stops[1].cost,0);
assert.equal(draft.body.stops.length,10);
assert.equal(element("#date-stop-undo").hidden,true);
console.log("Date flow runtime: calendar selection/count, origin-aware Back, draft preservation/resume/discard, detached calendar/editor footer, no-place focus, deletion, review before sharing, shared reorder, cancellation, draft undo and scoped metadata passed.");

const publicRows=JSON.parse(readFileSync(new URL("../shared/together/search/index.json",import.meta.url),"utf8"));
const exactRow=publicRows.find(row=>row[0]==="osm-w357948956");
const exact=Object.fromEntries(["id","name","area","group","lat","lng","address"].map((key,i)=>[key,exactRow[i]]));
context.ga=id=>id===exact.id?exact:null;
context.couplePlacePayload=({id,name,area,group,lat,lng,custom})=>({id,name,area,group,lat,lng,custom:custom===true});
assert.equal(context.dateStopPayload({...exact,address:"위조 주소"}).address,exact.address);
assert.equal(context.dateAddressLabel({...exact,address:""}),exact.address);
assert.equal(context.dateAddressLabel({...exact,address:"서버에서 보존한 이전 주소"}),"서버에서 보존한 이전 주소");
assert.equal(context.dateStopPayload({...exact,id:"osm-n999999999"}).address,undefined);
assert.equal(context.dateStopPayload({...exact,name:"다른 지점"}).address,undefined);
assert.equal(context.dateStopPayload({...exact,id:"pin-local",custom:true}).address,undefined);
assert.equal(context.dateAddressLabel({...exact,id:"pin-local",custom:true}),"직접 찍은 위치");
assert.equal(context.dateAddressLabel({id:"osm-n999999999",group:"food",name:"정보 없는 장소"}),"주소 정보 없음");
assert.throws(()=>context.dateStopPayload({...exact,id:"kakao-42",source:"KAKAO"}));
assert.equal(context.dateAddressLabel({...exact,id:"kakao-42",source:"KAKAO"}),"주소 정보 없음");
const semas={...exact,id:"semas-test",source:"SEMAS",address:"검증된 상가 주소"};
assert.equal(context.dateStopPayload(semas).address,semas.address);
assert.equal(context.dateStopPayload({...semas,source:undefined}).address,undefined);
context.ga=()=>null;
assert.equal(context.dateAddressLabel(context.dateStopPayload(semas)),semas.address);
context.Qt.set(semas.id,semas);
assert.equal(context.dateAddressLabel({...semas,address:""}),semas.address);
context.Qt.set(exact.id,{...exact,sourceLabel:"OpenStreetMap",sourceUrl:"https://www.openstreetmap.org/way/357948956"});
assert.equal(context.dateStopPayload({...exact,address:""}).address,exact.address);
context.Qt.set(exact.id,{...exact,sourceLabel:"OpenStreetMap",sourceUrl:"https://www.openstreetmap.org/way/111"});
assert.equal(context.dateStopPayload({...exact,address:""}).address,undefined);
console.log("Date public address: exact bundled row, canonical snapshot, unknown/mismatch/custom/Kakao exclusion, verified SEMAS and missing fallback passed.");

// Regression: closing a Date editor used to leave the previous overview
// closures alive; a second Review/Plus/Reorder could overwrite the new draft.
const savedPageSource=readFileSync(new URL("../frontend/pocket/saved-page.js",import.meta.url),"utf8");
vm.runInContext(savedPageSource.slice(savedPageSource.indexOf("function Qs()"),savedPageSource.indexOf("function openDeviceRecords()")),context);
context.Se();context.clearDateDraft();n.tab="plans";n.planFocus="";
let overviewTitle,overviewMove,addEditorPlace,visitedTab;
context.personalPage=(title,html)=>{overviewTitle=title;markup=html;};
context.placeThumbnail=()=>"";
context.bindDateStopReorder=(list,fn)=>{if(list===element(".j-timeline"))overviewMove=fn;else editorMove=fn;};
context.setupDatePlaceSearch=add=>{addEditorPlace=add;return()=>{};};
context.H=tab=>{visitedTab=tab;n.tab=tab;};
const draftStart={item:"",revision:0,body:{title:"기존 제목",date:"2027-01-12",start:"",note:"",stops:stops.slice(0,2)}};
context.writeDateDraft(draftStart);
context.Qs();
assert.equal(overviewTitle,"기존 제목");
const staleOverviewReview=element("#j-plan-save").onclick;
const staleOverviewPlus=element("#j-plus").onclick;
const staleOverviewMove=overviewMove;
staleOverviewReview();
form=element("#couple-form");
form.elements.title.value="새 제목";
form.elements.date.value="2027-01-14";
form.elements.note.value="보존하는 메모";
form.elements.start.value="13:20";
const remove={dataset:{remove:"1"},closest(){return this;}};
editorList.contains=button=>button===remove;
editorList.onclick({target:remove});
const added={...stops[2],name:"새 방문 장소"};
assert(addEditorPlace(added));
context.captureDateDraft();
const revised=JSON.parse(JSON.stringify(context.storedDateDraft()));
assert.deepEqual(revised.body.stops.map(p=>p.id),["semas-stop0","semas-stop2"]);
assert.equal(revised.body.title,"새 제목");
context.Se();context.refreshClosedDateOverview();
assert.equal(overviewTitle,"새 제목");
assert.match(element(".j-timeline").innerHTML,/새 방문 장소/);
assert.doesNotMatch(element(".j-timeline").innerHTML,/긴 가상 장소 이름 1/);
staleOverviewReview();
assert.equal(element("#couple-form").elements.title.value,"새 제목");
assert.equal(element("#couple-form").elements.date.value,"2027-01-14");
assert.match(element("#couple-stops").innerHTML,/새 방문 장소/);
// The DOM fixture doesn't parse time/note input values; set them as a real browser would.
element("#couple-form").elements.start.value=revised.body.start;
element("#couple-form").elements.note.value=revised.body.note;
context.Se();context.refreshClosedDateOverview();
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),revised);
staleOverviewPlus();staleOverviewMove(0,1);
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),revised);
assert.equal(visitedTab,undefined);
const currentOverviewMove=overviewMove;
currentOverviewMove(0,1);
const reordered=JSON.parse(JSON.stringify(context.storedDateDraft()));
assert.deepEqual(reordered.body.stops.map(p=>p.id),["semas-stop2","semas-stop0"]);
assert.equal(reordered.body.title,revised.body.title);
assert.equal(reordered.body.date,revised.body.date);
assert.equal(reordered.body.start,revised.body.start);
assert.equal(reordered.body.note,revised.body.note);
element("#j-plus").onclick();
assert.equal(visitedTab,"explore");
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),reordered);
const otherScope=context.coupleState.space;
context.coupleState.space={...otherScope,seat:2};
const seatTwo=JSON.stringify(context.storedDateDraft());
currentOverviewMove(1,0);
assert.equal(JSON.stringify(context.storedDateDraft()),seatTwo);
context.coupleState.space=otherScope;n.tab="plans";
const staleItem={item:item.id,revision:item.revision-1,body:reordered.body};
context.writeDateDraft(staleItem);n.planFocus=item.id;context.Qs();
element("#j-plan-save").onclick();
assert.equal(n.dialogKey,"draftConflict");
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())),staleItem);
assert.equal(deleteRequest,null,"Unsaved edits/back/review/reorder cannot write to the server");
console.log("Date overview regression: current title/date/stops, close redraw, stale review/plus/reorder, scoped metadata and revision conflict passed.");

// Exercise the same editor entry point with a minimal modal DOM double.
for (const file of ["assistant-draft","assistant-chat","date-history","date-transport","date-assistant"])
  vm.runInContext(readFileSync(new URL("../frontend/pocket/"+file+".js",import.meta.url),"utf8"),context);
let modal, epoch=1;
const composer={value:"",focus(){}};
Object.assign(context,{
  AbortController, venueSearchContext:()=>epoch, history:{pushState(){},back(){}},
  MutationObserver:class {observe(){} disconnect(){}},
  document:{body:{append(el){modal=el;}},createElement:()=>({
    setAttribute(){},showModal(){this.open=true;},close(){this.open=false;},remove(){},
    querySelector:s=>s==="textarea"?composer:s===".assistant-log"?{prepend(){}}:null
  })}
});
element("#couple-stops").after=function(button){this.helper=button;};
context.window.HTMLDialogElement=class {showModal(){}};
context.coupleState.signed=true;
context.clearDateDraft();
context.editCouplePlan(null,{...reordered.body,resume:true});
const editor=element("#couple-form");
editor.elements.note.value="비공개";
context.captureDateDraft();
const stored=()=>JSON.stringify(context.storedDateDraft());
const untouched=stored();
const askOrder=async message=>{
  composer.value=message;
  modal.onsubmit({preventDefault(){}});
  await new Promise(resolve=>setImmediate(resolve));
};
const press=assistant=>modal.onclick({target:{closest:()=>({dataset:{assistant}})}});
assert.equal(element("#couple-stops").helper.hidden,false);
element("#couple-stops").helper.onclick();
await askOrder("어떻게 하지?");
assert.match(modal.innerHTML,/어느 장소/);
await askOrder("2번을 1번으로");
assert.match(modal.innerHTML,/변경할 내용/);
press("cancel");press("apply");
assert.equal(stored(),untouched);
await askOrder("1번을 2번으로");
assert(context.window.danduriBack());
press("apply");assert.equal(stored(),untouched);
element("#couple-stops").helper.onclick();
await askOrder("2번을 1번으로");
press("apply");press("apply");
assert.equal(modal.open,false);
assert.equal(context.storedDateDraft().body.note,"비공개");
assert.deepEqual(JSON.parse(stored()).body.stops,reordered.body.stops.slice().reverse());
const applied=stored();
element("#couple-stops").helper.onclick();
await askOrder("1번을 2번으로");
epoch+=2;
press("apply");
assert.equal(stored(),applied);
assert.equal(deleteRequest,null);
console.log("Date assistant entry, clarification, cancel, native Back, explicit local apply and ABA passed");

// Actual editor payload builder: no A data may enter B's explicitly saved plan.
// Wire submit callback is captured by the existing synthetic form double;
// no network request is sent. Existing wire tests also reject old callbacks.
context.Se();
const savedScope=context.coupleState;
const a={signed:true,space:{id:"synthetic-A",seat:1,people:[1,2],planDeletion:true}};
const b={signed:true,space:{id:"synthetic-B",seat:2,people:[1,2],planDeletion:true}};
const aBody={title:"합성 A 일정",date:"2027-01-12",start:"11:00",note:"합성 A 메모",stops:[stops[0]]};
const bBody={title:"합성 B 일정",date:"2027-01-14",start:"13:00",note:"합성 B 메모",stops:[stops[2]]};
context.coupleState=a;context.writeDateDraft({item:"",revision:0,body:aBody});
const aKey=context.dateDraftKey(),aRaw=localStorage.getItem(aKey);
context.coupleState={signed:false};assert.equal(context.storedDateDraft(),null);
context.coupleState=b;assert.equal(context.storedDateDraft(),null);
context.writeDateDraft({item:"",revision:0,body:bBody});const bKey=context.dateDraftKey();
assert.notEqual(aKey,bKey);
context.resumeDateDraft();
const bForm=element("#couple-form");
bForm.elements.start.value=bBody.start;bForm.elements.note.value=bBody.note;
const bPayload=JSON.parse(JSON.stringify(submitPayload(bForm)));
assert.equal(bPayload.action,"plan");assert.equal(bPayload.space,b.space.id);
assert.equal(bPayload.title,bBody.title);assert.equal(bPayload.date,bBody.date);
assert.equal(bPayload.note,bBody.note);assert.equal(bPayload.start,bBody.start);
assert.deepEqual(bPayload.stops,bBody.stops);
assert.doesNotMatch(JSON.stringify(bPayload),/합성 A|synthetic-A|semas-stop0/);
assert.equal(localStorage.getItem(aKey),aRaw);
context.Se();context.coupleState={signed:false};assert.equal(context.storedDateDraft(),null);
context.coupleState=a;assert.equal(localStorage.getItem(aKey),aRaw);
assert.deepEqual(JSON.parse(JSON.stringify(context.storedDateDraft())).body,aBody);
assert.equal(deleteRequest,null);
context.coupleState=savedScope;
console.log("Actual B draft editor payload excludes A title/note/stops; scoped logout/relogin restoration and no write passed.");
