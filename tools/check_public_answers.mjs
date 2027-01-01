// Direct public questions in chat: intent guards, bundled places, movie and
// event answers. Bundled OSM rows and synthetic feeds only; no network.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const read=name=>readFileSync(new URL("../frontend/pocket/"+name+".js",import.meta.url),"utf8");
const rows=JSON.parse(readFileSync(new URL("../shared/together/search/index.json",import.meta.url),"utf8"));
const c=vm.createContext({window:{},n:{},ROWS:rows,URL,setTimeout,clearTimeout,AbortController,
  transientDatePlace:p=>p.source==="KAKAO",hasPoint:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)});
const core=read("legacy-core");
vm.runInContext(core.slice(0,core.indexOf("var Ua =")),c);
vm.runInContext("ot=ROWS.map(Ss)",c);
vm.runInContext(["workers-chat","discover-preferences","tavily-web","assistant-results","discovery"].map(read).join(""),c);

const now=Date.now(),ask=(text,previous=null,strict=false)=>c.publicAnswerIntent(text,previous,now,strict);
const brief=i=>i&&[i.district||"",i.type,i.category,i.need||""].join("|");
for(const [text,expected] of [
  ["성수 전시회?","성동구|events|exhibition|"],
  ["성수 전시","성동구|events|exhibition|"],
  ["성수동에 볼만한 전시 뭐 있어?","성동구|events|exhibition|"],
  ["홍대 공연 알려줘","마포구|events|performance|"],
  ["은평구 축제 있을까","은평구|events|event|"],
  ["성수 팝업 추천해 줘","성동구|events|event|"],
  ["연남 카페 추천","마포구|places|cafe|"],
  ["강남 맛집 어디가 좋아?","강남구|places|restaurant|"],
  ["건대 놀거리 뭐 있어?","광진구|places|activity|"],
  ["잠실 영화관 찾아줘","송파구|places|cinema|"],
  ["영화 뭐 볼까?","|movies|movie|"],
  ["성수 영화 추천해줘","성동구|movies|movie|"],
  ["전시 추천해줘","|events|exhibition|region"],
  ["카페 추천","|places|cafe|region"],
])assert.equal(brief(ask(text)),expected,text);

// Chatter, mentions, negation, past visits, several areas or kinds, private
// text, unknown cities and screen commands never start a lookup.
for(const text of ["안녕","기분좋지","성수 카페가 있어","성수 카페가 예뻐","어제 성수 전시 갔어?",
  "성수 전시 말고","성수 전시 안 볼래","성수 홍대 전시?","성수랑 홍대 카페 추천","성수 전시 카페?",
  "부산 전시?","부산 영화 추천","우리 성수 카페 추천","우리 집 근처 카페?","내 일정 보여줘",
  "홍길동 성수 전시?","성수 전시 010-1234-5678","성수 전시 검색해줘","영화 보여줘","전시 보여줘",
  "성수 데이트 코스 추천","카페","성수"])
  assert.equal(ask(text),null,text);

const first=ask("성수 전시?");
assert.equal(brief(ask("홍대는?",first)),"마포구|events|exhibition|");
assert.equal(brief(ask("그럼 카페는?",first)),"성동구|places|cafe|");
assert.equal(ask("홍대는?",first).expires,first.expires,"follow-up never extends its window");
assert.equal(ask("홍대는?",{...first,expires:now-1}),null);
assert.equal(brief(ask("성수",ask("전시 추천해줘"))),"성동구|events|exhibition|");
assert.equal(ask("좋아요",first),null);
assert.equal(ask("성수 카페",null,true),null,"course detail is not a lookup");
assert.equal(brief(ask("성수 카페 추천",null,true)),"성동구|places|cafe|");

// A stated area is kept briefly for a following event question only.
const area=(text,prior=null,intent=null,at=now)=>c.answerArea(text,intent,prior,at);
for(const text of ["홍대","홍대입구","그럼 홍대에 가보고 싶었어요","홍대 가고 싶어","홍대로 가자","홍대 어때?"])
  assert.equal(area(text)?.district,"마포구",text);
