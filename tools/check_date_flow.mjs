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
const item = {id:"plan", revision:3, body:{title:"저장된 일정", date:"2026-12-29", stops:[]}};
const element = selector => {
  if (!elements.has(selector)) elements.set(selector, {textContent:"", innerHTML:"", hidden:false,
    setAttribute(){}, focus(){focused=selector;}, addEventListener(){}, querySelector(){return element("status");},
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
  sharedItems:()=>[item], shortDay:s=>s.slice(5), memoryForPlan:()=>null,
  sharedPlaces:()=>[], accountPlaces:()=>[], savedPlaces:()=>[], coupleGate:()=>null,
  staleCoupleNotice:()=>"", roomBack:()=>"", personalSection:(_,s)=>s, personalRow:()=>"",
  personalPage:(_,html)=>{markup=html;}, S:()=>"", dateBudgetLabel:()=>"", f:{plans:[]},
  h:String, O:String, u:(_,s)=>s, kt:(_,s)=>s, window:{localStorage, sessionStorage, addEventListener(){}},
  localStorage, sessionStorage, we:{scrollTop:0}, F:{open:false, addEventListener(){},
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
assert.equal(element('#sheet [data-act="coupleNewPlan"]').disabled,false);
assert.match(context.sharedPlansPage(),/data-id="2027-01-12" aria-pressed="true"/);
assert.doesNotMatch(context.sharedPlansPage(),/data-act="coupleNewPlan" disabled/);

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
deleteRequest=null;
context.Se();
context.planPage(item);
element("#j-plan-save").onclick();
assert.equal(n.dialogKey,"couplePlan");
assert.equal(context.returnToDateCalendar(),false,"Direct plan review has no calendar origin.");
assert.equal(context.window.danduriBack(),true);
assert.equal(context.F.open,false,"Direct review Back retains dismiss behavior.");
assert.equal(deleteRequest,null,"Opening review must not send a request.");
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
footerContext.placeSheetFooter("other");assert.equal(currentFooter,null);
console.log("Date flow runtime: calendar selection/count, origin-aware Back, draft preservation/resume/discard, detached calendar/editor footer, no-place focus, deletion, review before sharing passed.");
