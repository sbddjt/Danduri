import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
let pop, base, closed=0, explored=0, id=0, backs=0;
const history={state:{stage:"list"},replaceState(s){this.state=s;},
  pushState(s){base=this.state;this.state=s;},back(){backs++;}};
const c=vm.createContext({history,location:{href:"https://fixture/#explore",hash:"#explore"},
  crypto:{randomUUID:()=>String(++id)},window:{addEventListener:(_,handler)=>{pop=handler;}},
  n:{tab:"explore"},F:{open:true},Se(){closed++;},explorer:{},k:()=>null,explorePage(){explored++;}});
const entry=source("app-entry");
vm.runInContext(source("date-history")+entry.slice(entry.indexOf('window.addEventListener("popstate"'),entry.indexOf('window.addEventListener("hashchange"')),c);
function go(state){history.state=state;pop({state});}
for(const browser of [true,false,false]){
  c.beginDateHistory();
  c.n.closeDateAssistant=()=>{delete c.n.closeDateAssistant;c.finishDateHistory();};
  if(!browser)c.n.closeDateAssistant();
  go(base);
  assert.equal(history.state.stage,"list");
  assert.equal(history.state.dateOrderBase,undefined);
  assert.equal(closed,0);
  assert.equal(explored,0);
}
assert.equal(backs,2);
let mapsClosed=0;
for(const browser of [true,false]){
  c.beginDateHistory("discoverMap");
  c.n.closeDiscoverCourseMap=()=>{delete c.n.closeDiscoverCourseMap;mapsClosed++;c.finishDateHistory("discoverMap");};
  if(!browser)c.n.closeDiscoverCourseMap();
  go(base);assert.equal(history.state.dateOrderBase,undefined);
}
assert.equal(mapsClosed,2);assert.equal(backs,3);
c.beginDateHistory();c.finishDateHistory();
const delayed=base;
c.location.href="https://fixture/other#explore";
go(delayed);
assert.equal(closed,1);
go({stage:"detail"});
assert.equal(explored,2);
assert.equal(c.explorer.stage,"detail");
console.log("Date history ownership, browser/native returns and unrelated exploration passed");
