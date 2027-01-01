// One grounded event turn against POST /v1/grounded-events.
// v3 consent: the offer arrives signed from the chat turn (receive), chosen by
// the model. v2 consent: callers hand in a public {district, category}.
// No DOM and no intent guessing. See backend/GROUNDED_TOOL.md.
const groundedDisclosure="AI가 웹 검색을 한 번 제안해요. 검색어를 확인하고 승인하면 공개 검색을 한 번 하고, 서울시 행사 자료와 일치한 익명 후보만 AI가 한 번 비교해요. 제안만 받아도 AI 한 번을 사용해요.";
const groundedDataNote="검색어(서울 자치구와 행사 종류)는 Tavily에 보내며, 해외에서 보관·서비스 개선·다른 검색 서비스 전송이 가능해요. AI에는 행사 종류, 무료 표시, 기간 구분과 임시 번호만 보내요. 대화, 이름, 링크, 정확한 날짜는 보내지 않아요. AI 설정에서 중지할 수 있어요.";
const semanticDisclosure="AI가 현재 공개 질문과 최근 대화 최대 두 쌍을 보고 서울 행사 검색을 제안해요. 승인하면 웹 검색을 한 번 하고, 일치한 공식 후보가 있으면 AI가 한 번 더 비교해요.";
const semanticDataNote="승인한 공개 검색어(서울 자치구와 행사 종류)만 Tavily에 보내며 해외 보관·서비스 개선·다른 검색 서비스 전송이 가능해요. 비교 AI에는 임시 번호(index), 행사 종류(kind), 무료 표시(free), 진행·예정 구분(window), 하루·여러 날 구분(span)만 보내요. 대화, 이름, 링크, 정확한 날짜, 개인 기록은 비교에 보내지 않아요.";
const groundedActionFresh=(entry,now=Date.now)=>entry?.phase==="done"&&Number.isFinite(entry.actionUntil)&&now()<entry.actionUntil&&entry.actionUntil<=now()+600000;
const groundedKinds=Object.freeze({exhibition:"전시",performance:"공연",event:"행사"});
function groundedQuery(district,category){
  return tavilyDistricts.includes(district)&&Object.hasOwn(groundedKinds,category)?"서울 "+district+" "+groundedKinds[category]:"";
}
async function groundedPost(body,signal){
  const response=await fetch("/v1/grounded-events",{method:"POST",mode:"same-origin",credentials:"same-origin",
    redirect:"error",cache:"no-store",referrerPolicy:"strict-origin",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(body),...(signal?{signal}:{keepalive:true})});
  // Error bodies are never read; status and the fixed category header suffice.
  if(!response.ok)throw {status:response.status,ai:response.headers?.get?.("X-Danduri-AI-Status")||"",
    search:response.headers?.get?.("X-Danduri-Search-Status")||""};
  return response.json();
}
function groundedFailure(error){
  const status=error?.status,ai=error?.ai,search=error?.search;
  if(status===401)return "login";
  if(status===403)return "expired";
  if(status===404)return "disabled";
  if(status===409)return "used";
  if(search&&ai)return "unavailable";
  if(status===429&&search==="quota")return "search_quota";
  if(status===429&&search==="busy")return "search_busy";
  if(status===429&&search==="rate_limited")return "search_rate";
  if(status===503&&search==="credit_unavailable")return "search_credit";
  if(search)return "unavailable";
  if(status===429&&ai==="daily")return "quota";
  if((status===429&&ai==="minute")||(status===503&&ai==="busy"))return "busy";
  return "unavailable";
}
const groundedErrors=Object.freeze({
  login:"다시 로그인한 뒤 물어봐 주세요.",
  expired:"확인 시간이 지났거나 연결 상태가 바뀌었어요. 다시 물어봐 주세요.",
  disabled:"행사 AI 비교 기능이 꺼져 있어요. 다시 물어보면 앱 정보로 안내할게요.",
  used:"이미 처리한 요청이에요. 다시 물어봐 주세요.",
  quota:"오늘 AI 요청 한도에 도달했어요. 자동으로 다시 보내지 않아요.",
  search_quota:"웹 검색 요청 한도에 도달했어요. 다시 사용할 수 있는 시간은 아직 확인되지 않았어요.",
  search_busy:"다른 웹 검색 요청을 처리하고 있어요. 잠시 후 다시 요청해 주세요.",
  search_rate:"웹 검색 서비스의 일시적인 요청 제한이에요. 잠시 후 다시 요청해 주세요.",
  search_credit:"무료 검색 이용 가능량을 안전하게 확인할 수 없어 요청을 중단했어요. 사용량이 모두 소진되었다는 뜻은 아니에요.",
  busy:"요청이 많아 지금은 처리하지 못했어요. 자동으로 다시 보내지 않아요.",
  unavailable:"결과를 확인하지 못해 보여드리지 않았어요. 자동으로 다시 보내지 않아요."
});
const groundedText=(value,limit)=>typeof value==="string"&&value.trim().length>0&&value.length<=limit&&!/[<>\p{C}]/u.test(value);
// The finite set the server can offer; the district and kind are read back
// from its canonical string only to check the returned cards.
function groundedFromQuery(query){
  for(const district of typeof query==="string"?tavilyDistricts:[])for(const category of Object.keys(groundedKinds))
    if(groundedQuery(district,category)===query)return {district,category};
  return null;
}
function groundedValidOffer(body,query,now){
  const seconds=now/1000;
  return Boolean(body&&body.query===query&&body.proposal==="offer_web_search"&&
    /^[a-f0-9]{64}$/.test(body.ticket)&&/^\d{10}\.[a-f0-9]{64}$/.test(body.receipt)&&
    Number.isInteger(body.expiresAt)&&body.expiresAt>seconds&&body.expiresAt<=seconds+200);
}
function groundedCard(row,district,category,ranked){
  if(!row||typeof row.id!=="string"||!/^[a-f0-9]{20}$/.test(row.id)||row.district!==district||
     !tavilyEventCategory(category,row.kind)||!groundedText(row.title,240)||!groundedText(row.venue,240)||
     !groundedText(row.price,240)||typeof row.free!=="boolean"||!tavilyEventDay(row.start)||!tavilyEventDay(row.end)||
     row.end<row.start||!tavilyEventUrl(row.sourceUrl))return null;
  const card={id:row.id,title:row.title,venue:row.venue,district,kind:row.kind,start:row.start,end:row.end,
    price:row.price,free:row.free,sourceUrl:row.sourceUrl};
  if(ranked){
    if(!Number.isInteger(row.rank)||row.rank<1||row.rank>3||!groundedText(row.reasonText,120))return null;
    card.rank=row.rank;card.reasonText=row.reasonText;
  }
  return Object.freeze(card);
}
// Fail closed: one invalid field drops the whole response.
function groundedValidResult(body,district,category,today){
  if(!body||!["recommended","no_verified"].includes(body.status)||body.asOf!==today||!groundedText(body.reply,600)||
     !Array.isArray(body.verified)||!Array.isArray(body.independent)||!Array.isArray(body.leads)||
     body.verified.length+body.independent.length>3||body.leads.length>3||
     (body.status==="recommended")!==body.verified.length>0)return null;
  const verified=body.verified.map(row=>groundedCard(row,district,category,true));
  const independent=body.independent.map(row=>groundedCard(row,district,category,false));
  const all=[...verified,...independent];
  if(all.some(card=>!card)||new Set(all.map(card=>card.id)).size!==all.length||
     verified.some((card,index)=>card.rank!==index+1))return null;
  const leads=body.leads.map(row=>row?.status==="unverified"?tavilySafeSourceUrl(row.sourceUrl):"");
  if(leads.some(url=>!url))return null;
  return Object.freeze({status:body.status,asOf:body.asOf,reply:body.reply,verified,independent,leads});
}

