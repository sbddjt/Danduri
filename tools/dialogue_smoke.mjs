// Optional isolated Chrome smoke. Emit a self-contained file for an offline
// browser run. No real credentials, user data, external assets or API traffic.
import {readFileSync,writeFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const src=name=>read("frontend/pocket/"+name+".js");
const core=src("legacy-core").split("var Ua =")[0];
const css=read("shared/together/pocket.css");
const fixture=async function(window){
  const n={tab:"assistant"},coupleState={signed:true},Ue=document.getElementById("page"),
    k=s=>document.querySelector(s),venueSearchContext=()=>1,dateDraftKey=()=>"test",
    pairReady=()=>true,storedDateDraft=()=>null,courseBasket=new Set(),h=String,
    personalPage=(_title,html)=>{Ue.innerHTML=html;},O=String,S=()=>"",u=()=>"",
    seoulDay=()=>"2027-01-01",fe=seoulDay,_=String,transientDatePlace=()=>false,hasPoint=()=>true;
  let calls=0,release,limited=false,webCalls=[];
  const proof=()=>Math.floor(Date.now()/1000)+"."+"a".repeat(64);
  const fetch=async(url,{body})=>{
    const req=JSON.parse(body);
    if(url==="/v1/tavily-search"){
      webCalls.push(req);
      return {ok:true,json:()=>req.mode==="preview"?{query:"서울 마포구 카페",ticket:Math.floor(Date.now()/1000)+"."+"b".repeat(32)+"."+"a".repeat(64)}:
        {query:"서울 마포구 카페",status:"ok",sources:[{title:"합성 공개 카페 출처",url:"https://tour.seoul.go.kr/fixture",snippet:"합성 공개 설명"}]}};
    }
    if(url!=="/v1/workers-chat")throw Error("unexpected route");
    if(req.capability)return {ok:true,json:()=>({ticket:proof(),proposalVersion:3,webSearch:true,webSearchVersion:1})};
    calls++;
    if(req.message==="다시 물어볼게")return {ok:false,status:429,headers:{get:key=>key==="Retry-After"?"1":key==="X-Danduri-AI-Status"?"minute":null}};
    if(req.message==="너 이름이 뭐야?"&&!limited){
      limited=true;
      return {ok:false,status:429,headers:{get:key=>key==="Retry-After"?"1":key==="X-Danduri-AI-Status"?"minute":null}};
    }
    if(req.message==="잠시만")await new Promise(resolve=>{release=resolve;});
    if(req.message==="연결 확인")return {ok:false,status:503,headers:{get:()=>null}};
    return {ok:true,json:()=>({reply:"우리 같이 생각해 봐요.",historyProof:proof(),
      proposal:req.message==="합성 카페 검색해줘"?"offer_web_search":req.message.includes("짜고")?"ask_course":"preview_course"})};
  };
  // SOURCE
  ot=[];
  discoveryPage();
  const check=(value,step)=>{if(!value)throw Error(step);};
  const wait=()=>new Promise(resolve=>setTimeout(resolve,10));
  await wait();
  k("#workers-chat-allow").click();
  const send=async text=>{
    k("#discover-query").value=text;
    k("#discover-search-form").requestSubmit();
    await wait();
  };
  for(const text of ["안녕","기분좋지","데이트 코스 짜고싶어","홍대에서 카페랑 맛집"]){
    await send(text);
    check(!k("[data-course-turn]"),"premature card");
  }
  const button=k("#discover-context-apply");
  check(button&&button.textContent.includes("미리보기"),"missing preview");
  button.scrollIntoView();
  const r=button.getBoundingClientRect();
  check(r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1,"button "+JSON.stringify(r));
  for(const text of ["오늘 날씨는어때","리뷰 많고 조용한"])await send(text);
  check(!k("#discover-context-apply")&&!k("[data-course-turn]"),"stale action");
  check(calls===6&&k("#discover-conversation").querySelectorAll(".workers-reply-label").length===6,"response count");
  check(document.documentElement.scrollWidth<=innerWidth+1,"overflow");
  const submit=k("#discover-search-form button[type=submit]"),input=k("#discover-query");
  for(let i=0;i<20;i++)await send("안녕");
  check(k("#discover-conversation").querySelectorAll(".assistant-message").length===20,"bounded transcript");
  await send("연결 확인");
  const row=k(".workers-chat-status-row"),rect=row.getBoundingClientRect();
  check(!submit.disabled&&!row.hidden&&!row.closest(".discover-scroll")&&row.nextElementSibling===input.form,"status location");
  check(row.textContent.includes("연결은 유지")&&rect.height>0&&rect.top>=0&&rect.bottom<=input.getBoundingClientRect().top&&
        input.getBoundingClientRect().bottom<=innerHeight+1,"visible recovery "+JSON.stringify(rect));
  await send("잠시만");
  check(row.hidden&&submit.disabled&&!input.disabled&&!input.readOnly,"pending");
  const sent=calls;
  await send("다음 문장");
  check(calls===sent,"duplicate");
  release();await wait();
  check(!submit.disabled&&input.value==="다음 문장"&&calls===sent,"draft retained");
  await send("너 이름이 뭐야?");
  const retry=k("#discover-retry-turn"),blocked=calls,box=row.getBoundingClientRect();
  check(retry?.disabled&&row.textContent.includes("1초")&&box.top>=0&&box.height>0&&
        box.bottom<=input.getBoundingClientRect().top&&input.getBoundingClientRect().bottom<=innerHeight+1,"cooldown placement");
  await send("나 성수 가보고싶어");
  check(submit.disabled&&calls===blocked,"known cooldown");
  await new Promise(resolve=>setTimeout(resolve,1050));
  check(!retry.disabled&&!submit.disabled&&calls===blocked&&row.hidden,"expiry");
  retry.click();await wait();
  check(calls===blocked+1&&input.value==="나 성수 가보고싶어"&&!k("#discover-retry-turn"),"explicit retry");
  await send("데이트 코스 짜줘");await send("다시 물어볼게");
  const localCalls=calls;
  await send("5만원으로");
  input.value="나 성수 가보고싶어";input.dispatchEvent(new Event("input"));
  check(submit.disabled&&row.textContent.includes("앱 안에서만")&&row.textContent.includes("1초"),"local countdown");
  check(row.getBoundingClientRect().bottom<=input.getBoundingClientRect().top&&input.getBoundingClientRect().bottom<=innerHeight+1,"local status placement");
  await new Promise(resolve=>setTimeout(resolve,1050));
  check(!submit.disabled&&calls===localCalls&&!row.textContent.includes("1초")&&input.value==="나 성수 가보고싶어","local expiry");
  k("#discover-new-chat").click();await wait();
  await send("합성 카페 검색해줘");
  const webButton=label=>[...document.querySelectorAll(".discover-web-search button")].find(el=>el.textContent===label);
  check(webButton("웹 출처도 찾아보기")&&webCalls.length===0,"web offer only");
  webButton("웹 출처도 찾아보기").click();
  webButton("보낼 검색어 확인").click();check(webCalls.length===0,"explicit public search consent");
  const selects=k(".discover-web-search").querySelectorAll("select");
  for(const [i,value] of [[0,"마포구"],[1,"cafe"]]){
    selects[i].value=value;selects[i].dispatchEvent(new Event("change"));
  }
  k(".discover-web-consent input").click();
  webButton("보낼 검색어 확인").click();await wait();
  check(webCalls.length===1&&webCalls[0].mode==="preview"&&
        Object.keys(webCalls[0]).sort().join(",")==="category,consent,consentVersion,district,mode"&&
        k(".discover-web-search").textContent.includes("서울 마포구 카페"),"public query preview");
  webButton("이 검색어로 웹 검색").click();await wait();
  const source=k(".discover-web-source a");
  check(webCalls.length===2&&webCalls[1].mode==="search"&&source?.rel==="noopener noreferrer"&&
    source.href==="https://tour.seoul.go.kr/fixture","source link");
  for(const element of k(".discover-web-search").querySelectorAll("a,button")){
    element.scrollIntoView();const bounds=element.getBoundingClientRect();
    check(bounds.width>=44&&bounds.height>=44&&bounds.left>=-1&&bounds.right<=innerWidth+1,
      "web touch target "+element.textContent+" "+JSON.stringify(bounds));
  }
  check(document.documentElement.scrollWidth<=innerWidth+1,"web horizontal overflow");
  document.body.textContent="PASS "+innerWidth;
};
const body=fixture.toString().replace("// SOURCE",()=>[core,src("workers-chat"),src("tavily-web"),src("assistant-results"),src("discovery")].join("\n"));
const page='<!doctype html><meta charset=utf-8><style>'+css+'</style><div class="phone is-discover"><main id="page" data-page="assistant"></main></div><script>('+body.replace(/<\/script/gi,"<\\/script")+')({DanduriWeb:true,location:{protocol:"https:"}}).catch(e=>document.body.textContent="FAIL "+e.stack)</script>';
const html='<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'none\';frame-src \'self\';script-src \'unsafe-inline\';style-src \'unsafe-inline\'"><body><output>pending</output><script>const page='+JSON.stringify(page).replaceAll("<","\\u003c")+';for(const width of [320,390]){const frame=document.createElement("iframe");frame.width=width;frame.height=width===320?568:844;frame.srcdoc=page;document.body.append(frame)}setTimeout(()=>{const results=Array.from(frames,f=>f.document.body.textContent.slice(0,320));document.body.textContent=results.join(" / ")},4000)</script>';
writeFileSync(process.argv[2],html,{flag:"wx"});