const hongdae=area("홍대");
for(const text of ["반가워","바람이 세서 실내에서 시간을 보내고 싶어","맛집도 좋지","좋아"])
  assert.equal(area(text,hongdae),hongdae,text);
for(const text of ["홍대 말고","거긴 싫어","어제 홍대 갔어","홍대 카페가 예뻐","부산 말고","우리 집은 홍대입구이야",
  "집 근처가 좋아","내 번호는 010-1234-5678"])
  assert.equal(area(text,hongdae),null,text);
assert.equal(area("왕십리에 가고 싶어요",hongdae).district,"성동구");
assert.equal(area("좋아",hongdae,null,now+120001),null,"the area expires");
const recall=(text,memory=hongdae,strict=false)=>c.publicAnswerIntent(text,null,now,strict,memory);
for(const text of ["전시를 보고 싶어요","음 전시 보러 가고 싶어","전시회 볼래","실내 전시 보고 싶어","전시 추천해줘"])
  assert.equal(brief(recall(text)),"마포구|events|exhibition|",text);
assert.equal(brief(recall("전시를 보고 싶어요",hongdae,true)),"마포구|events|exhibition|");
assert.equal(brief(recall("왕십리 공연을 볼래")),"성동구|events|performance|","a named area wins");
assert.equal(brief(recall("전시를 보고 싶어요",null)),"|events|exhibition|region");
assert.equal(brief(recall("전시를 보고 싶어요",{...hongdae,expires:now-1})),"|events|exhibition|region");
assert.equal(brief(recall("카페 추천")),"|places|cafe|region","memory is for events only");
assert.equal(brief(recall("홍대에서 지금 하는 전시회 추천",null)),"마포구|events|exhibition|");
assert.equal(brief(recall("홍대에서 인기 있는 전시 추천해줘",null)),"마포구|events|exhibition|");
for(const text of ["전시회 봤어","전시회 안 보고 싶어","전시회 보고 싶지 않아","어제 전시 보고 왔어","카페 가고 싶어","영화 보고 싶어"])
  assert.equal(recall(text),null,text);
for(const text of ["전시를 보고 싶어요","홍대 공연 뭐가 좋을지 몰라","요즘 축제 궁금해"])assert.equal(c.answerEventTalk(text),true,text);
for(const text of ["미술관 가고 싶어","전시 보고 카페 가자","홍대 전시장 찾아줘","홍대 카페","팝업 보여줘"])
  assert.equal(c.answerEventTalk(text),false,text);

const all=vm.runInContext("$()",c);
const places=text=>c.answerPlaces(ask(text),all);
for(const text of ["성수 카페?","홍대 맛집?","은평구 카페?","건대 카페?","구산 카페?","압구정 놀거리?"]){
  const intent=ask(text),result=places(text);
  assert(result.rows.length>0&&result.rows.length<=3,text);
  for(const row of result.rows){
    const place=c.ga(row.id);
    assert.equal(place.district,intent.district,text);
    assert.equal(place.sourceLabel,"OpenStreetMap");
    assert(place.address&&!/호$/.test(place.name),text);
  }
}
assert.equal(places("성수 카페?").wide,false);
assert.match(places("성수 카페?").rows[0].reason,/^성수 기준점에서 직선 /);
for(const text of ["건대 카페?","연신내 맛집?","신사역 카페?","성수 영화관?"]){
  const result=places(text);
  assert.equal(result.wide,true,text);
  assert(result.rows.every(row=>!/기준점/.test(row.reason)),"no invented distance: "+text);
}
assert.equal(places("은평구 카페?").wide,false,"a district question is not a widening");

