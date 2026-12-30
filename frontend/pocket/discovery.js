const eventsSource = "https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do";
let eventsData = null;
let eventsDay = "";
let eventsRequest = 0;
const eventFilters = { period: "all", district: "", kind: "", free: false };

// Discover is a local, explicit public-catalog conversation, not a live chatbot.
// No account data or raw request is sent to an AI/provider from this flow.
function discoverRecommendationIntent(query) {
  return /(?:비\s*오는\s*날|비가\s*올|실내\s*데이트|데이트\s*코스|뭐\s*(?:하지|할까)|추천|(?:에서|근처).*(?:먹고|구경|데이트|놀고|가고 싶)|\d+\s*만원\s*이내|\d+\s*시간.*데이트)/.test(query);
}
function discoverSafeQuery(text) {
  // Only short place-like keywords may enter the normal search provider/history.
  return text.length<=60&&text.split(/\s+/).length<=5&&/^[가-힣a-zA-Z0-9 .&()·'_-]+$/.test(text)&&
    !/예산|줄여|늘려|얼마|개인정보|전화번호|집 주소|우리 집|아파트|비밀번호|주민번호|주민등록|생년월일|인증번호|OTP|여권|운전면허|회사 주소|회사주소|@|https|바꿔|변경|추천|알려|말해|하고 싶|가고 싶|얼마|어디|어떻게|해주세요|해 줘|내일|오늘|시간|만원|할까|하지|싫어|좋아|데이트|개인|비밀|연락|여자친구|남자친구|친구|우리 둘|나는|우리는|내가|너가|이름은|살고|우리집|주소는|번호는|전화|계좌|사는 곳|내 이름/.test(text)&&
    (text.match(/\d/g)||[]).length<6&&!/\d{3}[- .]\d{2,}/.test(text);
}
function discoverOrdinaryPlace(text) {
  if(!discoverSafeQuery(text))return false;
  return /카페|커피|식당|맛집|레스토랑|역점|본점|지점|백화점|공원|미술관|박물관|쇼핑몰|극장|영화관|시장|매장|(?:역|동|구)$/.test(text)||
    $().some(p=>be(p.id)&&(p.name===text||he(p)===text));
}
function discoverCourseArea(text) {
  return rt(text)||Object.keys(B).find(id=>text.includes(B[id].name))||
    (/연신내|구산역|역촌동|불광역/.test(text)?"eunpyeong":"");
}
function discoverPublicCandidates(area) {
  const center=G[area]?.center;
  if(!center)return [];
  const point={lng:center[0],lat:center[1]};
  return $().filter(p=>be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p)&&Dt(p,area))
    .sort((a,b)=>Q(a,point)-Q(b,point)).slice(0,180);
}
function discoverCourseOptions(text) {
  const area=discoverCourseArea(text);
  const today=Date.parse(seoulDay()+"T00:00:00Z"), base=new Date(today), explicit=text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const weekday=text.match(/([월화수목금토일])요일/), monthDay=text.match(/(\d{1,2})월\s*(\d{1,2})일/);
  let dayOffset=0, date=explicit?.[1]||"";
  if(!date&&monthDay){
    const mm=Number(monthDay[1]),dd=Number(monthDay[2]);
    const year=base.getUTCFullYear();
    date=year+"-"+String(mm).padStart(2,"0")+"-"+String(dd).padStart(2,"0");
    if(date<seoulDay())date=(year+1)+date.slice(4);
  }
  if(!date&&weekday){
    const day="일월화수목금토".indexOf(weekday[1]), now=base.getUTCDay();
    dayOffset=/다음\s*주/.test(text)?7-(now+6)%7+(day+6)%7:
      /이번\s*주/.test(text)?(day+6)%7-(now+6)%7:(day-now+7)%7;
  }else if(!date&&/내일/.test(text))dayOffset=1;
  if(!date)date=new Date(today+dayOffset*86400000).toISOString().slice(0,10);
  const missingDate=/주말|이번\s*주|다음\s*주/.test(text)&&!weekday&&!explicit&&!monthDay;
  const count=Number(text.match(/(\d+)\s*곳/)?.[1]||3);
  const time=text.match(/(오전|오후)?\s*(\d{1,2}):(\d{2})/)||text.match(/(오전|오후)\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/);
  const hour=time?Number(time[2]):null, minute=time?Number(time[3]||0):null;
  const start=hour!==null&&hour<24&&minute<60?(String(time[1]==="오후"?hour%12+12:time[1]==="오전"?hour%12:hour).padStart(2,"0")+":"+String(minute).padStart(2,"0")):"";
  const limits=wa(time?text.replace(time[0],""):text);
  return {area,date,start,count,missingDate,...limits,text};
}
function discoverCourseEstimates(options,list) {
  const stats=list.map(p=>Et(p,options.date));
  return {minutes:stats.reduce((n,p)=>n+p.minutes,0)+Math.ceil(Ke(list)*1.25/65),
    cost:stats.some(p=>p.cost==null)?null:stats.reduce((n,p)=>n+p.cost,0)};
}
function discoverCourseAllowed(options,list) {
  if(list.length<2||new Set(list.map(p=>p.id)).size!==list.length)return false;
  if(list.some(p=>p.closedWeekdays?.includes(new Date(options.date+"T12:00:00+09:00").getUTCDay())||
      (/실내|비 오는|비가|우천|추운/.test(options.text)&&p.group==="walk")))return false;
  const estimate=discoverCourseEstimates(options,list);
  if(options.time!=null&&estimate.minutes>options.time)return false;
  if(options.cost!=null&&(estimate.cost==null||estimate.cost>options.cost))return false;
  return list.every((p,i)=>!i||Q(list[i-1],p)<=2400);
}
// The provider receives only canonical place-ID alternatives and one
// coarse allowlisted category. Constraints and free text stay on device.
function discoverChoiceIntent(text) {
  if(/실내|비 오는|비가|우천|추운/.test(text))return "indoors";
  const matches=[["food",/식당|맛집|음식점|식사/],["cafe",/카페|커피|디저트/],["walk",/산책|공원/],
    ["culture",/전시|미술관|박물관/],["shop",/소품샵|쇼핑/],["experience",/체험|공방|놀거리/],["popup",/팝업/]]
    .filter(([,pattern])=>pattern.test(text));
  return matches.length===1?matches[0][0]:"none";
}
function discoverChoicePrivate(text) {
  // Dates/budgets are permitted locally; obvious private prose disallows
  // even the ID-only provider request. Never parse or send private metadata.
  return /주민등록|주민번호|생년월일|인증번호|비밀번호|여권|전화번호|계좌|우리 집|우리집|집 주소|주소는|회사 주소|회사주소|내 이름|개인정보|여자친구 이름|남자친구 이름|https?:|@|\d{6,}|\d{3}[- .]\d{3,}/i.test(text);
}
const discoverProviderGroups=new Set(["food","cafe","walk","culture","shop","experience","popup"]);
function discoverProviderDistance(a,b) {
  return Math.round(Math.hypot((a.lat-b.lat)*111200,(a.lng-b.lng)*88500));
}
function discoverProviderMetres(rows) {
  return rows.slice(1).reduce((total,p,i)=>total+discoverProviderDistance(rows[i],p),0);
}
function discoverProviderIdentity(place) {
  const normalize=value=>String(value||"").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
  return JSON.stringify([normalize(place.name),normalize(place.address)||[place.lat.toFixed(4),place.lng.toFixed(4)]]);
}
function discoverProviderCourse(rows) {
  return rows.length>=2&&rows.length<=4&&rows.every((p,i)=>be(p.id)&&
    p.sourceLabel==="OpenStreetMap"&&!p.custom&&!transientDatePlace(p)&&discoverProviderGroups.has(p.group)&&
    hasPoint(p)&&p.lat>=37.4&&p.lat<=37.75&&p.lng>=126.7&&p.lng<=127.25&&
    (!i||discoverProviderDistance(rows[i-1],p)<=2400))&&
    new Set(rows.map(p=>p.id)).size===rows.length&&new Set(rows.map(discoverProviderIdentity)).size===rows.length&&
    Le(rows).length===rows.length&&discoverProviderMetres(rows)<=5000;
}
const discoverProviderKey=rows=>rows.map(discoverProviderIdentity).sort().join("|");
function discoverCourseAlternatives(options,list,candidates) {
  const set=new Set(candidates);
  const publicCourse=rows=>rows.every(p=>set.has(p))&&discoverProviderCourse(rows)&&discoverCourseAllowed(options,rows)&&Ke(rows)<=5000;
  if(!publicCourse(list))return [];
  const alternatives=[list],keys=new Set([discoverProviderKey(list)]);
  // Substitute only the same group, preserving all other requested stops.
  // Select nearest alternatives, and never weaken local hard constraints.
  for(let slot=0;slot<list.length&&alternatives.length<3;slot++){
    const replacements=candidates.filter(p=>p.group===list[slot].group&&!list.some(old=>old.id===p.id))
      .map(p=>list.map((old,i)=>i===slot?p:old)).filter(publicCourse).sort((a,b)=>Ke(a)-Ke(b));
    for(const candidate of replacements){
      const key=discoverProviderKey(candidate);
      if(keys.has(key))continue;
      keys.add(key);alternatives.push(candidate);break;
    }
  }
  return alternatives.length>=2?alternatives:[];
}
function discoverChoiceReason(reason,rows,options,intent) {
  if(reason==="short_route"&&options.every(course=>Math.floor(discoverProviderMetres(rows)/500)<=Math.floor(discoverProviderMetres(course)/500)))return "후보 중 직선 동선이 가까운 코스";
  if(reason==="varied_stops"&&new Set(rows.map(p=>p.group)).size>=2)return "서로 다른 종류의 장소가 있는 코스";
  if(reason==="requested_category"&&!["none","indoors"].includes(intent)&&rows.some(p=>p.group===intent))return "요청한 장소 종류를 담은 코스";
  if(reason==="avoids_walk"&&intent==="indoors"&&rows.every(p=>p.group!=="walk"))return "산책 장소를 제외한 실내 우선 코스";
  return "";
}
let discoverChoiceQuota="";
async function discoverProviderChoose(courses,intent,{signal,current,quotaScope,post=datePost,timeoutMs=4500}) {
  if(courses.length<2||courses.length>3||courses.some(rows=>!discoverProviderCourse(rows))||new Set(courses.map(discoverProviderKey)).size!==courses.length||
      !["none","food","cafe","walk","culture","shop","experience","popup","indoors"].includes(intent)||
      courses.some(rows=>rows.some((p,i)=>ga(p.id)!==p||(i>0&&Q(rows[i-1],p)>2400))||Ke(rows)>5000)||
      signal.aborted||!current()||discoverChoiceQuota===quotaScope)return null;
  let timer,expired=false;
  async function choose() {
    try {
      const capability=await post({capability:true},signal);
      if(capability?.quotaReached===true){discoverChoiceQuota=quotaScope;return null;}
      if(expired||signal.aborted||!current())return null;
      if(!/^[0-9]{10}\.[a-f0-9]{64}$/.test(capability?.ticket||""))return null;
      const answer=await post({ticket:capability.ticket,kind:"choose_course",intent,
        courses:courses.map(course=>course.map(p=>p.id))},signal);
      if(answer?.quotaReached===true){discoverChoiceQuota=quotaScope;return null;}
      if(expired||signal.aborted||!current())return null;
      if(!answer||Object.keys(answer).sort().join(",")!=="index,reason"||
          !Number.isInteger(answer.index)||answer.index<0||answer.index>=courses.length)return null;
      const rows=courses[answer.index],reason=discoverChoiceReason(answer.reason,rows,courses,intent);
      return reason?{rows,reason}:null;
    }catch{return null;}
  }
  // Even a non-responsive transport can't prevent a usable local result.
  try {return await Promise.race([choose(),new Promise(resolve=>{timer=setTimeout(()=>{expired=true;resolve(null);},timeoutMs);})]);}
  finally{clearTimeout(timer);}
}
function discoverRefineSlot(text,list) {
  const slot=text.match(/^([1-4])번(?:째)?(?:만|을|를)?\s*(?:다른 곳으로|다른 장소로)?\s*(?:바꿔|변경해)(?: 줘|줘| 주세요|주세요)?[.!]?$/);
  if(slot)return Number(slot[1])-1;
  const group=text.match(/^(카페|식당|맛집|산책|전시|체험)(?:만|을|를)?\s*(?:다른 곳으로|다른 장소로)?\s*(?:바꿔|변경해)(?: 줘|줘| 주세요|주세요)?[.!]?$/);
  if(!group)return -1;
  const type={카페:"cafe",식당:"food",맛집:"food",산책:"walk",전시:"culture",체험:"experience"}[group[1]];
  const matches=list.map((p,i)=>p.group===type?i:-1).filter(i=>i>=0);
  return matches.length===1?matches[0]:-1;
}
// Original Discover-only character. Decorative in dialogue; adjacent text
// communicates the actual loading/answer state to assistive technology.
function discoverHeartFallback(state="idle") {
  const mode=["idle","thinking","answer","rest"].includes(state)?state:"rest";
  const face=mode==="thinking"
    ? '<g class="discover-heart-eyes"><ellipse cx="30" cy="37" rx="2.6" ry="3.7"/><ellipse cx="43" cy="37" rx="2.6" ry="3.7"/></g><circle cx="36" cy="44" r="1.7"/>'
    : '<g class="discover-heart-eyes"><ellipse cx="27.5" cy="36.5" rx="2.7" ry="3.8"/><ellipse cx="40.5" cy="36.5" rx="2.7" ry="3.8"/></g><path d="M29 44 Q34 48.5 39 44" fill="none" stroke="#54283f" stroke-width="2.4" stroke-linecap="round"/>';
  return '<svg class="discover-heart-fallback" viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">'+
      '<g class="discover-heart-body"><path d="M36 63C32 63 8 43 8 25.5C8 13.5 22 8 31 17L36 22L41 17C50 8 64 13.5 64 25.5C64 43 40 63 36 63Z" fill="#B84E76"/>'+
      '<path d="M17 24Q18 18 24 18" fill="none" stroke="#F5B6CC" stroke-width="4" stroke-linecap="round"/>'+
      '<ellipse cx="22.5" cy="43" rx="4" ry="2.1" fill="#F0A4BC" opacity=".85"/><ellipse cx="45.5" cy="43" rx="4" ry="2.1" fill="#F0A4BC" opacity=".85"/>'+
      '<g fill="#54283f">'+face+'</g></g>'+
      (mode==="answer"?'<path class="discover-heart-spark" d="M62 4Q62 11 69 11Q62 11 62 18Q62 11 55 11Q62 11 62 4Z" fill="#E6A3BA"/>':"")+
    '</svg>';
}
// Local 3D body, independently animated vector face. The fallback stays
// visible until the decoder confirms the bundled WebP loaded successfully.
function discoverHeart(state="idle",hero=false) {
  const mode=["idle","thinking","answer","rest"].includes(state)?state:"rest";
  const eyes=mode==="thinking"
    ? '<g class="discover-heart-eyes"><ellipse cx="44.5" cy="48" rx="2.25" ry="3.35"/><ellipse cx="58.5" cy="48" rx="2.25" ry="3.35"/></g>'
    : '<g class="discover-heart-eyes"><ellipse cx="43" cy="48" rx="2.25" ry="3.35"/><ellipse cx="57" cy="48" rx="2.25" ry="3.35"/></g>';
  const face='<svg class="discover-heart-face" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><g fill="#66334b">'+eyes+
    (mode==="answer"?'<path d="M46.5 55.5 Q50 59 53.5 55.5" fill="none" stroke="#66334b" stroke-width="1.7" stroke-linecap="round"/>':"")+'</g>'+
    (mode==="answer"?'<path class="discover-heart-spark" d="M85 9Q85 14 90 14Q85 14 85 19Q85 14 80 14Q85 14 85 9Z" fill="#eab0c2"/>':"")+'</svg>';
  return '<span class="discover-heart '+mode+'" '+(hero?'role="img" aria-label="단둘이 하트 캐릭터"':'aria-hidden="true"')+'>'+
    '<span class="discover-heart-media">'+discoverHeartFallback(mode)+
    '<img class="discover-heart-photo" src="./danduri-heart-body.webp" width="384" height="384" alt="" decoding="async">'+face+'</span></span>';
}
function bindDiscoverHeartAssets(root) {
  root.querySelectorAll(".discover-heart-media").forEach(media=>{
    const photo=media.querySelector(".discover-heart-photo");
    const ready=()=>{if(photo.naturalWidth>0)media.classList.add("ready");};
    photo.addEventListener("load",ready,{once:true});
    if(photo.complete)ready();
  });
}
function discoveryPage() {
  const categories=[["events","공연·행사","culture","전시, 공연, 축제"],["movies","영화","experience","요즘 상영 중인 영화"]];
  personalPage("둘러보기",
    '<div class="discover-chat" data-active="false"><div class="discover-chat-hero"><span class="discover-chat-mark">'+discoverHeart("idle",true)+'</span>'+
    '<p class="discover-welcome">우리, 이번엔 어디 갈까?</p><p class="discover-chat-sub">장소 이름이나 원하는 데이트를 말해 주세요. 개인정보는 적지 마세요.</p></div>'+
    '<button type="button" id="discover-new-chat" class="secondary" hidden>새 대화</button><div id="discover-conversation" role="log" aria-live="polite"></div>'+
    '<form id="discover-search-form" class="discover-search" role="search">'+
      '<label class="visually-hidden" for="discover-query">장소 검색 또는 코스 추천 요청</label>'+
      '<input id="discover-query" type="search" maxlength="85" autocomplete="off" placeholder="예: 홍대에서 2시간 데이트 코스">'+
      '<button type="submit" aria-label="보내기">↑</button>'+u("saved","저장","","bookmark")+'</form>'+
    '<p class="discover-chat-disclaimer">공개 장소 후보로 추천해요. AI 연결이 가능할 때만 후보를 비교하고, 아니면 기기에서 추천해요.</p></div>'+
    '<div class="discover-shortcuts"><button type="button" id="discover-map" class="secondary discover-shortcut">'+S("pin",24)+'<span><strong>장소 찾기</strong><small>지도에서 맛집·카페·놀거리 찾기</small></span>'+S("chevron",18)+'</button>'+
    '<div class="discover-feature-cards">'+categories.map(([key,label,icon,description])=>
        '<button type="button" class="discover-shortcut discover-feature '+key+'" data-find="'+key+'">'+S(icon,24)+
        '<span class="discover-type-copy"><strong>'+h(label)+'</strong><small>'+h(description)+'</small></span>'+S("chevron",18)+'</button>').join("")+'</div></div>'+
    '<div id="discover-action-card"></div>',"",true);
  bindDiscoverHeartAssets(Ue);
  const target=k("#discover-action-card"),draft=pairReady()?storedDateDraft():null;
  target.innerHTML=draft?'<div class="discover-draft-card">'+personalRow("dateReviewDraft","작성 중인 데이트"+
    (draft.body.stops.length?" · "+draft.body.stops.length+"곳":""),"일정 확인하기 · 아직 공유 전","calendar")+'</div>':
    !pairReady()&&courseBasket.size?'<button type="button" class="secondary wide" id="discover-course-review">담은 '+courseBasket.size+'곳 · 코스 확인</button>':"";
  const review=k("#discover-course-review");if(review)review.onclick=createSearchCourse;
  const form=k("#discover-search-form"),log=k("#discover-conversation");
  const scope=venueSearchContext(),draftScope=dateDraftKey();
  const quotaScope=scope+":"+seoulDay();
  const current=()=>n.tab==="discover"&&k("#discover-search-form")===form&&venueSearchContext()===scope&&dateDraftKey()===draftScope;
  let options=null,places=[],pending=false,messages=[],baseQuestion="",ambiguousQuery="",turn=0;
  const push=(role,text)=>{messages=[...messages,{role,text}].slice(-6);};
  function paint() {
    if(!current())return;
    k(".discover-chat").dataset.active=String(messages.length>0);
    k(".discover-chat-hero").hidden=messages.length>0;
    k("#discover-new-chat").hidden=messages.length===0;
    const estimate=places.length?discoverCourseEstimates(options,places):null;
    const existing=pairReady()&&Boolean(storedDateDraft());
    log.innerHTML=messages.map((m,i)=>m.role==="user"?'<p class="assistant-message user">'+h(m.text)+'</p>':
      '<div class="discover-reply-row">'+discoverHeart(!pending&&i===messages.length-1?"answer":"rest")+
      '<p class="assistant-message reply">'+h(m.text)+'</p></div>').join("")+
      (pending?'<div class="discover-reply-row">'+discoverHeart("thinking")+'<p class="assistant-message reply" role="status">장소를 확인하고 있어요…</p></div>':"")+
      (ambiguousQuery?'<button type="button" id="discover-confirm-search" class="secondary wide">장소 이름으로 검색하기</button>':"")+
      (!pending&&places.length?'<section class="discover-course-preview">'+(baseQuestion?'<p class="meta">아래는 이전 추천이에요.</p>':'')+'<p class="meta">영업시간·가격은 방문 전에 확인해 주세요. 가격·이동 시간은 계획용 추정치예요.</p>'+
       '<p class="meta discover-course-conditions">'+h([options.date,options.start,
       options.time!=null?"전체 "+options.time+"분 이내":"",
       options.cost!=null?"두 사람 "+options.cost.toLocaleString("ko-KR")+"원 이내(추정)":""
       ].filter(Boolean).join(" · "))+'</p><p class="meta">'+h("예상 "+estimate.minutes+"분 · 두 사람 "+(estimate.cost==null?"비용 미정":estimate.cost.toLocaleString("ko-KR")+"원"))+'</p>'+courseRecommendationCards(places)+'<p class="meta">‘2번만 바꿔줘’처럼 요청하면 나머지 장소는 유지해요.</p>'+
       '<button type="button" id="discover-course-map" class="secondary wide">코스 지도 보기</button>'+
       (pairReady()?(existing?'<p class="meta">작성 중인 일정의 날짜·시간은 그대로 유지돼요.</p>':"")+'<button type="button" id="discover-course-apply" class="primary wide">'+(existing?"작성 중인 일정에 장소 추가":"데이트에 담고 확인하기")+'</button>':
        '<button type="button" id="discover-course-apply" class="primary wide">코스 확인하기</button>')+'</section>':"");
    bindDiscoverHeartAssets(log);
    const search=log.querySelector("#discover-confirm-search");
    if(search)search.onclick=()=>{const query=ambiguousQuery;if(current()&&query&&discoverSafeQuery(query)){ambiguousQuery="";gt("",query);}};
    const apply=log.querySelector("#discover-course-apply");
    if(apply)apply.onclick=()=>{
      if(!current()||pending||!places.every(p=>ga(p.id)===p))return;
      if(pairReady())appendToDate(places,p=>Et(p,options.date).minutes,true,false,{date:options.date,start:options.start});
      else {if(new Set([...courseBasket.keys(),...places.map(p=>p.id)]).size>10)return N("한 코스에는 10곳까지 담을 수 있어요.");places.forEach(p=>{ta(p);if(!courseBasket.has(p.id))toggleCoursePlace(p);});createSearchCourse();}
    };
    const map=log.querySelector("#discover-course-map");
    if(map)map.onclick=()=>{
      if(!current()||pending||dateReturn||!places.every(p=>ga(p.id)===p))return;
      const rows=[...places];
      E("코스 지도",'<div id="discover-route-map"><div class="mapbox route-map" id="discover-route-fallback" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div><a class="j-source" data-ext href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a></div></div><p id="discover-route-status" role="status"></p>'+courseRecommendationCards(rows),"discoverCourseMap");
      const target=k("#discover-route-map"),status=k("#discover-route-status"),fallback=k("#discover-route-fallback");
      const valid=()=>current()&&F.open&&n.dialogKey==="discoverCourseMap"&&target.isConnected;
      const center={lat:(Math.min(...rows.map(p=>p.lat))+Math.max(...rows.map(p=>p.lat)))/2,lng:(Math.min(...rows.map(p=>p.lng))+Math.max(...rows.map(p=>p.lng)))/2,level:Math.min(9,Math.max(5,Math.ceil(Math.log2(Math.max(1,Ke(rows)/400)))+5)),active:0};
      const close=(restoreHistory=true)=>{
        if(n.closeDiscoverCourseMap!==close)return;
        delete n.closeDiscoverCourseMap;
        stop();
        if(n.dialogKey==="discoverCourseMap"){
          n.routeMap?.destroy();n.routeMap=null;
          if(F.open)F.close();
        }
        if(restoreHistory)finishDateHistory("discoverMap");
      };
      let stop=()=>{};
      n.closeDiscoverCourseMap=close;
      beginDateHistory("discoverMap");
      stop=publicResultMap(target,status,rows,center,valid,()=>{
        if(!valid())return;
        drawPlacesMap(fallback,status,rows,()=>{},valid);
      },{title:"데이트 코스 지도"});
    };
    log.scrollTop=log.scrollHeight;
  }
  k("#discover-new-chat").onclick=()=>{
    if(!current())return;
    turn++;n.cancelDiscoverProvider?.();pending=false;options=null;places=[];messages=[];baseQuestion="";ambiguousQuery="";
    paint();k("#discover-query").focus();
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!current()||pending)return;
    const input=k("#discover-query"),query=input.value.trim();
    if(!query)return;
    if(!options&&!baseQuestion&&!discoverRecommendationIntent(query)&&discoverOrdinaryPlace(query))return gt("",query);
    // Exact place/branch names always remain search (including after a course).
    const refine=/바꿔|변경해/.test(query);
    const adjust=Boolean(!baseQuestion&&options?.area&&places.length&&/예산|시간|만원|원으로|분으로|오전|오후|출발|늦춰|앞당겨|\d{1,2}:\d{2}/.test(query)&&!discoverCourseArea(query));
    const followArea=discoverCourseArea(query),followDay=Boolean(baseQuestion&&/[월화수목금토일]요일/.test(query));
    if(options&&places.length&&!baseQuestion&&!refine&&!discoverRecommendationIntent(query)&&discoverOrdinaryPlace(query))return gt("",query);
    if(!baseQuestion&&!places.length&&!followArea&&!followDay&&!discoverRecommendationIntent(query)&&!refine&&discoverOrdinaryPlace(query))return gt("",query);
    input.value="";ambiguousQuery="";push("user",query);
    if(/영화|공연|팝업|축제/.test(query)&&discoverRecommendationIntent(query)){
      push("assistant","실제 상영·공연·행사 정보는 아래 영화 또는 공연·행사에서 먼저 골라 주세요. 기존 코스는 바꾸지 않았어요.");paint();return;
    }
    if(adjust&&/오전|오후|\d{1,2}:\d{2}/.test(query)){
      const start=discoverCourseOptions(query).start;
      if(!start){push("assistant","출발 시간을 다시 확인해 주세요.");paint();return;}
      options={...options,start};push("assistant","출발 시간을 "+start+"으로 바꿨어요. 장소 순서는 그대로예요.");paint();return;
    }
    if(adjust&&/늦춰|앞당겨|출발/.test(query)){
      push("assistant","출발 시간을 알려 주세요. 예: 오후 3시. 기존 코스는 그대로예요.");paint();return;
    }
    if(adjust){
      const limit=wa(query);
      if(limit.time==null&&limit.cost==null){push("assistant","전체 시간이나 두 사람 예산을 숫자로 알려 주세요. 예: 4만원으로, 2시간 이내.");paint();return;}
      const changed={...options,time:limit.time??options.time,cost:limit.cost??options.cost};
      if(discoverCourseAllowed(changed,places)){options=changed;push("assistant","조건을 바꿔도 지금 코스가 맞아서 장소는 그대로 두었어요.");paint();return;}
      const replacement=Sa(discoverPublicCandidates(changed.area),changed.area,"",[],changed.text,changed.count,{date:changed.date,time:changed.time,cost:changed.cost});
      if(!discoverCourseAllowed(changed,replacement.list)||replacement.unmatched?.length){push("assistant","새 조건에 맞는 코스를 충분히 찾지 못했어요. 아래는 이전 추천이에요.");paint();return;}
      places=replacement.list;options=changed;push("assistant","바뀐 시간이나 예산에 맞춰 코스를 다시 골랐어요. "+replacement.reason);paint();return;
    }
    if(!refine&&!followArea&&!followDay&&!discoverRecommendationIntent(query)){
      if(discoverSafeQuery(query)){ambiguousQuery=query;push("assistant","장소 이름을 찾으려는 건가요? 아래 검색 버튼을 누르면 일반 장소 검색으로 이어져요.");}
      else push("assistant","장소 이름으로 검색하거나 ‘홍대에서 데이트 코스 추천’처럼 말해 주세요.");
      paint();return;
    }
    if(refine&&places.length){
      const slot=discoverRefineSlot(query,places);
      if(slot<0||slot>=places.length){push("assistant","몇 번째 장소를 바꿀까요? ‘2번만 바꿔줘’처럼 말해 주세요.");paint();return;}
      const candidates=discoverPublicCandidates(options.area).filter(p=>p.group===places[slot].group&&!places.some(old=>old.id===p.id));
      const choice=candidates.find(p=>discoverCourseAllowed(options,places.map((old,i)=>i===slot?p:old)));
      if(!choice)push("assistant","같은 조건에서 바꿀 수 있는 장소가 없어요. 기존 코스는 그대로예요.");
      else {places=places.map((old,i)=>i===slot?choice:old);push("assistant",(slot+1)+"번째만 "+he(choice)+"으로 바꿨어요. 다른 장소는 유지했어요.");}
      paint();return;
    }
    const combined=(baseQuestion&&(followArea||followDay)&&!discoverRecommendationIntent(query)?baseQuestion+" "+query:query);
    const next=discoverCourseOptions(combined);
    if(next.missingDate){baseQuestion=combined;push("assistant","방문할 요일을 알려 주세요. 토요일과 일요일 중 언제인가요?");paint();return;}
    if(next.count<2||next.count>4){push("assistant","코스는 2~4곳 사이에서 골라 주세요.");paint();return;}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(next.date)||!Number.isFinite(Date.parse(next.date))||new Date(next.date).toISOString().slice(0,10)!==next.date||next.date<seoulDay()){push("assistant","방문할 날짜를 다시 확인해 주세요.");paint();return;}
    if(!next.area){baseQuestion=combined;push("assistant","어느 동네에서 데이트할까요? 예를 들어 홍대나 성수처럼 말해 주세요.");paint();return;}
    // Unsupported request details are not silently assumed to be satisfied.
    if(/알레르기|휠체어|주차|영업 중|예약 가능|반려견|비건|가성비|리뷰|평점|인기|조용|사진 잘|분위기 좋은/.test(combined)){
      push("assistant","그 조건은 현재 장소 정보만으로 확인할 수 없어요. 조건을 확인한 뒤 장소 검색을 이용해 주세요.");paint();return;
    }
    pending=true;const ticket=++turn;paint();
    let timeout;
    try {
      if(!$().length)await Promise.race([ke(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("catalog_timeout")),12000);})]);
      if(!current()||ticket!==turn)return;
      const candidates=discoverPublicCandidates(next.area);
      const result=Sa(candidates,next.area,"",[],combined,next.count,{date:next.date,time:next.time,cost:next.cost});
      if(!discoverCourseAllowed(next,result.list)||result.unmatched?.length){
        push("assistant","조건에 맞는 코스를 충분히 찾지 못했어요. 시간·예산이나 장소 종류를 조정해 주세요."+(places.length?" 아래 코스는 이전 추천이에요.":""));return;
      }
      let selected=null;
      // Only an explicit, sufficiently understood recommendation on secure
      // paired web may call the capability-gated server. Never on app entry.
      if(window.DanduriWeb&&!window.DanduriNative&&window.location?.protocol==="https:"&&pairReady()&&
          !discoverChoicePrivate(combined)&&discoverChoiceQuota!==quotaScope){
        const alternatives=discoverCourseAlternatives(next,result.list,candidates);
        if(alternatives.length>=2){
          const controller=new AbortController(),cancel=()=>controller.abort();
          n.cancelDiscoverProvider=cancel;
          try {selected=await discoverProviderChoose(alternatives,discoverChoiceIntent(combined),{
            signal:controller.signal,current:()=>current()&&ticket===turn,quotaScope});}
          finally{cancel();if(n.cancelDiscoverProvider===cancel)delete n.cancelDiscoverProvider;}
          if(!current()||ticket!==turn)return;
        }
      }
      places=selected?.rows||result.list;options=next;baseQuestion="";
      push("assistant",_(next.area)+"에서 "+places.length+"곳을 골랐어요. "+
        (selected?"Gemini가 검증된 공개 후보 중 "+selected.reason+"를 골랐어요.":"기기에서 "+result.reason+"을 기준으로 추천했어요.")+
        (places.length<next.count?" 요청한 수보다 적지만 조건에 맞는 장소만 보여드려요.":""));
    }catch{if(current()&&ticket===turn)push("assistant","장소 목록을 불러오지 못했어요. 다시 시도해 주세요.");}
    finally{clearTimeout(timeout);if(ticket===turn){pending=false;paint();}}
  };
  k("#discover-map").onclick=()=>{resetExplorer();H("explore");};
  Ue.querySelectorAll("[data-find]").forEach(button=>button.onclick=()=>H(button.dataset.find));
}

