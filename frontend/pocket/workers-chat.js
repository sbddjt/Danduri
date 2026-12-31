// Optional provider conversation. Only deliberately sent messages (and one
// server-signed previous provider turn) are accepted; never app state.
const workersChatDisclosure="Cloudflare AI에는 직접 보낸 메시지와 직전 AI 대화 한 쌍만 전달되며 해외에서 처리될 수 있어요. 일정·사진 등 앱의 비공개 기록은 자동으로 보내지 않아요. 이름·주소·연락처 등 개인정보를 입력하지 마세요(필터는 완벽하지 않아요). 답변은 부정확할 수 있고 AI는 앱을 직접 변경하지 않아요. AI 설정에서 언제든 중지할 수 있어요.";
const workersChatPrivate=/(?:https?:\/\/|www\.|@|[0-9]{3,}|(?:[0-9]+\s*[-./]\s*){2}|(?:osm-[nwr][0-9]+|semas-[a-z0-9]+)|\b(?:bearer|password|api[_ -]?key|token|secret)\b|비밀번호|암호|인증번호|주민등록|연락처|전화번호|계좌|카드번호|집\s*주소|상세주소|우리\s*집|내\s*이름|제\s*이름|상대\s*이름|여자친구\s*이름|남자친구\s*이름|사는\s*곳|실명|생년월일|병력|진단|성생활|개인정보|[<>\p{C}])/iu;
function workersChatSafeText(value,limit=160){
  return typeof value==="string"&&value.trim()&&value.length<=limit&&value.normalize("NFKC")===value&&!workersChatPrivate.test(value);
}
// Only locally defined status categories may reach the UI. Never read an
// HTTP error body (it may contain private provider diagnostics).
class WorkersChatFailure extends Error {
  constructor(status){super("workers-chat");this.status=status;}
}
function workersChatFailureStatus(error){
  return error instanceof WorkersChatFailure?error.status:"network";
}
function workersChatHttpStatus(status){
  if(status===401)return "login";
  if(status===403)return "scope";
  if(status===404)return "not_configured";
  if(status===429)return "quota";
  if(status>=500&&status<=599)return "unavailable";
  return "protocol";
}
function workersChatConnectionMessage(status){
  switch(status){
    case "login":return "다시 로그인한 뒤 AI 대화를 연결해 주세요.";
    case "scope":return "로그인, 커플 연결 및 보안 연결 상태를 확인해 주세요.";
    case "not_configured":return "AI 대화 연결이 아직 설정되지 않았거나 꺼져 있어요.";
    case "quota":return "무료 AI 대화 한도에 도달했어요. 나중에 다시 시도해 주세요.";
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
  if(!response.ok)throw new WorkersChatFailure(workersChatHttpStatus(response.status));
  try{return await response.json();}
  catch{throw new WorkersChatFailure(signal.aborted?"cancelled":"protocol");}
}
// Readiness checks never invoke a provider. Only explicit authorize(true)
// after displaying the disclosure permits deliberately submitted safe text.
// The caller may keep this ticket/permission in its scoped memory session,
// but the prior provider turn always belongs to this one view/conversation.
function createWorkersChat({current,post=workersChatPost,allowed=()=>window.location?.protocol==="https:"&&!window.DanduriNative,permission={consent:false,ticket:"",status:"idle",declined:false}}){
  let prior=null,active=null,sealed=false;
  const validProof=value=>typeof value==="string"&&/^[0-9]{10}\.[a-f0-9]{64}$/.test(value);
  function dispose(keepPermission=false){
    active?.abort();active=null;prior=null;sealed=true;
    if(!keepPermission)Object.assign(permission,{consent:false,ticket:"",status:"idle",declined:false});
  }
  const ready=()=>!sealed&&allowed()&&current()&&permission.status==="ok";
  const fresh=()=>validProof(permission.ticket)&&Date.now()/1000-Number(permission.ticket.split(".")[0])>=0&&Date.now()/1000-Number(permission.ticket.split(".")[0])<240;
  const fail=status=>{
    permission.ticket="";permission.status=status;
    if(["login","scope"].includes(status))permission.consent=false;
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
    const controller=new AbortController();
    active=controller;
    try{
      const result=await boundedPost({capability:true},controller,8000);
      if(!good(controller))return "cancelled";
      if(!validProof(result?.ticket))return fail("protocol");
      permission.ticket=result.ticket;permission.status="ok";
      return "ok";
    }catch(error){
      return sealed||!current()||active!==controller?"cancelled":fail(workersChatFailureStatus(error));
    }finally{if(active===controller)active=null;}
  }
  function authorize(accepted){
    if(accepted!==true||!ready()||active)return false;
    permission.consent=true;permission.declined=false;return true;
  }
  async function enable(accepted){
    if(accepted!==true||sealed||!allowed()||!current()||active)return "cancelled";
    const status=await check(true);
    return status==="ok"?(authorize(true)?"ok":"cancelled"):status;
  }
  async function send(message){
    if(!permission.consent||!ready()||active)return {status:"disabled"};
    if(!workersChatSafeText(message))return {status:"private"};
    const controller=new AbortController();
    active=controller;
    try{
      // Reuse the still-fresh short ticket, avoiding an extra round trip on
      // every chat turn. The server rechecks the authenticated scope anyway.
      if(!fresh()){
        const capability=await boundedPost({capability:true},controller,8000);
        if(!good(controller))return {status:"stale"};
        if(!validProof(capability?.ticket))throw new WorkersChatFailure("protocol");
        permission.ticket=capability.ticket;
      }
      // Only the last server-signed Cloudflare turn, never local chat history.
      const recent=prior&&Date.now()/1000-Number(prior.proof.split(".")[0])<540?prior:null;
      const result=await boundedPost({ticket:permission.ticket,consent:true,message,...(recent?{prior:recent}:{})},controller,12000);
      if(!good(controller))return {status:"stale"};
      if(!workersChatSafeText(result?.reply,400)||!validProof(result?.proof))throw new WorkersChatFailure("protocol");
      prior={user:message,reply:result.reply,proof:result.proof};
      return {status:"ok",reply:result.reply};
    }catch(error){
      const status=sealed||!current()||active!==controller?"stale":workersChatFailureStatus(error);
      if(status!=="stale")fail(status);dispose(true);return {status};
    }
    finally{if(active===controller)active=null;}
  }
  return {check,authorize,enable,send,dispose,enabled:()=>permission.consent&&ready()};
}
