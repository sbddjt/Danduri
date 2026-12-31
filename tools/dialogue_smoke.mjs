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
  let calls=0;
  const proof=()=>Math.floor(Date.now()/1000)+"."+"a".repeat(64);
  const fetch=async(url,{body})=>{
    if(url!=="/v1/workers-chat")throw Error("unexpected route");
    const req=JSON.parse(body);
    if(req.capability)return {ok:true,json:()=>({ticket:proof(),proposalVersion:3})};
    calls++;
    return {ok:true,json:()=>({reply:"우리 같이 생각해 봐요.",historyProof:proof(),
      proposal:req.message.includes("짜고")?"ask_course":"preview_course"})};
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
  document.body.textContent="PASS "+innerWidth;
};
const body=fixture.toString().replace("// SOURCE",()=>[core,src("workers-chat"),src("discovery")].join("\n"));
const page='<!doctype html><meta charset=utf-8><style>'+css+'</style><div class="phone is-discover"><main id="page" data-page="assistant"></main></div><script>('+body.replace(/<\/script/gi,"<\\/script")+')({DanduriWeb:true,location:{protocol:"https:"}}).catch(e=>document.body.textContent="FAIL "+e.stack)</script>';
const html='<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'none\';frame-src \'self\';script-src \'unsafe-inline\';style-src \'unsafe-inline\'"><body><output>pending</output><script>const page='+JSON.stringify(page).replaceAll("<","\\u003c")+';for(const width of [320,390]){const frame=document.createElement("iframe");frame.width=width;frame.height=width===320?568:844;frame.srcdoc=page;document.body.append(frame)}setTimeout(()=>{const results=Array.from(frames,f=>f.document.body.textContent.slice(0,320));document.body.textContent=results.join(" / ")},2500)</script>';
writeFileSync(process.argv[2],html,{flag:"wx"});
