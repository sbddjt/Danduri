import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {createInterface} from "node:readline";
const lines=createInterface({input:process.stdin})[Symbol.asyncIterator]();
const rows=["osm-n1","osm-n2","osm-n3"].map(id=>({id,name:"합성",sourceLabel:"OpenStreetMap",
  lat:37.55,lng:126.92,group:"cafe",area:"mapo"}));
let requests=0;
const c=vm.createContext({AbortController,window:{location:{protocol:"https:"}},
  $:()=>rows,ga:id=>rows.find(p=>p.id===id),he:p=>p.name,transientDatePlace:()=>false,
  async fetch(url,options){
    assert.equal(url,"/v1/date-assistant");
    assert.equal(options.mode,"same-origin");
    assert.equal(options.redirect,"error");
    assert(++requests<=3);
    console.log(options.body);
    const {value}=await lines.next();
    return {ok:true,json:()=>JSON.parse(value)};
  }});
for(const file of ["assistant-draft","assistant-chat","date-assistant","date-transport"])
  vm.runInContext(readFileSync("frontend/pocket/"+file+".js","utf8"),c);
const draft={body:{title:"private",note:"private",photo:"private",stops:[rows[0],{id:"pin-private",name:"private"}]}};
const choices=c.publicDateChoices(draft.body.stops);
const session=c.createDraftAssistantSession("private",1,draft,choices.rows,c.ga);
const transport=c.dateConversation(choices,session);
await transport.check(new AbortController().signal,()=>true);
assert(transport.enabled());
let result;
const chat=c.createAssistantChatController({session,getCurrent:()=>({scope:"private",epoch:1,draft}),
  ask:transport.ask,applyDraft:value=>{result=value;return true;}});
await chat.send("private 010-0000-0000 카페 추가");
assert.equal(requests,1);
const pending=chat.send("카페 한 곳 추가해 줘");
assert.equal(await chat.send("카페 추가"),false);
assert(await pending);
assert.equal(chat.snapshot().preview.type,"insert");
assert.equal(result,undefined);
assert.equal(requests,2);
assert(await chat.send("다른 곳"));
assert.equal(requests,3);
assert(chat.confirm());
assert.equal(result.body.stops[2].id,"osm-n3");
assert.equal(result.body.note,"private");
assert(!chat.confirm());
await lines.return();