const day="2027-01-01",box={day:"2026-12-31",movies:[{id:"20260001",title:"합성 영화",audience:1234}]};
assert.deepEqual(JSON.parse(JSON.stringify(c.answerMovies({box_office:box},day))),[{title:"합성 영화",
  reason:"2026-12-31 · 전국 관객 1,234명",source:"영화진흥위원회 KOBIS",
  url:"https://www.kobis.or.kr/kobis/business/stat/boxs/findDailyBoxOfficeList.do"}]);
assert.equal(c.answerMovies({box_office:{...box,day:"2026-12-29"}},day).length,0,"old ranking is not current");
assert.equal(c.answerMovies({movies:[{id:7,title:"합성 상영작"}]},day)[0].source,"TMDB");
for(const bad of [null,{},{movies:[{id:7,title:"<b>x</b>"}]},{movies:[{id:"7",title:"x"}]}])
  assert.equal(c.answerMovies(bad,day).length,0);

const event=(id,extra)=>({id:id.repeat(20),title:"합성 "+id,venue:"합성 장소",district:"성동구",kind:"전시",start:day,end:"2027-02-01",
  lat:37.545,lng:127.054,detail_url:"https://culture.seoul.go.kr/event/detail?id=123",...extra});
const events=[event("a",{start:"2027-01-10"}),event("b",{lat:37.56}),event("c"),event("d",{district:"마포구"}),
  event("e",{kind:"팝업"}),event("f",{kind:"축제"})];
const requests=[];
c.fetch=async(path,options)=>{
  requests.push([path,options.method,options.body]);
  return {ok:true,json:async()=>({status:"ok",source:"https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do",as_of:day,events})};
};
const answer=text=>c.readPublicAnswer(ask(text),day,new AbortController().signal);
const ids=async text=>(await answer(text)).candidates.map(row=>row.id[0]).join("");
assert.equal(await ids("성수 전시?"),"cba","ongoing first, then nearest the asked area");
assert.equal(await ids("성수에서 지금 열리는 전시"),"cb");
assert.equal(await ids("성수 팝업?"),"e");
assert.equal(await ids("성수 축제?"),"f");
assert(requests.every(([path,method,body])=>path==="/v1/events?seoul_only=true"&&method==="GET"&&body===undefined),
  "the question itself never leaves the app");
assert.equal(requests.length,4,"one read per question");
c.fetch=async()=>({ok:false});
assert.equal(await answer("성수 전시?"),null);
const aborted=new AbortController();aborted.abort();
c.fetch=async()=>{throw Error("must not read after abort");};
assert.equal(await c.readPublicAnswer(ask("성수 영화?"),day,aborted.signal),null);
// Relative dates are resolved on the device from the Seoul calendar day.
const range=(text,today="2027-01-01")=>{const d=c.answerDateRange(text,today);
  return d&&(d.unsupported?"unsupported":d.range.from.slice(5)+"~"+d.range.to.slice(5));};
