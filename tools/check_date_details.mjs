// Exercise the real in-place editor sub-screen functions with synthetic data.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
let focus="", current=true, prevented=0, stopped=0, submit=0, pop, base, backs=0, id=0, closed=0, explored=0;
const history={state:{stage:"list"},replaceState(state){this.state=state;},pushState(state){base=this.state;this.state=state;},back(){backs++;}};
const elements=new Map();
const k=id=>{
  if(!elements.has(id)) elements.set(id,{hidden:false,textContent:"",innerHTML:"",
    focus(){focus=id;}});
  return elements.get(id);
};
const form={isConnected:true,elements:{namedItem:()=>k("save")},addEventListener:(name,fn,capture)=>{
  assert.equal(name,"submit");assert.equal(capture,true);submit=fn;
}};
const c=vm.createContext({k,n:{tab:"explore"},F:{dataset:{},open:true},we:{scrollTop:75},currentEditor:()=>current,form,
  history,location:{href:"https://fixture/#explore",hash:"#explore"},crypto:{randomUUID:()=>String(++id)},
  window:{addEventListener:(_,handler)=>{pop=handler;}},Se(){closed++;},explorer:{},explorePage(){explored++;},
  h:String,visitRows:rows=>rows.map(r=>r.name).join(","),
  dateBudgetLabel:rows=>rows.map(r=>r.cost).join(",")});
const source=read("date-editor"), helpers=source.slice(source.indexOf("function drawVisitDetails"),source.indexOf("// One reorder behavior"));
const entry=read("app-entry");
vm.runInContext(read("date-history")+helpers+entry.slice(entry.indexOf('window.addEventListener("popstate"'),entry.indexOf('window.addEventListener("hashchange"')),c);
function go(state=base){history.state=state;pop({state});}
k("#sheet-title").textContent="데이트 일정 만들기";
c.bindDateDetails(form,()=>current);
c.drawVisitDetails([]);assert.equal(k("#date-visit-open").hidden,true);assert.equal(k("#date-budget-open").hidden,true);
c.drawVisitDetails([{name:"합성 A",cost:0},{name:"합성 B",cost:-1}]);
assert.equal(k("#date-visit-open").hidden,false);assert.equal(k("#date-budget-open").hidden,false);
assert.match(k("#date-budget-items").innerHTML,/value="0"/);
assert.match(k("#date-budget-items").innerHTML,/value=""/);
assert.equal(k("#date-budget-preview").textContent,"0,-1");
assert.equal(k("#date-budget-total").textContent,"0,-1");
k("#date-visit-open").onclick();
assert.equal(c.F.dataset.dateDetails,"visit");
assert.equal(k("#date-visit-panel").hidden,false);
assert.equal(k("#date-budget-panel").hidden,true);
assert.equal(c.we.scrollTop,0);
assert.equal(focus,"#date-details-back");
assert.equal(history.state.dateOrderHelp,"1");
// Actual web/PWA popstate must not close the parent editor.
go();
assert.equal(closed,0);assert.equal(explored,0);assert.equal(backs,0);
assert.equal(c.we.scrollTop,75);
assert.equal(focus,"#date-visit-open");
assert.equal(k("#sheet-title").textContent,"데이트 일정 만들기");
assert.equal(c.F.dataset.dateDetails,undefined);
assert.equal(k("#date-details-screen").hidden,true);
k("#date-budget-open").onclick();
assert.equal(c.F.dataset.dateDetails,"budget");
assert.equal(k("#date-budget-panel").hidden,false);
assert.equal(k("#date-visit-panel").hidden,true);
submit({preventDefault(){prevented++;},stopImmediatePropagation(){stopped++;}});
assert.equal(prevented,1);assert.equal(stopped,1);assert.equal(c.F.dataset.dateDetails,undefined);
assert.equal(backs,1);
// Do not create a second history entry before the asynchronous traversal.
k("#date-visit-open").onclick();assert.equal(c.F.dataset.dateDetails,undefined);
go();assert.equal(closed,0);assert.equal(explored,0);assert.equal(history.state.dateOrderBase,undefined);
submit({preventDefault(){prevented++;},stopImmediatePropagation(){stopped++;}});
assert.equal(prevented,1);assert.equal(stopped,1);
k("save").disabled=true;k("#date-visit-open").onclick();assert.equal(c.F.dataset.dateDetails,undefined);
k("save").disabled=false;k("#date-budget-open").onclick();
assert.equal(c.returnFromDateDetails(),true);assert.equal(backs,2);go();
k("#date-budget-open").onclick();current=false;
assert.equal(c.returnFromDateDetails(),false,"Stale scope must not restore another editor");
// Replacing a details editor drains only its owned marker and cannot
// close the newly mounted dialog when the delayed back arrives.
c.finishDateHistory("details");
c.n.dateDetailsBack=null;
go();
assert.equal(closed,0);assert.equal(explored,0);
go({stage:"detail"});assert.equal(closed,1);assert.equal(explored,1);
console.log("Date details: direct navigation, empty/zero cost, return/focus/scroll, Enter cannot share, pending and stale guard passed.");