// Today's classifier, kept apart so a model tool call can replace it: public
// event questions the grounded contract can answer. It has no date filter, so
// dated and "지금" questions keep the on-device path.
function groundedOfferFromIntent(intent){
  return intent?.type==="events"&&!intent.need&&!intent.today&&!intent.range&&!intent.unsupportedDate&&intent.district?
    {district:intent.district,category:intent.category}:null;
}

// phase: consent → offering → offered → running → done | failed | cancelled.
// One turn at a time; starting or cancelling invalidates every pending reply.
function createGroundedTurn({post=groundedPost,current,consented,onChange,now=Date.now,today=seoulDay,
    nonce=()=>Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("")}){
  let active=null,epoch=0,timer=null;
  const open=entry=>["consent","offering","offered","running"].includes(entry?.phase);
  const owns=(entry,phase)=>active===entry&&entry.epoch===epoch&&entry.phase===phase&&current();
  const set=(entry,phase,extra={})=>{
    Object.assign(entry,extra,{phase});
    if(!open(entry)){clearTimeout(timer);timer=null;delete entry.ticket;delete entry.receipt;entry.controller=null;}
    onChange(entry);
  };
  // Best effort, on its own signal: the server drops a pending or running turn.
  const release=entry=>{
    if(entry.sent)Promise.resolve().then(()=>post({mode:"cancel",turn:entry.turn})).catch(()=>{});
  };
  function cancel(reason="cancelled"){
    const entry=active;
    if(!open(entry))return false;
    epoch++;entry.controller?.abort();release(entry);
    set(entry,"cancelled",{reason});
    return true;
  }
  const request=entry=>({turn:entry.turn,...(entry.semantic?
      {conversation:entry.conversation,semanticEventsVersion:1,query:entry.query}:{district:entry.district,category:entry.category}),
    consent:true,consentVersion:1,chatConsent:true,chatConsentVersion:4,nativeToolsConsent:true,nativeToolsVersion:1,
    groundedConsent:true,groundedConsentVersion:entry.semantic?3:2});
  async function bounded(entry,body,ms){
    const controller=entry.controller=new AbortController();
    let limit;
    try{
      return await Promise.race([post(body,controller.signal),new Promise((_,reject)=>{
        controller.signal.addEventListener("abort",()=>reject({status:0}),{once:true});
        limit=setTimeout(()=>controller.abort(),ms);
      })]);
    }finally{clearTimeout(limit);}
  }
  function fail(entry,code){release(entry);set(entry,"failed",{error:code});}
  async function offer(entry){
    if(active!==entry||!current()||!consented(entry)){cancel("scope");return;}
    entry.sent=true;set(entry,"offering");
    try{
      const body=await bounded(entry,{mode:"offer",...request(entry)},20000);
      if(!owns(entry,"offering"))return;
      if(!consented(entry)){cancel("scope");return;}
      adopt(entry,body);
    }catch(error){if(owns(entry,"offering"))fail(entry,groundedFailure(error));}
  }
  function adopt(entry,body){
    if(!groundedValidOffer(body,entry.query,now())){fail(entry,"unavailable");return false;}
    entry.sent=true;
    const expiresAt=body.expiresAt*1000;
    clearTimeout(timer);
    timer=setTimeout(()=>{if(active===entry&&open(entry)){epoch++;entry.controller?.abort();fail(entry,"expired");}},
      Math.max(0,expiresAt-now()));
    timer?.unref?.();
    set(entry,"offered",{ticket:body.ticket,receipt:body.receipt,expiresAt,day:today()});
    return true;
  }
  return {
    state:()=>active,
    pending:()=>open(active),
    // The chat turn already returned a server-signed offer for the model's
    // arguments: nothing is requested until the user confirms it. bind runs
    // before the first change so the caller can attach the entry to a message.
    receive({conversation,turn,offer},bind){
      const found=groundedFromQuery(offer?.query);
      cancel("replaced");
      const entry=active={epoch:++epoch,turn,conversation,semantic:true,...found,query:found?offer.query:"",
        phase:"consent",sent:true,controller:null};
      bind?.(entry);
      if(!current()||!consented(entry))cancel("scope");
      else adopt(entry,{...offer,proposal:"offer_web_search"});
      return entry;
    },
    // v2 path: public arguments chosen outside the model.
    propose({district,category}){
      const query=groundedQuery(district,category);
      if(!query)return null;
      cancel("replaced");
      const entry=active={epoch:++epoch,turn:nonce(),district,category,query,phase:"consent",sent:false,controller:null};
      return entry;
    },
    start(entry){return offer(entry);},
    adopt,
    async confirm(){
      const entry=active;
      if(!entry||entry.phase!=="offered"||!current()||!consented(entry))return false;
      if(now()>=entry.expiresAt||today()!==entry.day){epoch++;fail(entry,"expired");return false;}
      const body={mode:"recommend",...request(entry),confirmed:true,ticket:entry.ticket,receipt:entry.receipt};
      set(entry,"running");
      try{
        const reply=await bounded(entry,body,66000);
        if(!owns(entry,"running"))return false;
        if(!consented(entry)){cancel("scope");return false;}
        const result=groundedValidResult(reply,entry.district,entry.category,today());
        if(!result){fail(entry,"unavailable");return false;}
        set(entry,"done",{result,actionUntil:now()+600000});
        return true;
      }catch(error){
        if(owns(entry,"running"))fail(entry,groundedFailure(error));
        return false;
      }
    },
    cancel
  };
}
// A typed reply to the one offer that is on screen. Running a search needs an
// explicit search verb; bare agreement never does.
function groundedReply(raw){
  const text=typeof raw==="string"?raw.trim().replace(/\s+/g," "):"";
  if(/^(?:(?:아니(?:요)?|아냐|아니야)[,.!\s]*)?(?:취소(?:해|해\s*줘|해\s*주세요)?|됐어(?:요)?|괜찮아(?:요)?|하지\s*마(?:세요)?|(?:찾지|검색하지)\s*마(?:세요)?|아니(?:요)?|싫어(?:요)?|그만(?:해)?)[.!~\s]*$/.test(text))return "decline";
  if(/^(?:(?:응+|웅|네|예|그래|좋아(?:요)?|오케이|ㅇㅋ)[,.!~\s]*)?(?:(?:그럼|한\s*번|바로)\s*)?(?:찾아|검색해|비교해)\s*(?:줘|줘요|주세요|봐|봐\s*줘|줄래)[.!~ㅎㅋ\s]*$/.test(text))return "confirm";
  return /^(?:응+|웅|네|예|그래|좋아(?:요)?|오케이|ㅇㅇ|ㅇㅋ)[.!~ㅎㅋ\s]*$/.test(text)?"ack":"other";
}