for(const [text,today,expected] of [
  ["오늘 왕십리 전시","2027-01-01","01-01~01-01"],["내일 왕십리 전시","2027-01-01","01-02~01-02"],
  ["모레 왕십리 전시","2027-01-01","01-03~01-03"],["이번 주말 왕십리 전시","2027-01-01","01-02~01-03"],
  ["주말에 왕십리 전시","2027-01-02","01-02~01-03"],["이번 주말 왕십리 전시","2027-01-03","01-03~01-03"],
  ["다음 주말 왕십리 전시","2027-01-01","01-09~01-10"],["이번 주 왕십리 전시","2027-01-01","01-01~01-03"],
  ["다음 주 왕십리 전시","2027-01-01","01-04~01-10"],["토요일 왕십리 전시","2027-01-01","01-02~01-02"],
  ["금요일 왕십리 전시","2027-01-01","01-01~01-01"],["다음 주 화요일 왕십리 전시","2027-01-01","01-05~01-05"],
  ["이번 주 월요일 왕십리 전시","2027-01-01","unsupported"],["다음 달 왕십리 전시","2027-01-01","unsupported"],
  ["1월 3일 왕십리 전시","2027-01-01","unsupported"],["내일이나 모레 왕십리 전시","2027-01-01","unsupported"],
  ["왕십리 전시","2027-01-01",null],
])assert.equal(range(text,today),expected,today+" "+text);
const dated=(text,previous=null,memory=null)=>c.answerDatedIntent(text,previous,now,"2027-01-01",memory);
for(const text of ["내일 왕십리 전시 뭐 있어?","이번 주말 왕십리 전시회 추천해줘","주말에 왕십리에서 전시회를 보고 싶어요"]){
  const intent=dated(text);
  assert.equal(brief(intent),"성동구|events|exhibition|",text);
  assert(intent.local&&intent.range&&!intent.today,text);
}
assert.equal(dated("내일은?",dated("왕십리 전시?")||ask("왕십리 전시?")).range.from,"2027-01-02");
assert.equal(dated("토요일",ask("왕십리 전시?")).range.from,"2027-01-02");
assert.equal(dated("토요일"),null,"a bare day without a live event question is not a lookup");
assert.equal(ask("홍대는?",dated("내일 왕십리 전시")).range.from,"2027-01-02","an area follow-up keeps the asked day");
for(const text of ["모레 눈 온대요","휴일은 잘 지냈어요?","여자친구랑 모레 왕십리 전시","내일 우리 일정 왕십리 전시",
  "내일 왕십리 전시 3만원","내일 왕십리 전시 말고","내일 왕십리 카페 추천","어제 왕십리 전시 갔어?"])
  assert.equal(dated(text),null,text);
for(const text of ["좋다","오 좋다!","좋아요","괜찮네","응","ㅇㅇ","재밌겠다 ㅎㅎ"])assert.equal(c.answerReaction(text),"ack",text);
for(const text of ["이거 담아줘","이거 좋다 일정에 담아줘","두 번째 넣어줘","저장해줘","일정에 추가해 주세요"])
  assert.equal(c.answerReaction(text),"pick",text);
for(const text of ["안 좋아","좋은데 말고 다른 거","싫어","홍대는?","왕십리 전시?","카페도 넣어줘","좋은 곳 추천해줘"])
  assert.equal(c.answerReaction(text),"",text);

// The date filter also applies to a matched official link, before the cap;
// duplicate ids and detail links are judged against the whole feed.
const link=n=>"https://culture.seoul.go.kr/event/detail?id="+n;
const row=(id,start,n)=>event(id,{start,end:start,detail_url:link(n)});
const inDay={from:"2027-01-02",to:"2027-01-02"},inRange=vm.runInContext("answerInRange",c),filter=r=>inRange(r,inDay);
const lookup=async(list,url)=>{
  c.fetch=async()=>({ok:true,json:async()=>({status:"ok",source:"https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do",as_of:day,events:list})});
  const result=await c.tavilyOfficialResults({sources:[{title:"합성",url,snippet:""}],district:"성동구",category:"exhibition",
    today:day,signal:new AbortController().signal,filter});
  return [result.matched,result.candidates].map(rows=>rows.map(r=>r.id[0]).join(""));
};
const valid=[row("b","2027-01-02",2001),row("c","2027-01-02",2002),row("d","2027-01-02",2003)];
assert.deepEqual(await lookup([row("a","2027-01-20",1001),...valid],link(1001)),["","bcd"],"out-of-window match is dropped");
assert.deepEqual(await lookup([row("a","2027-01-02",1001),...valid],link(1001)),["a","bc"]);
assert.deepEqual(await lookup([row("e","2027-01-02",3001),row("e","2027-01-20",3002),valid[0]],link(3001)),["","b"],
  "a duplicated id is never shown, even when its twin is out of window");
assert.deepEqual(await lookup([row("e","2027-01-02",4001),row("f","2027-01-20",4001)],link(4001)),["","e"],
  "a shared detail link proves no match");

console.log("PASS direct public questions: guarded intent, follow-ups, bundled places, movies and official events");
