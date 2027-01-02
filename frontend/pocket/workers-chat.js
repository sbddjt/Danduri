// Optional provider conversation. Only deliberately sent messages (and at most two
// server-signed recent provider turns) are accepted; never app state.
const workersChatDisclosure="Cloudflare AI에는 직접 보낸 메시지와 최근 AI 대화 최대 두 쌍, 코스를 고를 때 공개 장소 후보의 종류와 대략적인 거리만 전달되며 해외에서 처리될 수 있어요. 일정·사진 등 앱의 비공개 기록은 자동으로 보내지 않아요. 이름·주소·연락처 등 개인정보를 입력하지 마세요(필터는 완벽하지 않아요). 답변은 부정확할 수 있고 AI는 앱을 직접 변경하지 않아요. 앱 화면 열기와 코스 미리보기 버튼을 제안할 수 있으며 눌렀을 때만 이동해요. AI 설정에서 언제든 중지할 수 있어요. 대화 기억은 이 앱을 사용하는 동안에만 유지돼요.";
const workersChatPrivate=/(?:https?:\/\/|www\.|@|[0-9]{3,}|(?:[0-9]+\s*[-./]\s*){2}|(?:osm-[nwr][0-9]+|semas-[a-z0-9]+)|\b(?:bearer|password|api[_ -]?key|token|secret)\b|비밀번호|암호|인증번호|주민등록|연락처|전화번호|계좌|카드번호|집\s*주소|상세주소|우리\s*집|내\s*이름|제\s*이름|상대\s*이름|여자친구\s*이름|남자친구\s*이름|사는\s*곳|실명|생년월일|병력|진단|성생활|개인정보|[<>\p{C}])/iu;
function workersChatSafeText(value,limit=160){
  return typeof value==="string"&&value.trim()&&value.length<=limit&&value.normalize("NFKC")===value&&!workersChatPrivate.test(value);
}
// Input-only privacy boundary; do not apply to model prose or generic
// capability labels. Mirror backend public_chat_input and recheck history.
const workersChatExactPrivate=/(?:[0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}\s*:\s*[0-9]{1,2}|[0-9]+(?:[,.][0-9]+)?\s*(?:월|일|시간|시|분|만\s*원?|천\s*원?|원|달러)|[₩$]\s*[0-9]+|(?:^|[^가-힣])(?:오전|오후)?\s*(?!다시(?=$|[^가-힣]))[일이삼사오육칠팔구십백천만억한두세네다섯여섯일곱여덟아홉열]+\s*(?:월\s*[일이삼사오육칠팔구십]+\s*일|시간|시|분|만\s*원|천\s*원|원)(?=$|[^가-힣]|(?:에|로|부터|까지|이내|정도|동안|뒤|후|야|예요|으로)))/u;
const workersChatAppPrivate=/(?:(?:우리|내|제|상대)\s*(?:일정|주소|이름|기념일|추억|사진|예산|메모|초안|좌표|취향|개인\s*기록)|여자친구|남자친구|현재\s*위치|저장한|작성\s*중인|커플\s*공간|개인\s*기록|(?:메모|초안|좌표)\s*(?:을|를|는|은|가|이|의|에)?\s*(?:[:：]|내용|보여|읽|열어|삭제|수정|추가|바꿔|저장|알려|보내|공유)|(?:일정|장소|사진|기록|메모|취향|초안)\s*(?:을|를)?\s*공유)/u;
function workersChatSafeInput(value){
  const relativeSchedule=/(?:오늘|내일|모레|다음\s*주|이번\s*주|요일|주말|오전|오후)/.test(value)&&
    (/(?:데이트|코스|일정|예약|출발)/.test(value)||/^(?:오늘|내일|모레|[월화수목금토일]요일|주말)(?:으?로)?\s*(?:바꿔|변경해?|옮겨)\s*(?:줘|주세요)?[.!?]?$/.test(value));
  return Boolean(workersChatSafeText(value)&&!workersChatExactPrivate.test(value)&&!workersChatAppPrivate.test(value)&&!relativeSchedule);
}
// Only locally defined status categories may reach the UI. Never read an
// HTTP error body (it may contain private provider diagnostics).
class WorkersChatFailure extends Error {
  constructor(status,retryAfter=0,quotaReason=""){super("workers-chat");this.status=status;this.retryAfter=retryAfter;this.quotaReason=status==="quota"?workersChatQuotaReason(quotaReason):"";}
}
const workersChatTransient=status=>status==="rate_limit"||status==="busy";
const workersChatRecoverable=status=>["answer_invalid","unavailable","network","timeout","protocol"].includes(status);
const workersChatQuotaReason=reason=>["seat_day","global_day","provider_day"].includes(reason)?reason:"unknown_day";
function workersChatFailureStatus(error){
  return error instanceof WorkersChatFailure?error.status:"network";
}
function workersChatHttpStatus(status,category=""){
  if(status===401)return "login";
  if(status===403)return "scope";
  if(status===404)return "not_configured";
  if(status===429)return category==="minute"?"rate_limit":"quota";
  if(status===503&&category==="busy")return "busy";
  if(status===503&&category==="answer_invalid")return "answer_invalid";
  if(status>=500&&status<=599)return "unavailable";
  return "protocol";
}
function workersChatConnectionMessage(status,quotaReason=""){
  switch(status){
    case "login":return "다시 로그인한 뒤 AI 대화를 연결해 주세요.";
    case "scope":return "로그인, 커플 연결 및 보안 연결 상태를 확인해 주세요.";
    case "not_configured":return "AI 대화 연결이 아직 설정되지 않았거나 꺼져 있어요.";
    case "quota":{
      const copy={seat_day:"오늘 내 AI 요청 한도에 도달했어요.",global_day:"오늘 단둘이 전체 AI 요청 한도에 도달했어요.",provider_day:"AI 제공자의 일일 무료 한도에 도달했어요.",unknown_day:"AI 요청이 일시 제한됐어요. 정확한 한도 원인은 확인되지 않았어요."};
      const reason=workersChatQuotaReason(quotaReason);
      return copy[reason]+(reason==="unknown_day"?" 앱의 일일 제한 기준은 한국 시간 오전 9시예요. 이후 다시 시도해 주세요.":" 한국 시간 오전 9시 이후 다시 시도해 주세요.");
    }
    case "rate_limit":return "AI 요청이 많아요. 최대 1분 뒤 새 메시지를 보내 주세요.";
    case "busy":return "AI 서버에 요청이 몰렸어요. 잠시 기다렸다가 새 메시지를 보내 주세요.";
    case "answer_invalid":return "AI 답변 형식을 확인할 수 없어요. 새 메시지를 보내 주세요.";
    case "unavailable":return "AI 대화 서버가 일시적으로 응답하지 않아요. 잠시 후 다시 연결해 주세요.";
    case "protocol":return "AI 연결 응답을 확인할 수 없어요. 앱을 새로 열고 다시 시도해 주세요.";
    case "network":return "인터넷 연결을 확인하고 다시 연결해 주세요.";
    case "timeout":return "AI 연결 확인이 지연됐어요. 잠시 후 다시 연결해 주세요.";
    case "cancelled":return "AI 연결을 취소했어요.";
    default:return "AI 대화를 지금 연결할 수 없어요.";
  }
}
// Origin-only referrer avoids suppressing the POST Origin header. The
// server still validates the exact HTTPS origin; no path or query is sent.
async function workersChatPost(body,signal){
  let response;
  try{
    response=await fetch("/v1/workers-chat",{method:"POST",mode:"same-origin",credentials:"same-origin",
      redirect:"error",cache:"no-store",referrerPolicy:"strict-origin",signal,
      headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  }catch{throw new WorkersChatFailure(signal.aborted?"cancelled":"network");}
  if(!response.ok){
    const status=workersChatHttpStatus(response.status,response.headers?.get?.("X-Danduri-AI-Status")||"");
    const raw=response.headers?.get?.("Retry-After")||"";
    const retryAfter=workersChatTransient(status)&&/^[1-9]\d?$/.test(raw)&&Number(raw)<=60?Number(raw):60;
    throw new WorkersChatFailure(status,workersChatTransient(status)?retryAfter:0,status==="quota"?response.headers?.get?.("X-Danduri-AI-Reason"):"");
  }
  try{return await response.json();}
  catch{throw new WorkersChatFailure(signal.aborted?"cancelled":"protocol");}
}
// Mirrors the server: prose that promises an action it did not take is invalid.
const workersChatPromise=/(?:검색|조회|확인|예약|저장|실행)(?:을|를|이|가)?(?:(?:하|해보|해주|해드리|해보도록하|해드리도록하|진행하|진행해보|진행해드리|실행하)겠(?:습니다|어요|다|네요|죠)|(?:할|해볼|해줄|해드릴|해보도록할|해드리도록할|진행할|진행해볼|진행해드릴|실행할|드릴)게(?:요)?|(?:할|해볼|해줄|해드릴|진행할|실행할)예정(?:입니다|이에요|이야|이다)|(?:하려고|해보려고|진행하려고)합니다|(?:했|해봤|해드렸|해주었|진행했|실행했|완료했|마쳤|마무리했)(?:습니다|어요|다|네요|죠)|(?:중|진행중)(?:입니다|이에요|이야|이다|이죠)|(?:하|해보|진행하)고있(?:습니다|어요|다|네요|죠)|완료(?:됐|되었|했)(?:습니다|어요|다|네요|죠)|완료(?=[.!?]|$))|찾아(?:(?:보|주|드리|보도록하)겠(?:습니다|어요|다|네요|죠)|(?:볼|줄|드릴|보도록할)게(?:요)?|(?:볼|드릴)예정(?:입니다|이에요|이야|이다)|(?:봤|드렸|주었)(?:습니다|어요|다|네요|죠)|보고있(?:습니다|어요|다|네요|죠))|(?:검색|조회)결과(?:가|를)?(?:나왔|찾았|확인했|가져왔)(?:습니다|어요|다|네요|죠)|(?:검색|조회)결과(?:입니다|이에요|예요)|찾았(?:습니다|어요|다|네요|죠)/;
const workersChatOfferQuery=/^서울 [가-힣]{1,4}구 (?:전시|공연|행사)$/;
// A v4 reply is one of three exact shapes; anything else is rejected whole.
function workersChatSemanticResult(result){
  const keys=value=>value&&typeof value==="object"?Object.keys(value).sort().join(","):"";
  const shape=keys(result),offer=result?.offer;
  if(shape==="historyProof,proposal,reply,toolOnly")
    return result.proposal==="none"&&result.toolOnly===false&&!workersChatPromise.test(String(result.reply).replace(/\s+/g,""));
  if(shape==="clarification,historyProof,proposal,reply,toolOnly")
    return result.proposal==="none"&&result.toolOnly===true&&result.clarification==="district";
  return shape==="historyProof,offer,proposal,reply,toolOnly"&&result.proposal==="offer_web_search"&&result.toolOnly===true&&
    keys(offer)==="expiresAt,query,receipt,ticket"&&workersChatOfferQuery.test(offer.query)&&/^[a-f0-9]{64}$/.test(offer.ticket)&&
    /^[0-9]{10}\.[a-f0-9]{64}$/.test(offer.receipt)&&Number.isInteger(offer.expiresAt);
}
// Readiness checks never invoke a provider. Only explicit authorize(true)
// after displaying the disclosure permits deliberately submitted safe text.
// The caller may keep this ticket/permission in its scoped memory session,
// and the bounded signed history may survive navigation in that same scope only.
function createWorkersChat({current,post=workersChatPost,allowed=()=>window.location?.protocol==="https:"&&!window.DanduriNative,permission={consent:false,ticket:"",status:"idle",declined:false},history={},
    release=turn=>groundedPost({mode:"cancel",turn})}){
  let active=null,sealed=false;
  const clearHistory=()=>{delete history.conversation;delete history.turns;delete history.proof;};
  const negotiateTools=capability=>{
    permission.nativeAvailable=capability.proposalVersion===3&&capability.nativeToolsVersion===1;
    if(!permission.nativeAvailable)permission.nativeConsent=false;
    // Grounded events stay hidden unless the server advertises all four.
    permission.groundedAvailable=permission.nativeAvailable&&capability.webSearch===true&&capability.webSearchVersion===1&&
      capability.groundedEventsVersion===1&&capability.groundedToolVersion===1;
    // Model-chosen offers (v4) need one more field. Its consent is separate
    // and is never inherited from the v1/v2 event consents.
    permission.semanticAvailable=permission.groundedAvailable&&capability.semanticEventsVersion===1;
    permission.assistant=capability.assistantVersion===1;
  };
  // A prior disclosure authorized one pair, not the expanded memory.
  if(permission.historyVersion!==2||permission.consentVersion!==4){permission.consent=false;clearHistory();delete permission.cooldown;}
  const nonce=()=>Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
  const validProof=value=>typeof value==="string"&&/^[0-9]{10}\.[a-f0-9]{64}$/.test(value);
  function dispose(keepPermission=false,keepHistory=false){
    active?.abort();active=null;sealed=true;
    if(!keepPermission||!keepHistory){clearHistory();permission.nativeConsent=false;}
    if(!keepPermission){delete permission.groundedConsent;delete permission.groundedDeclined;delete permission.groundedAvailable;delete permission.semanticConsent;delete permission.semanticAvailable;delete permission.cooldown;delete permission.quotaReason;Object.assign(permission,{consent:false,ticket:"",status:"idle",declined:false,historyVersion:0});}
  }
  const ready=()=>!sealed&&allowed()&&current()&&permission.status==="ok";
  const consentedDialogue=()=>permission.consent===true&&permission.dialogueFirst===true&&permission.consentVersion===4&&permission.historyVersion===2&&!permission.declined;
  const readinessTransient=status=>status==="unavailable"||status==="timeout";
  const recovering=()=>!sealed&&allowed()&&current()&&consentedDialogue()&&readinessTransient(permission.status);
  const canSend=()=>permission.consent&&(ready()||recovering());
  const deferReadiness=status=>{permission.ticket="";permission.status=status;return status;};
  const semanticReady=()=>permission.dialogueFirst&&permission.semanticAvailable===true&&permission.semanticConsent===true;
  const fresh=()=>validProof(permission.ticket)&&Date.now()/1000-Number(permission.ticket.split(".")[0])>=0&&Date.now()/1000-Number(permission.ticket.split(".")[0])<240;
  const cooldownStatus=()=>{
    const cooldown=permission.cooldown;
    if(!cooldown||!workersChatTransient(cooldown.status)||!Number.isFinite(cooldown.until)||cooldown.until<=Date.now()||cooldown.until>Date.now()+60000){delete permission.cooldown;return "";}
    return cooldown.status;
  };
  const fail=(status,reason="")=>{
    permission.nativeConsent=false;delete permission.cooldown;delete permission.quotaReason;clearHistory();permission.ticket="";permission.status=status;
    if(status==="quota")permission.quotaReason=workersChatQuotaReason(reason);
    if(["login","scope"].includes(status)){permission.consent=false;delete permission.groundedConsent;delete permission.semanticConsent;}
    return status;
  };
  const good=controller=>!sealed&&current()&&active===controller&&!controller.signal.aborted;
  // Cap client waiting as well as server timeouts; cancellation wins even
  // if a mocked or interrupted transport never resolves its promise.
  async function boundedPost(body,controller,ms){
    const signal=controller.signal;
    if(signal.aborted)throw new WorkersChatFailure("cancelled");
    let timer,abort;
    try{
      return await Promise.race([
        Promise.resolve().then(()=>{
          if(signal.aborted)throw new WorkersChatFailure("cancelled");
          return post(body,signal);
        }),
        new Promise((_,reject)=>{
          abort=()=>reject(new WorkersChatFailure("cancelled"));
          signal.addEventListener("abort",abort,{once:true});
          timer=setTimeout(()=>{reject(new WorkersChatFailure("timeout"));controller.abort();},ms);
        })
      ]);
    }finally{clearTimeout(timer);if(abort)signal.removeEventListener("abort",abort);}
  }

  async function check(retry=false){
    if(sealed||!allowed()||!current()||active)return "cancelled";
    if(fresh()&&permission.status==="ok")return "ok";
    if(!retry&&!["idle","ok"].includes(permission.status))return permission.status;
    const cooling=cooldownStatus();if(cooling)return cooling;
    const expectedSemantic=semanticReady();
    const controller=new AbortController();
    active=controller;
    try{
      const result=await boundedPost({capability:true},controller,8000);
      if(!good(controller))return "cancelled";
      if(!validProof(result?.ticket)||consentedDialogue()&&result.proposalVersion!==3)return fail("protocol");
      negotiateTools(result);
      if(expectedSemantic&&!semanticReady())return fail("protocol");
      permission.dialogueFirst=result.proposalVersion===3;permission.webSearch=result.webSearch===true&&result.webSearchVersion===1;
      permission.ticket=result.ticket;permission.status="ok";delete permission.quotaReason;
      return "ok";
    }catch(error){
      if(sealed||!current()||active!==controller)return "cancelled";
      const status=workersChatFailureStatus(error);
      if(allowed()&&consentedDialogue()&&readinessTransient(status))return deferReadiness(status);
      return fail(status,error?.quotaReason);
    }finally{if(active===controller)active=null;}
  }
  function authorize(accepted){
    if(accepted!==true||!ready()||active)return false;
    permission.consent=true;permission.historyVersion=2;permission.consentVersion=4;permission.declined=false;return true;
  }
  async function enable(accepted){
    if(accepted!==true||sealed||!allowed()||!current()||active)return "cancelled";
    const status=await check(true);
    return status==="ok"?(authorize(true)?"ok":"cancelled"):status;
  }
  async function send(message){
    if(!canSend()||active)return {status:"disabled"};
    if(!workersChatSafeInput(message))return {status:"private"};
    const cooling=cooldownStatus();if(cooling)return {status:cooling};
    const controller=new AbortController();
    active=controller;
    const expectedSemantic=semanticReady();
    let inference=false,native=false,semantic=expectedSemantic,turn="",released=false;
    // A dropped, timed-out or unreadable v4 turn may still hold an offer.
    const drop=()=>{
      if(!semantic||!inference||released)return;
      released=true;Promise.resolve().then(()=>release(turn)).catch(()=>{});
    };
    controller.signal.addEventListener("abort",drop,{once:true});
    try{
      // Reuse the still-fresh short ticket, avoiding an extra round trip on
      // every chat turn. The server rechecks the authenticated scope anyway.
      if(!fresh()){
        const capability=await boundedPost({capability:true},controller,8000);
        if(!good(controller))return {status:"stale"};
        if(!validProof(capability?.ticket))throw new WorkersChatFailure("protocol");
        if(permission.dialogueFirst&&capability.proposalVersion!==3)throw new WorkersChatFailure("protocol");
        negotiateTools(capability);
        if(expectedSemantic&&!semanticReady())throw new WorkersChatFailure("protocol");
        permission.ticket=capability.ticket;permission.status="ok";delete permission.quotaReason;permission.webSearch=capability.webSearch===true&&capability.webSearchVersion===1;
      }
      // Only the last two complete server-signed Cloudflare pairs, never local
      // chat history. A proof authenticates their exact order and nonce.
      const age=validProof(history.proof)?Date.now()/1000-Number(history.proof.split(".")[0]):-1;
      if(!/^[a-f0-9]{32}$/.test(history.conversation||"")||age<0||age>=540||
          !Array.isArray(history.turns)||history.turns.length<1||history.turns.length>2||
          history.turns.some(pair=>!workersChatSafeInput(pair.user)||!workersChatSafeText(pair.reply,400)))clearHistory();
      const conversation=history.conversation||nonce();
      const turns=history.turns||[];
      const recent=turns.length?{turns,proof:history.proof}:null;
      semantic=expectedSemantic&&semanticReady();
      native=!semantic&&permission.dialogueFirst&&permission.nativeAvailable===true&&permission.nativeConsent===true;
      turn=semantic?nonce():"";
      inference=true;
      const result=await boundedPost({ticket:permission.ticket,consent:true,message,historyVersion:2,proposalVersion:semantic?4:permission.dialogueFirst?3:2,consentVersion:4,conversation,
        ...(semantic?{turn,semanticEventsVersion:1,nativeToolsVersion:1,nativeToolsConsent:true,webSearchVersion:1,webSearchConsent:true,groundedConsent:true,groundedConsentVersion:3}:
          {...(permission.dialogueFirst&&permission.webSearch===true?{webSearchVersion:1}:{}),
           ...(native?{nativeToolsVersion:1,nativeToolsConsent:true}:{})}),
        ...(recent?{history:recent}:{})},controller,20000);
      if(!good(controller)){drop();return {status:"stale",...(semantic?{semantic}:{})};}
      const allowed=["none","open_explore","open_date","open_movies","open_events","preview_course",
        permission.dialogueFirst?"ask_course":"open_saved"];
      if(permission.dialogueFirst&&permission.webSearch===true)allowed.push("offer_web_search");
      if(semantic){
        if(!workersChatSafeText(result?.reply,400)||!validProof(result?.historyProof)||!workersChatSemanticResult(result))
          throw new WorkersChatFailure("protocol");
        delete permission.cooldown;Object.assign(history,{conversation,turns:[...turns,{user:message,reply:result.reply}].slice(-2),proof:result.historyProof});
        return {status:"ok",semantic,reply:result.reply,proposal:result.proposal,toolOnly:result.toolOnly,conversation,turn,
          ...(result.offer?{offer:result.offer}:{})};
      }
      const toolOnly=native&&result?.toolOnly===true;
      if(toolOnly&&["none","ask_course"].includes(result.proposal))throw new WorkersChatFailure("protocol");
      if(!workersChatSafeText(result?.reply,400)||!validProof(result?.historyProof)||
         Object.keys(result).sort().join(",")!==(toolOnly?"historyProof,proposal,reply,toolOnly":"historyProof,proposal,reply")||
         !allowed.includes(result.proposal))throw new WorkersChatFailure("protocol");
      delete permission.cooldown;Object.assign(history,{conversation,turns:[...turns,{user:message,reply:result.reply}].slice(-2),proof:result.historyProof});
      return {status:"ok",reply:result.reply,proposal:result.proposal,...(toolOnly?{toolOnly:true}:{})};
    }catch(error){
      const status=sealed||!current()||active!==controller?"stale":workersChatFailureStatus(error);
      if(status==="protocol")drop();
      if(status!=="stale"){
        if(!inference&&allowed()&&current()&&!sealed&&active===controller&&consentedDialogue()&&readinessTransient(status)){
          deferReadiness(status);return {status,recoverable:true,...(semantic?{semantic}:{})};
        }
        // Only a future explicit message can use the old contract. No replay.
        if(native&&["protocol","answer_invalid","unavailable"].includes(status)){
          // Suspend until the next normal ticket refresh. A renewed capability
          // restores the choice only, never the user's previous opt-in.
          permission.nativeAvailable=false;permission.nativeConsent=false;
        }
        if(workersChatTransient(status)&&good(controller)&&allowed()&&permission.consent&&permission.consentVersion===4&&permission.historyVersion===2&&permission.status==="ok"&&fresh()){
          const seconds=Number.isInteger(error.retryAfter)&&error.retryAfter>=1&&error.retryAfter<=60?error.retryAfter:60;
          permission.cooldown={status,until:Date.now()+seconds*1000};
        }else if((permission.dialogueFirst||inference&&status==="answer_invalid")&&allowed()&&current()&&!sealed&&active===controller&&
                 permission.consent&&permission.consentVersion===4&&permission.historyVersion===2&&permission.status==="ok"&&
                 workersChatRecoverable(status)&&(inference||status!=="protocol")){
          // One failed attempt never disconnects consented v3 conversation.
          // A failed/malformed inference is not appended or resent. Drop
          // history on invalid protocol; never reuse an invalid capability.
          if(status==="protocol")clearHistory();
          if(!inference)permission.ticket="";
          return {status,recoverable:true,...(semantic?{semantic}:{})};
        }else{fail(status,error?.quotaReason);dispose(true);}
      }return {status,...(semantic?{semantic}:{}),...(status==="quota"?{quotaReason:workersChatQuotaReason(error?.quotaReason)}:{})};
    }
    finally{controller.signal.removeEventListener("abort",drop);if(active===controller)active=null;}
  }
  return {check,authorize,enable,send,dispose,cooldownStatus,canSend,enabled:()=>permission.consent&&ready()};
}

// ---- /v1/assistant v1. The only code that knows its field names. ----
// Off in every build. Switching it on still needs assistantVersion:1 from the
// server; until then the older chat is used exactly as before.
const assistantBuild=false;
async function assistantPost(op,fields,signal){
  let response;
  try{
    response=await fetch("/v1/assistant",{method:"POST",mode:"same-origin",credentials:"same-origin",redirect:"error",
      cache:"no-store",referrerPolicy:"strict-origin",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({v:1,op,...fields}),...(signal?{signal}:{keepalive:true})});
  }catch{throw {code:"network"};}
  try{return {http:response.status,body:await response.json()};}catch{throw {code:"protocol"};}
}
const turnKeys=(value,required,optional=[])=>Boolean(value)&&typeof value==="object"&&!Array.isArray(value)&&
  required.every(key=>Object.hasOwn(value,key))&&Object.keys(value).every(key=>required.includes(key)||optional.includes(key));
const turnText=value=>typeof value==="string"&&value.trim().length>0&&value.length<=2000;
const turnSigned=value=>typeof value==="string"&&/^\d{10}\.[a-f0-9]{64}$/.test(value);
const turnSubset=(value,all)=>Array.isArray(value)&&new Set(value).size===value.length&&value.every(item=>all.includes(item));
// One row per tool and per result kind. Adding one adds no state and no path;
// a name this build does not know shows the server's sentence and runs nothing.
// The listed names are also sent as the message's "tools".
const turnTools=Object.freeze({
  search_events:Object.freeze({wait:"행사를 찾고 있어요…",web:["auto","once","off"],reasons:["clear","consent","area","wording","web_consent"],
    unsupported:["date","reviews","new","web"],labelled(args,label){
      return turnKeys(args,["district","category","need"])&&["basic","web","reviews","new"].includes(args.need)&&
        label!==""&&label===groundedQuery(args.district,args.category);
    }}),
  search_places:Object.freeze({wait:"공개 장소 목록에서 찾고 있어요…",web:["off"],reasons:["clear","area","wording","consent"],
    unsupported:["keyword","quality"],labelled(args,label){
      return turnKeys(args,["district","category","keyword"])&&tavilyDistricts.includes(args.district)&&turnPlaceKinds.includes(args.category)&&
        typeof args.keyword==="string"&&args.keyword.length<=20&&turnText(label)&&label.startsWith("서울 "+args.district+" ")&&
        (!args.keyword||label.endsWith(" · "+args.keyword));
    }})
});
const turnPlaceKinds=Object.freeze(["food","cafe","culture","shop","experience"]);
const turnResults=Object.freeze({events:readTurnEvents,places:readTurnPlaces});
function readTurnConsent(value,ids){
  return turnKeys(value,["rev","purposes"])&&turnText(value.rev)&&turnKeys(value.purposes,ids)&&
    ids.every(id=>turnKeys(value.purposes[id],["granted","version","epoch"])&&typeof value.purposes[id].granted==="boolean"&&
      Number.isInteger(value.purposes[id].version)&&Number.isInteger(value.purposes[id].epoch))?value:null;
}
function readTurnHello({http,body}){
  if(http!==200||!turnKeys(body,["v","kind","ticket","notice","consent","features"])||body.v!==1||body.kind!=="hello"||!turnSigned(body.ticket)||
     !turnKeys(body.notice,["version","purposes"])||!Number.isInteger(body.notice.version)||!Array.isArray(body.notice.purposes)||
     !turnKeys(body.features,["officialAuto","web","places"])||typeof body.features.officialAuto!=="boolean"||typeof body.features.places!=="boolean"||!["off","manual","auto"].includes(body.features.web)||
     body.notice.purposes.some(row=>!turnKeys(row,["id","version","required","title","purpose","data","recipient","overseas"])||
       !Number.isInteger(row.version)||typeof row.required!=="boolean"||typeof row.overseas!=="boolean"||typeof row.recipient!=="string"||
       ![row.id,row.title,row.purpose,row.data].every(turnText)))return null;
  const ids=body.notice.purposes.map(row=>row.id);
  return ids.includes("chat")&&new Set(ids).size===ids.length&&readTurnConsent(body.consent,ids)?
    {ticket:body.ticket,notice:body.notice,consent:body.consent}:null;
}
const readTurnSaved=({http,body},ids)=>http===200&&turnKeys(body,["v","kind","consent"])&&body.v===1&&body.kind==="consent"?readTurnConsent(body.consent,ids):null;
function readTurnAction(raw,state,now,tools){
  const tool=tools[raw.name],auto=state==="ready",seconds=now/1000;
  return turnKeys(raw,["name","args","label","trigger","web","reason","unsupported","expiresAt","receipt"])&&
    tool.labelled(raw.args,raw.label)&&raw.trigger===(auto?"auto":"user")&&tool.web.includes(raw.web)&&
    (auto?raw.reason==="clear"&&raw.web!=="once":tool.reasons.includes(raw.reason))&&
    turnSubset(raw.unsupported,tool.unsupported)&&Number.isInteger(raw.expiresAt)&&
    raw.expiresAt>seconds&&raw.expiresAt<=seconds+600&&turnSigned(raw.receipt)?raw:null;
}
// Titles, dates, venues and reasons are the server's own strings. A source that
// could not be read keeps its own status and is never turned into "none".
const turnSameQuery=(value,args)=>turnKeys(value,Object.keys(args))&&Object.keys(args).every(key=>value[key]===args[key]);
function readTurnEvents(raw,action){
  if(action.name!=="search_events"||!turnKeys(raw,["kind","asOf","query","official","web","unsupported"])||!tavilyEventDay(raw.asOf)||!turnSameQuery(raw.query,action.args)||
     !turnSubset(raw.unsupported,["date","reviews","new","web"]))return null;
  const {official,web}=raw,{district,category}=raw.query;
  if(!turnKeys(official,["status","source","sourceUrl","total","items"])||!["ok","empty","unavailable"].includes(official.status)||
     !turnText(official.source)||!tavilySafeSourceUrl(official.sourceUrl)||!Array.isArray(official.items)||official.items.length>3||
     (official.status==="ok")!==official.items.length>0||!Number.isInteger(official.total)||official.total<official.items.length||
     !turnKeys(web,["status","reason","items"])||!["not_needed","not_allowed","ok","empty","limited","unavailable"].includes(web.status)||
     ![null,"official_empty","requested","reviews","new"].includes(web.reason)||!Array.isArray(web.items)||web.items.length>10||
     (web.status==="ok")!==web.items.length>0)return null;
  const items=official.items.map(row=>turnKeys(row,["id","title","venue","district","kind","start","end","price","free","sourceUrl","rank","reason","reasonText"])&&
    ["free","ongoing","soon","later"].includes(row.reason)?groundedCard(row,district,category,true):null);
  if(items.some((row,index)=>!row||row.rank!==index+1)||new Set(items.map(row=>row.id)).size!==items.length)return null;
  const links=web.items.map(row=>{
    if(!turnKeys(row,["title","host","url","verified"])||row.verified!==false||typeof row.title!=="string"||row.title.length>500||!tavilySafeSourceUrl(row.url))return null;
    const host=new URL(row.url).hostname;
    return turnText(row.host)&&(host===row.host||host.endsWith("."+row.host))?{title:row.title,host:row.host,url:row.url}:null;
  });
  if(links.some(row=>!row))return null;
  return Object.freeze({kind:"events",asOf:raw.asOf,category,status:"found",verified:items,independent:[],
    official:{status:official.status,source:official.source,sourceUrl:official.sourceUrl,total:official.total},web:{status:web.status,items:links}});
}
// Every value is the public list's own. The card number, the public ID and the
// source stay separate. A missing explanation, or an address or link the public
// list itself leaves empty, never removes a place.
function readTurnPlaces(raw,action){
  if(action.name!=="search_places"||!turnKeys(raw,["kind","query","list","explanation","usage","unsupported"])||!turnSameQuery(raw.query,action.args)||
     !turnSubset(raw.unsupported,["keyword","quality"]))return null;
  const {list,explanation,usage}=raw,{district,category,keyword}=raw.query;
  if(!turnKeys(list,["status","relaxed","more","items"])||!["ok","empty"].includes(list.status)||typeof list.relaxed!=="boolean"||
     typeof list.more!=="boolean"||list.relaxed&&!keyword||!Array.isArray(list.items)||list.items.length>3||(list.status==="ok")!==list.items.length>0||
     !turnKeys(explanation,["status","text"])||!["ok","fallback","limited","skipped"].includes(explanation.status)||typeof explanation.text!=="string"||
     (explanation.status==="ok"?!turnText(explanation.text):explanation.text!=="")||
     (list.status==="empty"&&explanation.status!=="skipped")||
     (explanation.status==="ok"&&usage?.modelCalls!==1)||
     (["limited","skipped"].includes(explanation.status)&&usage?.modelCalls!==0)||
     !turnKeys(usage,["modelCalls"])||!Number.isInteger(usage.modelCalls)||usage.modelCalls<0||usage.modelCalls>1)return null;
  const origin=row=>{
    if(row.source==="SEMAS")return row.id.startsWith("semas-")&&(row.sourceUrl===""||tavilySafeSourceUrl(row.sourceUrl)!=="");
    const type={n:"node",w:"way",r:"relation"}[row.id[4]];
    return row.source==="OpenStreetMap"&&row.id.startsWith("osm-")&&Boolean(type)&&row.sourceUrl==="https://www.openstreetmap.org/"+type+"/"+row.id.slice(5);
  };
  const items=list.items.map((row,index)=>turnKeys(row,["n","id","name","category","categoryLabel","district","address","lat","lng","source","sourceLabel","sourceUrl"])&&
    row.n===index+1&&[row.id,row.name,row.categoryLabel,row.sourceLabel].every(turnText)&&(row.address===""||turnText(row.address))&&row.category===category&&row.district===district&&
    Number.isFinite(row.lat)&&Number.isFinite(row.lng)&&origin(row)?Object.freeze({...row}):null);
  if(items.some(row=>!row)||new Set(items.map(row=>row.id)).size!==items.length)return null;
  return Object.freeze({kind:"places",keyword,relaxed:list.relaxed,more:list.more,items,explanation:explanation.text,verified:[],independent:[]});
}
// One validated step, or null. The execution value must be the one the contract
// gives for that state; none of them ever means that the app saved something.
function readTurnReply({http,body},{turn,step,action=null,now,tools=turnTools,results=turnResults}){
  const state=body?.state,bad=state==="failed"||state==="cancelled",acts=state==="confirm"||state==="ready",done=state==="done";
  if(!turnKeys(body,["v","turn","state","text","execution"],["action","result","historyProof","error"])||body.v!==1||!turnText(body.text)||
     !(body.turn===turn||state==="failed"&&body.turn===null)||
     !(bad||(step==="message"?["answered","asking","confirm","ready"]:["done"]).includes(state))||
     !(state==="failed"?http>=400:state==="cancelled"?[200,409].includes(http):http===200)||
     !(state==="failed"?["none","read","unknown"]:state==="cancelled"?["none","unknown"]:[done?"read":"none"]).includes(body.execution)||
     acts!==Object.hasOwn(body,"action")||done!==Object.hasOwn(body,"result")||!bad!==Object.hasOwn(body,"historyProof")||
     Object.hasOwn(body,"error")!==(state==="failed"||state==="cancelled"&&http===409))return null;
  if(bad){
    const error=body.error||{code:"cancelled"};
    return turnKeys(error,["code"],["retryAfter"])&&turnText(error.code)?{state,text:body.text,code:error.code,
      retryAfter:Number.isInteger(error.retryAfter)&&error.retryAfter>0?error.retryAfter:0}:null;
  }
  const history=body.historyProof;
  if(!turnKeys(history,["turns","proof"])||!turnSigned(history.proof)||!Array.isArray(history.turns)||!history.turns.length||history.turns.length>2)return null;
  if(acts){
    if(typeof body.action?.name!=="string")return null;
    if(!Object.hasOwn(tools,body.action.name))return {state:"answered",text:body.text,history};
    const checked=readTurnAction(body.action,state,now,tools);
    return checked&&{state,text:body.text,history,action:checked};
  }
  if(done){
    if(typeof body.result?.kind!=="string")return null;
    if(!Object.hasOwn(results,body.result.kind))return {state,text:body.text,history,result:null};
    const result=results[body.result.kind](body.result,action);
    return result&&{state,text:body.text,history,result};
  }
  return {state,text:body.text,history};
}
