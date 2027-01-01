// Public search uses a typed model offer or an independently validated app-only CTA.
const tavilyDistricts=Object.freeze("강남구 강동구 강북구 강서구 관악구 광진구 구로구 금천구 노원구 도봉구 동대문구 동작구 마포구 서대문구 서초구 성동구 성북구 송파구 양천구 영등포구 용산구 은평구 종로구 중구 중랑구".split(" "));
const tavilyCategories=Object.freeze({restaurant:"맛집",cafe:"카페",activity:"데이트 놀거리",exhibition:"전시",performance:"공연",event:"행사"});
const tavilyDisclosure="선택한 서울 지역, 장소 종류와 후기 관련 검색 방식만 Tavily에 보내요. Tavily는 검색어를 보관하거나 서비스 개선에 이용할 수 있으며, 다른 검색 서비스에 전달할 수도 있어요. 해외에서 처리될 수 있어요. 채팅, 우리 기록, 기기의 현재 위치·일정·개인정보는 보내지 않아요.";
const tavilyPreferences=Object.freeze({none:"일반 웹 출처",reviews:"방문자 후기 관련 출처"});
function tavilyPublicQuery(district,category,preference="none"){
  return tavilyDistricts.includes(district)&&Object.hasOwn(tavilyCategories,category)&&
    (preference==="none"||preference==="reviews")?
    "서울 "+district+" "+tavilyCategories[category]+(preference==="reviews"?" 방문자 후기 추천":""):"";
}
function tavilyPropose(proposal){
  return proposal==="offer_web_search";
}
// Keep only allowed public district/category enums. This is a display
// affordance, never an automatic search or a model argument. Raw text is
// discarded; ambiguous, negative, private and unrelated utterances clear it.
function tavilyPublicContext(text,prior=null,now=Date.now()){
  const affirmative=/^(?:(?:응응?|네|그래|좋아|알겠어)(?:[,.!]?\s*(?:보여\s*줘|찾아\s*줘|찾으면\s*보여\s*줘|검색해\s*줘))?|보여\s*줘|찾아\s*줘|찾으면\s*보여\s*줘|검색해\s*줘|어디(?:야|인지)?(?:\s*보여\s*줘)?)[.!?？]?$/;
  if(!text||typeof workersChatSafeInput!=="function"||!workersChatSafeInput(text)||discoverChoicePrivate(text)||discoverSensitiveConstraint(text)||
     /아니|싫|취소|그만|말고|제외|빼줘|다른|우리|내\s|회사|학교|친구|가족|주소|전화|일정|코스|기록|메모|비밀|예약|봤어|갔어|다녀왔|했었/.test(text))return null;
  if(prior&&Number.isFinite(prior.expires)&&prior.expires>now&&prior.expires<=now+120000&&affirmative.test(text)){
    const district=tavilyDistricts.includes(prior.district)?prior.district:"";
    const category=Object.hasOwn(tavilyCategories,prior.category)?prior.category:"";
    return {district,category,expires:prior.expires};
  }
  // A compact public place expression or a clear lookup request only.
  // Evaluative chat ("성수 카페가 예뻐") is not a search request.
  const regionToken="(?:강남구|강동구|강북구|강서구|관악구|광진구|구로구|금천구|노원구|도봉구|동대문구|동작구|마포구|서대문구|서초구|성동구|성북구|송파구|양천구|영등포구|용산구|은평구|종로구|중구|중랑구|(?:성수|서울숲|뚝섬|홍대|연남|안국|북촌|인사동|연신내|구산)(?:동|역)?)";
  const categoryToken="(?:맛집|식당|음식점|카페|커피|놀거리|체험|공방|전시회?|미술관|공연|연극|뮤지컬|행사|축제|팝업)";
  const compact=new RegExp("^"+regionToken+"(?:에서| 근처| 쪽|에)?\\s+"+categoryToken+"[.!?？]?$").test(text);
  const explicit=/(?:찾아\s*(?:줘|주세요|볼래|보고\s*싶어)|검색(?:해\s*(?:줘|주세요)|하고\s*싶어)|보여\s*(?:줘|주세요)|추천(?:해\s*(?:줘|주세요)|받고\s*싶어)|(?:가|보)고\s*싶(?:어|어요)|(?:볼|갈)\s*만한.{0,15}(?:있(?:어|어요|나|나요|을까)|어디)|있(?:나|나요|을까)|어디(?:야|예요|인가요|에\s*있어))\s*[.!?？]?$/;
  const question=/(?:있어|있어요)\s*[?？]$/.test(text);
  // An incomplete public request is a picker only. Never guess a location
  // from device position, profile or previous searches, or infer consent.
  const eventRequest=/^(?:(?:서울(?:에서)?|지금|요즘|현재|오늘|이번 주말|이번 주|근처에|이 지역에서|볼 ?만한|하는|열리는|진행 중인|갈 ?만한|재밌는)\s*){0,6}(전시회?|공연|뮤지컬|축제|행사)(?:가|를|는|좀)?\s*(?:뭐\s*)?(?:있(?:어|나요|나|을까|어요)|추천(?:해\s*줘)?|찾아\s*줘|알려\s*줘|보여\s*줘|보고\s*싶어)[?!？.]*$/;
  const partial=text.match(eventRequest);
  if(partial){
    const category=/전시/.test(partial[1])?"exhibition":/공연|뮤지컬/.test(partial[1])?"performance":"event";
    return {district:"",category,expires:now+120000};
  }
  const previousCategory=prior&&prior.expires>now&&prior.expires<=now+120000&&
    Object.hasOwn(tavilyCategories,prior.category)&&prior.category;
  const areaOnly=previousCategory&&new RegExp("^"+regionToken+"(?:에서|으로|로|쪽|에서 찾아줘)?[.!?？]?$").test(text);
  const regionalEvent=new RegExp("^"+regionToken+"(?:에서| 근처| 쪽|에)?\\s+(?:지금 |요즘 )?(?:즐길(?: 만한)? |진행 중인 |열리는 |볼 만한 )?(?:전시회?|행사|공연|축제)(?:를|가)?(?: 좀)?(?: 알려 ?줘| 추천해 ?줘| 뭐가 있(?:어|을까))?[.!?？]?$").test(text);
  if(!areaOnly&&!compact&&!explicit.test(text)&&!question&&!regionalEvent)return null;
  const districts=tavilyDistricts.filter(d=>new RegExp("(?:^|\\s)"+d+"(?=$|\\s|에서|근처|쪽|으로|에[\\s.!?])").test(text));
  const aliases={"성수":"성동구","서울숲":"성동구","뚝섬":"성동구","홍대":"마포구","연남":"마포구","안국":"종로구","북촌":"종로구","인사동":"종로구","연신내":"은평구","구산":"은평구"};
  for(const [alias,district] of Object.entries(aliases))
    if(new RegExp("(?:^|\\s)"+alias+"(?:동|역)?(?=$|\\s|에서|근처|쪽|으로|에[\\s.!?])").test(text))districts.push(district);
  if(areaOnly){
    const plain=text.replace(/(?:에서 찾아줘|에서|으로|로|쪽)?[.!?？]?$/,"");
    const district=aliases[plain.replace(/(?:동|역)$/,"")]||plain;
    if(tavilyDistricts.includes(district))districts.push(district);
  }
  const unique=[...new Set(districts)];
  const categories=Object.entries({restaurant:/맛집|식당|음식점/,cafe:/카페|커피/,activity:/놀거리|체험|공방/,exhibition:/전시|미술관/,performance:/공연|연극|뮤지컬/,event:/행사|축제|팝업/}).filter(([,pattern])=>pattern.test(text)).map(([category])=>category);
  if(areaOnly&&unique.length===1&&!categories.length)return {district:unique[0],category:previousCategory,expires:prior.expires};
  if(unique.length!==1||categories.length!==1)return null;
  return {district:unique[0],category:categories[0],expires:now+120000};
}
function tavilySafeSourceUrl(value){
  if(typeof value!=="string"||value.length>1000||!value.startsWith("https://")||/[\s\\\p{C}]/u.test(value))return "";
  try{
    const u=new URL(value),host=u.hostname;
    if(u.protocol!=="https:"||u.username||u.password||u.port||!/^([a-z0-9-]+\.)+[a-z]{2,63}$/.test(host))return "";
    if(["kakao.com","kakao.co.kr","daum.net","naver.com","naver.net","naver.me","kko.to","bit.ly","t.co","tinyurl.com"].some(domain=>host===domain||host.endsWith("."+domain))||
       /\.(?:local|localhost|internal|test|invalid|example|onion|lan|home)$/.test(host))return "";
    return value;
  }catch{return "";}
}
function tavilyValidateResult(body,mode,query){
  if(!body||typeof body!=="object"||body.query!==query)return null;
  if(mode==="preview")return typeof body.ticket==="string"&&/^\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(body.ticket)?{ticket:body.ticket}:null;
  if(!["ok","empty"].includes(body.status)||!Array.isArray(body.sources)||body.sources.length>3)return null;
  const sources=[];
  for(const row of body.sources){
    if(!row||typeof row.title!=="string"||!row.title.trim()||row.title.length>100||typeof row.snippet!=="string"||row.snippet.length>120||/[<>\p{C}]/u.test(row.title+row.snippet))return null;
    const url=tavilySafeSourceUrl(row.url);
    if(!url)return null;
    if(!sources.some(source=>source.url===url))sources.push({title:row.title,url,snippet:row.snippet});
  }
  if((body.status==="ok")!==Boolean(sources.length))return null;
  return {sources};
}
async function tavilyWebRequest({mode,district,category,preference="none",ticket,consent,signal,post=fetch}){
  const query=tavilyPublicQuery(district,category,preference);
  if(!query||consent!==true||!["preview","search"].includes(mode)||signal.aborted||
    mode==="search"&&!(typeof ticket==="string"&&/^\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(ticket)))return {status:"invalid"};
  const payload={mode,district,category,consent:true,consentVersion:1};
  if(preference==="reviews")payload.preference=preference;
  if(mode==="search")payload.ticket=ticket;
  try{
    const response=await post("/v1/tavily-search",{method:"POST",mode:"same-origin",credentials:"same-origin",redirect:"error",
       cache:"no-store",referrerPolicy:"strict-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal});
    if(signal.aborted)return {status:"cancelled"};
    if(!response.ok)return {status:response.status===404?"disabled":response.status===429?"quota":response.status===403||response.status===401?"scope":"unavailable"};
    const decoded=tavilyValidateResult(await response.json(),mode,query);
    if(signal.aborted)return {status:"cancelled"};
    return decoded?{status:"ok",...decoded}:{status:"unavailable"};
  }catch{return {status:signal.aborted?"cancelled":"unavailable"};}
}

// A web snippet is never a venue record. Only an explicit lookup in today's
// canonical Seoul event feed may establish a unique independent event match.
const tavilyEventFeedSource="https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do";
function tavilyEventCategory(category,kind){
  return category==="exhibition"?kind==="전시":category==="performance"?kind==="공연·기타":
    category==="event"?["전시","공연·기타","축제","체험","팝업"].includes(kind):false;
}
function tavilyEventDay(value){
  if(typeof value!=="string"||!/^20\d{2}-\d{2}-\d{2}$/.test(value))return false;
  const time=Date.parse(value+"T00:00:00Z");
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}
function tavilyEventTitle(value){
  return typeof value==="string"?value.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase():"";
}
function tavilyEventUrl(value){
  if(!tavilySafeSourceUrl(value))return "";
  // Strip only fragment; do not discard an event-identifying query or path.
  return value.split("#")[0];
}
function tavilyEventSpecificUrl(value){
  try{
    const url=new URL(value);
    // Generic organizer pages and ambiguous slugs aren't proof of identity.
    // An event/detail route with a nonempty ID parameter or numeric path is.
    return /(?:event|detail|exhibit|performance|program|show|culture|contents|view)/i.test(url.pathname) &&
      ([...url.searchParams].some(([k,v])=>/^(?:id|seq|no|eventId|event_id|eventSeq|code|idx|sn|num|cultcode)$/i.test(k)&&/^(?:\d{3,20}|[0-9a-f]{12,80}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(v))||
       /\/(?:\d{3,}|[0-9a-f]{12,})(?:\/|$)/i.test(url.pathname));
  }catch{return false;}
}
function tavilyOfficialFeedValid(feed,district,category,today){
  return tavilyEventDay(today)&&tavilyDistricts.includes(district)&&
    ["exhibition","performance","event"].includes(category)&&feed?.status==="ok"&&(feed.stale===undefined||feed.stale===false)&&
    feed.as_of===today&&feed.source===tavilyEventFeedSource&&Array.isArray(feed.events)&&feed.events.length<=500;
}
function tavilyOfficialEventRow(row,district,category,today){
  if(!row)return null;
  if(row.district!==district||!tavilyEventCategory(category,row.kind)||typeof row.id!=="string"||!/^[a-f0-9]{20}$/.test(row.id)||
    typeof row.title!=="string"||!row.title.trim()||row.title.length>240||
    typeof row.venue!=="string"||!row.venue.trim()||row.venue.length>240||
    !tavilyEventDay(row.start)||!tavilyEventDay(row.end)||row.end<today||row.end<row.start||
    Date.parse(row.start)-Date.parse(today)>90*86400000||
    !Number.isFinite(row.lat)||!Number.isFinite(row.lng)||row.lat<37.40||row.lat>37.72||row.lng<126.75||row.lng>127.20)return null;
  const detail_url=tavilyEventUrl(row.detail_url),official=tavilyEventUrl(row.url);
  if(!detail_url&&!official)return null;
  const boundedText=value=>typeof value==="string"?value.slice(0,240):"";
  // Return only the canonical, bounded public fields needed by the preview;
  // image/booking/snippet are not needed and no external resources auto-load.
  return Object.freeze({id:row.id,title:row.title,venue:row.venue,district:row.district,kind:row.kind,start:row.start,end:row.end,
    lat:row.lat,lng:row.lng,detail_url,url:official,price:boundedText(row.price)||"요금 확인 필요",hours:boundedText(row.hours)});

}
function tavilyMatchOfficialEvent(source,feed,district,category,today){
  if(!source||!tavilyOfficialFeedValid(feed,district,category,today))return null;
  const title=tavilyEventTitle(source.title),url=tavilyEventUrl(source.url);
  // A name/title, even an exact one, cannot prove that a different URL is
  // the same event. Only a unique event-specific exact official detail link.
  if(!title||!url||!tavilyEventSpecificUrl(url))return null;
  const matches=feed.events.filter(row=>row&&url===tavilyEventUrl(row.detail_url));
  return matches.length===1?tavilyOfficialEventRow(matches[0],district,category,today):null;
}
function tavilyIndependentOfficialEvents(feed,district,category,today,filter=null,center=null){
  if(!tavilyOfficialFeedValid(feed,district,category,today))return [];
  // Use the canonical feed ordering (upcoming date, end, title), never web
  // title/snippet or a guessed match. Ambiguous duplicate IDs are excluded.
  const idCount=new Map();
  for(const row of feed.events)if(row?.id)idCount.set(row.id,(idCount.get(row.id)||0)+1);
  const rows=feed.events.filter(row=>row&&idCount.get(row.id)===1)
    .map(row=>tavilyOfficialEventRow(row,district,category,today)).filter(row=>row&&(!filter||filter(row)));
  if(filter)rows.sort((a,b)=>Number(a.start>today)-Number(b.start>today)||
    (center?Q(a,center)-Q(b,center):0)||a.start.localeCompare(b.start));
  return rows.slice(0,3);

}
// Only the same-origin public feed is fetched. No search data goes in
// the request. A matching URL identifies a record, not an endorsement.
async function tavilyOfficialResults({sources,district,category,today,signal,post=fetch,filter=null,center=null}){
  if(signal.aborted||!tavilyEventDay(today)||!tavilyPublicQuery(district,category)||
     !["exhibition","performance","event"].includes(category)||!Array.isArray(sources)||sources.length>3)return null;
  try{
    const response=await post("/v1/events?seoul_only=true",{method:"GET",mode:"same-origin",credentials:"same-origin",redirect:"error",cache:"no-store",referrerPolicy:"strict-origin",signal});
    if(!response.ok||signal.aborted)return null;
    const feed=await response.json();
    if(signal.aborted||!tavilyOfficialFeedValid(feed,district,category,today))return null;
    const matched=[];
    for(const source of sources){
      const event=tavilyMatchOfficialEvent(source,feed,district,category,today);
      // A date or kind filter applies to matched rows too, before the cap.
      if(event&&(!filter||filter(event))&&!matched.some(row=>row.id===event.id)&&feed.events.filter(row=>row?.id===event.id).length===1)matched.push(event);
    }
    const candidates=tavilyIndependentOfficialEvents(feed,district,category,today,filter,center)
      .filter(row=>!matched.some(event=>event.id===row.id));
    return {matched,candidates:candidates.slice(0,3-matched.length)};
  }catch{return null;}
}

async function tavilyLookupOfficialEvent({source,district,category,today,signal,post=fetch,includeCandidates=false}){
  if(signal.aborted||!["exhibition","performance","event"].includes(category)||!tavilyPublicQuery(district,category)||
    !tavilyEventDay(today)||!tavilyEventUrl(source?.url))return null;
  const result=await tavilyOfficialResults({sources:[source],district,category,today,signal,post});
  if(!result)return null;
  const match=result.matched[0]||null;
  return includeCandidates?{match,candidates:match?[]:result.candidates}:match;
}