function loadEvents() {
  eventsDay = fe();
  eventsData =
    typeof analysisBridge()?.loadEvents === "function"
      ? { status: "loading", events: [] }
      : { status: "not_configured", events: [] };
  renderEvents();
  if (eventsData.status === "loading") analysisBridge().loadEvents(++eventsRequest);
}
window.danduriEventsResult = (id, raw) => {
  if (id !== eventsRequest) return;
  try {
    eventsData = JSON.parse(raw);
  } catch {
    eventsData = { status: "unavailable", events: [] };
  }
  renderEvents();
};
function eventsPage() {
  if (!eventsData || eventsDay !== fe()) loadEvents();
  else renderEvents();
}
function eventOptions(values, selected) {
  return values
    .map(
      ([value, label]) =>
        '<option value="' +
        O(value) +
        '"' +
        (selected === value ? " selected" : "") +
        ">" +
        h(label) +
        "</option>",
    )
    .join("");
}
function eventsInPeriod(events) {
  const today = fe();
  const day = new Date(today + "T00:00:00Z");
  const saturday = new Date(day);
  saturday.setUTCDate(day.getUTCDate() + (day.getUTCDay() === 0 ? -1 : 6 - day.getUTCDay()));
  const sunday = new Date(saturday);
  sunday.setUTCDate(saturday.getUTCDate() + 1);
  const last = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  const first = eventFilters.period === "weekend" ? saturday.toISOString().slice(0, 10) : today;
  const end =
    eventFilters.period === "weekend"
      ? sunday.toISOString().slice(0, 10)
      : eventFilters.period === "month"
        ? last
        : eventFilters.period === "today"
          ? today
          : "9999-12-31";
  return events.filter(
    (event) =>
      event.end >= today &&
      event.end >= first &&
      event.start <= end &&
      (eventFilters.period !== "running" || event.start <= today) &&
      (eventFilters.period !== "upcoming" || event.start > today) &&
      (!eventFilters.district || event.district === eventFilters.district) &&
      (!eventFilters.kind || event.kind === eventFilters.kind) &&
      (!eventFilters.free || event.free),
  );
}
function renderEvents() {
  if (n.tab !== "events" && n.tab !== "movies") return;
  const events = eventsData.events || [];
  const movies = Array.isArray(eventsData.movies) ? eventsData.movies : [];
  const boxOffice = eventsData.box_office;
  const recentMovies = Array.isArray(boxOffice?.movies) ? boxOffice.movies : [];
  const hasMovies = Boolean(movies.length || recentMovies.length);
  const source = '<p class="personal-empty">' + T(eventsSource, "출처 · 서울 열린데이터광장") + "</p>";
  if (n.tab === "movies" && !hasMovies) {
    const loading = eventsData.status === "loading";
    personalPage("영화", loading ? eventLoading("상영 정보를 불러오는 중이에요.") :
      '<p class="personal-empty" role="status">지금은 상영 정보를 불러올 수 없어요.</p>' +
      u("retryEvents", "다시 불러오기", "textlink") +
      (eventsData.reason === "beta_access_required" ? u("openCoupleLogin","로그인","textlink","lock") : ""));
    return;
  }
  if (n.tab === "movies") {
    const entries = recentMovies.length ? recentMovies : movies;
    const credit = entries.some((movie) => movie.image)
      ? '<aside class="movie-credit" aria-label="영화 데이터 출처"><img src="./tmdb-credit.svg" alt="TMDB" width="56">' +
        "<p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p></aside>"
      : "";
    const count = (value) => (Number.isSafeInteger(value) ? value.toLocaleString("ko-KR") + "명" : "");
    personalPage(
      recentMovies.length ? "일별 박스오피스" : "국내 상영작",
        (recentMovies.length
          ? '<p class="meta">' + h(boxOffice.day) + " 국내 극장 관객 집계 · 영화진흥위원회 KOBIS</p>"
          : "") +
        '<div class="event-cards">' +
        entries
          .map(
            (movie) =>
              '<button type="button" class="event-card" data-movie="' +
              O(movie.id) +
              '">' +
              (movie.image
                ? '<img class="event-card-image movie-card-image" src="' +
                  O(movie.image) +
                  '" alt="" loading="lazy" referrerpolicy="no-referrer">'
                : moviePosterPlaceholder().outerHTML) +
              '<span class="event-card-copy"><strong>' +
              h(movie.title) +
              "</strong>" +
              (movie.audience
                ? '<small class="meta">' +
                  h(
                    [movie.rank ? movie.rank + "위" : "", count(movie.audience) + " 관람"]
                      .filter(Boolean)
                      .join(" · "),
                  ) +
                  "</small>"
                : "") +
              "</span></button>",
          )
          .join("") +
        "</div>" +
        credit,
    );
    wireEventImages(Ue);
    Ue.querySelectorAll("[data-movie]").forEach(
      (button) =>
        (button.onclick = () => {
          const movie = entries.find((item) => String(item.id) === button.dataset.movie);
          const details = [
            ["개봉일", movie.release],
            ["장르", movie.genres],
            ["상영 시간", movie.runtime ? movie.runtime + "분" : ""],
            ["관람 등급", movie.classification],
            ["감독", movie.directors],
            ["일일 관객", count(movie.audience)],
            ["누적 관객", count(movie.total)],
            ["상영 횟수", movie.showings ? movie.showings.toLocaleString("ko-KR") + "회" : ""],
          ].filter(([, value]) => value);
          E(
            movie.title,
            (movie.image
              ? '<img class="event-poster" src="' +
                O(movie.image) +
                '" alt="' +
                O(movie.title) +
                ' 포스터" referrerpolicy="no-referrer">'
              : "") +
              (details.length
                ? '<dl class="event-details">' +
                  details
                    .map(([label, value]) => "<dt>" + h(label) + "</dt><dd>" + h(value) + "</dd>")
                    .join("") +
                  "</dl>"
                : "") +
              '<p class="meta">상영 시간과 예매는 극장에서 확인해 주세요.</p>' +
              '<button type="button" class="primary wide" id="movie-save">관심 영화 저장</button>' +
              '<button type="button" class="secondary wide" id="movie-plan">영화 데이트 일정 만들기</button>',
            "movie",
          );
          wireEventImages(F);
          k('#movie-save').onclick = () => saveDiscovery('movie',movie);
          k('#movie-plan').onclick = () => {
            if (!pairReady()) return coupleState?.signed ? openCouplePartner() : openCoupleLogin();
            editCouplePlan(null,{title:(movie.title+' 영화 데이트').slice(0,72),placeHint:'관람할 영화관을 검색해 골라 주세요.'});
          };
        }),
    );
    return;
  }
  if (eventsData.status !== "ok") {
    const loading = eventsData.status === "loading";
    if (loading) {
      personalPage("공연·행사", eventLoading("서울 행사 일정을 불러오는 중이에요."));
      return;
    }
    const message =
      eventsData.status === "not_configured"
        ? "서울 행사 목록을 앱에서 아직 볼 수 없어요."
        : "지금은 행사 일정을 불러올 수 없어요.";
    personalPage(
      "공연·행사",
      '<button type="button" class="home-search" data-act="search">' + S("search",22) + '<span><strong>서울 장소 찾아보기</strong><small>가게 이름이나 동네로 검색해 보세요</small></span></button>' +
      '<p class="personal-empty" role="status">' +
        message +
        "</p>" +
        u("retryEvents", "다시 불러오기", "textlink", "") +
        (eventsData.reason === "beta_access_required"
          ? u("openCoupleLogin", "로그인", "textlink", "lock")
          : "") +
        source,
    );
    return;
  }
  const districts = [...new Set(events.map((event) => event.district))].sort((a, b) =>
    a.localeCompare(b, "ko"),
  );
  const kinds = ["전시", "축제", "팝업", "공연·기타", "체험"].filter((kind) =>
    events.some((event) => event.kind === kind),
  );
  if (eventFilters.kind && !kinds.includes(eventFilters.kind)) eventFilters.kind = "";
  if (eventFilters.district && !districts.includes(eventFilters.district)) eventFilters.district = "";
  const freshness = eventsData.stale
    ? '<p class="meta" role="status">' +
      h(eventsData.as_of || "") +
      "에 확인한 행사예요. 방문 전 공식 안내를 확인해 주세요.</p>"
    : "";
  personalPage(
    "공연·행사",
      '<div class="events-filters"><label class="field">기간<select id="events-period">' +
      eventOptions(
        [
          ["all", "진행 중·예정"],
          ["running", "진행 중"],
          ["upcoming", "예정"],
          ["today", "오늘"],
          ["weekend", "이번 주말"],
          ["month", "이번 달"],
        ],
        eventFilters.period,
      ) +
      "</select></label>" +
      '<label class="field">지역<select id="events-district">' +
      eventOptions([["", "서울 전체"], ...districts.map((d) => [d, d])], eventFilters.district) +
      "</select></label>" +
      '<label class="field">종류<select id="events-kind">' +
      eventOptions([["", "모든 행사"], ...kinds.map((kind) => [kind, kind])], eventFilters.kind) +
      "</select></label>" +
      '<label class="event-free"><input type="checkbox" id="events-free" ' +
      (eventFilters.free ? "checked" : "") +
      "> 무료만</label></div>" +
      freshness +
      '<section id="event-list" aria-live="polite"></section>' +
      source,
  );
  let visible = 30;
  function showList() {
    const selected = orderEvents(eventsInPeriod(events));
    const today = fe();
    const list = k("#event-list");
    list.innerHTML = selected.length
      ? eventCards(selected.slice(0, visible), today)
      : '<p class="personal-empty">조건에 맞는 행사가 없어요.</p>';
    wireEventImages(list);
    if (selected.length > visible) {
      list.insertAdjacentHTML(
        "beforeend",
        '<button type="button" class="secondary wide" id="events-more">행사 더 보기</button>',
      );
      k("#events-more").onclick = () => {
        const first = visible;
        visible += 30;
        showList();
        list.querySelectorAll('[data-act="eventDetail"]')[first]?.focus({ preventScroll: true });
      };
    }
  }
  for (const field of ["period", "district", "kind", "free"]) {
    k("#events-" + field).addEventListener("change", ({ target }) => {
      eventFilters[field] = field === "free" ? target.checked : target.value;
      visible = 30;
      showList();
    });
  }
  showList();
}
async function openEvent(id) {
  const event = eventsData?.events?.find((item) => item.id === id);
  if (!event || event.end < fe()) return;
  const sheet = "event:" + id;
  const official = event.detail_url || event.url;
  E(
    event.title,
    (event.image
      ? '<img id="event-poster" class="event-poster" src="' +
        O(event.image) +
        '" alt="' +
        O(event.title) +
        ' 포스터" decoding="async" referrerpolicy="no-referrer">'
      : "") +
      '<dl class="event-details"><dt>기간</dt><dd>' +
      h(event.start + (event.start === event.end ? "" : " ~ " + event.end)) +
      "</dd>" +
      (event.hours ? "<dt>시간</dt><dd>" + h(event.hours) + "</dd>" : "") +
      "<dt>장소</dt><dd>" +
      h(event.venue + " · " + event.district) +
      "</dd><dt>요금</dt><dd>" +
      h(event.price) +
      "</dd></dl>" +
      '<div id="event-place" class="event-actions"><button type="button" id="event-plan" class="primary wide">일정에 추가</button>' +
      '<button type="button" id="event-save" class="secondary wide">관심 행사 저장</button><div id="event-nearby"></div></div>' +
      (event.summary ? "<p>" + h(event.summary) + "</p>" : "") +
      (event.booking_url ? T(event.booking_url, "예약 페이지 열기") : "") +
      (official && official !== event.booking_url ? T(official, "공식 행사 안내") : "") +
      (event.url && event.url !== official && !event.booking_url ? T(event.url, "주최 측 페이지") : "") +
      '<p class="personal-empty">' +
      T(eventsSource, "출처 · 서울 열린데이터광장") +
      "</p>",
    sheet,
  );
  wireEventImages(F);
  const target = k("#event-nearby");
  k('#event-save').onclick = () => saveDiscovery('event',event,place);
  let place;
  const eventArea = Object.keys(B).find(id => B[id].name === event.district);
  if (eventArea && Number.isFinite(event.lat) && Number.isFinite(event.lng)) {
    // The Seoul official feed is an independent, saveable source for its own venue.
    place = {id: 'pin-event-' + String(event.id).replace(/[^a-zA-Z0-9-]/g,'').slice(0,65),
      name: event.venue.slice(0,45), area: eventArea, group: 'culture', lat: event.lat, lng: event.lng,
      address: event.venue, sourceLabel: '서울 열린데이터광장', sourceUrl: event.detail_url || eventsSource, custom: true};
    ta(place);
    if (!f.pins.some(p => p.id === place.id)) {
      // Keep the source in memory; persistence happens only when a user saves/creates an itinerary.
      n.eventVenues ||= new Map(); n.eventVenues.set(place.id,place);
    }
  }
  k("#event-plan").onclick = () => {
    if (!coupleState?.signed) {
      openCoupleLogin();
      return;
    }
    if (coupleState.space?.people?.length !== 2) {
      openCouplePartner();
      return;
    }
    const today = fe();
    if (event.end < today) {
      N("종료된 행사예요.");
      return;
    }
    if (place) {
      pickPlanForPlace(place, event);
      return;
    }
    editCouplePlan(null, {
      title: event.title,
      date: event.start > today ? event.start : today,
      suggestedVenue: event.venue,
    });
  };
  if (Number.isFinite(event.lat) && Number.isFinite(event.lng)) {
    try {
      const directory = await ke();
      place = Mt(directory, event.venue, "", "", 12).find(
        (candidate) =>
          (ye(candidate.name) === ye(event.venue) || ye(he(candidate)) === ye(event.venue)) &&
          Q(candidate, event) <= 250,
      ) || place;
    } catch {
      /* The public event stays readable if the map directory is unavailable. */
    }
  }
  if (!target.isConnected || n.dialogKey !== sheet) return;
  if (place) {
    ta(place);
    target.innerHTML =
      u("nearbyCourse", "주변 데이트 코스 만들기", "secondary wide", "route", place.id) +
      (pairReady() && !placeInterests(place.id).mine
        ? u("sharePersonal", "함께 갈 곳에 담기", "textlink", "heart", place.id)
        : "");
  }
}
