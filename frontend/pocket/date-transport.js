// Grammar recognition happens before transport. Only a public ID, candidate
// IDs and a small operation vocabulary can leave the editor on submission.
// Local, anchored recognition: unmatched or personal free text never leaves
// this device. Accept everyday Korean variants without broad keyword matches.
function dateIntentText(message) {
  return typeof message === "string" && message.length <= 200
    ? message.normalize("NFC").trim().replace(/[.!?。！？]+$/u,"").replace(/\s+/gu,"") : "";
}
const dateCategory = Object.freeze({카페:"cafe",식당:"food",맛집:"food",밥집:"food",음식점:"food",산책:"walk",산책로:"walk"});
function dateSuggestionIntent(message) {
  const text = dateIntentText(message);
  const add = /^(카페|식당|맛집|밥집|음식점|산책|산책로)(?:을|를)?(?:한곳|하나)?(?:좀|더)?(?:추가|추천|찾아)(?:해줘요?|해주세요|해줄래요?|해줄수있어|해볼까|줘요?|주세요|줄래요?|볼까)?$/.exec(text);
  const swap = /^(10|[1-9])번(?:째)?(?:장소)?(?:을|를|대신)?(카페|식당|맛집|밥집|음식점|산책|산책로)(?:(?:으?로)바꿔(?:줘요?|주세요|줄래요?)?|추천(?:해줘요?|해주세요|해줄래요?)?)$/.exec(text);
  if (add) return {kind:"insert",group:dateCategory[add[1]]};
  if (swap) return {kind:"replace",slot:Number(swap[1]),group:dateCategory[swap[2]]};
  if (/^다른(?:곳|장소|데)(?:으로|추천|보여|찾아)?(?:해줘요?|해주세요|줘요?|주세요|줄래요?|해줄래요?)?$/.test(text))
    return {kind:"again"};
  return null;
}
function publicDateChoices(stops) {
  if (window.location?.protocol!=="https:" || window.DanduriNative) return null;
  const first=stops[0], anchor=ga(first.id);
  if (!anchor || first.custom || first.source==="manual" || transientDatePlace(first) ||
      anchor.sourceLabel!=="OpenStreetMap" || he(anchor)!==first.name ||
      anchor.lat!==first.lat || anchor.lng!==first.lng) return null;
  const used=new Set(stops.map(s=>s.id));
  const nearby=[];
  for (const row of $()) {
    if (used.has(row.id) || !["cafe","food","walk"].includes(row.group)) continue;
    const metres=Math.hypot((anchor.lat-row.lat)*111200,(anchor.lng-row.lng)*88500);
    if (metres<=1500) nearby.push({row,metres});
  }
  nearby.sort((a,b)=>a.metres-b.metres);
  const rows=["cafe","food","walk"].flatMap(group=>nearby.filter(p=>p.row.group===group).slice(0,6).map(p=>p.row));
  return rows.length ? {anchor:anchor.id,rows} : null;
}

// Origin-only referrer avoids suppressing the POST Origin header. The
// server still validates the exact HTTPS origin; no path or query is sent.
async function datePost(body,signal) {
  const response=await fetch("/v1/date-assistant",{method:"POST",mode:"same-origin",credentials:"same-origin",
    redirect:"error",cache:"no-store",referrerPolicy:"strict-origin",signal,
    headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if (response.status===429) return {quotaReached:true,reply:"무료 이용 한도에 도달했어요. 기기에서 순서 변경은 계속 할 수 있어요."};
  if (!response.ok) throw Error("unavailable");
  return response.json();
}

function dateConversation(choices,session) {
  let ticket="", prior=[], last=null;
  const enabled=()=>Boolean(ticket);
  async function check(signal,canActivate) {
    if (!choices) return;
    try {
      const result=await datePost({capability:true},signal);
      if (!signal.aborted && canActivate() && /^[0-9]{10}\.[a-f0-9]{64}$/.test(result.ticket)) ticket=result.ticket;
    } catch { /* Offline or unauthorized: keep the local grammar. */ }
  }
  async function ask(payload,signal) {
    const intent=dateSuggestionIntent(payload.message);
    if (!ticket) return intent ? {reply:"지금은 장소 추천에 연결되지 않아요. 기기에서 방문 순서를 바꾸거나 둘러보기에서 장소를 담을 수 있어요."} : localDateOrder(payload);
    const count=payload.context.stops.length;
    if (!intent) return localDateOrder(payload);
    const again=intent.kind==="again";
    if (again && !last) return {reply:"어떤 장소를 찾을까요? ‘카페 추천해 줘’처럼 알려 주세요."};
    const {group,kind,slot}=again ? last : {group:intent.group,kind:intent.kind,
      slot:intent.kind==="insert"?count+1:intent.slot};
    if (slot>10 || (kind==="replace" && slot>count))
      return {reply:"방문 번호를 확인해 주세요. 최대 열 곳까지 담을 수 있어요."};
    const candidates=choices.rows.filter(p=>p.group===group && session.context.publicCandidateIds.includes(p.id) &&
      (!again || p.id!==last.id)).map(p=>p.id);
    if (!candidates.length) return {reply:"가까운 공개 장소 중 맞는 후보가 없어요. 다른 종류를 골라 주세요."};
    let result;
    try {
      result=await datePost({ticket,kind,slot,count,group,anchor:choices.anchor,candidates,history:prior},signal);
    } catch (error) {
      ticket="";
      throw error;
    }
    if (signal.aborted) throw Error("closed");
    if (result.quotaReached===true) ticket="";
    if (result.action) {
      const action=result.action;
      if (action.type!==kind || action.slot!==slot || !candidates.includes(action.candidateId)) throw Error("invalid");
      last={kind,slot,group,id:action.candidateId};
      prior=[...prior,group].slice(-4);
    }
    return result;
  }
  return {check,enabled,ask};
}
