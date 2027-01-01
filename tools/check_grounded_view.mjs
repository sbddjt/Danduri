// Render verified official rows without network, app writes or provider access.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

class Node {
  constructor(tag){
    this.tag=tag;this.children=[];this.attrs={};this.className="";this.textContent="";this.isConnected=true;
    this.classList={add:name=>{this.className+=" "+name;}};
  }
  append(node){this.children.push(node);}
  setAttribute(name,value){this.attrs[name]=value;}
}
const walk=node=>[node,...node.children.flatMap(walk)];
const text=node=>node.textContent+node.children.map(text).join("");
const matches=(node,cls)=>walk(node).filter(n=>n.className.split(" ").includes(cls));
const context=vm.createContext({document:{createElement:tag=>new Node(tag)},URL});
const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
vm.runInContext(["tavily-web","grounded-turn","grounded-view"].map(read).join("\n")+
  ";api={groundedValidResult,renderGroundedTurn,groundedDisplayDay}",context);
const {groundedValidResult,renderGroundedTurn,groundedDisplayDay}=context.api;
assert.equal(groundedDisplayDay("2028-02-29"),"2월 29일");
assert.equal(groundedDisplayDay("2028-01-02",true),"2028년 1월 2일");
assert.equal(groundedDisplayDay("2027-02-29"),"2027-02-29");
const base={title:"합성 전시",venue:"합성 전시장",district:"성동구",kind:"전시",
  price:"요금 확인 필요",free:false,sourceUrl:"https://culture.seoul.go.kr/event/detail?id=101"};
const row=(id,start,end)=>({...base,id:id.repeat(20),start,end});
const rank={...row("a","2027-02-03","2027-02-13"),rank:1,reasonText:"공식 행사 기간이 여러 날이에요."};
const independent=row("b","2027-12-31","2028-01-01");
const single=row("c","2027-02-09","2027-02-09");
const result=groundedValidResult({asOf:"2027-02-03",status:"recommended",reply:"합성 응답",
  verified:[rank],independent:[independent,single],leads:[]},"성동구","exhibition","2027-02-03");
assert.ok(result);
let live=true,actions=[];
const render=(data,expired=false)=>{
  const container=new Node("main");
  renderGroundedTurn(container,{phase:"done",result:data},{closed:false,expired,live:()=>live,
    actions:{open:(card,plan)=>actions.push({card,plan})}});
  return container;
};
const root=render(result),cards=matches(root,"web-official");
assert.equal(cards.length,3);
assert.equal(matches(cards[0],"grounded-rank").length,1);
assert.equal(matches(cards[1],"grounded-rank").length,0);
assert.equal(text(matches(cards[0],"grounded-date")[0]),"2월 3일 – 2월 13일");
assert.equal(text(matches(cards[1],"grounded-date")[0]),"2027년 12월 31일 – 2028년 1월 1일");
assert.equal(text(matches(cards[2],"grounded-date")[0]),"2월 9일");
const dates=walk(cards[0]).filter(n=>n.tag==="time");
assert.deepEqual(dates.map(n=>n.attrs.datetime),[rank.start,rank.end]);
assert.deepEqual(dates.map(n=>n.attrs["aria-label"]),["2027년 2월 3일","2027년 2월 13일"]);
assert.equal(text(matches(cards[0],"grounded-price")[0]),rank.price);
assert.equal(text(matches(cards[0],"grounded-venue")[0]),rank.venue);
assert.equal(text(matches(cards[0],"grounded-location")[0]),"성동구 · 전시");
assert.equal(text(matches(cards[0],"web-reason")[0]),rank.reasonText);
assert.ok(text(cards[0]).includes("웹 검색과 서울시 자료 일치"));
assert.ok(text(cards[1]).includes("웹 일치·AI 추천 아님"));
assert.ok(text(root).includes("당일 운영, 잔여석, 평점, 후기, 인기는 확인하지 않았어요."));
assert.equal(walk(cards[0]).find(n=>n.tag==="a").href,rank.sourceUrl);
const buttons=walk(cards[0]).filter(n=>n.tag==="button");
assert.deepEqual(buttons.map(text),["상세·지도 보기","일정에 담기"]);
assert.equal(actions.length,0);
buttons[0].onclick({});
buttons[1].onclick({});
assert.equal(actions[0].card,result.verified[0]);assert.equal(actions[0].plan,false);
assert.equal(actions[1].card,result.verified[0]);assert.equal(actions[1].plan,true);
live=false;buttons[0].onclick({});assert.equal(actions.length,2);
assert.equal(walk(render(result,true)).filter(n=>n.tag==="button").length,0);
const none=groundedValidResult({asOf:"2027-02-03",status:"no_verified",reply:"합성 응답",
  verified:[],independent:[independent],leads:[]},"성동구","exhibition","2027-02-03");
assert.ok(none);
assert.equal(matches(render(none),"grounded-rank").length,0);
console.log("PASS grounded event presentation, accessible dates, sources and click-only actions");
