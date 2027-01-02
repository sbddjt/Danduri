const eventsSource = "https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do";
let eventsData = null;
let eventsDay = "";
let eventsRequest = 0;
const eventFilters = { period: "all", district: "", kind: "", free: false };

// Discover is a local, explicit public-catalog conversation, not a live chatbot.
// No account data or raw request is sent to an AI/provider from this flow.
const discoverRainFeedback=/(?:^|\s)비(?:가)?\s*(?:와(?:요)?|왔어|오(?:고\s*있어|네|는\s*중|는\s*날|는\s*데)|올(?:라나|까|것 같아))(?=$|\s|[.!?,？])/;
const discoverCrowdPreference=/한적|사람\s*(?:이|들이)?\s*(?:많이\s*)?(?:없|적)|붐비지|조용/;
function discoverRecommendationIntent(query) {
  return discoverRainFeedback.test(query)||/(?:비\s*오는\s*날|비가\s*올|눈(?:이)?\s*오|추워|추운|실내\s*데이트|데이트\s*코스|뭐\s*(?:하지|할까)|추천|(?:에서|근처).*(?:먹고|구경|데이트|놀고|가고 싶)|\d+\s*만원\s*이내|\d+\s*시간.*데이트)/.test(query);
}
function discoverSafeQuery(text) {
  // Only short place-like keywords may enter the normal search provider/history.
  return text.length<=60&&text.split(/\s+/).length<=5&&/^[가-힣a-zA-Z0-9 .&()·'_-]+$/.test(text)&&
    !/예산|줄여|늘려|얼마|개인정보|전화번호|집 주소|우리 집|아파트|비밀번호|주민번호|주민등록|생년월일|인증번호|OTP|여권|운전면허|회사 주소|회사주소|@|https|바꿔|변경|추천|알려|말해|하고 싶|가고 싶|얼마|어디|어떻게|해주세요|해 줘|내일|오늘|시간|만원|할까|하지|싫어|좋아|데이트|개인|비밀|연락|여자친구|남자친구|친구|우리 둘|나는|우리는|내가|너가|이름은|살고|우리집|주소는|번호는|전화|계좌|사는 곳|내 이름/.test(text)&&
    (text.match(/\d/g)||[]).length<6&&!/\d{3}[- .]\d{2,}/.test(text);
}
// Extract only the object of an explicit inclusion request. An unresolved
// requirement vetoes a generic preview; it never becomes a search string.
function discoverRequiredSearch(text){
  const markers=[...text.matchAll(/껴\s*있|끼워|넣어|넣는|포함|필수|할\s*수\s*있는\s*곳|꼭\s*(?:가고|들르|하고)|(?:을|를)\s*하고\s*싶/g)];
  if(!markers.length)return null;
  if(markers.length===1&&/^[을를]/.test(markers[0][0])&&
     /(?:데이트|대화|이야기|얘기|사담|추천|공부|질문|계획)$/.test(text.slice(0,markers[0].index).trim()))return null;
  const unresolved={keyword:"",required:true};
  if(markers.length!==1||discoverChoicePrivate(text)||discoverSensitiveConstraint(text)||
     /(?:내\s|우리|회사|친구|가족|상대|번호|전화|학교|직장|주소|계좌|아파트|이름|비밀|예약|@|https?:|\d)/i.test(text))return unresolved;
  const left=text.slice(0,markers[0].index).trim().replace(/^(?:데이트\s*)?코스에\s*/,"")
    .replace(/^(?:[가-힣]{2,8}에서|[가-힣]{2,8}쪽에서)\s+/,"");
  const words=left.split(/\s+/);
  if(words.length>2||words.length===2&&!discoverAreaResponse(words[0])&&!/^(?:꼭|반드시)$/.test(words[0]))return unresolved;
  const term=words.at(-1).replace(/[을를]$/,"");
  if(!/^[가-힣A-Za-z]{2,14}$/.test(term)||!discoverSafeQuery(term)||
     /^(?:거기|그곳|여기|저기|그거|어딘가|뭔가|아무거나|무언가|좋은곳|다른곳|장소|활동|일정|코스|장소들|어떤|하나|둘|먼저|꼭|다른|새로운)$/.test(term)||
     /(?:하고|이랑|이나|랑|또는|그리고)$/.test(term))return unresolved;
  return {keyword:term,required:true};
}
function discoverOrdinaryPlace(text) {
  if(!discoverSafeQuery(text))return false;
  return /카페|커피|식당|맛집|레스토랑|역점|본점|지점|백화점|공원|미술관|박물관|쇼핑몰|극장|영화관|시장|매장|(?:역|동|구)$/.test(text)||
    $().some(p=>be(p.id)&&(p.name===text||he(p)===text));
}
// Make app operations opt-in by intent, not the absence of a conversational
// keyword. Unknown bare words and ordinary questions belong to the model.
function discoverExplicitSearch(query){
  const requested=query.match(/^(?:장소\s*)?검색\s*[:：]?\s+(.+)$/)||query.match(/^(.+?)\s+(?:검색|찾아)(?:해?\s*줘|해주세요|주세요)?[.!?]?$/);
  if(requested&&discoverSafeQuery(requested[1]))return requested[1];
  if(!discoverSafeQuery(query))return "";
  // A known exact public name or a specific multi-word shop branch is a
  // deliberate venue lookup, not a guess based on word count alone.
  return $().some(p=>be(p.id)&&(p.name===query||he(p)===query))||/^[가-힣a-zA-Z0-9 .&()·'_-]+\s+[가-힣0-9]*(?:역점|본점|지점)$/.test(query)?query:"";
}
function discoverExplicitCourseRequest(query){
  if(discoverNeutralTalk(query)||discoverTemporalConversation(query))return false;
  return /코스/.test(query)&&/추천|짜\s*(?:줘|주세요|고\s*싶)|만들\s*(?:어\s*줘|고\s*싶)|찾아|골라/.test(query)||
    /데이트(?:를|가|\s*장소)?\s*(?:추천|하고\s*싶)/.test(query)||
    Boolean(/(?:맛집|카페|식당|전시|체험|산책)/.test(query)&&/추천|찾아\s*줘/.test(query)&&discoverCourseArea(query))||
    /취향\s*(?:없이|대로|참고|반영).*추천/.test(query);
}
function discoverAreaResponse(query){
  const text=query.trim().replace(/[.!?？]+$/,"").replace(/(?:에|으?로|쪽으로)?\s*(?:가고\s*싶(?:어|어요|다)|갈래(?:요)?|가볼래(?:요)?|가자|갈까|해줘)$/,"").trim();
  const area=text.replace(/(?:역|동)$/,"");
  const aliases=["성수","서울숲","뚝섬","홍대","홍대입구","연남","서교","홍익","안국","북촌","삼청","인사동","연신내","구산","역촌","불광"];
  if(aliases.includes(text)||aliases.includes(area)||Object.values(B).some(d=>d.name===text||d.name.replace(/구$/,"")===text))return discoverCourseArea(text)||discoverCourseArea(area)||(/^(?:구산|역촌|불광)$/.test(area)?"eunpyeong":"");
  return "";
}
function discoverExplicitConstraint(query,waiting,hasPlan){
  if(!waiting&&!hasPlan||!discoverStructuredEdit(query))return false;
  const directive=/바꿔|변경|옮겨|줄여|늘려|빼|제외|포함|추가|넣어|담아|위주로|(?:으?로|쪽으로)\s*(?:해|가자)|출발|(?:이내|곳만)\s*(?:해|추천)|\d+\s*(?:곳|시간|분|원)\s*(?:만\s*)?(?:해\s*줘|해주세요|추천)/.test(query);
  const named=/코스|일정|데이트|예산|출발(?:\s*시간)?|전체\s*시간|^시간(?:을|은|는)?\s*(?:줄여|늘려)/.test(query);
  const category=Object.values(discoverGroupPatterns).some(pattern=>pattern.test(query))||/^실내|^야외/.test(query);
  const number=/^(?:(?:오전|오후)\s*)?[\d,]+\s*(?:원|만원|천원|시간|분|곳|시)/.test(query)||/^[한두세네]\s*(?:시간|곳)/.test(query);
  const date=/^(?:오늘|내일|모레|[월화수목금토일]요일|주말|\d{4}-\d{2}-\d{2}|\d+월\s*\d+일)(?:(?:이나|또는)\s*[월화수목금토일]요일)?(?:으?로|은|는|을|를)?\s*(?:바꿔|변경해|옮겨|해)\s*(?:줘|주세요)?[.!?]?$/.test(query);
  const area=Boolean(discoverAreaResponse(query.replace(/(?:으?로|쪽으로)?\s*(?:바꿔|변경해|옮겨)\s*(?:줘|주세요)?[.!?]?$/,"")));
  if(directive&&(named||category||number||date||area)||discoverWalkingPermission.test(query)||category&&/가고\s*싶|가보고\s*싶/.test(query))return true;
  const text=query.trim().replace(/[.!?？]+$/,"");
  if(/^(?:오전|오후)?\s*[\d,]+\s*(?:원|만원|천원|시간|분|곳|시)(?:에서|이나|또는)\s*(?:(?:오전|오후)\s*)?[\d,]+\s*(?:원|만원|천원|시간|분|곳|시)(?:으로|로)$/.test(text))return true;
  return /^(?:오늘|내일|모레|[월화수목금토일]요일|주말|\d{4}-\d{2}-\d{2}|\d+월\s*\d+일|[\d,]+\s*(?:원|만원|천원|시간|분|곳)|[한두세네]\s*(?:시간|곳)|(?:오전|오후)\s*\d{1,2}시(?:\s*\d{1,2}분)?)(?:\s*(?:이내|정도|으로|로))?$/.test(text);
}
function discoverDistrictMatches(text){
  const exactDistrict=text.trim().replace(/[.!?？]+$/,"").replace(/(?:에|으?로|쪽으로)?\s*(?:가고\s*싶(?:어|어요|다)|갈래(?:요)?|가볼래(?:요)?)$/,"").replace(/(?:으?로|쪽으로)\s*(?:가자|갈까|해줘|해|옮겨)$/,"").trim();
  return Object.keys(B).filter(id=>{
    const name=B[id].name,alias=name.replace(/구$/,"");
    return text.includes(name)||alias.length>=2&&(exactDistrict===alias||discoverRecommendationIntent(text)&&new RegExp("(?:^|\\s)"+alias+"(?=$|\\s|에서|으로|로)").test(text));
  });
}
function discoverCourseArea(text) {
  return rt(text)||discoverDistrictMatches(text)[0]||
    (/연신내|구산역|역촌동|불광역/.test(text)?"eunpyeong":"");
}
// A short typo is only a clarification while a region is explicitly awaited.
// Never substitute a guessed place or send that guess to external search.
function discoverAreaSuggestion(text){
  const value=text.trim();if(!/^[가-힣]{2,4}$/.test(value)||discoverCourseArea(value))return "";
  const letters=value.normalize("NFD"),aliases=["홍대","연남","성수","안국","연신내","구산역","역촌동","불광역","서울숲","뚝섬",...Object.values(B).map(d=>d.name.replace(/구$/,""))];
  const matches=aliases.filter(name=>name.length===value.length&&name.normalize("NFD").length===letters.length&&[...letters].filter((char,i)=>char!==name.normalize("NFD")[i]).length===1);
  return matches.length===1?matches[0]:"";
}
function discoverPublicCandidates(area) {
  const center=G[area]?.center;
  if(!center)return [];
  const point={lng:center[0],lat:center[1]};
  return $().filter(p=>be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p)&&Dt(p,area))
    .sort((a,b)=>Q(a,point)-Q(b,point)).slice(0,180);
}
// Only the validated, structured conversation state is carried between turns.
// Prior raw user messages are never reparsed to reconstruct constraints.
const discoverGroupWords={food:"맛집",cafe:"카페",walk:"산책",culture:"전시",shop:"소품숍",experience:"체험",popup:"팝업"};
const discoverGroupPatterns={food:/식당|맛집|밥집|음식점|식사/,cafe:/카페|커피|디저트/,
  walk:/산책|공원|야외/,culture:/전시|미술관|박물관/,shop:/소품샵|소품숍|편집샵|편집숍|쇼핑|책방/,experience:/체험|공방|놀거리/,popup:/팝업/};
// Negative evidence only. Never derive a destination, search term or action
// from a qualifier that the broad local group cannot represent.
function discoverBroadMismatch(query,priorGroup){
  if(/코스/.test(query)||discoverRequiredSearch(query)||answerEventTalk(query))return false;
  const request=query.match(/^(.+?)\s*(?:가(?:\s*보)?고\s*싶|갈래|갈까|가자|가\s*볼|가\s*봐|가야|가면|하러|하(?:고\s*싶|자)|해\s*보|해\s*볼|듣고\s*싶|추천|알려|보여|찾아|검색|어때|어디|있어|바꿔|싫|가지\s*마|가지\s*말|안\s*가|안\s*갈|말고|빼줘|제외)/);
  if(!request)return false;
  const subject=request[1].trim().replace(/\s*(?:먼저|좀|한번|한 번)$/,"").trim()
    .replace(/(?:에서|으로|에|로|을|를|는|은|도|이|가)$/,"").trim();
  const compact=subject.replace(/\s/g,"");
  const group=Object.values(discoverGroupPatterns).map(pattern=>compact.match(pattern)).find(Boolean);
  // An unsupported activity must not inherit the last group. Keep ordinary
  // follow-ups and a change of area distinct from a new activity.
  if(!group)return Boolean(priorGroup&&!discoverAreaResponse(subject)&&!/리뷰|후기/.test(subject)&&
    !/^(?:응응?|그래|네|좋아|그럼|다시|다른곳|다른후보|거기|여기|그거|데이트|실내데이트)$/.test(compact)&&
    /갈래|갈까|가자|가\s*보|가고\s*싶|하고\s*싶|해\s*볼|해\s*보|듣고\s*싶|추천|보여|알려/.test(query));
  if(/싫|가지\s*마|가지\s*말|안\s*가|안\s*갈|말고|제외|빼줘/.test(query))return true;
  const prefix=compact.slice(0,group.index).replace(/^(?:그럼|그러면|음+|아니|일단)/,"")
    .replace(/(?:근처|주변|쪽|먼저)$/,"").replace(/(?:에서|에)$/,"");
  if(!prefix||discoverAreaResponse(prefix)||answerRegion(prefix)||/^(?:한옥|조용한|좋은|다른|어떤|일반|새로운|후기가?많은|리뷰가?많은)$/.test(prefix))return false;
  // Preserve the existing named restaurant flow and exact public venue names.
  const named=subject.match(/^(?:앱에\s*)?([가-힣A-Za-z]{2,16})\s+(식당|음식점|카페)$/);
  if(named&&(named[2]!=="카페"||$().some(p=>be(p.id)&&(p.name===named[1]||he(p)===named[1]))))return false;
  return true;
}
const discoverWalkingPermission=/(?:좀\s*)?걸어도\s*(?:돼|괜찮|좋아)|(?:산책|야외)(?:도|는)?\s*(?:괜찮|가능)/;
function discoverStructuredEdit(text) {
  return Boolean(discoverRainFeedback.test(text)||discoverWalkingPermission.test(text)||/바꿔|변경|(?:으?로|쪽으로)\s*(?:해|가자|갈까|옮겨|가고)/.test(text)&&discoverCourseArea(text)||
    /[월화수목금토일]요일|\d{4}-\d{2}-\d{2}|\d+월\s*\d+일|주말|이번\s*주|다음\s*주|오늘|내일|모레|\d+\s*곳|[한두세네]\s*곳|예산|만원|천원|\d+\s*원|전체 시간|\d+\s*시간|[한두세네]\s*시간|\d+\s*분|오전|오후|출발|늦춰|앞당겨|\d{1,2}:\d{2}|실내|야외|빼줘|제외|빼고|없이/.test(text)||
    Object.values(discoverGroupPatterns).some(pattern=>pattern.test(text))&&/포함|넣어|추가|위주|말고|가고\s*싶/.test(text));
}
function discoverCourseOptions(text,previous=null) {
  const areas=[...new Set([[/성수|서울숲|뚝섬/,"seongsu"],[/홍대|연남|서교|홍익/,"hongdae"],[/안국|북촌|삼청|인사동/,"anguk"],
    [/연신내|구산역|역촌동|불광역/,"eunpyeong"],...discoverDistrictMatches(text).map(id=>[/.*/,id])]
    .filter(([pattern])=>pattern.test(text)).map(([,id])=>id))];
  const conflictingArea=new Set(areas.map(id=>G[id]?.district||id)).size>1;
  const area=discoverCourseArea(text)||previous?.area||"";
  const today=Date.parse(seoulDay()+"T00:00:00Z"), base=new Date(today);
  const dates=[...text.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)], weekdays=[...text.matchAll(/([월화수목금토일])요일/g)],
    monthDays=[...text.matchAll(/(\d{1,2})월\s*(\d{1,2})일/g)];
  const explicit=dates[0],weekday=weekdays[0],monthDay=monthDays[0],relative=/오늘|내일|모레/.test(text);
  const weekMode=/다음\s*주/.test(text)?"next":/이번\s*주/.test(text)?"this":previous?.missingDate?previous.weekMode||"":/주말/.test(text)&&previous?.date?"accepted":"";
  const hasDate=Boolean(explicit||weekday||monthDay||relative||/주말|이번\s*주|다음\s*주/.test(text));
  let missingDate=Boolean(/주말|이번\s*주|다음\s*주/.test(text)&&!weekday&&!explicit&&!monthDay&&!relative||
    previous?.missingDate&&!hasDate);
  const conflictingDate=dates.length+weekdays.length+monthDays.length+new Set(text.match(/오늘|내일|모레/g)||[]).size>1;
  let date=explicit?.[1]||"";
  if(!date&&monthDay){
    const year=base.getUTCFullYear(),mm=String(Number(monthDay[1])).padStart(2,"0"),dd=String(Number(monthDay[2])).padStart(2,"0");
    date=year+"-"+mm+"-"+dd;
    if(date<seoulDay())date=(year+1)+date.slice(4);
  }
  if(!date&&weekday){
    const day="일월화수목금토".indexOf(weekday[1]),now=base.getUTCDay();
    // With an accepted date, a bare weekday means that itinerary's week.
    // Explicit '다음 주'/'이번 주' and missing-week clarification use Seoul today.
    const anchor=previous?.date&&((!previous.missingDate&&!weekMode)||weekMode==="accepted")?new Date(previous.date+"T00:00:00Z"):base;
    const anchorDow=anchor.getUTCDay();
    const offset=weekMode==="next"?7-(now+6)%7+(day+6)%7:
      weekMode==="this"?(day+6)%7-(now+6)%7:
      previous?.date&&(!previous.missingDate||weekMode==="accepted")?(day+6)%7-(anchorDow+6)%7:(day-now+7)%7;
    date=new Date(anchor.getTime()+offset*86400000).toISOString().slice(0,10);
  }else if(!date&&relative)date=new Date(today+(/모레/.test(text)?172800000:/내일/.test(text)?86400000:0)).toISOString().slice(0,10);
  if(!date)date=previous?.date||seoulDay();
  // Distinguish a total stop count from a count attached to a category;
  // a word ending in 한 (e.g. 한적한 곳) is not a count token.
  const groupCounts={...(previous?.groupCounts||{})},totalCounts=[],requestedCounts={},categorySpans=[];
  const quantity=value=>Number(({한:1,두:2,세:3,네:4})[value]||value);
  for(const [group,pattern] of Object.entries(discoverGroupPatterns)){
    const counts=new RegExp("(?:"+pattern.source+")\\s*(\\d+|한|두|세|네)\\s*곳","g");
    for(const match of text.matchAll(counts)){
      const amount=quantity(match[1]);categorySpans.push([match.index,match.index+match[0].length]);
      (requestedCounts[group]??=[]).push(amount);groupCounts[group]=amount;
    }
  }
  for(const match of text.matchAll(/(?:^|[\s,·])(\d+|한|두|세|네)\s*곳/g)){
    const end=match.index+match[0].length;
    if(!categorySpans.some(([start,stop])=>end>start&&end<=stop))totalCounts.push(quantity(match[1]));
  }
  const countMatch=totalCounts.length>0,requestedTotal=Object.values(groupCounts).reduce((n,value)=>n+value,0);
  const count=countMatch?totalCounts[0]:previous?.countStrict?previous.count:Math.max(previous?.count??3,requestedTotal);
  const clock=text.match(/(오전|오후)?\s*(\d{1,2}):(\d{2})/)||text.match(/(오전|오후)\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/);
  const hour=clock?Number(clock[2]):null,minute=clock?Number(clock[3]||0):null;
  const validClock=clock&&hour<24&&minute<60&&(!clock[1]||hour>=1&&hour<=12);
  const clearStart=/출발\s*시간\s*(?:미정|없애|지워)/.test(text);
  const start=validClock?(String(clock[1]==="오후"?hour%12+12:clock[1]==="오전"?hour%12:hour).padStart(2,"0")+":"+String(minute).padStart(2,"0")):clearStart?"":previous?.start||"";
  const limitText=clock?text.replace(clock[0],""):text, limits=wa(limitText);
  const conflictingQuantity=[/\d+(?:\.\d+)?\s*(?:만|천)\s*원?|[\d,]+\s*원/g,/(?:\d+(?:\.\d+)?|[한두세네])\s*시간(?:\s*\d+\s*분)?|\d+\s*분/g].some(pattern=>[...limitText.matchAll(pattern)].length>1)||
    [...text.matchAll(/(?:오전|오후)?\s*\d{1,2}:\d{2}|(?:오전|오후)\s*\d{1,2}시(?:\s*\d{1,2}분)?/g)].length>1||totalCounts.length>1||Object.values(requestedCounts).some(a=>a.length>1||a.some(n=>n<1||n>4));
  const clearCost=/예산\s*(?:제한\s*)?(?:없이|없애|미정)/.test(text),clearTime=/전체\s*시간\s*(?:제한\s*)?(?:없이|없애|미정)/.test(text);
  const cost=clearCost?null:limits.cost??previous?.cost??null,time=clearTime?null:limits.time??previous?.time??null;
  const groups=new Set(previous?.groups||[]),excluded=new Set(previous?.explicitExcluded||((!previous?.indoors&&previous?.excluded)||[]));
  const explicitOutdoor=/(?:산책|야외)(?:도|는)?\s*(?:괜찮|가능)|야외\s*(?:위주|도|포함)|산책(?:도|을)\s*(?:포함|추가)/.test(text);
  const clearIndoor=explicitOutdoor||/실내\s*(?:조건\s*)?(?:은|는|을|를)?\s*(?:빼|제외|없애|상관없)/.test(text);
  const indoorSet=!clearIndoor&&(discoverRainFeedback.test(text)||/실내|비 오는|비가|우천|추운|추워|눈(?:이)?\s*오/.test(text)),outdoorSet=/야외\s*(?:위주|도|포함)|산책(?:도|을)\s*(?:포함|추가)/.test(text);
  let indoors=indoorSet?true:outdoorSet||clearIndoor?false:Boolean(previous?.indoors);
  for(const [group,pattern] of Object.entries(discoverGroupPatterns)){
    const match=pattern.exec(text);if(!match)continue;
    const suffix=text.slice(match.index+match[0].length);
    if(/^\s*(?:은|는|을|를|만)?\s*(?:빼|제외|없이|말고|싫어)/.test(suffix)){
      excluded.add(group);groups.delete(group);delete groupCounts[group];
    }else if(!(group==="walk"&&(discoverWalkingPermission.test(text)&&!/(?:산책|야외)\s*(?:도|을|를)?\s*(?:포함|추가|위주)/.test(text)||/산책은 빼|산책을 빼/.test(text)))){
      excluded.delete(group);groups.add(group);
    }
  }
  if(explicitOutdoor)excluded.delete("walk");
  const explicitExcluded=[...excluded];
  if(indoors){excluded.add("walk");groups.delete("walk");}
  const normalized=[indoors?"실내":"",...[...groups].map(g=>discoverGroupWords[g])].filter(Boolean).join(" ");
  const conflictingPreference=indoorSet&&outdoorSet;
  return {area,date,start,count,missingDate,weekMode,time,cost,text:normalized,indoors,groups:[...groups],excluded:[...excluded],explicitExcluded,groupCounts,
    invalidClock:Boolean(clock&&!validClock),conflictingArea,conflictingDate,conflictingPreference,conflictingQuantity,
    ambiguousDate:Boolean(/주말|이번\s*주|다음\s*주/.test(text)&&!weekday&&!explicit&&!monthDay&&!relative),
    countStrict:Boolean(countMatch)||Boolean(previous?.countStrict),explicitCount:Boolean(countMatch),explicitClock:Boolean(clock||clearStart),explicitTime:limits.time!=null||clearTime,
    explicitCost:limits.cost!=null||clearCost,providerAllowed:previous?.providerAllowed!==false&&!discoverChoicePrivate(text)};
}
function discoverAcceptedOptions(parsed) {
  // Explicitly retain only structured, validated fields, not transient parser
  // flags or raw messages from earlier turns.
  const {area,date,start,count,countStrict,time,cost,text,indoors,groups,excluded,explicitExcluded,groupCounts,providerAllowed}=parsed;
  return {area,date,start,count,countStrict,time,cost,text,indoors,groups:[...groups],excluded:[...excluded],explicitExcluded:[...explicitExcluded],groupCounts:{...(groupCounts||{})},providerAllowed};
}
function discoverCourseEstimates(options,list) {
  const stats=list.map(p=>Et(p,options.date));
  return {minutes:stats.reduce((n,p)=>n+p.minutes,0)+Math.ceil(Ke(list)*1.25/65),
    cost:stats.some(p=>p.cost==null)?null:stats.reduce((n,p)=>n+p.cost,0)};
}
function discoverCourseAllowed(options,list) {
  if(list.length<2||new Set(list.map(p=>p.id)).size!==list.length||Le(list).length!==list.length||list.length>options.count||(options.countStrict&&list.length!==options.count)||
      (options.area&&list.some(p=>!Dt(p,options.area)))||
      (options.groups||[]).some(g=>!list.some(p=>p.group===g))||Object.entries(options.groupCounts||{}).some(([g,n])=>list.filter(p=>p.group===g).length!==n)||
      list.some(p=>(options.excluded||[]).includes(p.group)))return false;
  if(list.some(p=>p.closedWeekdays?.includes(new Date(options.date+"T12:00:00+09:00").getUTCDay())||
      ((options.indoors||/실내|비 오는|비가|우천|추운/.test(options.text))&&p.group==="walk")))return false;
  const estimate=discoverCourseEstimates(options,list);
  if(options.time!=null&&estimate.minutes>options.time)return false;
  if(options.cost!=null&&(estimate.cost==null||estimate.cost>options.cost))return false;
  return list.every((p,i)=>!i||Q(list[i-1],p)<=2400);
}
// Quantified categories are hard constraints, not merely rank preferences.
// Search the existing local candidate cap, keeping a small beam per group
// combination so a dense cafe cluster cannot crowd out a required restaurant.
function discoverQuantifiedCourse(options,candidates) {
  const exact=options.groupCounts||{},required=new Map((options.groups||[]).map(g=>[g,1]));
  for(const [group,n] of Object.entries(exact))required.set(group,n);
  const empty={list:[],reason:"",unmatched:[]};
  if([...required.values()].reduce((a,b)=>a+b,0)>options.count)return empty;
  const weekday=new Date(options.date+"T12:00:00+09:00").getUTCDay();
  const eligible=Le(candidates.filter(p=>Dt(p,options.area)&&!(options.excluded||[]).includes(p.group)&&!p.closedWeekdays?.includes(weekday)))
    .map(p=>({p,...Et(p,options.date)})).filter(row=>options.cost==null||row.cost!=null&&row.cost<=options.cost);
  let states=[{list:[],counts:{},metres:0,minutes:0,cost:0}],best=null,bestScore=-Infinity;
  for(let size=1;size<=options.count&&states.length;size++){
    const buckets=new Map();
    for(const state of states)for(const row of eligible){
      const {p}=row,g=p.group,amount=(state.counts[g]||0)+1;
      if(exact[g]!=null&&amount>exact[g]||state.list.some(q=>q.id===p.id||Ls(q,p)))continue;
      const leg=state.list.length?Q(state.list.at(-1),p):0,metres=state.metres+leg,minutes=state.minutes+row.minutes,cost=state.cost+(row.cost||0);
      if(leg>2400||options.time!=null&&minutes+Math.ceil(metres*1.25/65)>options.time||options.cost!=null&&cost>options.cost)continue;
      const counts={...state.counts,[g]:amount};
      const missing=[...required].reduce((n,[key,target])=>n+Math.max(0,target-(counts[key]||0)),0);
      if(missing>options.count-size)continue;
      const list=[...state.list,p],key=Object.keys(counts).sort().map(k=>k+":"+counts[k]).join("|");
      const score=size*10000+Object.keys(counts).length*300-metres;
      if(!missing&&score>bestScore&&discoverCourseAllowed(options,list)){best={list,reason:"요청한 장소 수와 종류 · 가까운 직선 동선",unmatched:[]};bestScore=score;}
      if(size===options.count)continue;
      const bucket=buckets.get(key)||[];
      // Keep both compact routes and low estimated-cost choices within each
      // composition, preserving local date/time/budget constraints throughout.
      const rank=metres+(options.cost!=null?cost/100:0)+(options.time!=null?minutes:0);
      bucket.push({list,counts,metres,minutes,cost,rank});bucket.sort((a,b)=>a.rank-b.rank);
      if(bucket.length>12)bucket.pop();buckets.set(key,bucket);
    }
    states=[...buckets.values()].flat();
  }
  return best||empty;
}
function discoverRankedCourse(options,candidates) {
  if(Object.keys(options.groupCounts||{}).length)return discoverQuantifiedCourse(options,candidates);
  const allowed=candidates.filter(p=>!(options.excluded||[]).includes(p.group));
  // The existing bounded ranker tries only 14 starting places. A dense
  // restaurant block otherwise floods that prefix and hides affordable
  // café/shop combinations. Interleave nearest groups without expanding
  // the same local catalog or relaxing any hard constraint.
  const rank=rows=>{
    const buckets=new Map();
    rows.forEach(p=>{if(!buckets.has(p.group))buckets.set(p.group,[]);buckets.get(p.group).push(p);});
    const balanced=[];
    for(let i=0;balanced.length<rows.length;i++)for(const bucket of buckets.values())if(bucket[i])balanced.push(bucket[i]);
    return Sa(balanced,options.area,"",[],options.text,options.count,{date:options.date,time:options.time,cost:options.cost});
  };
  const result=rank(allowed);
  if(discoverCourseAllowed(options,result.list)&&!result.unmatched?.length)return result;
  // When a strict count and budget make the nearest neighbor prefix
  // impossible, one bounded cheaper-pool search is worthwhile. Keep
  // explicit requested groups even if costly; validate the full route again.
  if(options.countStrict&&options.cost!=null&&options.count>=2){
    const affordable=allowed.filter(p=>{
      const cost=Et(p,options.date).cost;
      return cost!=null&&(cost<=options.cost/Math.max(1,options.count-1)||(options.groups||[]).includes(p.group));
    });
    if(affordable.length>=options.count&&affordable.length<allowed.length){
      const alternate=rank(affordable);
      if(discoverCourseAllowed(options,alternate.list)&&!alternate.unmatched?.length)return alternate;
    }
  }
  return result;
}
// The provider receives only canonical place-ID alternatives and one
// coarse allowlisted category. Constraints and free text stay on device.
function discoverChoiceIntent(text) {
  if(/실내|비 오는|비가|우천|추운|추워|눈(?:이)?\s*오/.test(text))return "indoors";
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
// Match the exact coarse features the backend sends to the model; do not
// spend a model call choosing between indistinguishable options.
const discoverProviderFeature=rows=>JSON.stringify([rows.map(p=>p.group),Math.floor(discoverProviderMetres(rows)/500)]);
function discoverCourseAlternatives(options,list,candidates,accept=()=>true,slots=list.map((_,i)=>i)) {
  const set=new Set(candidates);
  const publicCourse=rows=>rows.every(p=>set.has(p))&&discoverProviderCourse(rows)&&discoverCourseAllowed(options,rows)&&Ke(rows)<=5000&&accept(rows);
  if(!publicCourse(list))return [];
  const alternatives=[list],keys=new Set([discoverProviderKey(list)]),features=new Set([discoverProviderFeature(list)]);
  // A replacement can vary categories only when every validated local hard
  // constraint still holds. Prefer nearby, feature-distinct alternatives.
  for(const slot of slots){
    if(alternatives.length>=3)break;
    const replacements=candidates.filter(p=>!list.some(old=>old.id===p.id))
      .map(p=>list.map((old,i)=>i===slot?p:old)).filter(publicCourse).sort((a,b)=>Ke(a)-Ke(b));
    for(const candidate of replacements){
      const key=discoverProviderKey(candidate),feature=discoverProviderFeature(candidate);
      if(keys.has(key)||features.has(feature))continue;
      keys.add(key);features.add(feature);alternatives.push(candidate);
      if(alternatives.length>=3)break;
    }
  }
  return alternatives.length>=2?alternatives:[];
}
function discoverChoiceReason(reason,rows,options,intent) {
  if(reason==="short_route"&&options.every(course=>Math.floor(discoverProviderMetres(rows)/500)<=Math.floor(discoverProviderMetres(course)/500)))return "후보 중 직선 동선이 가까운 코스";
  if(reason==="varied_stops"&&new Set(rows.map(p=>p.group)).size>=2)return "서로 다른 종류의 장소가 있는 코스";
  if(reason==="requested_category"&&!["none","indoors"].includes(intent)&&rows.some(p=>p.group===intent))return "요청한 장소 종류를 담은 코스";
  if(reason==="avoids_walk"&&intent==="indoors"&&rows.every(p=>p.group!=="walk"))return "산책 장소를 제외한 코스";
  return "";
}
// Independent conservative check on optional Worker-only one-sentence advice.
// No venue names or factual claims; words referring to categories must match
// the verified option. Gemini and older clients retain the exact enum schema.
function discoverSafeCourseCommentary(text,rows){
  if(typeof text!=="string"||text.length<8||text.length>60||!(/^[가-힣]+(?: [가-힣]+)*[.?]$/.test(text))||!/(?:보세요|어때요|좋겠어요|좋을까요|괜찮겠어요)[.?]$/.test(text))return false;
  const generic=/^(?:두|분(?:이|의|과|은|도)?|둘(?:이|만|의)?|함께|천천히|여유롭게|가볍게|편하게|서로|잠깐|조금|하고|후|후에|이어서|시간(?:을|도|이|은)?|한|잔(?:을|도)?|코스(?:를|도|에)?|장소(?:를|도|에서)?|대화(?:를|도)?|이야기(?:를|도|해|하며)?|얘기(?:를|도|해|하며)?|쉬(?:어|면서|고|다가)|가(?:며|면)|마시(?:며|고)|마셔|먹(?:으며|고)|먹어|나누(?:며|고|면)|나눠|즐기(?:며|고)|즐겨|보(?:며|고|는)|둘러보(?:며|고)|둘러봐|이어가(?:며|고)|이어가요|시작해|마무리해|해|보세요|어때요|좋겠어요|보면|좋을까요|괜찮겠어요)$/;
  const words={food:"식사|맛집|식당",cafe:"카페|커피|차",walk:"산책",culture:"전시|문화",shop:"쇼핑|소품숍|편집샵",experience:"체험|공방",popup:"팝업"};
  let position=0;const mentioned=new Set(),tokens=text.slice(0,-1).split(" ");
  for(const word of tokens){
    if(generic.test(word))continue;
    let matched=-1;
    for(let i=position;i<rows.length;i++){
      const group=words[rows[i].group];
      if(group&&new RegExp("^(?:"+group+")(?:을|를|에서|도|와|과|이|가|에|에는)?$").test(word)){matched=i;break;}
    }
    if(matched<0)return false;
    position=matched;mentioned.add(rows[matched].group);
  }
  return !tokens.some(word=>["후","후에","이어서"].includes(word))||mentioned.size>=2;
}
let discoverChoiceQuota="";
async function discoverProviderChoose(courses,intent,{signal,current,quotaScope,post=datePost,timeoutMs=18000,narrative=false}) {
  if(courses.length<2||courses.length>3||courses.some(rows=>!discoverProviderCourse(rows))||new Set(courses.map(discoverProviderKey)).size!==courses.length||new Set(courses.map(discoverProviderFeature)).size!==courses.length||
      !["none","food","cafe","walk","culture","shop","experience","popup","indoors"].includes(intent)||
      courses.some(rows=>rows.some((p,i)=>ga(p.id)!==p||(i>0&&Q(rows[i-1],p)>2400))||Ke(rows)>5000)||
      signal.aborted||!current()||discoverChoiceQuota===quotaScope)return null;
  let timer,expired=false,resolveCancelled;
  const transport=new AbortController(),cancelled=new Promise(resolve=>{resolveCancelled=resolve;});
  const cancel=()=>{expired=true;transport.abort();resolveCancelled(null);};
  signal.addEventListener("abort",cancel,{once:true});
  async function choose() {
    try {
      const capability=await post({capability:true},transport.signal);
      if(expired||signal.aborted||!current())return null;
      if(capability?.quotaReached===true){discoverChoiceQuota=quotaScope;return null;}
      if(!/^[0-9]{10}\.[a-f0-9]{64}$/.test(capability?.ticket||""))return null;
      const answer=await post({ticket:capability.ticket,kind:"choose_course",intent,
        courses:courses.map(course=>course.map(p=>p.id))},transport.signal);
      if(expired||signal.aborted||!current())return null;
      if(answer?.quotaReached===true){discoverChoiceQuota=quotaScope;return null;}
      if(!answer||!["index,reason",...(narrative?["commentary,index,reason"]:[])].includes(Object.keys(answer).sort().join(","))||
          !Number.isInteger(answer.index)||answer.index<0||answer.index>=courses.length)return null;
      const rows=courses[answer.index],reason=discoverChoiceReason(answer.reason,rows,courses,intent);
      return reason?{rows,reason,...(narrative&&discoverSafeCourseCommentary(answer.commentary,rows)?{commentary:answer.commentary}:{})}:null;
    }catch{return null;}
  }
  // Even a non-responsive transport can't prevent a usable local result.
  try {return await Promise.race([choose(),cancelled,new Promise(resolve=>{timer=setTimeout(()=>{cancel();resolve(null);},timeoutMs);})]);}
  finally{clearTimeout(timer);signal.removeEventListener("abort",cancel);transport.abort();}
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
function discoverSlotEdit(text,list) {
  const replacement=text.match(/^([1-4])번(?:째)?(?:장소)?(?:만|을|를|대신)?\s*(카페|식당|맛집|산책|전시|체험)(?:으?로)\s*(?:바꿔|변경해)(?:\s*줘|주세요)?[.!]?$/);
  if(replacement)return {slot:Number(replacement[1])-1,group:{카페:"cafe",식당:"food",맛집:"food",산책:"walk",전시:"culture",체험:"experience"}[replacement[2]]};
  const slot=discoverRefineSlot(text,list);
  if(slot>=0)return {slot,group:list[slot]?.group};
  return null;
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
function discoverHeart(state="idle",hero=false,live=false) {
  const mode=["idle","thinking","answer","rest"].includes(state)?state:"rest";
  const eyes='<g class="discover-heart-gaze"><g class="discover-heart-eyes"><ellipse cx="42" cy="47" rx="3.15" ry="4.8"/><ellipse cx="58" cy="47" rx="3.15" ry="4.8"/><g fill="#fff4ef" opacity=".92"><circle cx="41.2" cy="45.5" r="1"/><circle cx="57.2" cy="45.5" r="1"/></g></g></g>';
  const face='<svg class="discover-heart-face" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><g fill="#66334b">'+eyes+
    '<g class="discover-heart-mouth" stroke="#66334b" stroke-width="1.95" stroke-linecap="round" fill="none">'+
    '<path class="discover-heart-mouth-idle" d="M46.5 55.5Q50 58 53.5 55.5"/>'+
    '<ellipse class="discover-heart-mouth-think" cx="50" cy="56.5" rx="2" ry="2.25"/>'+
    '<path class="discover-heart-mouth-answer" d="M44.5 54.5Q50 61.5 55.5 54.5"/>'+
    '<path class="discover-heart-mouth-rest" d="M47 56.4Q50 56 53 56.4"/></g></g>'+
    '<g class="discover-heart-cheeks" fill="#ffabb9"><ellipse cx="35" cy="54" rx="4" ry="2.1"/><ellipse cx="65" cy="54" rx="4" ry="2.1"/></g>'+
    (mode==="answer"||live?'<path class="discover-heart-spark" d="M85 9Q85 14 90 14Q85 14 85 19Q85 14 80 14Q85 14 85 9Z" fill="#eab0c2"/>':"")+'</svg>';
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
// One app-lifetime listener, no per-page listener accumulation.
if(typeof document!=="undefined")document.addEventListener?.("visibilitychange",()=>{
  const companion=document.getElementById?.("discover-companion");
  if(companion)companion.dataset.paused=String(document.hidden);
});
// The Discover page reserves real header/banner/footer space. VisualViewport
// supplies the keyboard-reduced height, without per-navigation listeners.
function fitDiscoverViewport(){
  if(typeof document==="undefined")return;
  const page=document.getElementById?.("page"),phone=page?.closest?.(".phone"),viewport=window.visualViewport;
  if(!phone||page.dataset.page!=="assistant")return;
  if(viewport?.height>0){
    phone.style.setProperty("--discover-vh",Math.floor(viewport.height)+"px");
    phone.dataset.discoverKeyboard=String(window.innerHeight-viewport.height>100);
  }else phone.style.removeProperty("--discover-vh");
}
window.visualViewport?.addEventListener("resize",fitDiscoverViewport);
window.visualViewport?.addEventListener("scroll",fitDiscoverViewport);
// Only clearly conversational meta intents; never reinterpret them as a place
// search, and never pretend the local routing layer is a live model.
function discoverSmallTalk(text){
  const value=text.trim().replace(/[.!?？~]+$/g,"").toLowerCase();
  if(/^(?:응|그래|아니|음|오케이)$/.test(value))return "acknowledge";
  if(/^(?:안녕(?:하세요|하십니까)?|반가워(?:요)?|하이|hello|hi)$/.test(value))return "greeting";
  if(/^(?:너(?:는|의)?\s*)?이름(?:이|은)?\s*(?:뭐야|뭐니|뭔가요|뭐예요)$/.test(value))return "identity";
  if(/^(?:너(?:는|가)?\s*)?누구(?:야|니|세요|인가요|예요)$/.test(value))return "capability";
  if(/^(?:너(?:는|가)?\s*)?(?:ai|인공지능|챗봇)(?:가|이)?\s*(?:맞(?:니|아|아요|나요|습니까)|야|에요|인가요|이니|인지 알려줘)$/.test(value))return "capability";
  if(/^(?:고마워(?:요)?|감사합니다|감사해요|고맙습니다|땡큐|thanks)$/.test(value))return "thanks";
  if(/^(?:도와\s*줘|도움말|뭐(?:를|할 수)\s*해|뭐 할 수 있어|무엇을 할 수 있니|어떻게 써)$/.test(value))return "help";
  if(/^(?:그만|취소(?:해\s*줘)?|됐어|나중에|잘 가|안녕히 가세요)$/.test(value))return "cancel";
  return "";
}
// Explicit chat navigation only; arbitrary sentences remain in the safe parser.
function discoverNavigationIntent(text) {
  const query=text.trim().replace(/[.!?？]+$/g,"").replace(/\s+/g," ");
  if(/^(?:코스 )?지도(?:를)?\s*(?:보여\s*(?:줘|주세요)|열어\s*(?:줘|주세요)|보기)$/.test(query))return "map";
  if(/^(?:장소)(?:를|을)?\s*(?:보여\s*(?:줘|주세요)|열어\s*(?:줘|주세요)|찾기)$/.test(query))return "explore";
  if(/^영화(?:를)?\s*(?:보여\s*줘|찾기|열어\s*줘)$/.test(query))return "movies";
  if(/^(?:공연(?:[·ㆍ·/ ]행사)?|행사)(?:를)?\s*(?:보여\s*줘|찾기|열어\s*줘)$/.test(query))return "events";
  if(/^저장한 (?:장소|곳)(?:를)?\s*(?:보여\s*줘|열어\s*줘)$/.test(query))return "saved";
  if(/^우리 일정(?:을)?\s*(?:보여\s*줘|열어\s*줘)$/.test(query))return "plans";
  if(/^작성 중인 일정(?:을)?\s*(?:보여\s*줘|열어\s*줘)$/.test(query))return "draft";
  return "";
}
// One ephemeral session, never persisted or passed to the model. A verified
// account/seat epoch change discards both the session and any live view.
// Only the previous visible app's public selection/current draft structure;
// never read a screen image, couple note/title, credentials or send context.
let discoverAssistantContext=null;
function discoverDraftStamp(draft){
  if(!draft)return "none";
  return JSON.stringify([draft.item||"",draft.revision||0,draft.body.date||"",draft.body.start||"",
    draft.body.stops.map(p=>[p.id,p.minutes,p.cost])]);
}
function captureDiscoverAssistantContext(origin){
  discoverAssistantContext=null;
  if(!["explore","plans"].includes(origin))return;
  const epoch=venueSearchContext(),key=dateDraftKey();
  if(!pairReady()||!key)return;
  const draft=storedDateDraft();let id="";
  if(origin==="explore"&&typeof explorer!=="undefined"&&explorer.stage==="detail"&&explorer.id&&!explorer.busy){
    const selected=explorer.rows.find(p=>p.id===explorer.id),canonical=ga(explorer.id);
    if(selected&&canonical&&be(canonical.id)&&!canonical.custom&&!transientDatePlace(canonical)&&hasPoint(canonical)&&
       selected.lat===canonical.lat&&selected.lng===canonical.lng&&he(selected)===he(canonical))id=canonical.id;
  }
  if(!id&&!draft)return;
  discoverAssistantContext={epoch,key,id,origin,draftStamp:discoverDraftStamp(draft),hasDraft:Boolean(draft)};
}
function validDiscoverAssistantContext(context){
  return Boolean(context&&context===discoverAssistantContext&&pairReady()&&context.epoch===venueSearchContext()&&
    context===discoverAssistantContext&&context.key===dateDraftKey()&&context.draftStamp===discoverDraftStamp(storedDateDraft()));
}
function discoverContextIntent(query){
  const text=query.trim().replace(/[.!?？]+$/g,"");
  if(/^데이트(?:를)?\s*(?:신청|만들기|만들)(?:하는)?\s*(?:법|방법|어떻게(?: 해|해요)?)$/.test(text))return "helpDate";
  if(/^(?:장소|가고 싶은 곳)(?:를)?\s*(?:어떻게\s*(?:추가|담아)|추가(?:하는)?\s*(?:법|방법))$/.test(text))return "helpPlace";
  if(/^(?:여기|이 장소|방금 본 장소)(?:를)?\s*(?:일정|데이트)(?:에)?\s*(?:넣어|담아|추가해)\s*(?:줘|주세요)$/.test(text))return "add";
  if(/^(?:(?:작성 중인|이)\s*일정(?:에서|의)?\s*)?(?:두 번째|2번(?:째)?)\s*(?:장소)?(?:만|를|을)?\s*바꿔\s*(?:줘|주세요)$/.test(text))return "edit";
  return "";
}
let discoverSession=null;
function clearDiscoverSession(){
  discoverAssistantContext=null;
  const visible=n.tab==="assistant"&&Boolean(n.stopDiscoverView);
  n.stopDiscoverView?.(true);
  if(discoverSession){if(discoverSession.workerHistory){for(const key of Object.keys(discoverSession.workerHistory))delete discoverSession.workerHistory[key];}if(discoverSession.workerPermission){delete discoverSession.workerPermission.cooldown;delete discoverSession.workerPermission.quotaReason;Object.assign(discoverSession.workerPermission,{consent:false,ticket:"",status:"idle",declined:false});}Object.assign(discoverSession,{options:null,ids:[],messages:[],waiting:null,ambiguousQuery:"",scrollTop:0});}
  discoverSession=null;
  // Invalidation can happen without a changed seat/signed flag. Rebind an
  // empty view after the epoch increments unless authentication already did.
  if(visible&&typeof queueMicrotask==="function")queueMicrotask(()=>{
    if(n.tab==="assistant"&&!n.stopDiscoverView)discoveryPage();
  });
}
function discoverWaitingSnapshot(waiting){
  if(!waiting)return null;
  return {field:waiting.field,explicitCourse:waiting.explicitCourse===true,appPrompt:waiting.appPrompt===true,options:{...discoverAcceptedOptions(waiting.options),
    missingDate:Boolean(waiting.options.missingDate),weekMode:waiting.options.weekMode||""}};
}
// Recognize conversational short forms without converting unknown proper names
// into model prompts. Canonical place names and explicit app intents win first.
// Narrow abstract questions about relationships, time or budgeting are not
// personal schedule instructions. Do not broaden the private-context filter.
// A relative date in a question is not permission to edit the course.
function discoverNeutralTimeQuestion(query){
  return /^(?:(?:그렇구나|그렇네|좋아|아하)[,.!]?\s*)?(?:오늘|내일)?\s*(?:(?:너(?:는|가)?|넌)\s*)?(?:뭐\s*(?:해(?:요)?|했어(?:요)?|먹었어(?:요)?)|시간(?:은|이)?\s*(?:있(?:어(?:요)?|니|나요)|되(?:니|나요)|돼(?:요)?))[.!?？]?$/.test(query);
}
function discoverWeatherQuestion(query){
  return /^(?:(?:그렇구나|그렇네|좋아|아하)[,.!]?\s*)?(?:오늘|내일|지금|현재)?\s*(?:날씨(?:는|가|를)?\s*(?:어때(?:요)?|어떠(?:냐|니|나요|해요)|알려\s*줘|어떻(?:게|습니까))|(?:비|눈)(?:가|이)?\s*(?:올까|오나요|와(?:요)?[?？]))[.!?？]?$/.test(query)
    && !/데이트|코스|일정|추천|장소|지도|바꿔|변경|추가|넣어|빼고/.test(query);
}
function discoverTemporalConversation(query){
  return discoverNeutralTimeQuestion(query)||discoverWeatherQuestion(query)||
    /오늘|내일|이번\s*주|다음\s*주|주말|오전|오후/.test(query)&&discoverGeneralConversation(query)&&
    !/데이트|코스|일정|장소|지도|추천|맛집|카페|바꿔|변경|옮겨|추가|넣어|빼|제외|줄여|늘려|출발|예산|만원|\d+\s*(?:시|분|곳)|실내|야외/.test(query);
}
const discoverReviewQuiet=query=>/리뷰|평점|후기|인기|조용|한적|붐비|혼잡|분위기 좋은|사람\s*(?:이|들이)?\s*(?:많이\s*)?(?:없|적)/.test(query);
const discoverSensitiveConstraint=query=>/알레르기|휠체어|주차|영업 중|영업시간|예약 가능|반려견|비건|가성비|사진 잘/.test(query);
const discoverAnswerNotice={review:"리뷰·혼잡도는 확인하지 못했어요.",weather:"실시간 날씨는 확인하지 못했어요."};
function discoverNeutralTalk(query){
  return /^(?:연인이란\s*뭐야|연인에게\s*(?:어떤|무슨)\s*질문을?\s*(?:하면\s*좋아(?:요)?|해\s*보면\s*좋을까)|연인과\s*(?:대화\s*주제|할\s*말)(?:\s*추천(?:해\s*줘|해주세요)?)?|데이트\s*(?:예산|시간)(?:은|을|는)?\s*(?:어떻게\s*(?:정해(?:요)?|정하면\s*좋을까|보내면\s*좋을까)|얼마나\s*중요해))[.!?？]?$/.test(query);
}
function discoverAbstractRecommendation(query){
  // A generic "recommend" is not itself a date-course instruction. Preserve
  // recognized place/category/date constraints and short ambiguous proper names.
  return /추천/.test(query)&&!discoverCourseArea(query)&&!discoverStructuredEdit(query)&&
    !/데이트|코스|장소|지도|일정|맛집|카페|커피|식당|전시|산책|체험|공방|소품숍|편집샵|영화|공연|팝업|축제/.test(query)&&
    !/^(?:(?:알아서|바로|아무거나)\s*)?추천(?:해\s*줘|해주세요)?[.!?]?$/.test(query)&&
    (!/^[가-힣A-Za-z0-9]{2,20}\s*추천(?:해\s*줘|해주세요)?[.!?]?$/.test(query)||/취미|대화|질문|책|음악|노래|게임|선물|휴식|기분\s*전환/.test(query));
}
function discoverGeneralConversation(query){
  return /(?:[?？]|뭐야|뭔가요|어때|어떤|궁금해|알려줘|말해줘|뭐가 좋을까|배고파|심심해|고민돼|피곤해|졸려|기분이 좋아|재밌겠다|어땠어|했어|좋겠어|괜찮아|그렇구나|그렇네|있지|있어|모르겠어|모르겠네)[.!~]*$/.test(query);
}
function discoverWorkersReadiness({web,native,secure,paired,signed,transport}){
  if(!web||native)return {available:false,reason:"이 앱 환경에서는 일반 AI 대화를 아직 지원하지 않아요. 장소와 데이트 코스는 기기에서 추천할 수 있어요.",action:""};
  if(!secure)return {available:false,reason:"일반 AI 대화는 보안 연결(HTTPS)에서만 사용할 수 있어요. 지금은 기기에서 추천해요.",action:""};
  if(!transport)return {available:false,reason:"일반 AI 대화 기능을 불러오지 못했어요. 지금은 기기에서 추천해요.",action:""};
  if(!paired)return signed?{available:false,reason:"일반 AI 대화를 사용하려면 커플 연결이 필요해요. 연결하지 않아도 기기 추천은 가능해요.",action:"partner"}:{available:false,reason:"일반 AI 대화는 로그인하고 커플을 연결한 뒤 동의하면 사용할 수 있어요. 지금은 기기 추천이에요.",action:"login"};
  return {available:true,reason:"",action:""};
}
// What the app itself observed about a failed chat turn. An unnamed 503 stays
// "could not confirm": the server did not say whether a model answered.
const chatFailureLines=Object.freeze({answer_invalid:"AI 답변은 도착했지만 확인하지 못해 보여드리지 않았어요.",
  network:"연결에 실패해 AI 답변을 받지 못했어요.",timeout:"기다리는 시간이 지나 AI 답변을 받지 못했어요."});
const chatFailureLabels=Object.freeze({answer_invalid:"답변 확인 실패",unavailable:"답변 확인 안 됨",protocol:"답변 확인 안 됨",
  network:"답변 미수신 · 연결 실패",timeout:"답변 미수신 · 시간 초과",cancelled:"대기 중단함"});
const chatCancelWord=value=>/^(?:대기\s*)?(?:취소|그만)(?:해|해\s*줘|해\s*주세요)?[.!~\s]*$/.test(value);
function discoveryPage() {
  n.stopDiscoverView?.();
  n.stopDiscoverMotion?.();
  personalPage("하트 AI",
    '<div class="discover-chat" data-active="false"><div class="discover-chat-tools" id="discover-chat-tools" hidden><button type="button" id="workers-chat-toggle" class="secondary" aria-label="AI 대화 설정" hidden>AI 설정</button><button type="button" id="discover-taste-settings" class="secondary" hidden>내 취향</button><button type="button" id="discover-new-chat" class="secondary" hidden><span aria-hidden="true">＋</span> 새 대화</button></div><div class="discover-scroll"><div id="discover-local-context" class="discover-local-context" hidden></div><div class="discover-chat-hero"><span id="discover-hero-slot"><span id="discover-companion" data-state="idle">'+discoverHeart("idle",true,true)+'</span></span>'+
    '<div class="discover-greeting-bubble"><p class="discover-welcome">우리, 이번엔 어디 갈까?</p><p class="discover-chat-sub">원하는 데이트를 말해 주세요. 함께 코스를 만들어 볼게요.</p></div></div>'+
    '<div id="workers-chat-unavailable" class="workers-chat-unavailable" hidden><p id="workers-chat-unavailable-reason" role="status"></p><button type="button" id="workers-chat-unavailable-action" class="secondary" hidden></button></div>'+
    '<div id="workers-chat-connect" class="workers-chat-connect" hidden>'+
      '<div id="workers-chat-consent" class="workers-chat-consent" hidden><strong>AI와 대화할까요?</strong><p>Cloudflare AI가 해외에서 메시지와 최근 두 쌍의 대화를 처리할 수 있어요. 코스 비교엔 장소 종류와 대략적 거리도 보내요. 개인정보는 빼 주세요.</p><button type="button" id="ai-disclosure" class="disclosure-link" aria-haspopup="dialog">자세히 보기</button><div><button type="button" id="workers-chat-cancel" class="secondary">나중에</button><button type="button" id="workers-chat-allow" class="primary">동의하고 사용</button></div></div>'+
      '<div id="semantic-consent" class="workers-chat-consent" hidden><strong>대화하면서 행사도 찾아볼까요?</strong><p>'+h(typeof semanticDisclosure==="string"?semanticDisclosure:"")+'</p><p class="meta">AI 도구 제안과 웹 검색 사용 동의를 포함해요. '+h(typeof semanticDataNote==="string"?semanticDataNote:"")+'</p><div><button type="button" id="semantic-later" class="secondary">나중에</button><button type="button" id="semantic-allow" class="primary">동의하고 사용</button></div></div>'+
      '<div id="workers-chat-options" class="workers-chat-options" hidden><label id="semantic-mode" hidden><input type="checkbox" id="semantic-accept">대화에서 행사 검색 제안 받기 · AI 도구 제안과 웹 검색 동의를 포함해요.<span class="meta">'+h(typeof semanticDisclosure==="string"?semanticDisclosure:"")+' '+h(typeof semanticDataNote==="string"?semanticDataNote:"")+'</span></label><label id="native-mode" hidden><input type="checkbox" id="native-accept">이 대화에서 AI 도구 제안 사용 · 실행은 직접 확인해요. 제안 내역도 최근 두 대화에 포함돼요.</label><button type="button" id="workers-chat-retry" class="secondary" hidden>다시 확인</button><button type="button" id="workers-chat-revoke" class="secondary">외부 AI 사용 중지</button></div></div>'+
    (typeof assistantBuild!=="undefined"&&assistantBuild?'<div id="turn-consent" hidden></div>':'')+
    '<div id="discover-conversation" role="log" aria-live="polite"></div></div>'+
    '<div class="workers-chat-status-row" hidden><p id="workers-chat-status" role="status" aria-live="polite" aria-atomic="true"></p></div>'+
    '<form id="discover-search-form" class="discover-search" role="search">'+
      '<label class="visually-hidden" for="discover-query">장소 검색 또는 코스 추천 요청</label>'+
      '<input id="discover-query" type="search" maxlength="85" autocomplete="off" placeholder="메시지 입력">'+
      '<button type="submit" aria-label="보내기"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="currentColor"><path d="M21.5 2.5 15 21.4l-4.3-7.9 6.9-7.1-8.4 5.8L2 9.4Z"/></svg></button></form>'+
    '<p class="discover-chat-warning">AI 답변은 검증이 필요해요.</p></div>'+
    '<dialog id="discover-disclosure" aria-labelledby="disclosure-heading"><header><h2 id="disclosure-heading" tabindex="-1"></h2><button type="button" id="disclosure-close" class="secondary">닫기</button></header>'+
    '<div tabindex="0" role="region" aria-label="전체 안내"><p id="disclosure-purpose"></p><p id="disclosure-original"></p><a href="./social-policy.html#privacy" target="_blank" rel="noopener noreferrer">개인정보 처리방침 ↗</a></div></dialog>',
    "",true);
  bindDiscoverHeartAssets(Ue);
  fitDiscoverViewport();
  const form=k("#discover-search-form"),log=k("#discover-conversation"),scroll=k(".discover-scroll"),companion=k("#discover-companion");
  // Reparent the same decoded body/face, not a second avatar per reply.
  const heart=companion.querySelector(".discover-heart");
  let refreshMotion=()=>{};
  if(typeof IntersectionObserver!=="undefined"){
    const observer=new IntersectionObserver(entries=>{
      if(!companion.isConnected){observer.disconnect();return;}
      // A batch may contain old hidden and new visible observations after
      // reparenting; only the latest geometry is authoritative.
      const latest=entries.filter(e=>e.target===companion).at(-1);
      if(latest)companion.dataset.visible=String(latest.isIntersecting===true);
    });
    refreshMotion=()=>{
      observer.unobserve(companion);observer.takeRecords();observer.observe(companion);
    };
    observer.observe(companion);
    n.stopDiscoverMotion=()=>{observer.disconnect();companion.getAnimations?.().forEach(animation=>animation.cancel());delete n.stopDiscoverMotion;};
  }
  if(typeof document!=="undefined")companion.dataset.paused=String(document.hidden);
  const scope=venueSearchContext(),draftScope=dateDraftKey();
  const quotaScope=scope+":"+seoulDay();
  if(!discoverSession||discoverSession.scope!==scope||discoverSession.draftScope!==draftScope)
    discoverSession={scope,draftScope,options:null,ids:[],messages:[],waiting:null,ambiguousQuery:"",scrollTop:0};
  const session=discoverSession;
  let active=true,options=session.options?discoverAcceptedOptions(session.options):null,places=session.ids.map(id=>ga(id)),pending=false,chooserPending=false,
    messages=[...session.messages],waiting=discoverWaitingSnapshot(session.waiting),ambiguousQuery=session.ambiguousQuery,turn=0,followNext=false,cancelCatalog=null,contextPreview=null;
  // Rehydrate only canonical bundled public rows, never a temporary/provider
  // object or a previously cached copy of a place. Invalid accepted plans are
  // discarded explicitly instead of being applied to a new catalogue.
  let webSearch=null,publicWebContext=null,answerIntent=null,answerPlace=null;
  const clearWebSearch=(clearContext=true)=>{webSearch?.controller?.abort();webSearch=null;if(clearContext){publicWebContext=null;answerIntent=null;answerPlace=null;}};
  const push=(role,text,source="",course=null,notice="")=>{
    if(role==="user"){
      retryTurn=null;
      const prior=publicWebContext||((webSearch&&["offer","choose","preview"].includes(webSearch.stage))?
        {district:webSearch.district,category:webSearch.category,expires:webSearch.expires}:null);
      answerIntent=publicAnswerIntent(text,answerIntent,Date.now(),Boolean(collecting||waiting),answerPlace);
      answerPlace=answerArea(text,answerIntent,answerPlace);
      if(answerReaction(text)&&keepableResult()){
        webSearch.kept=true;publicWebContext=null;answerIntent=null;
      }else{
      publicWebContext=typeof tavilyPublicContext==="function"?tavilyPublicContext(text,prior):null;
      if(answerIntent&&!answerIntent.need&&tavilyPublicQuery(answerIntent.district,answerIntent.category)){
        const {district,category,expires}=answerIntent;
        publicWebContext={district,category,expires};
      }
      // The same remembered area fills an event lookup that still needs the
      // person's confirmation, instead of asking them to pick it again.
      if(publicWebContext&&!publicWebContext.district&&answerPlace&&
         ["exhibition","performance","event"].includes(publicWebContext.category))
        publicWebContext={...publicWebContext,district:answerPlace.district};
      clearWebSearch(false);
      }
    }
    messages=[...messages,{role,text,source,course,notice:Object.hasOwn(discoverAnswerNotice,notice)?notice:""}].slice(-20);
    if(places.length&&!messages.some(m=>m.course)){places=[];options=null;}
  };
  // The same chat, day, pairing and consent; ten minutes after it was shown.
  function keepableResult(){
    return Boolean(webSearch?.stage==="results"&&(webSearch.intent||webSearch.official)&&Date.now()<webSearch.keepUntil&&
      webSearch.eventDay===seoulDay()&&permission.consent&&pairReady()&&workers?.enabled());
  }
  const restoreComposerFocus=event=>{
    // The pressed button is gone with its card. Keyboard activation (detail 0)
    // returns to the composer; a tap goes to send so no soft keyboard opens.
    const target=event?.detail?form.querySelector("button[type=submit]"):k("#discover-query");
    target?.focus?.({preventScroll:true});
  };
  function recommend(text,source=""){
    const saved=discoverAcceptedOptions(options);
    for(const field of ["groups","excluded","explicitExcluded","groupCounts"])Object.freeze(saved[field]);
    push("assistant",text,source,Object.freeze({
      ids:Object.freeze(places.map(p=>p.id)),options:Object.freeze(saved),
      estimate:Object.freeze(discoverCourseEstimates(saved,places))
    }));
  }
  if(session.ids.length&&(!options||options.date<seoulDay()||!places.every(p=>p&&be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p))||!discoverCourseAllowed(options,places))){
    options=null;places=[];waiting=null;ambiguousQuery="";
    push("assistant","장소 정보가 달라져 이전 코스는 다시 확인해야 해요. 원하는 조건을 알려 주세요.");
  }
  const current=()=>{
    const currentScope=venueSearchContext();
    return active&&discoverSession===session&&n.tab==="assistant"&&k("#discover-search-form")===form&&currentScope===scope&&dateDraftKey()===draftScope;
  };
  const contextChip=k("#discover-local-context");
  function paintContextChip(){
    if(!contextChip||!current())return;
    const context=discoverAssistantContext;
    const valid=validDiscoverAssistantContext(context);
    const place=valid&&context.id?ga(context.id):null;
    const publicPlace=Boolean(place&&be(place.id)&&!place.custom&&!transientDatePlace(place)&&hasPoint(place)&&
      typeof explorer!=="undefined"&&explorer.stage==="detail"&&explorer.id===place.id&&!explorer.busy&&
      explorer.rows.some(row=>row.id===place.id&&row.lat===place.lat&&row.lng===place.lng&&he(row)===he(place)));
    const draft=valid&&context.hasDraft?storedDateDraft():null;
    if(!publicPlace&&!draft){contextChip.hidden=true;contextChip.innerHTML="";return;}
    contextChip.hidden=false;
    contextChip.innerHTML='<span><small>'+(publicPlace?"선택한 장소":"작성 중인 일정")+'</small><strong>'+h(publicPlace?he(place):draft.body.stops.length+"곳")+'</strong></span>'+
      '<button type="button" class="secondary" id="discover-local-open">'+(publicPlace?"지도 보기":"일정 보기")+'</button>'+
      '<button type="button" id="discover-local-dismiss" class="secondary" aria-label="앱 맥락 해제">×</button>';
    contextChip.querySelector("#discover-local-dismiss").onclick=()=>{
      if(!current()||discoverAssistantContext!==context)return;
      discoverAssistantContext=null;
      if(contextPreview?.context===context)contextPreview=null;
      paint();
    };
    contextChip.querySelector("#discover-local-open").onclick=()=>{
      if(!current()||pending||pendingConsent||!validDiscoverAssistantContext(context)){paintContextChip();return;}
      if(publicPlace){
        const row=ga(context.id);
        if(!row||row!==place||explorer.stage!=="detail"||explorer.id!==row.id||explorer.busy||
            !explorer.rows.some(p=>p.id===row.id&&p.lat===row.lat&&p.lng===row.lng&&he(p)===he(row))){paintContextChip();return;}
        H("explore");
      }else if(context.hasDraft)openExplorerDraft();
    };
  }
  const readiness=discoverWorkersReadiness({web:Boolean(window.DanduriWeb),native:Boolean(window.DanduriNative),secure:window.location?.protocol==="https:",paired:pairReady(),signed:typeof coupleState!=="undefined"&&Boolean(coupleState?.signed),transport:typeof createWorkersChat==="function"});
  const workersAvailable=readiness.available;
  const unavailable=k("#workers-chat-unavailable"),unavailableAction=k("#workers-chat-unavailable-action");
  unavailable.hidden=workersAvailable;
  k("#workers-chat-unavailable-reason").textContent=readiness.reason;
  unavailableAction.hidden=workersAvailable||!readiness.action;
  unavailableAction.textContent=readiness.action==="partner"?"커플 연결하기":"로그인하기";
  unavailableAction.onclick=()=>{if(!current()||workersAvailable)return;if(readiness.action==="partner"&&typeof openCouplePartner==="function")openCouplePartner();else if(readiness.action==="login"&&typeof openCoupleLogin==="function")openCoupleLogin();};
  const permission=session.workerPermission||(session.workerPermission={consent:false,ticket:"",status:"idle",declined:false});
  const workerHistory=session.workerHistory||(session.workerHistory={});
  // /v1/assistant, once negotiated, replaces the older chat as a whole. The two
  // never share a turn, and no older consent is carried over.
  const nextBuild=typeof assistantBuild!=="undefined"&&assistantBuild;
  let nextTurn=null;
  const turnBusy=()=>Boolean(nextTurn?.busy());
  const makeWorkers=()=>workersAvailable&&!nextTurn?createWorkersChat({current,permission,history:workerHistory}):null;
  let workers=makeWorkers(),workersConnecting=false,workersPending=false,pendingConsent=null;
  // The one model request the user can stop waiting for.
  let chatWait=null;
  const chatWaiting=()=>Boolean(chatWait&&pending&&chatWait.ticket===turn&&chatWait.target===workers);
  // Results live in view-session memory only, keyed by their chat message.
  let groundedCards=session.grounded||(session.grounded=new WeakMap()),groundedMessage=null;
  const groundedLines={consent:"행사를 찾기 전에 한 번만 확인할게요.",offering:"검색어를 준비하고 있어요.",
    offered:"이 검색어로 찾아볼까요?",running:"확인하고 있어요.",failed:"확인을 마치지 못했어요.",cancelled:"이 검색은 취소했어요."};
  // v4: the model chooses the search from the signed dialogue.
  const semanticOn=()=>permission.consent===true&&permission.semanticAvailable===true&&permission.semanticConsent===true;
  function onGrounded(entry){
    if(groundedMessage&&groundedCards.get(groundedMessage)===entry)
      groundedMessage.text=entry.phase==="done"?entry.result.reply:groundedLines[entry.phase];
    if(entry.error==="disabled")permission[entry.semantic?"semanticAvailable":"groundedAvailable"]=false;
    // Composer guidance about the previous phase is no longer true.
    if(current())workerUi();
    followNext=true;paint();
  }
  const groundedAllowed=entry=>entry?.turnCard?Boolean(nextTurn?.ready()):current()&&permission.consent&&permission.consentVersion===4&&
      (entry?.semantic?semanticOn():permission.groundedConsent===true&&permission.groundedAvailable===true)&&
      pairReady()&&Boolean(workers?.enabled());
  const grounded=typeof createGroundedTurn==="function"?createGroundedTurn({current,onChange:onGrounded,consented:groundedAllowed}):
    {state:()=>null,pending:()=>false,cancel:()=>false};
  // ---- /v1/assistant: one state drives the heart, the wait line and the cards. ----
  const turnNoteKey="danduri:ai-choice:"+draftScope;
  const turnLocal={get(){try{return localStorage.getItem(turnNoteKey)||"";}catch{return "";}},
    set(value){try{value?localStorage.setItem(turnNoteKey,value):localStorage.removeItem(turnNoteKey);}catch{/* the server choice remains */}}};
  const turnCaption=k(".discover-chat-warning"),olderCaption=turnCaption?.textContent;
  let turnRow=null,turnCard=null,turnSettings=false,turnDraft={};
  function useAssistant(){
    workers.dispose();workers=null;permission.dialogueFirst=false;consent.hidden=true;
    nextTurn=createTurnFlow({current,local:turnLocal,memory:session.turnMemory||(session.turnMemory={}),onChange:onTurn,onSlow(){
      const button=current()?log.querySelector("#discover-cancel-wait"):null;
      if(!button)return;
      const end=(scroll.scrollHeight||0)-(scroll.clientHeight||0)-(scroll.scrollTop||0)<64;
      button.hidden=false;if(end)scroll.scrollTop=scroll.scrollHeight;
    }});
    // One standing fact instead of judging which sentences sound like a save.
    turnCaption.textContent="AI 답변은 검증이 필요해요. 일정은 직접 저장해야 바뀌어요.";
    workerUi();return nextTurn.check();
  }
  // 404 disabled: back to the older chat. The refused words are not sent again.
  function leaveAssistant(){
    nextTurn=null;turnCard=null;session.assistantOff=true;k("#turn-consent").hidden=true;turnCaption.textContent=olderCaption;
    workers=makeWorkers();workerUi();checkWorkers();
  }
  const turnWait=()=>nextTurn.phase()==="waiting"?"생각하고 있어요…":turnTools[nextTurn.entry().action.name].wait;
  function onTurn(entry,phase,from){
    if(!current())return;
    if(phase==="consent"){
      const choice=nextTurn?.consent();
      if(["choose","off","paused"].includes(choice?.state))groundedCards=session.grounded=new WeakMap();
      if(choice?.saved){turnSettings=false;turnDraft={};workerUi(choice.state==="on"?"":"AI를 껐어요. AI 설정에서 다시 켤 수 있어요.");}
      if(choice?.code==="disabled"){leaveAssistant();return;}
      paintTurnConsent();paint();return;
    }
    pending=turnBusy();
    if(phase==="ready")return;
    if(phase==="searching"&&from==="ready"){
      // Same wait, next step: change the words in place so nothing jumps.
      const line=log.querySelector("#discover-turn-line");
      if(line){line.textContent=turnWait();return;}
    }
    if(turnCard&&phase!=="confirm"){
      Object.assign(turnCard,{phase:["failed","cancelled"].includes(phase)?phase:"closed",text:["failed","cancelled"].includes(phase)?entry.text:""});
      turnCard=null;
      if(["failed","cancelled"].includes(phase)){paint();return;}
    }
    if(["answered","asking","confirm","done"].includes(phase)){
      const card=phase==="confirm"?{turnCard:true,phase,label:entry.action.label,once:entry.action.web==="once"}:
        entry.result?{turnCard:true,phase,result:entry.result,category:entry.result.category,actionUntil:entry.actionUntil}:null;
      push("assistant",entry.text,card?"grounded":"workers");
      if(card){groundedCards.set(messages.at(-1),card);if(phase==="confirm")turnCard=card;}
    }else if(["failed","cancelled"].includes(phase)&&turnRow===messages.at(-1)){
      turnRow.failed=phase==="cancelled"?"cancelled":["network","timeout"].includes(entry.code)?entry.code:"unavailable";
      turnRow.failureText=entry.text;
      if(phase==="failed"&&entry.again)retryTurn={row:turnRow,assistant:true};
    }
    paint();
    if(phase==="failed"&&entry.code==="disabled")leaveAssistant();
  }
  function paintTurnConsent(){
    const panel=nextTurn&&k("#turn-consent");
    if(!panel)return;
    const away=()=>{turnSettings=false;turnDraft={};paintTurnConsent();toggle.focus?.({preventScroll:true});};
    renderTurnConsent(panel,nextTurn.consent(),turnSettings,turnDraft,{
      async save(event){if(await nextTurn.save(turnDraft)&&current())restoreComposerFocus(event);},
      later(){nextTurn.later();away();},close:away,retry(){nextTurn.check();}
    });
  }
  // The server's model picks the tool. Only the app's own commands stay here:
  // screens, the draft in hand, and the on-device course planner.
  function turnCommand(query){
    if(discoverSmallTalk(query)==="cancel"||discoverContextIntent(query)||discoverNavigationIntent(query))return true;
    if(nextTurn.phase()==="asking")return false;
    return query.includes("코스")&&discoverExplicitCourseRequest(query)||
      Boolean(waiting&&discoverAreaResponse(query))||
      Boolean((waiting||places.length)&&(discoverSlotEdit(query,places)||discoverExplicitConstraint(query,waiting,Boolean(options))));
  }
  function sendTurn(row){
    turnRow=row;retryTurn=null;delete row.failed;delete row.failureText;
    followNext=true;workerUi();
    return nextTurn.send(row.text);
  }
  // true: handled here. false: an app command, or AI is off; the device answers.
  function submitTurn(input,query){
    const state=nextTurn.consent().state,answer=nextTurn.phase()==="confirm"?groundedReply(query):"other";
    if(answer==="decline"){input.value="";followNext=true;push("user",query);nextTurn.cancel();return true;}
    if(answer==="confirm"||answer==="ack"){
      const offers=log.querySelectorAll("[data-grounded-offer]"),box=offers[0]?.getBoundingClientRect(),view=scroll.getBoundingClientRect();
      if(offers.length!==1||box.bottom<=view.top||box.top>=view.bottom||F.open||groundedCards.get(messages.at(-1))!==turnCard){
        workerUi("지금 보이는 카드에서 확인 버튼을 눌러 주세요.");return true;
      }
      input.value="";followNext=true;push("user",query);nextTurn.confirm();return true;
    }
    if(turnCommand(query)||state==="off"){nextTurn.cancel("replaced");return false;}
    if(state!=="on"){
      // The words stay in the composer until there is an answer.
      workerUi(["unknown","checking","saving"].includes(state)?"AI 연결을 확인하고 있어요. 잠시 후 보내 주세요.":
        state==="error"?"지금은 AI를 사용할 수 없어요.":"AI 사용 여부를 먼저 골라 주세요.");
      k("#turn-consent").scrollIntoView?.({block:"nearest"});return true;
    }
    if(!workersChatSafeInput(query)||discoverChoicePrivate(query)){
      workerUi("개인정보나 일정 내용이 담긴 말로 보여 보내지 않았어요. 그 부분만 빼고 보내 주세요.");return true;
    }
    contextPreview=null;ambiguousQuery="";collecting=null;locality=null;input.value="";
    nextTurn.cancel("replaced");push("user",query);clearWebSearch();
    sendTurn(messages.at(-1));return true;
  }
  function startGrounded(input,query,semantic){
    if(workers.cooldownStatus?.()){workerUi();return;}
    input.value="";contextPreview=null;ambiguousQuery="";followNext=true;
    push("user",query);
    collecting=null;locality=null;publicWebContext=null;clearWebSearch(false);
    const entry=grounded.propose(semantic);
    push("assistant",groundedLines.consent,"grounded");
    groundedMessage=messages.at(-1);groundedCards.set(groundedMessage,entry);
    if(permission.groundedConsent===true)return grounded.start(entry);
    paint();
  }
  // Card actions re-read the app's own public feed for coordinates: the
  // result carries none, and a changed or missing row is never guessed.
  async function openGroundedEvent(message,entry,row,plan,note){
    const result=entry.result;
    const valid=()=>current()&&messages.includes(message)&&groundedCards.get(message)===entry&&entry.result===result&&
      groundedActionFresh(entry)&&result.asOf===seoulDay()&&groundedAllowed(entry)&&
      (result.verified.includes(row)||result.independent.includes(row));
    if(!valid()){note("날짜나 연결 상태가 바뀌었어요. 다시 물어봐 주세요.");return;}
    if(entry.opening)return;
    entry.opening=true;note("서울시 자료에서 위치를 확인하고 있어요…");
    let event=null;
    try{
      const day=seoulDay();
      const response=await fetch("/v1/events?seoul_only=true",{method:"GET",mode:"same-origin",credentials:"same-origin",
        redirect:"error",cache:"no-store",referrerPolicy:"strict-origin",signal:AbortSignal.timeout?.(32000)});
      const feed=response.ok?await response.json():null;
      if(tavilyOfficialFeedValid(feed,row.district,entry.category,day)){
        const found=feed.events.filter(item=>item?.id===row.id);
        if(found.length===1)event=tavilyOfficialEventRow(found[0],row.district,entry.category,day);
      }
    }catch{
      // Reported below as unconfirmed.
    }finally{entry.opening=false;}
    if(!valid()){note("확인 시간이 지났거나 연결 상태가 바뀌었어요. 다시 물어봐 주세요.");return;}
    if(!event||event.detail_url!==tavilyEventUrl(row.sourceUrl)||event.start!==row.start||event.end!==row.end||
       tavilyEventTitle(event.title)!==tavilyEventTitle(row.title)||tavilyEventTitle(event.venue)!==tavilyEventTitle(row.venue)){
      note("지금 서울시 자료에서 같은 행사를 확인하지 못했어요. 서울시 원문을 확인해 주세요.");return;
    }
    note("");
    if(plan){
      const place=eventVenueForPlan(event);
      if(place){pickPlanForPlace(place,event,valid);return;}
    }
    openEvent(event.id,{verified:event,valid});
  }
  function fillGrounded(slot){
    const message=messages[Number(slot.dataset.grounded)];
    if(!message||typeof renderGroundedTurn!=="function")return;
    const entry=groundedCards.get(message),phase=entry?.phase;
    const act=(event,run)=>{run();restoreComposerFocus(event);};
    if(entry?.turnCard){
      const allowed=groundedAllowed(entry);
      renderTurnCard(slot,entry,{expired:phase==="done"&&(!groundedActionFresh(entry)||!allowed||entry.result.asOf!==seoulDay())&&entry.result.verified.length>0,
        live:()=>current()&&groundedCards.get(message)===entry&&entry.phase===phase&&!pending,
        actions:{
          confirm:event=>act(event,()=>{if(turnCard===entry&&groundedAllowed(entry)){followNext=true;nextTurn.confirm();}}),
          cancel:event=>act(event,()=>{if(turnCard===entry)nextTurn.cancel();}),
          open:(row,plan)=>openGroundedEvent(message,entry,row,plan,text=>{
            const index=messages.indexOf(message);
            const node=current()&&index>=0&&groundedCards.get(message)===entry?log.querySelector('[data-grounded="'+index+'"] .grounded-note'):null;
            if(node)node.textContent=text;
          })
        }});
      return;
    }
    renderGroundedTurn(slot,entry,{closed:!entry,expired:phase==="done"&&(!groundedActionFresh(entry)||!groundedAllowed(entry)||entry.result.asOf!==seoulDay()),
      live:()=>current()&&groundedCards.get(message)===entry&&entry?.phase===phase&&!pending,
      actions:{
        consent:event=>act(event,()=>{permission.groundedConsent=true;grounded.start(entry);}),
        decline:event=>act(event,()=>{permission.groundedDeclined=true;grounded.cancel("declined");}),
        confirm:event=>act(event,()=>{if(grounded.state()===entry&&groundedAllowed(entry))grounded.confirm();}),
        cancel:event=>act(event,()=>{grounded.cancel();}),
        open:(row,plan)=>openGroundedEvent(message,entry,row,plan,text=>{
          const index=messages.indexOf(message);
          const node=current()&&index>=0&&groundedCards.get(message)===entry?log.querySelector?.('[data-grounded="'+index+'"] .grounded-note'):null;
          if(node)node.textContent=text;
        })
      }});
  }
  const connect=k("#workers-chat-connect"),toggle=k("#workers-chat-toggle"),consent=k("#workers-chat-consent"),workerStatus=k("#workers-chat-status"),workerAllow=k("#workers-chat-allow"),tools=k("#discover-chat-tools"),newChat=k("#discover-new-chat"),workerOptions=k("#workers-chat-options"),workerRetry=k("#workers-chat-retry");
  consent.hidden=true;workerOptions.hidden=true;toggle.hidden=!workersAvailable;
  const disclosure=k("#discover-disclosure"),aiDetails=k("#ai-disclosure");
  function showDisclosure(trigger,web=false){
    if(!current()||disclosure.open)return;
    const heading=k("#disclosure-heading");
    heading.textContent=web?"웹 검색 동의 안내":"AI 대화 동의 안내";
    k("#disclosure-purpose").textContent=web?
      "웹 출처를 찾기 위해 이번 검색에만 동의해요. 검색 전에는 취소할 수 있어요.":
      "대화와 데이트 코스 추천을 위해 사용해요. 동의하지 않아도 앱에서 장소를 찾을 수 있어요.";
    k("#disclosure-original").textContent=web?tavilyDisclosure:workersChatDisclosure;
    disclosure.onclose=()=>{if(current()&&trigger.isConnected)trigger.focus({preventScroll:true});};
    disclosure.showModal();
    disclosure.querySelector('[role="region"]').scrollTop=0;
    heading.focus({preventScroll:true});
  }
  aiDetails.onclick=()=>{if(!consent.hidden)showDisclosure(aiDetails);};
  k("#disclosure-close").onclick=()=>disclosure.close();
  const tasteButton=k("#discover-taste-settings");
  const preferenceStore=typeof discoverPreferenceStore==="undefined"?null:discoverPreferenceStore;
  const updateTools=()=>{tools.hidden=toggle.hidden&&newChat.hidden&&tasteButton.hidden;};
  const refreshTaste=()=>{
    tasteButton.hidden=!preferenceStore?.ready;
    tasteButton.textContent=preferenceStore?.profile?(session.tastesPaused?"취향 끔":"내 취향 ✓"):"내 취향";
    updateTools();
  };
  n.refreshDiscoverPreferenceAccess=refreshTaste;
  tasteButton.onclick=()=>{if(current()&&!pending&&preferenceStore?.ready)openDiscoverTasteSettings({
    current,paused:session.tastesPaused===true,setPaused:value=>{session.tastesPaused=value;},onChange:refreshTaste
  });};
  newChat.hidden=messages.length===0;refreshTaste();
  const statusRow=k(".workers-chat-status-row");
  let cooldownTimer=null,retryTurn=null;
  const draftInput=k("#discover-query");
  function aiBound(query){
    if(!query||discoverSmallTalk(query)==="cancel")return false;
    const intent=discoverContextIntent(query);
    const localContext=intent==="add"||intent==="edit"&&(!places.length||/일정/.test(query));
    return (permission.dialogueFirst||workersConnecting)&&safeWorkersTalk(query)&&!localContext&&
            !discoverSensitiveConstraint(query)&&!/저장|취향|연락처/.test(query)&&
            !permission.declined&&(workersConnecting||permission.status==="ok"||permission.consent);
  }
  // A consented message must stay in the composer while capability refresh is pending.
  const connectingDraft=query=>workersConnecting&&permission.consent&&aiBound(query);
  const nativeToggle=k("#native-accept");
  nativeToggle.onchange=()=>{
    if(!current()||!permission.consent||!permission.nativeAvailable||pending||workerOptions.hidden)return;
    permission.nativeConsent=nativeToggle.checked===true;
    if(!permission.nativeConsent){clearWebSearch();contextPreview=null;paint();}
  };
  const semanticPanel=k("#semantic-consent"),semanticToggle=k("#semantic-accept");
  semanticPanel.hidden=true;
  const chooseSemantic=allowed=>{
    if(!current()||!workers||!permission.consent||!permission.semanticAvailable||pending)return;
    permission.semanticConsent=allowed;
    if(!allowed&&grounded.state()?.semantic){
      grounded.cancel("revoked");groundedCards=session.grounded=new WeakMap();
    }
    workerUi();paint();
  };
  k("#semantic-allow").onclick=()=>{chooseSemantic(true);draftInput.focus?.({preventScroll:true});};
  k("#semantic-later").onclick=()=>{chooseSemantic(false);draftInput.focus?.({preventScroll:true});};
  semanticToggle.onchange=()=>{if(!workerOptions.hidden)chooseSemantic(semanticToggle.checked===true);};
  const syncComposer=()=>{
    k("#semantic-mode").hidden=!(permission.semanticAvailable&&permission.consent);
    semanticToggle.checked=permission.semanticConsent===true;
    semanticToggle.disabled=Boolean(pending||pendingConsent);
    // One offer of this feature per scope; AI settings can change it later.
    semanticPanel.hidden=!(active&&workers&&permission.consent&&permission.semanticAvailable&&
      permission.semanticConsent===undefined&&!pendingConsent&&consent.hidden&&workerOptions.hidden);
    k("#native-mode").hidden=!(permission.nativeAvailable&&permission.consent)||semanticOn();
    nativeToggle.checked=permission.nativeConsent===true;
    nativeToggle.disabled=Boolean(pending||pendingConsent);
    const cooling=active&&permission.dialogueFirst&&workers?.cooldownStatus?.();
    const retry=log.querySelector("#discover-retry-turn");
    if(retry)retry.disabled=Boolean(cooling||pending||pendingConsent||workersConnecting);

    const draftQuery=draftInput.value?.trim()||"";
    form.querySelector("button[type=submit]").disabled=!((chatWaiting()||turnBusy())&&chatCancelWord(draftQuery))&&
      Boolean(pending||pendingConsent||connectingDraft(draftQuery)||cooling&&aiBound(draftQuery));
  };
  draftInput.oninput=()=>{if(current())syncComposer();};
  const workerUi=(status="")=>{
    clearTimeout(cooldownTimer);cooldownTimer=null;
    const cooling=workers?.cooldownStatus?.();
    if(cooling&&permission.dialogueFirst){
      const remaining=permission.cooldown.until-Date.now();
      const seconds=Math.max(1,Math.ceil(remaining/1000));
      const reason=cooling==="busy"?"AI 서버가 혼잡해요.":"AI 요청이 많아요.";
      const label=reason+" "+seconds+"초 뒤에 보낼 수 있어요.";
      // Keep the local confirmation separate from the ticking label.
      const detail=status===workersChatConnectionMessage(cooling)?"":status;
      status=detail?detail+" "+label:label;
      cooldownTimer=setTimeout(()=>{
        if(current())workerUi(detail);
      },Math.max(1,remaining-(seconds-1)*1000));
      cooldownTimer?.unref?.();
    }else if(!status&&cooling)status=workersChatConnectionMessage(cooling);
    workerStatus.textContent=status;
    toggle.disabled=workersConnecting;
    workerAllow.disabled=workersConnecting;
    workerAllow.textContent=pendingConsent?"동의하고 보내기":"동의하고 사용";
    syncComposer();
    statusRow.hidden=!workersAvailable||(!status&&!workersConnecting);
    workerRetry.hidden=Boolean(nextTurn)||permission.status==="ok";
    workerRetry.disabled=workersConnecting;
    connect.hidden=!workersAvailable||(consent.hidden&&workerOptions.hidden&&semanticPanel.hidden);
  };
  const resetWorkers=(keepPermission=false)=>{
    retryTurn=null;grounded.cancel("reset");clearWebSearch();workers?.dispose(keepPermission);workers=makeWorkers();
    workersConnecting=false;workersPending=false;consent.hidden=true;workerOptions.hidden=true;workerUi();
  };
  async function checkWorkers(retry=false){
    if(!current()||!workers||workersConnecting)return;
    workersConnecting=true;workerUi("AI 연결 확인 중…");
    const target=workers,status=await target.check(retry);
    if(!current()||target!==workers)return;
    workersConnecting=false;
    if(status==="ok"){
      if(nextBuild&&permission.assistant&&!session.assistantOff)return useAssistant();
      consent.hidden=permission.consent||permission.declined;
      workerUi();
    }else{
      consent.hidden=true;abandonConsent();workerUi(workersChatConnectionMessage(status,permission.quotaReason)+" 장소 찾기와 일정 기능은 계속 사용할 수 있어요.");
    }
  }
  toggle.onclick=()=>{
    if(nextTurn){
      if(!current())return;
      turnSettings=!turnSettings;turnDraft={};workerUi();paintTurnConsent();k("#turn-consent").scrollIntoView?.({block:"nearest"});return;
    }
    if(!current()||!workers||workersConnecting)return;
    if(permission.consent){
      workerOptions.hidden=!workerOptions.hidden;consent.hidden=true;workerUi(workerOptions.hidden?"":"외부 AI 대화에 동의한 상태예요.");
      return;
    }
    permission.declined=false;
    if(pendingConsent){consent.hidden=false;workerUi();consent.scrollIntoView?.({block:"nearest"});return;}
    if(permission.status==="ok"){consent.hidden=!consent.hidden;workerUi();if(!consent.hidden)consent.scrollIntoView?.({block:"nearest"});}
    else checkWorkers(true);
  };
  k("#workers-chat-cancel").onclick=()=>{
    if(!current())return;
    permission.declined=true;consent.hidden=true;abandonConsent();workerUi();toggle.focus?.({preventScroll:true});
  };
  workerRetry.onclick=()=>{if(current()&&workers&&!workersConnecting)checkWorkers(true);};
  k("#workers-chat-revoke").onclick=()=>{
    if(!current()||!workers)return;
    locality=null;collecting=null;
    // Withdrawal closes the pending turn and any result cards it produced.
    grounded.cancel("revoked");groundedCards=session.grounded=new WeakMap();
    const wasPending=workersPending||loadingPublicPlaces;
    if(["aiNavigation","aiCourse","aiPlaces"].includes(contextPreview?.type))contextPreview=null;
    if(chooserPending)n.cancelDiscoverProvider?.();
    if(wasPending){cancelTurn();pending=false;if(workersPending)push("assistant","AI 답변을 중단했어요. 기존 일정은 그대로예요.");}
    resetWorkers();permission.declined=true;workerUi();
    if(wasPending){followNext=true;}paint();
  };
  workerAllow.onclick=async()=>{
    if(!current()||!workers||workersConnecting||pending||consent.hidden)return;
    if(workers.authorize(true)){
      const deferred=pendingConsent;pendingConsent=null;consent.hidden=true;workerUi();
      if(deferred)await workerTurn(deferred.query,deferred.followup);
    }
  };
  workerUi();
  function safeWorkersTalk(query){
    // Explicitly sent general conversation only. Never auto-forward a local
    // app command, selected place, private record, or previous local transcript.
    return Boolean(workers&&typeof workersChatSafeInput==="function"&&workersChatSafeInput(query)
      &&!discoverChoicePrivate(query)&&!/우리 (?:일정|집)|내 (?:일정|이름|주소)|상대방|여자친구|남자친구|커플 공간|기념일|추억|사진|저장한|작성 중|비밀|우리집|앱 (?:설정|화면)|현재 위치|출발|만원/.test(query)&&(semanticOn()||!/내일|다음\s*주|이번\s*주|요일|주말|오전|오후/.test(query)||discoverNeutralTimeQuestion(query)||discoverWeatherQuestion(query))&&(!/이름은/.test(query)||discoverSmallTalk(query)==="identity")&&(!/예산|시간|연인/.test(query)||discoverNeutralTalk(query)||discoverNeutralTimeQuestion(query)));
  }
  function canWorkersTalk(query){return Boolean((workers?.canSend?.()??workers?.enabled())&&safeWorkersTalk(query));}
  function abandonConsent(){
    if(!pendingConsent)return;
    const old=pendingConsent;pendingConsent=null;
    push("assistant","외부 AI에 이 메시지를 보내지 않았어요. 장소 찾기와 일정 기능은 계속 사용할 수 있어요.","",null,old.followup);
    followNext=true;paint();
  }
  async function generalWorkersTurn(query,followup=""){
    if(canWorkersTalk(query)){await workerTurn(query,followup);return true;}
    if(!safeWorkersTalk(query)||permission.declined||permission.consent||(!workersConnecting&&permission.status!=="ok"))return false;
    // This is one explicitly submitted, not-yet-answered message. It remains
    // view-local and only a separate, informed consent tap may transmit it.
    pendingConsent={query,followup};consent.hidden=false;workerUi(workersConnecting?"AI 연결 확인 중…":"");paint();consent.scrollIntoView?.({block:"nearest"});
    return true;
  }
  // View-only state. A model may ask for details or offer an enum, never
  // supply a location, search string, slot, account, URL or executable action.
  let collecting=null, locality=null, loadingPublicPlaces=false;
  // Short-lived, local-only public search terms. Nothing here is
  // appended to model requests. A model result alone never opens the map.
  async function placeOffer(query,proposal,ticket,target){
    // Keep an explicit lookup out of the category fallback.
    if(proposal==="open_explore"&&discoverExplicitSearch(query)){
      locality=null;return null;
    }
    const match=query.match(/(?:^|\s)(?:([가-힣]{1,6}구)\s*)?([가-힣]{1,7}동)(?=쪽|근처|에서|으로|에|\s|[?!.,]|$)/);
    const groups=Object.keys(discoverGroupPatterns).filter(g=>discoverGroupPatterns[g].test(query));
    if(locality&&Date.now()>=locality.expires)locality=null;
    const prior=locality;
    const venue=query.match(/^(?:앱에\s*)?([가-힣A-Za-z]{2,16})\s+(식당|카페|음식점)(?:[을를에]\s*)?\s*가(?:고\s*싶|보고\s*싶|는\s*데이트|자|볼래)/);
    const named=venue&&discoverSafeQuery(venue[1])&&!discoverCourseArea(venue[1])&&!/^(?:근처|주변|우리|좋은|어떤|다른|한옥|조용한|새로운)$/.test(venue[1]);
    const areaKey=discoverCourseArea(query);
    const requirement=discoverRequiredSearch(query);
    const regionKey=areaKey||discoverAreaResponse(query);
    const activeRequirement=prior?.required&&!named&&!discoverExplicitSearch(query)&&!/취소|그만|제외|말고|빼줘|새로\s*시작/.test(query);
    const continued=activeRequirement&&(regionKey||match||/^(?:응응?|그래|보여줘|찾아줘|추천해줘|다른\s*코스(?:\s*추천해줘)?)[.!?]?$/.test(query));
    if(requirement||activeRequirement){
      collecting=null;
      const expires=requirement?Date.now()+120000:prior.expires;
      const publicDong=match&&$().some(p=>p.neighborhood===match[2]&&(!match[1]||p.district===match[1])&&
        be(p.id)&&!p.custom&&!transientDatePlace(p))?match[2]:"";
      const region=match?publicDong:regionKey?G[regionKey]?.name.split("·")[0]:(requirement?"":prior.region);
      locality={...(requirement||prior),region,expires};
      if(/아니|취소|그만|싫|제외|말고|빼줘/.test(query)){
        locality=null;return null;
      }
      if(!current()||turn!==ticket||workers!==target||!target.enabled()||
         discoverWeatherQuestion(query)||discoverNeutralTalk(query)||discoverChoicePrivate(query)||
         discoverSensitiveConstraint(query)||discoverTemporalConversation(query))return null;
      if(!["open_explore","preview_course"].includes(proposal)||!requirement&&!continued)return null;
      if(!locality.keyword||match&&!publicDong){
        workerUi("필수 장소나 활동 이름을 정확히 알려 주세요.");
        return null;
      }
      const search=[region,locality.keyword].filter(Boolean).join(" ");
      if(!discoverSafeQuery(search))return null;
      return {type:"aiNavigation",ticket,expires,route:"explore",search,label:search+" · 장소 먼저 확인",button:"검색 결과 보기"};
    }
    if(prior?.required){
      locality=null;
      if(discoverExplicitSearch(query))return null;
    }
    if(answerEventTalk(query))return null;
    if(!prior&&!match&&!named&&!areaKey)return null;
    // Don't delay casual conversation or a normal course preview for a place index.
    if(!match&&!named&&!prior&&proposal!=="open_explore"){
      if(areaKey&&!discoverExplicitCourseRequest(query)&&discoverAreaResponse(query)){
        locality={area:areaKey,dong:G[areaKey].name.split("·")[0],regional:true,expires:Date.now()+120000};
      }
      return null;
    }
    const valid=()=>current()&&turn===ticket&&workers===target&&target.enabled();
    if(!valid())return null;
    if(discoverWeatherQuestion(query)||discoverNeutralTalk(query)||discoverSensitiveConstraint(query)||
       discoverTemporalConversation(query)||/아니|말고|취소|그만|싫|빼줘|제외/.test(query)){
      locality=null;return null;
    }
    if(named&&!match){
      collecting=null;
      const group=venue[2]==="카페"?"cafe":"food",name=venue[1],expires=Date.now()+120000;
      locality={name,group,expires};
    }
    if(!match&&locality?.name&&!named&&!areaKey){
      const {name,group,expires}=locality;
      if(!prior||!query.startsWith(name+" ")||!discoverExplicitCourseRequest(query)&&!/데이트\s*만들어/.test(query)){
        locality=null;return null;
      }
      if(!["open_explore","preview_course"].includes(proposal))return null;
      return {type:"aiPlaces",name,group,expires,ticket,label:name+" · 지점 확인",button:"장소 찾아보기"};
    }
    if(groups.length>1||!named&&proposal!=="open_explore"&&discoverExplicitCourseRequest(query)){locality=null;return null;}
    let area=prior?.area,dong=prior?.dong;
    if(areaKey&&!match&&!named){
      locality=null;area=areaKey;dong=G[area]?.name.split("·")[0];
    }
    if(match||named||areaKey||prior?.regional){
      if(match)locality=null;
      let timeout;
      try{
        if(!$().length){
          workersPending=false;loadingPublicPlaces=true;paint();
          await Promise.race([ke(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error()),8000);}),new Promise(resolve=>{cancelCatalog=resolve;})]);
        }
      }catch{
        if(valid()){locality=null;workerUi("장소 목록을 불러오지 못했어요.");}
        return null;
      }finally{
        clearTimeout(timeout);
        if(turn===ticket){cancelCatalog=null;loadingPublicPlaces=false;}
      }
      if(!valid())return null;
      if(named&&!match){
        if(!["open_explore","preview_course"].includes(proposal))return null;
        return {...locality,type:"aiPlaces",ticket,label:locality.name+" · 지점 확인",button:"장소 찾아보기"};
      }
      if(match){
        const districts=new Set($().filter(p=>p.neighborhood===match[2]&&(!match[1]||p.district===match[1])).map(p=>p.area));
        if(districts.size!==1)return null;
        area=[...districts][0];dong=match[2];
      }
    }else if(/구(?:쪽|에서|\s|$)/.test(query)){
      locality=null;return null;
    }
    const group=groups[0]||(!prior?.name&&prior?.group);
    const hanok=/한옥/.test(query)||Boolean(!match&&!groups.length&&prior?.hanok);
    const expires=match||areaKey?Date.now()+120000:prior.expires;
    if(!area||!dong){locality=null;return null;}
    locality={area,dong,group,hanok,expires,regional:!match&&Boolean(areaKey||prior?.regional)};
    if(!group||proposal!=="open_explore"||!Object.hasOwn(discoverGroupWords,group))return null;
    const label=dong+" 근처 "+(hanok?"한옥 ":"")+discoverGroupWords[group];
    return {...locality,type:"aiPlaces",ticket,label,button:"장소 찾아보기"};
  }
  function showPlaceResults(preview){
    const {area,dong,group,hanok,name}=preview;
    if(name){
      const selected=Le($().filter(p=>be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p)&&p.group===group&&
        [name,name+(group==="food"?"식당":"카페")].includes(p.name.replace(/\s/g,"")))).slice(0,3);
      if(!selected.length){
        push("assistant","목록에 같은 이름이 없어요. 검색 결과에서 상호와 주소를 확인해 주세요.","local_tool");
        gt("",name,null,group);return;
      }
      push("assistant","주소를 확인하고 원하는 지점을 일정 초안에 담아 보세요.","local_tool");
      messages.at(-1).nearby={ids:selected.map(p=>p.id),dong:name,group};
      return;
    }
    const publicRows=$().filter(p=>(preview.regional?Dt(p,area):p.area===area)&&be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p));
    const anchors=preview.regional?[]:publicRows.filter(p=>p.neighborhood===dong);
    if(!anchors.length&&!preview.regional){push("assistant","동네 위치를 확인하지 못했어요.","local_tool");return;}
    const center=preview.regional?{lat:G[area].center[1],lng:G[area].center[0]}:{lat:0,lng:0};
    if(!preview.regional)for(const p of anchors){center.lat+=p.lat/anchors.length;center.lng+=p.lng/anchors.length;}
    const rows=publicRows.filter(p=>p.group===group&&Q(p,center)<=2000)
      .sort((a,b)=>Q(a,center)-Q(b,center));
    const exact=hanok?rows.filter(p=>p.name.includes("한옥")):rows;
    if(hanok&&!exact.length){
      push("assistant",dong+" 주변 2km에서 이름에 ‘한옥’이 있는 장소를 찾지 못했어요.","local_tool");
      contextPreview=rows.length?{...preview,hanok:false,label:dong+" 주변 "+discoverGroupWords[group]+" · 한옥 조건 제외",button:"다른 후보 보기"}:
        {type:"aiNavigation",route:"explore",ticket:preview.ticket,expires:preview.expires,
         search:dong+" 한옥 "+discoverGroupWords[group],label:"한옥 조건 유지",button:"더 넓게 검색"};
      return;
    }
    const previous=new Set(messages.flatMap(m=>m.nearby?.ids||[]));
    const choices=Le(exact);
    const selected=choices.filter(p=>!previous.has(p.id)).slice(0,3);
    push("assistant",selected.length?dong+" 주변 "+discoverGroupWords[group]+(preview.regional?" · 지역 기준점에서 직선거리순":" · 동네 내 등록 장소의 평균 위치에서 직선거리순"):
      choices.length?"주변 후보는 앞에서 모두 보여드렸어요. 다른 장소를 검색해 보세요.":
      dong+" 주변 2km 안에서 조건에 맞는 장소를 찾지 못했어요.","local_tool");
    messages.at(-1).nearby={ids:selected.map(p=>p.id),center,dong,group,hanok};
  }
  function offerAction(proposal,query,ticket){
    if(proposal==="none"||discoverReviewQuiet(query)||discoverWeatherQuestion(query)||
       discoverTemporalConversation(query)||discoverNeutralTalk(query)||discoverSensitiveConstraint(query))return;
    const expires=Date.now()+120000;
    const route=discoverNavigationIntent(query),search=discoverExplicitSearch(query);
    const context=discoverContextIntent(query);
    const menu={open_explore:["explore","장소 찾기"],open_date:["plans","데이트"],
                open_movies:["movies","영화"],open_events:["events","공연·행사"]};
    if(Object.hasOwn(menu,proposal)){
      const [dest,label]=menu[proposal];
      const map=route==="map"&&dest==="explore";
      const lookup=dest==="explore"&&search&&!discoverExplicitCourseRequest(query);
      if(route!==dest&&!map&&!lookup&&!(dest==="plans"&&context==="helpDate")&&
         !(dest==="explore"&&context==="helpPlace"))return;
      contextPreview={type:"aiNavigation",route:dest,search:lookup?search:"",map:map&&places.length>0,
        label:lookup?search+" 검색":label,button:map?"지도 보기":label+" 열기",ticket,expires};
      return;
    }
    if(proposal!=="ask_course"&&proposal!=="preview_course")return;
    const prior=collecting&&Date.now()<collecting.expires?collecting.options:null;
    const slot=places.length?discoverSlotEdit(query,places):null;
    const explicit=discoverExplicitCourseRequest(query);
    const alternate=Boolean(places.length&&explicit&&/다른\s*코스/.test(query));
    const edit=Boolean(places.length&&discoverExplicitConstraint(query,null,true));
    const preferenceText=value=>/^(?:(?:카페|커피|맛집|식당|밥집|식사|전시|산책|소품숍|편집샵|체험|공방)(?:\s*(?:랑|하고|그리고|와|과|,|·|만|도|위주로?)?\s*))+[.!?]?$/.test(value);
    const areaWithPreference=query.match(/^([가-힣]{2,12})(?:에서|\s*근처)\s+(.+)$/);
    const detail=prior&&(discoverAreaResponse(query)||preferenceText(query)||
      areaWithPreference&&discoverAreaResponse(areaWithPreference[1])&&preferenceText(areaWithPreference[2])||
      discoverExplicitConstraint(query,collecting,Boolean(options))||
      /^(?:알아서|아무거나|바로)(?:\s*추천(?:해\s*줘|해주세요)?)?[.!?]?$/.test(query));
    if(!explicit&&!detail&&!slot&&!edit)return;
    if(!places.length&&/다른\s*코스/.test(query))return;
    const next=slot?options:discoverCourseOptions(query,alternate||edit&&!explicit?options:detail?prior:null);
    if(!next||next.conflictingArea||next.conflictingDate||next.conflictingPreference||
       next.conflictingQuantity||next.invalidClock||next.count<2||next.count>4)return;
    collecting=slot||alternate?null:{options:next,expires};
    if(proposal!=="preview_course"||!next.area||next.missingDate||slot&&!slot.group)return;
    const label=slot?(slot.slot+1)+"번째 장소만 교체":alternate?"다른 코스":_(next.area)+" 코스";
    contextPreview={type:"aiCourse",button:label+" 미리보기",label:"공개 장소를 비교해 볼까요?",
      ticket,expires,plan:next,slot,alternate,query,base:options,owner:workers};
  }
  function offerPublicWebFallback(ticket){
    // A category without a district isn't a completed search intent. On
    // plain replies let the person open the picker, not a model action.
    if(!publicWebContext?.district&&!messages.at(-1)?.failed)return;
    if(!contextPreview&&permission.webSearch===true&&publicWebContext?.expires>Date.now()&&current()&&turn===ticket){
      webSearch={stage:"offer",district:publicWebContext.district,category:publicWebContext.category,preference:"none",
        consent:false,turn:ticket,expires:publicWebContext.expires,appFallback:true};
    }
  }
  async function workerTurn(query,followup=""){
    const target=workers;
    const row=messages.at(-1);
    if(row?.role==="user")delete row.failureText;
    retryTurn=null;
    pending=true;workersPending=true;const ticket=++turn;chatWait={row,target,ticket};workerUi();paint();
    let result;
    try{result=await target.send(query);}catch{result={status:"unavailable"};}
    if(!current()||ticket!==turn||target!==workers)return;
    chatWait=null;
    pending=false;workersPending=false;
    if(result?.status==="ok"&&result.semantic){
      // The only follow-up is a signed offer: no local lookup, no planner
      // step and no second provider request on a v4 turn.
      if(row?.role==="user"){delete row.failed;delete row.failureText;}
      collecting=null;locality=null;publicWebContext=null;clearWebSearch(false);workerUi();
      push("assistant",result.reply,result.offer?"grounded":result.toolOnly?"tool_receipt":"workers",null,followup);
      if(result.offer){
        const message=messages.at(-1);
        grounded.receive(result,entry=>{groundedMessage=message;groundedCards.set(message,entry);});
      }
      followNext=true;paint();return;
    }
    // The signed event path above and independently validated public answers
    // keep their own contracts. Preserve literal lookups and empty pickers,
    // but never prefill a broader category for a qualified search.
    const mismatch=permission.dialogueFirst&&!answerIntent&&discoverBroadMismatch(query,locality?.group)&&
      !(discoverExplicitSearch(query)&&(result?.proposal==="open_explore"||!publicWebContext?.category));
    if(mismatch){locality=null;collecting=null;publicWebContext=null;}
    if(result?.status==="ok"){
      if(row?.role==="user"){delete row.failed;delete row.failureText;}
      workerUi();
      push("assistant",result.reply,result.toolOnly?"tool_receipt":"workers",null,followup);
      if(mismatch){followNext=true;paint();return;}
      // A reaction to a shown result adds no lookup, offer or planner step.
      if(webSearch?.kept){followNext=true;paint();return;}
      // A literal public question can attach app evidence, never a provider
      // lookup or an inferred execution argument from the assistant reply.
      if(answerable(row,query,target)){
        collecting=null;locality=null;
        return showPublicAnswer(answerIntent,target,ticket);
      }
      // No provider search on a chat turn: the model may offer a separate,
      // user-confirmed regional/category lookup, never generate its query.
      if(permission.dialogueFirst&&permission.webSearch===true&&tavilyPropose(result.proposal)){
        const criteria=publicWebContext&&publicWebContext.expires>Date.now()?publicWebContext:null;
        webSearch={stage:"offer",district:criteria?.district||"",category:criteria?.category||"",preference:"none",consent:false,turn:ticket,expires:criteria?.expires||Date.now()+120000};
        // Typed model offer is not a map search or permission to send data.
        // Keep existing course intact and wait for explicit public selection.
        followNext=true;paint();return;
      }
      let nearby=null;
      if(permission.dialogueFirst){
        pending=true;workersPending=true;
        nearby=await placeOffer(query,result.proposal,ticket,target);
        if(!current()||ticket!==turn||target!==workers)return;
        pending=false;workersPending=false;
        if(nearby){collecting=null;contextPreview=nearby;}
        else if(locality?.required)collecting=null;
        else offerAction(result.proposal,query,ticket);
        // An independently grounded public request should not become an
        // empty promise when the model produces prose without an action.
        offerPublicWebFallback(ticket);
        if(result.toolOnly&&!webSearch&&!contextPreview){
          workerUi("제안에 필요한 장소나 지역을 확인할 수 없어요. 조건을 조금 더 알려 주세요.");
        }
        followNext=true;paint();return;
      }
      const navigation={open_explore:["explore","장소 찾기"],open_date:["plans","데이트"],open_movies:["movies","영화"],open_events:["events","공연·행사"],open_saved:["saved","저장한 장소"]};
      const targetRoute=Object.hasOwn(navigation,result.proposal)?navigation[result.proposal]:null;
      if(targetRoute)contextPreview={type:"aiNavigation",expires:Date.now()+120000,route:targetRoute[0],label:targetRoute[1]+" 화면에서 더 확인해 볼까요?",button:targetRoute[1]+" 열기",ticket};
      if(result.proposal==="preview_course"&&followup==="course"&&waiting?.field==="preference"&&waiting.appPrompt&&waiting.explicitCourse&&
          waiting.options.providerAllowed!==false&&waiting.options.area){
        contextPreview={type:"aiCourse",label:"앱에서 확인한 공개 장소로 코스를 미리 볼 수 있어요.",button:"코스 미리보기",ticket,
          criteria:waiting,expires:Date.now()+120000};
      }
    }
    else {
      if(permission.dialogueFirst&&row?.role==="user"&&row.text===query){
        row.failed=result?.status||"unavailable";
        if(target.enabled()&&(result?.recoverable===true||workersChatTransient(result?.status)&&target.cooldownStatus())){
          retryTurn={row,target,ticket,followup};
        }
      }
      if(result?.recoverable===true&&workers?.enabled()){
        const reason=chatFailureLines[result.status]||"AI 답변을 확인하지 못했어요.";
        const failureText=!result.semantic&&answerable(row,query,target)&&!answerIntent.need?
          reason+" 다시 보내지 않고 앱에서 확인한 정보만 보여 드려요.":
          !result.semantic&&permission.webSearch&&publicWebContext?.expires>Date.now()?
          reason+" 다시 보내지 않고 아래에서 출처를 찾을 수 있어요.":
          reason+(result.semantic?" 검색은 실행하지 않았어요. 다시 물어봐 주세요.":" 대화 연결은 유지했어요. 새 메시지를 보내거나 다시 보내기를 눌러 주세요.");
        if(row?.failed){row.failureText=failureText;workerUi();}
        else workerUi(failureText);
        // A failed model turn is still not permission to search; the app
        // can offer the independently validated public lookup without
        // inventing an assistant message or retrying the provider.
        if(permission.dialogueFirst&&!result.semantic){
          offerPublicWebFallback(ticket);
          if(webSearch)retryTurn=null;
        }
      }else if(result?.recoverable===true&&workers?.canSend?.()){
        workerUi("AI 연결 확인에 실패했어요. 대화 기록은 유지했어요. 다음 메시지를 보내면 다시 연결을 확인해요.");
      }else if(workersChatTransient(result?.status)&&workers?.enabled()){workerUi(workersChatConnectionMessage(result.status));}
      else if(result?.status==="quota"){resetWorkers(true);workerUi(workersChatConnectionMessage("quota",result.quotaReason));}
      else if(result?.status==="private")workerUi("개인정보가 포함된 메시지는 외부 AI로 보내지 않아요.");
      else{resetWorkers(true);workerUi(workersChatConnectionMessage(result?.status));}
      if(permission.dialogueFirst&&!workers?.enabled()){locality=null;collecting=null;}
      if(!permission.dialogueFirst)push("assistant",result?.status==="quota"?workersChatConnectionMessage("quota",result.quotaReason):workersChatTransient(result?.status)&&workers?.enabled()?workersChatConnectionMessage(result.status):"AI 답변을 받지 못했어요. 장소 찾기나 일정 확인은 계속 도와드릴 수 있어요.","",null,followup);
    }
    // The model answer is the single reply; the local pending field is
    // retained without appending a second canned clarification.
    // A passing AI failure still leaves the app's own public data readable.
    if(result?.status!=="ok"&&!result?.semantic&&(result?.recoverable===true||workersChatTransient(result?.status))&&
       answerable(row,query,workers)&&!answerIntent.need){
      return showPublicAnswer(answerIntent,workers,ticket);
    }
    followNext=true;paint();
  }
  // One explicit recommendation action may attempt one existing chooser.
  // No second provider after a failure, consent revocation or quota cooldown.
  async function selectVerifiedCourse(next,rows,candidates,ticket,accept=()=>true,slots=rows.map((_,i)=>i),guard=()=>true){
    const available=()=>current()&&ticket===turn&&guard();
    if(!available())return {stale:true};
    if(!window.DanduriWeb||window.DanduriNative||window.location?.protocol!=="https:"||!pairReady()||
        next.providerAllowed===false||discoverChoiceQuota===quotaScope||permission.declined||
        permission.status==="quota"||workers?.cooldownStatus?.())return {};
    const usingWorkers=Boolean(workers?.enabled()&&permission.consentVersion===4),target=workers;
    // An opted-in provider that is disconnected/cooling down is not an
    // invitation to spend another provider's quota.
    if(permission.consent&&!usingWorkers)return {};
    const alternatives=discoverCourseAlternatives(next,rows,candidates,accept,slots);
    if(alternatives.length<2)return {};
    if(waiting){waiting.explicitCourse=false;snapshot();}
    chooserPending=true;paint();
    const controller=new AbortController(),cancel=()=>controller.abort();
    n.cancelDiscoverProvider=cancel;
    let selected;
    try{
      selected=await discoverProviderChoose(alternatives,discoverChoiceIntent(next.text),{
        signal:controller.signal,current:()=>available()&&(!usingWorkers||workers===target&&target.enabled()),quotaScope,
        ...(usingWorkers?{narrative:true,post:async(body,signal)=>{
          try{return await workersChatPost(body.capability?body:{...body,consent:true,consentVersion:3,narrativeVersion:1},signal);}
          catch(error){
            const status=workersChatFailureStatus(error);
            if(available()&&workers===target&&target.enabled()&&!signal.aborted){
              if(workersChatTransient(status)){
                const seconds=Number.isInteger(error.retryAfter)&&error.retryAfter>=1&&error.retryAfter<=60?error.retryAfter:60;
                permission.cooldown={status,until:Date.now()+seconds*1000};
                workerUi(workersChatConnectionMessage(status));
              }else if(status==="quota")workerUi(workersChatConnectionMessage(status,error.quotaReason));
            }
            if(status==="quota")return {quotaReached:true};
            throw error;
          }
        }}:{})});
      if(!available()||controller.signal.aborted||usingWorkers&&(workers!==target||!target.enabled()))return {stale:true};
      if(!selected)return {};
      if(!accept(selected.rows)||!discoverCourseAllowed(next,selected.rows)||!selected.rows.every(p=>ga(p.id)===p))return {};
      return {...selected,source:usingWorkers?"workers":"gemini"};
    }finally{cancel();if(ticket===turn)chooserPending=false;if(n.cancelDiscoverProvider===cancel)delete n.cancelDiscoverProvider;}
  }
  const aiCourseReply=(selected,next,rows)=>selected.commentary?
    selected.commentary+"\nAI가 고른 "+_(next.area)+" "+rows.length+"곳 · "+selected.reason.replace(/^후보 중 /,"")+". ":
    _(next.area)+"에서 "+rows.length+"곳을 골랐어요. "+(selected.source==="workers"?"AI가 확인된 공개 후보 중 ":"Gemini가 검증된 공개 후보 중 ")+selected.reason.replace(/^후보 중 /,"")+"를 골랐어요.";
  async function replaceCourseSlot(slotEdit,guard=()=>true){
    const {slot,group}=slotEdit;
    if(slot<0||slot>=places.length||!group){push("assistant","몇 번째 장소를 바꿀까요? ‘2번만 바꿔줘’처럼 말해 주세요.");paint();return;}
    const old=places.slice(),criteria=options,catalogue=discoverPublicCandidates(criteria.area);
    const candidates=catalogue.filter(p=>p.group===group&&!old.some(q=>q.id===p.id));
    const accept=rows=>rows.length===old.length&&rows.every((p,i)=>i===slot?p.group===group&&!old.some(q=>q.id===p.id):p.id===old[i].id);
    const choice=candidates.find(p=>discoverCourseAllowed(criteria,old.map((q,i)=>i===slot?p:q)));
    if(!choice){push("assistant","같은 조건에서 바꿀 수 있는 장소가 없어요. 기존 코스는 그대로예요.");paint();return;}
    const local=old.map((q,i)=>i===slot?choice:q);
    pending=true;const ticket=++turn;paint();
    try{
      const selected=await selectVerifiedCourse(criteria,local,catalogue,ticket,accept,[slot],()=>guard()&&options===criteria&&places.every((p,i)=>p.id===old[i]?.id));
      if(!guard()||selected.stale||!current()||ticket!==turn)return;
      places=selected.rows||local;waiting=null;
      recommend((selected.source?aiCourseReply(selected,criteria,places)+" ":"기기에서 조건을 비교해 ")+(slot+1)+"번째만 "+he(places[slot])+"으로 바꿨어요. 다른 장소는 유지했어요.",selected.source||"");
    }finally{if(ticket===turn){pending=false;paint();}}
    return;
  }
  function alternateCourse(next,result,candidates){
    const oldIds=new Set(places.map(p=>p.id)),distinct=rows=>rows.some(p=>!oldIds.has(p.id));
    if(!discoverCourseAllowed(next,result.list)||!distinct(result.list)){
      const newOnly=discoverRankedCourse(next,candidates.filter(p=>!oldIds.has(p.id)));
      if(discoverCourseAllowed(next,newOnly.list)&&!newOnly.unmatched?.length)result=newOnly;
      else {const choice=places.flatMap((old,i)=>candidates.filter(p=>p.group===old.group&&!oldIds.has(p.id)).map(p=>places.map((q,j)=>j===i?p:q)))
        .filter(rows=>discoverCourseAllowed(next,rows)).sort((a,b)=>Ke(a)-Ke(b))[0];
        if(choice)result={list:choice,reason:"같은 조건에서 다른 장소를 담은 가까운 동선",unmatched:[]};
      }
    }
    return distinct(result.list)?result:null;
  }
  async function previewModelCourse(preview){
    if(!current())return;
    const proposalWorkers=workers;
    const activeOffer=()=>current()&&Date.now()<preview.expires&&workers===proposalWorkers&&proposalWorkers?.enabled()&&
      (preview.plan?preview.owner===workers&&options===preview.base:
        waiting===preview.criteria&&waiting?.field==="preference"&&waiting.options.providerAllowed!==false);
    if(pending||preview.ticket!==turn||(!preview.plan&&!waiting?.explicitCourse)||!activeOffer()){paint();return;}
    if(preview.slot)return replaceCourseSlot(preview.slot,activeOffer);
    let next=preview.plan||waiting.options;
    const tastes=preview.plan&&!preview.alternate&&!preview.base&&!session.tastesPaused&&preferenceStore?.ready&&preferenceStore.profile
      ?discoverWithPreferences(next,preview.query,preferenceStore.profile):null;
    if(tastes?.labels.length)next=tastes.options;
    if(!next.area||next.missingDate||next.conflictingArea||next.conflictingDate||next.conflictingPreference||next.conflictingQuantity||
       next.count<2||next.count>4||!/^\d{4}-\d{2}-\d{2}$/.test(next.date)||!Number.isFinite(Date.parse(next.date))||new Date(next.date).toISOString().slice(0,10)!==next.date||next.date<seoulDay()){paint();return;}
    pending=true;const ticket=++turn;paint();
    let timeout;
    try{
      if(!$().length)await Promise.race([ke(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("catalog_timeout")),12000);}),new Promise(resolve=>{cancelCatalog=resolve;})]);
      if(ticket!==turn||!activeOffer())return;
      const candidates=discoverPublicCandidates(next.area);
      let result=discoverRankedCourse(next,candidates);
      if(preview.alternate)result=alternateCourse(next,result,candidates);
      if(!result){N("다른 코스를 찾지 못했어요. 기존 코스는 그대로예요.");return;}
      if(!discoverCourseAllowed(next,result.list)||result.unmatched?.length||
          !result.list.every(p=>ga(p.id)===p&&be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p))){
        N("조건에 맞는 공개 장소가 충분하지 않아요. 기존 코스는 그대로예요.");return;
      }
      const oldIds=new Set(places.map(p=>p.id));
      const accept=rows=>!preview.alternate||rows.some(p=>!oldIds.has(p.id));
      const selected=await selectVerifiedCourse(next,result.list,candidates,ticket,accept,undefined,activeOffer);
      if(selected.stale||ticket!==turn||!activeOffer())return;
      collecting=null;
      places=selected.rows||result.list;options=discoverAcceptedOptions(next);waiting=null;
      recommend(selected.source?aiCourseReply(selected,next,places):tastes?.labels.length?"기기 추천 · 저장한 취향을 참고했어요.":"앱에서 찾은 코스 미리보기 · 기기 추천",selected.source||"local_tool");
    }catch{if(current()&&ticket===turn)N("장소 목록을 확인하지 못했어요. 기존 코스는 그대로예요.");}
    finally{clearTimeout(timeout);if(ticket===turn){cancelCatalog=null;pending=false;followNext=true;paint();}}
  }
  const snapshot=()=>{
    if(discoverSession!==session)return;
    session.options=options?discoverAcceptedOptions(options):null;
    session.ids=places.map(p=>p.id);
    session.messages=[...messages];session.waiting=discoverWaitingSnapshot(waiting);
    session.ambiguousQuery=ambiguousQuery&&discoverSafeQuery(ambiguousQuery)&&!discoverChoicePrivate(ambiguousQuery)?ambiguousQuery:"";
    session.scrollTop=scroll.scrollTop||0;
  };
  const cancelTurn=()=>{grounded.cancel("left");nextTurn?.cancel("left");clearWebSearch();loadingPublicPlaces=false;turn++;cancelCatalog?.();cancelCatalog=null;n.cancelDiscoverProvider?.();};
  const stopView=(discard=false)=>{
    if(!active)return;
    if(disclosure.open){disclosure.onclose=null;disclosure.close();}
    clearTimeout(cooldownTimer);retryTurn=null;draftInput.oninput=null;
    locality=null;collecting=null;cancelTurn();contextPreview=null;workers?.dispose(!discard,!discard);
    if(contextChip){contextChip.hidden=true;contextChip.innerHTML="";}
    if(discard){
      nextTurn?.forget();pendingConsent=null;options=null;places=[];messages=[];waiting=null;ambiguousQuery="";
      session.options=null;session.ids=[];session.messages=[];session.waiting=null;session.ambiguousQuery="";session.scrollTop=0;
      // Erase sensitive conversation immediately even if account changes do
      // not rebuild the visible DOM until a later authentication response.
      log.innerHTML="";k("#discover-query").value="";k("#discover-new-chat").hidden=true;
      k(".discover-chat").dataset.active="false";k(".discover-chat-hero").hidden=false;
      companion.dataset.state="idle";if(heart)heart.className="discover-heart idle";
      k("#discover-hero-slot")?.append?.(companion);refreshMotion();
    }else{
      if(pendingConsent){push("assistant","외부 AI에 이 메시지를 보내지 않았어요.");pendingConsent=null;}
      if(pending)push("assistant","화면이 바뀌어 추천을 중단했어요. "+(places.length?"이전 코스는 그대로예요. ":"")+"다시 요청해 주세요.");
      snapshot();
    }
    pending=false;workersPending=false;active=false;syncComposer();statusRow.hidden=true;
    if(n.refreshDiscoverPreferenceAccess===refreshTaste)delete n.refreshDiscoverPreferenceAccess;
    if(n.stopDiscoverView===stopView)delete n.stopDiscoverView;
  };
  n.stopDiscoverView=stopView;
  function answerable(row,query,target){
    return Boolean(permission.dialogueFirst&&answerIntent&&answerIntent.expires>Date.now()&&
      row?.role==="user"&&row.text===query&&target?.enabled()&&permission.consent&&pairReady());
  }
  async function showPublicAnswer(intent,target,ticket){
    const day=seoulDay(),controller=new AbortController();
    const state={intent,stage:"loading",turn:ticket,district:intent.district,category:intent.category,
      eventDay:day,preference:"none",consent:false,sources:[],controller,expires:intent.expires};
    webSearch=state;
    // A date the feed cannot be filtered by is said plainly; nothing is read.
    if(intent.unsupportedDate){state.stage="date";state.controller=null;followNext=true;paint();return;}
    // Missing area: ask for it in the chat. Nothing is read or sent.
    if(intent.need){state.stage="ask";state.controller=null;followNext=true;paint();return;}
    const currentAnswer=()=>current()&&webSearch===state&&ticket===turn&&workers===target&&target.enabled()&&
      permission.consent&&pairReady()&&answerIntent===intent;
    followNext=true;paint();
    let timer;
    try{
      if(!currentAnswer())return;
      const stopped=new Promise(resolve=>{
        controller.signal.addEventListener("abort",()=>resolve(null),{once:true});
        timer=setTimeout(()=>controller.abort(),intent.type==="places"?8000:32000);
      });
      const result=await Promise.race([readPublicAnswer(intent,day,controller.signal),stopped]);
      if(!currentAnswer()||controller.signal.aborted||day!==seoulDay()||Date.now()>=intent.expires)return;
      if(intent.type==="events")state.official=result;
      else if(intent.type==="places"){state.rows=result?.rows;state.wide=result?.wide;}
      else state.rows=result;
    }catch{
      // Fail closed. The genuine chat reply stays readable on lookup failure.
    }finally{
      clearTimeout(timer);
      if(currentAnswer()){
        state.stage="results";state.controller=null;state.keepUntil=Date.now()+600000;followNext=true;paint();
      }
    }
  }
  function renderWebSearch(){
    const state=webSearch;
    if(state?.kept&&!pending)state.turn=turn;
    if(!state||pending||state.turn!==turn||typeof document==="undefined"||!document.createElement)return;
    const section=document.createElement("section");
    section.className="discover-course-preview discover-web-search";
    const intent=state.intent;
    section.setAttribute("aria-label",intent?"앱에서 확인한 추천 정보":"웹 출처 검색");
    const add=(tag,text,parent=section)=>{
      const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
    };
    const live=()=>current()&&webSearch===state&&state.turn===turn&&section.isConnected;
    const retainedFresh=()=>!state.kept||Number.isFinite(state.keepUntil)&&Date.now()<state.keepUntil;
    const expireRetained=()=>{
      if(retainedFresh())return false;
      if(live()){followNext=true;paint();}
      return true;
    };
    const button=(text,cls,action)=>{
      const node=add("button",text);node.type="button";node.className=cls+" wide";
      node.onclick=event=>{if(live())return action(event);};return node;
    };
    const changeStage=stage=>{state.stage=stage;followNext=true;paint();};
    const mapFallback=()=>{clearWebSearch();resetExplorer();H("explore");};
    const eventSearch=["exhibition","performance","event"].includes(state.category);
    const query=tavilyPublicQuery(state.district,state.category,state.preference);
    const disclosureNote=()=>{
      const description=add("p","Tavily에 검색 조건만 보내요. 해외 보관·서비스 개선·다른 검색 서비스 전송이 가능해요. ");
      description.className="web-description";
      const details=add("button","자세히 보기",description);
      details.type="button";details.className="disclosure-link";details.setAttribute("aria-haspopup","dialog");
      details.onclick=()=>{if(live())showDisclosure(details,true);};
    };
    const offerExternal=()=>{
      if(!permission.webSearch||!query||Date.now()>=state.expires)return;
      button("웹에서도 찾아보기","secondary",()=>{
        if(expireRetained()||!workers?.enabled()||!permission.webSearch||!pairReady())return;
        if(Date.now()>=state.expires){
          if(!section.querySelector?.(".web-expired")){
            const note=add("p","시간이 지나 여기서는 웹 검색을 열 수 없어요. 질문을 다시 보내 주세요.");
            note.className="meta web-expired";note.setAttribute("role","status");
          }
          return;
        }
        webSearch={stage:"offer",turn:state.turn,district:state.district,category:state.category,
          expires:state.expires,preference:"none",consent:false,range:state.intent?.range};
        followNext=true;paint();
      });
    };
    const phase={offer:"검색 전",choose:"조건 선택",preview:"전송 확인",loading:state.loadingMode==="search"?"검색 중":"검색어 준비 중",
      results:"검색 완료",error:"검색 중단"};
    const eventResults=eventSearch&&state.stage==="results";
    if(eventResults||intent)section.className+=" web-event-results";
    const noun=intent&&(intent.kind==="맛집"?"음식점":intent.kind);
    const label=intent?(intent.type==="movies"?"국내 영화":intent.need?noun+" 찾기":
      (intent.type==="places"&&intent.area&&!state.wide?intent.area:intent.district)+" "+noun):eventResults?query:"웹 출처 검색";
    const heading=add("strong",label);heading.className="web-tool-heading";
    const badge=add("span",phase[state.stage],heading);badge.setAttribute("role","status");
    badge.className="web-tool-badge";
    if(intent)badge.textContent=state.stage==="loading"?"확인 중":state.stage==="ask"?"동네 확인":state.stage==="date"?"날짜 확인":"앱 정보";
    // Not tied to this DOM node: a repaint behind an open sheet must not
    // silently disable its explicit "일정에 추가". Clicks also check live().
    const answerValid=()=>current()&&webSearch===state&&state.turn===turn&&workers?.enabled()&&pairReady()&&retainedFresh()&&
      (answerIntent===intent||state.kept===true&&permission.consent)&&
      state.eventDay===seoulDay()&&state.stage==="results"&&!pending;
    if(!retainedFresh()){
      badge.textContent="확인 만료";
      add("p","시간이 지나 앞에서 본 확인 정보를 닫았어요. 질문을 다시 보내 주세요.").setAttribute("role","status");
    }else if(intent&&state.stage==="date"){
      add("p","그 날짜 표현으로는 아직 행사를 거를 수 없어요. ‘오늘’, ‘내일’, ‘이번 주말’, ‘토요일’처럼 말해 주세요.");
      add("p","이 메시지는 외부 AI로 보내지 않았고, 행사 자료도 조회하지 않았어요.").className="meta";
    }else if(intent&&state.stage==="ask"){
      add("p","어느 동네에서 볼까요? ‘성수’처럼 동네 이름만 보내 주세요.");
    }else if(intent&&state.stage==="loading"){
      add("p",intent.type==="events"?"서울시 행사 정보를 확인하고 있어요…":intent.type==="places"?
        "장소 목록을 확인하고 있어요…":"영화 정보를 확인하고 있어요…").setAttribute("role","status");
    }else if(intent&&intent.type!=="events"){
      const movies=intent.type==="movies",rows=state.rows;
      if(!rows?.length){
        add("p",!rows?"지금은 자료를 불러올 수 없어요.":movies?"확인할 수 있는 영화가 없어요.":
          "이 지역에서 조건에 맞는 장소를 찾지 못했어요.").setAttribute("role","status");
      }else{
        badge.textContent=movies?"영화 "+rows.length+"편":"장소 "+rows.length+"곳";
        if(movies&&intent.area)add("p",intent.area+" 영화관별 상영 정보는 확인하지 못해 국내 전체 기준으로 보여 드려요.").className="meta";
        if(state.wide)add("p",intent.area+" 주변으로 좁힐 수 없어 "+intent.district+" 전체 목록에서 골랐어요.").className="meta";
        for(const row of rows){
          const place=movies?null:ga(row.id);
          if(!movies&&(!place||!be(place.id)||place.custom||transientDatePlace(place)||!hasPoint(place)))continue;
          const item=add("article","");item.className="discover-web-source web-official";
          const title=movies?row.title:he(place);
          add("strong",title,item).className="web-event-title";
          if(!movies)add("p",place.address,item);
          add("p",movies?row.reason:row.label+" · "+row.reason,item).className="web-reason";
          const actions=add("div","",item);actions.className="web-event-actions";
          if(!movies){
            const map=add("a","지도 보기",actions);
            map.className="secondary";map.target="_blank";map.rel="noopener noreferrer";map.referrerPolicy="no-referrer";
            map.href="https://map.kakao.com/link/map/"+encodeURIComponent(title)+","+place.lat+","+place.lng;
            map.onclick=event=>{if(!live()||expireRetained())event.preventDefault();};
          }
          const draft=add("button",movies?"영화 데이트 초안 만들기":"일정에 담기",actions);
          draft.type="button";draft.className="primary";
          draft.onclick=()=>{
            if(!live()||expireRetained()||!answerValid()||!state.rows.includes(row))return;
            if(movies)editCouplePlan(null,{title:(title+" 영화 데이트").slice(0,72),placeHint:"관람할 영화관을 검색해 골라 주세요."});
            else if(ga(row.id)===place&&be(place.id)&&!place.custom&&!transientDatePlace(place))
              appendToDate([place],()=>45,true);
          };
          const footer=add("div","",item);footer.className="web-event-footer";
          const source=add("a",(movies?row.source:"© OpenStreetMap")+" ↗",footer);
          source.href=movies?row.url:As(place.id);source.target="_blank";source.rel="noopener noreferrer";source.referrerPolicy="no-referrer";
          source.setAttribute("aria-label",title+" 출처 보기");
        }
        add("p",movies?"극장별 상영 시간은 예매 전에 확인해 주세요.":
          (intent.today?"지금 영업 중인지는 확인하지 못했어요. ":"")+"평점·후기 순위가 아니에요. 방문 전 영업 여부를 확인해 주세요.").className="meta";
        if(movies&&rows[0].source==="TMDB"){
          const credit=add("aside","");credit.className="movie-credit";
          const logo=add("img","",credit);logo.src="./tmdb-credit.svg";logo.alt="TMDB";logo.width=56;
          add("p","This product uses the TMDB API but is not endorsed or certified by TMDB.",credit);
        }
      }
      offerExternal();
    }else if(state.stage==="offer"&&query&&eventSearch){
      section.className+=" web-choose web-direct";
      heading.textContent="전송할 검색어";heading.append(badge);
      add("strong",query).className="web-query";
      add("p",state.district+" 전체에서 찾아요. 아직 검색하지 않았어요.").className="meta";
      disclosureNote();
      const check=add("label","");check.className="discover-web-consent";
      const input=document.createElement("input");input.type="checkbox";input.checked=false;
      state.consent=false;
      check.append(input,document.createTextNode("이 검색어를 확인했고 전송에 동의해요."));
      const submit=button("웹 검색과 서울시 행사 확인","primary",()=>{
        if(!input.checked||!state.consent||state.stage!=="offer"||query!==tavilyPublicQuery(state.district,state.category,state.preference))return;
        return requestWebSearch(state,"preview",query);
      });
      submit.disabled=true;submit.className+=" web-direct-submit";
      input.onchange=()=>{if(live()&&state.stage==="offer"){
        state.consent=input.checked;submit.disabled=!input.checked;
        if(input.checked)section.lastElementChild?.scrollIntoView?.({block:"nearest"});
      }};
      button("조건 변경","secondary",()=>{if(state.stage==="offer"){state.consent=false;changeStage("choose");}});
    }else if(state.stage==="offer"){
      add("p",state.appFallback?"아직 검색하지 않았어요. 아래에서 웹 출처를 직접 확인해 주세요.":"지역과 종류를 고르면 보낼 검색어를 먼저 보여드려요.");
      if(tavilyPublicQuery(state.district,state.category))add("p",tavilyPublicQuery(state.district,state.category));
      else if(state.category)add("p",tavilyCategories[state.category]+" · 서울에서 볼 지역을 골라 주세요.");
      button("웹 출처도 찾아보기","secondary",()=>{
        if(Date.now()>=state.expires){clearWebSearch();paint();return;}
        changeStage("choose");
      });
    }else if(state.stage==="choose"){
      section.className+=" web-choose";
      disclosureNote();
      const select=(name,label,values,selected,required=true)=>{
        const wrapper=add("label",label);wrapper.className="web-field-"+name;
        const input=document.createElement("select");input.name=name;input.setAttribute("aria-label",label);wrapper.append(input);
        if(required){const blank=add("option","선택해 주세요",input);blank.value="";}
        for(const [value,text] of values){const o=add("option",text,input);o.value=value;}
        input.value=selected;input.onchange=()=>{if(live()){
          state[name]=input.value;hint.textContent="";
          reviewNote.hidden=state.preference!=="reviews";
        }};
      };
      select("district","서울 지역",tavilyDistricts.map(value=>[value,value]),state.district);
      select("category","장소 종류",Object.entries(tavilyCategories),state.category);
      select("preference","검색 방식",Object.entries(tavilyPreferences),state.preference,false);
      const reviewNote=add("p","후기 관련 출처는 실제 후기 수·평점·인기순을 확인한 결과가 아니에요.");
      reviewNote.className="meta";reviewNote.hidden=state.preference!=="reviews";
      const check=add("label","");check.className="discover-web-consent";
      const input=document.createElement("input");input.type="checkbox";input.checked=state.consent;
      input.onchange=()=>{if(live()){
        state.consent=input.checked;hint.textContent="";
        section.lastElementChild?.scrollIntoView?.({block:"nearest"});
      }};
      check.append(input,document.createTextNode("이번 검색어 전송에 동의해요."));
      const hint=add("p","");hint.className="web-hint";hint.setAttribute("role","status");
      button("보낼 검색어 확인","primary",()=>{
        if(!state.consent||!tavilyPublicQuery(state.district,state.category,state.preference)){
          hint.textContent="지역과 종류를 선택하고 위 내용에 동의해 주세요.";return;
        }
        return requestWebSearch(state,"preview");
      });
    }else if(state.stage==="preview"){
      add("p","Tavily에 보낼 검색어");
      add("strong",tavilyPublicQuery(state.district,state.category,state.preference));
      add("p","아직 검색 사이트에 보내지 않았어요. 아래 버튼을 눌러야 검색해요.").className="meta";
      button(eventSearch?"웹 검색과 서울시 행사 확인":"이 검색어로 웹 검색","primary",()=>requestWebSearch(state,"search"));
    }else if(state.stage==="loading"){
      add("p",state.loadingMode==="official"?"서울시 행사와 대조하고 있어요…":state.loadingMode==="search"?"공개 출처를 찾고 있어요…":"전송할 검색어를 확인하고 있어요…").setAttribute("role","status");
    }else if(state.stage==="results"){
      if(!eventSearch)add("p",query);
      if(eventSearch){
        const official=state.official,range=intent?.range||state.range;
        if(range){
          add("p","‘"+range.label+"’ "+range.from+(range.to===range.from?"":" ~ "+range.to)+" 기간과 겹치는 서울시 행사만 골랐어요. 운영 요일·시간은 원문에서 확인해 주세요."+
            (intent?.times?" 시간대는 거르지 못했어요.":"")+(intent?.local?" 이 메시지는 외부 AI로 보내지 않았어요.":"")+
            (state.sources.length?" 웹 링크는 날짜를 거르지 않았어요.":"")).className="meta web-date-note";
        }
        const count=official?official.matched.length+official.candidates.length:0;
        if(!count)add("p",!official?"서울시 행사 정보를 확인하지 못했어요.":"이 조건에 맞는 서울시 행사를 찾지 못했어요.").setAttribute("role","status");
        if(intent&&count&&count<3)add("p","서울시 자료에서 이 조건으로 확인한 행사는 "+count+"건뿐이에요.").className="meta";
        if(count){
          badge.textContent=intent?"서울시 자료 "+count+"건":"확인된 행사 "+count+"건";
          for(const selected of [...official.matched,...official.candidates]){
            const matched=official.matched.includes(selected);
            const item=add("article","");item.className="discover-web-source web-official";
            add("strong",selected.title,item).className="web-event-title";
            add("p",selected.venue+" · "+selected.district,item);
            add("p",selected.start+" ~ "+selected.end,item);
            const when=selected.start>state.eventDay?"개막 예정":selected.end===state.eventDay?"오늘까지":"진행 기간 중";
            const center=intent&&answerAnchor(intent);
            const reason=center?center.label+" 기준점에서 직선 "+Vt(Q(selected,center)):selected.district+" "+selected.kind;
            add("p",reason+" · "+when,item).className="web-reason";
            const actions=add("div","",item);actions.className="web-event-actions";
            const pick=add("button","상세·지도 보기",actions);
            const draft=add("button","일정에 담기",actions);
            pick.type=draft.type="button";pick.className="secondary";draft.className="primary";
            const choose=plan=>{
              const eligible=()=>current()&&webSearch===state&&state.turn===turn&&state.stage==="results"&&retainedFresh()&&
                state.eventDay===seoulDay()&&state.official===official&&(intent?answerValid():permission.webSearch&&workers?.enabled())&&
                (official.matched.includes(selected)||official.candidates.includes(selected));
              if(!live()||expireRetained()||!eligible())return;
              state.eventChoice=selected;
              const valid=()=>eligible()&&state.eventChoice===selected;
              if(plan){
                const place=eventVenueForPlan(selected);
                if(place&&valid()){pickPlanForPlace(place,selected,valid);return;}
              }
              openEvent(selected.id,{verified:selected,valid});
            };
            pick.onclick=()=>choose(false);
            draft.onclick=()=>choose(true);
            const footer=add("div","",item);footer.className="web-event-footer";
            add("small",intent?"서울 열린데이터광장":matched?"웹 출처와 공식 링크 일치":"서울시 별도 후보 · 웹 일치 미확인",footer);
            const link=add("a","서울시 원문 ↗",footer);
            link.href=selected.detail_url||selected.url;link.target="_blank";link.rel="noopener noreferrer";link.referrerPolicy="no-referrer";
            link.setAttribute("aria-label",selected.title+" 서울시 등록 원문 보기");
          }
          add("p","서울 열린데이터광장 · "+state.eventDay+" 기준. 당일 운영은 원문에서 확인해 주세요."+
            (intent?" AI 답변과 별개로 앱이 확인한 정보이며, 후기 수·평점·인기는 확인하지 못했어요.":"")).className="meta";
        }
      }
      if(state.sources.length&&state.preference==="reviews")
        add("p","방문자 후기 관련 웹 출처 · 후기 수, 평점, 인기도를 검증하거나 순위를 매긴 결과는 아니에요. 원문과 영업 여부를 직접 확인해 주세요. 앱 일정에 자동 저장되지 않아요.").className="meta";
      else if(state.sources.length&&!eventSearch)add("p","웹 출처예요. 일정에 담기 전 공식 정보를 확인해 주세요.").className="meta";
      if(!intent&&!state.sources.length)add("p","웹 검색 결과가 없어요.");
      const hasEvents=state.official&&(state.official.matched.length||state.official.candidates.length);
      const links=hasEvents&&state.sources.length?add("details",""):section;
      if(links!==section)add("summary","웹 출처 "+state.sources.length+"개 보기",links);
      if(eventSearch&&state.sources.length&&!state.official?.matched.length)
        add("small","웹에서 찾은 링크 · 공식 행사 미확인",links).className="web-links-label";
      for(const source of state.sources){
        const card=add("article","",links);card.className="discover-web-source";
        add("strong",source.title,card);
        if(source.snippet)add("p",source.snippet,card);
        add("small",new URL(source.url).hostname,card).className="web-source-host";
        const a=add("a","원문 보기 ↗",card);
        a.href=source.url;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";
        a.className="web-original-link";
        a.setAttribute("aria-label",source.title+" 원문 보기");
      }
      if(intent)offerExternal();
      else button("앱에서 장소 찾기","secondary",mapFallback);
    }else{
      const text={disabled:"웹 검색이 아직 연결되지 않았어요.",quota:"무료 웹 검색 한도 또는 이용 중인 요청으로 잠시 사용할 수 없어요.",scope:"로그인이나 커플 연결을 다시 확인해 주세요.",cancelled:"웹 검색이 중단됐어요.",unavailable:"웹 검색에 연결하지 못했어요."};
      add("p",text[state.status]||text.unavailable).setAttribute("role","status");
      button("앱에서 장소 찾기","secondary",mapFallback);
    }
    button(["results","error","ask","date"].includes(state.stage)?"닫기":"취소","secondary",event=>{
      clearWebSearch();paint();restoreComposerFocus(event);
    });
    log.append(section);
  }
  async function requestWebSearch(state,mode,confirmedQuery=""){
    const {district,category,preference}=state;
    const query=tavilyPublicQuery(district,category,preference);
    const event=["exhibition","performance","event"].includes(category);
    const scoped=()=>current()&&webSearch===state&&state.turn===turn&&permission.webSearch===true&&
      workers?.enabled()&&state.consent===true&&query===tavilyPublicQuery(state.district,state.category,state.preference);
    if(!query||!scoped()||state.controller||
       (confirmedQuery?(!event||confirmedQuery!==query||mode!=="preview"||state.stage!=="offer"):
         state.stage!==(mode==="preview"?"choose":"preview")))return;
    if(Date.now()>=state.expires){state.stage="error";state.status="scope";paint();return;}
    const controller=new AbortController(),started=Date.now();
    const valid=()=>scoped()&&state.controller===controller&&!controller.signal.aborted;
    state.controller=controller;state.stage="loading";
    let timeoutId;
    const stepRequest=(step,run)=>{
      state.loadingMode=step;followNext=true;paint();
      clearTimeout(timeoutId);
      if(!valid())return null;
      return Promise.race([run(),new Promise(resolve=>{
        timeoutId=setTimeout(()=>{controller.abort();resolve(null);},step==="official"?32000:27000);
      })]);
    };
    const request=(step,ticket)=>stepRequest(step,()=>tavilyWebRequest({
      mode:step,district,category,preference,consent:true,ticket,signal:controller.signal
    }));
    try{
      let result=await request(mode,state.ticket);
      if(!valid())return;
      if(result.status==="ok"&&mode==="preview"){
        if(!confirmedQuery){
          state.ticket=result.ticket;state.stage="preview";state.expires=started+170000;return;
        }
        // The user already checked the exact local query and clicked Search.
        // The server must echo that identical query and sign a single ticket.
        if(Date.now()>=state.expires){state.stage="error";state.status="scope";return;}
        result=await request("search",result.ticket);
        if(!valid())return;
      }
      if(result.status!=="ok"){state.stage="error";state.status=result.status;return;}
      state.sources=result.sources;delete state.ticket;
      if(event){
        const day=seoulDay();
        const official=await stepRequest("official",()=>tavilyOfficialResults({
          sources:state.sources,district,category,today:day,signal:controller.signal,
          filter:state.range?row=>answerInRange(row,state.range):null
        }));
        if(!valid())return;
        state.official=day===seoulDay()?official:null;state.eventDay=day;
      }
      state.stage="results";
    }finally{
      clearTimeout(timeoutId);
      if(current()&&webSearch===state&&state.turn===turn&&state.controller===controller){
        state.controller=null;state.keepUntil=Date.now()+600000;
        if(state.stage==="loading"){
          if(state.sources&&scoped()){state.official=null;state.stage="results";}
          else{state.stage="error";state.status=scoped()?"unavailable":"scope";}
        }
        followNext=true;paint();
      }
    }
  }
  // Carries the current pose into the next expression instead of snapping.
  function easeHeart(){
    const media=heart?.querySelector?.(".discover-heart-media");
    if(!media?.animate||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return null;
    const from=getComputedStyle(media).transform;
    return ()=>media.animate([{transform:from},{transform:"none"}],{duration:260,easing:"ease-out"});
  }
  function paint() {
    if(!current())return;
    syncComposer();
    paintContextChip();
    const before=companion.getBoundingClientRect?.();
    companion.getAnimations?.().forEach(animation=>animation.cancel());
    const oldTop=scroll.scrollTop||0;
    const nearBottom=followNext||(scroll.scrollHeight||0)-(scroll.clientHeight||0)-oldTop<64;
    followNext=false;
    companion.remove?.();
    k(".discover-chat").dataset.active=String(messages.length>0);
    k(".discover-chat-hero").hidden=messages.length>0;
    newChat.hidden=messages.length===0;updateTools();
    const cards=[];
    const latestCourse=messages.findLastIndex(m=>m.course);
    function renderNearby(result,i){
      if(!result)return "";
      const rows=result.ids.map(ga);
      if(!rows.every(p=>p&&be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p)))return "";
      const suffix="-near-"+i;
      cards.push({suffix,places:rows,nearby:result});
      return '<section class="discover-course-preview">'+rows.map((p,j)=>
        '<article class="venue-result"><div class="search-result">'+placeThumbnail(p)+'<strong>'+h((j+1)+". "+he(p))+
        '</strong><small>'+h(discoverGroupWords[p.group]+" · "+(result.center?Vt(Q(p,result.center))+" · ":"")+dateAddressLabel(p))+
        '</small></div><div class="venue-row-actions">'+T("https://map.kakao.com/link/map/"+encodeURIComponent(he(p))+","+p.lat+","+p.lng,"카카오맵에서 보기")+
        (pairReady()?'<button type="button" class="secondary" id="near-add-'+i+'-'+j+'">일정 초안에 담기</button>':'')+'</div></article>').join("")+
        (rows.length?'<button type="button" class="secondary wide" id="discover-course-map'+suffix+'">지도에서 보기</button>':'')+
        '<button type="button" class="secondary wide" id="near-search-'+i+'">다른 장소 검색</button></section>';
    }
    function renderCourse(course,i){
      if(!course)return "";
      const {options,estimate,ids}=course,places=ids.map(id=>ga(id));
      if(options.date<seoulDay()||!places.every(p=>p&&be(p.id)&&!p.custom&&!transientDatePlace(p)&&hasPoint(p))||
         !discoverCourseAllowed(options,places))return '<p class="meta">날짜나 장소 정보가 바뀌었어요. 다시 추천받아 주세요.</p>';
      const suffix=i===latestCourse?"":"-"+i;
      cards.push({suffix,places,options});
      return '<section class="discover-course-preview" data-course-turn="'+i+'"><div class="discover-course-title"><span>우리의 데이트 코스</span><small>'+places.length+'곳</small></div>'+'<p class="meta">영업시간·가격은 방문 전에 확인해 주세요. 가격·이동 시간은 계획용 추정치예요.</p>'+
       '<p class="meta discover-course-conditions">'+h([_(options.area),options.date,options.start,places.length+"곳",options.indoors?"실내 우선":"",
       ...(options.groups||[]).map(g=>discoverGroupWords[g]+(options.groupCounts?.[g]?" "+options.groupCounts[g]+"곳":"")),...(options.excluded||[]).map(g=>discoverGroupWords[g]+" 제외"),
       options.time!=null?"전체 "+options.time+"분 이내":"",
       options.cost!=null?"두 사람 "+options.cost.toLocaleString("ko-KR")+"원 이내(추정)":""
       ].filter(Boolean).join(" · "))+'</p><p class="meta">'+h("예상 "+estimate.minutes+"분 · 두 사람 "+(estimate.cost==null?"비용 미정":estimate.cost.toLocaleString("ko-KR")+"원"))+'</p>'+courseRecommendationCards(places,options)+(suffix?"":'<p class="meta">‘2번만 바꿔줘’처럼 요청하면 나머지 장소는 유지해요.</p>')+
       '<button type="button" id="discover-course-map'+suffix+'" class="secondary wide">코스 지도 보기</button>'+
       (pairReady()?(existing?'<p class="meta">작성 중인 일정의 날짜·시간은 그대로 유지돼요.</p>':"")+'<button type="button" id="discover-course-apply'+suffix+'" class="primary wide">'+(existing?"작성 중인 일정에 장소 추가":"데이트에 담고 확인하기")+'</button>':
        '<button type="button" id="discover-course-apply'+suffix+'" class="primary wide">코스 확인하기</button>')+'</section>';
    }
    const existing=pairReady()&&Boolean(storedDateDraft());
    const lastReply=messages.findLastIndex(m=>m.role==="assistant");
    const retry=retryTurn;
    const picker=!pending&&!contextPreview&&!webSearch&&permission.webSearch===true&&
      publicWebContext?.expires>Date.now()&&!publicWebContext.district&&publicWebContext.category&&
      messages.at(-1)?.source==="workers"&&workers?.enabled()?publicWebContext:null;
    // A turn that ends on the user's own message still shows the one companion.
    const unanswered=!pending&&messages.at(-1)?.role==="user",latestReply=pending||unanswered?-1:lastReply;
    log.innerHTML=messages.map((m,i)=>m.role==="user"?'<p class="assistant-message user">'+h(m.text)+'</p>'+
      (m.failed?'<div class="discover-failed-turn"><small>'+h(chatFailureLabels[m.failed]||"답변 미수신")+'</small>'+
        (retry?.row===m&&i===messages.length-1?'<button type="button" class="secondary" id="discover-retry-turn">다시 보내기</button>':'')+'</div>':''):
      '<div class="discover-reply-row'+(i===latestReply?' latest':'')+'">'+(i===latestReply?'<span id="discover-reply-slot"></span>':'')+
      '<div class="discover-reply-content"><p class="assistant-message reply">'+h(m.text)+'</p>'+(m.source==="workers"&&!m.course?'<small class="workers-reply-label">AI 답변</small>':(m.source==="local_tool"||m.course&&!["workers","gemini"].includes(m.source))?'<small class="meta discover-reply-note">앱 결과 · 저장 전</small>':'')+
      (Object.hasOwn(discoverAnswerNotice,m.notice)?'<small class="meta discover-reply-note">'+h(discoverAnswerNotice[m.notice])+'</small>':'')+
      (m.source==="grounded"?'<small class="meta discover-reply-note">'+(groundedCards.get(m)?.turnCard?"앱 검색 · 저장 전":groundedCards.get(m)?.phase==="done"?(groundedCards.get(m).result.status==="no_verified"?"웹·서울시 자료 확인 · AI 비교 없음":"AI 비교 · 서울시 자료 확인 · 저장 전"):"앱 안내")+'</small>':'')+'</div></div>'+
      (m.source==="grounded"?'<div class="discover-grounded-slot" data-grounded="'+i+'"></div>':'')+renderCourse(m.course,i)+renderNearby(m.nearby,i)).join("")+
      (unanswered?'<div class="discover-reply-row latest"><span id="discover-reply-slot"></span>'+
        (messages.at(-1).failed?'<p class="discover-turn-notice" aria-label="앱 상태">'+h(messages.at(-1).failureText||"이번 답변을 표시하지 못했어요.")+'</p>':"")+'</div>':"")+
      (pending?'<div class="discover-reply-row latest"><span id="discover-reply-slot"></span><div class="discover-reply-content"><p class="assistant-message reply" role="status"'+(turnBusy()?' id="discover-turn-line"':'')+'>'+(turnBusy()?turnWait():workersPending?"AI 답변을 준비하고 있어요…":chooserPending?"추천 후보를 비교하고 있어요…":"장소를 확인하고 있어요…")+'</p>'+
        (turnBusy()?'<div class="discover-failed-turn turn-wait"><button type="button" class="secondary" id="discover-cancel-wait"'+(nextTurn.slow()?'':' hidden')+'>취소</button></div>':chatWaiting()?'<div class="discover-failed-turn"><button type="button" class="secondary" id="discover-cancel-wait">대기 취소</button></div>':'')+'</div></div>':"")+
      (waiting?.appPrompt&&!pending?'<p class="meta discover-app-criteria" role="status">코스 추천에 필요한 정보: '+(waiting.field==="area"?"동네":"장소 종류 또는 알아서 추천")+'</p>':"")+
      (contextPreview?'<section class="discover-course-preview"><p>'+h(contextPreview.label)+'</p>'+(contextPreview.type==="aiPlaces"||contextPreview.search?"":'<p class="meta">함께 저장하기 전에는 상대방 일정이 바뀌지 않아요.</p>')+'<button type="button" class="primary wide" id="discover-context-apply">'+(["aiNavigation","aiCourse","aiPlaces"].includes(contextPreview.type)?h(contextPreview.button):contextPreview.type==="add"?"일정에 담고 확인하기":contextPreview.type==="helpDate"?"데이트 화면 열기":contextPreview.type==="helpPlace"?"장소 찾기 열기":"일정 편집 열기")+'</button><button type="button" class="secondary wide" id="discover-context-cancel">취소</button></section>':"")+
      (ambiguousQuery?'<button type="button" id="discover-confirm-search" class="secondary wide">장소 이름으로 검색하기</button>':"");
    if(picker){
      log.insertAdjacentHTML?.("beforeend",'<button type="button" id="web-district" class="secondary wide">'+h(tavilyCategories[picker.category])+' 검색 지역 고르기</button>');
      const openPicker=log.querySelector("#web-district");
      if(openPicker)openPicker.onclick=()=>{
        if(!current()||!openPicker.isConnected||pending||webSearch||publicWebContext!==picker||
           !workers?.enabled()||!permission.webSearch||picker.expires<=Date.now())return;
        webSearch={stage:"choose",district:"",category:picker.category,consent:false,
          preference:"none",turn,expires:picker.expires};
        followNext=true;paint();
      };
    }
    for(const slot of log.querySelectorAll?.("[data-grounded]")||[])fillGrounded(slot);
    renderWebSearch();
    const retryButton=log.querySelector("#discover-retry-turn");
    if(retryButton&&retry){
      retryButton.onclick=()=>{
        if(retry.assistant){
          if(!current()||pending||retryTurn!==retry||retry.row!==messages.at(-1)||!nextTurn?.ready())return;
          return sendTurn(retry.row);
        }
        if(!current()||pending||pendingConsent||workersConnecting||retryTurn!==retry||retry.row!==messages.at(-1)||
           retry.ticket!==turn||retry.target!==workers||!workers.enabled()||permission.consentVersion!==4||
           !permission.dialogueFirst||workers.cooldownStatus()||!aiBound(retry.row.text))return;
        return workerTurn(retry.row.text,retry.followup);
      };
      syncComposer();
    }
    const cancelButton=log.querySelector("#discover-cancel-wait");
    if(cancelButton)cancelButton.onclick=event=>{if(cancelWait())restoreComposerFocus(event);};
    const reply=messages[lastReply];
    // A failed/aborted local action is acknowledged calmly. Never infer a
    // mood from external free-form replies or from the user's private text.
    const resting=reply&&!["workers","gemini"].includes(reply.source)&&/불러오지 못했|답변을 받지 못했|중단했어요|취소했어요|충분히 찾지 못했/.test(reply.text);
    const phase=reply?.source==="grounded"?groundedCards.get(reply)?.phase:"";
    const mode=pending||phase==="offering"||phase==="running"?"thinking":!messages.length?"idle":
      (unanswered&&messages.at(-1).failed||resting||phase==="failed"||phase==="cancelled")?"rest":"answer";
    const glide=nextTurn&&companion.dataset.state!==mode?easeHeart():null;
    companion.dataset.state=mode;
    if(heart)heart.className="discover-heart "+mode;
    const slot=messages.length?k("#discover-reply-slot"):k("#discover-hero-slot");
    slot?.append?.(companion);
    refreshMotion();glide?.();
    const after=companion.getBoundingClientRect?.();
    if(before?.width&&after?.width&&companion.animate&&!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches&&
       (Math.abs(before.x-after.x)>3||Math.abs(before.y-after.y)>3||before.width!==after.width)){
      companion.animate([{transform:`translate(${before.x-after.x}px,${before.y-after.y}px) scale(${before.width/after.width})`},{transform:"none"}],{duration:320,easing:"cubic-bezier(.2,.7,.3,1)"});
    }
    const previewApply=log.querySelector("#discover-context-apply"),previewCancel=log.querySelector("#discover-context-cancel"),boundPreview=contextPreview;
    if(previewCancel)previewCancel.onclick=event=>{
      if(!current()||!contextPreview||contextPreview!==boundPreview||previewCancel.isConnected===false)return;
      if(contextPreview.type==="aiPlaces"||locality?.required)locality=null;
      else if(permission.dialogueFirst&&contextPreview.type==="aiCourse")collecting=null;
      else push("assistant","취소했어요. 기존 일정은 그대로예요.");
      contextPreview=null;paint();restoreComposerFocus(event);
    };
    if(previewApply)previewApply.onclick=()=>{
      if(!current()||!contextPreview||contextPreview!==boundPreview||previewApply.isConnected===false)return;
      const preview=contextPreview;contextPreview=null;
      if(preview.expires&&Date.now()>=preview.expires){
        locality=null;collecting=null;paint();N("제안 시간이 지났어요. 다시 요청해 주세요.");return;
      }
      if(preview.type==="aiPlaces"){
        if(!pending&&preview.ticket===turn&&workers?.enabled()){followNext=true;showPlaceResults(preview);}
        paint();return;
      }
      if(preview.type==="aiCourse"){return previewModelCourse(preview);}
      if(preview.type==="aiNavigation"){
        if(pending||preview.ticket!==turn||Date.now()>=preview.expires||!workers?.enabled()||!["explore","plans","movies","events","saved"].includes(preview.route)){paint();return;}
        if(preview.map){paint();return log.querySelector("#discover-course-map")?.onclick();}
        if(preview.search){paint();return gt("",preview.search);}
        if(preview.route==="explore")resetExplorer();
        H(preview.route);return;
      }
      if(preview.type==="helpDate"){H("plans");return;}
      if(preview.type==="helpPlace"){resetExplorer();H("explore");return;}
      if(!validDiscoverAssistantContext(preview.context)){push("assistant","일정이나 연결 상태가 달라졌어요. 다시 확인해 주세요.");paint();return;}
      if(preview.type==="edit"){openExplorerDraft();return;}
      const place=ga(preview.context.id);
      if(!place||!be(place.id)||place.custom||transientDatePlace(place)||!hasPoint(place)){push("assistant","장소 정보를 다시 확인해 주세요.");paint();return;}
      appendToDate([place],p=>Et(p,storedDateDraft()?.body.date||seoulDay()).minutes,true,false);
    };
    const search=log.querySelector("#discover-confirm-search");
    if(search)search.onclick=()=>{const query=ambiguousQuery;if(current()&&query&&discoverSafeQuery(query)){ambiguousQuery="";gt("",query);}};
    for(const card of cards)bindCourse(card);
    function bindCourse({suffix,places,options,nearby}){
      if(nearby){
        const i=suffix.slice(6);
        const search=log.querySelector("#near-search-"+i);
        if(search)search.onclick=()=>{
          if(current()&&!pending&&search.isConnected)gt("",nearby.dong+(nearby.hanok?" 한옥":""),null,nearby.group);
        };
        places.forEach((p,j)=>{
          const button=log.querySelector("#near-add-"+i+"-"+j);
          if(button)button.onclick=()=>{
            if(current()&&!pending&&button.isConnected&&pairReady()&&ga(p.id)===p&&!transientDatePlace(p))
              appendToDate([p],()=>45,true);
          };
        });
      }
      const apply=log.querySelector("#discover-course-apply"+suffix);
      if(apply)apply.onclick=()=>{
        if(!current()||pending||apply.isConnected===false||options.date<seoulDay()||!places.every(p=>ga(p.id)===p))return;
        if(pairReady())appendToDate(places,p=>Et(p,options.date).minutes,true,false,{date:options.date,start:options.start});
        else {if(new Set([...courseBasket.keys(),...places.map(p=>p.id)]).size>10)return N("한 코스에는 10곳까지 담을 수 있어요.");places.forEach(p=>{ta(p);if(!courseBasket.has(p.id))toggleCoursePlace(p);});createSearchCourse();}
      };
      const map=log.querySelector("#discover-course-map"+suffix);
      if(map)map.onclick=()=>{
        if(!current()||pending||map.isConnected===false||dateReturn||!places.every(p=>ga(p.id)===p))return;
        const rows=[...places];
        E(nearby?"주변 장소":"코스 지도",'<div id="discover-route-map"><div class="mapbox route-map" id="discover-route-fallback" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div><a class="j-source" data-ext href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a></div></div><p id="discover-route-status" role="status"></p>'+ '<p class="meta">'+(nearby?"핀이나 아래 장소를 눌러 주소를 확인하세요.":"가까운 장소의 번호는 한 핀에 표시돼요. 핀 또는 아래 장소를 선택해 확인하세요.")+'</p><ol class="discover-map-stops">'+rows.map((p,i)=>'<li><button type="button" class="secondary wide" aria-pressed="'+(i===0)+'" data-map-stop="'+i+'"><strong>'+(i+1)+'. '+h(he(p))+'</strong></button></li>').join('')+'</ol><p id="discover-map-selected" role="status"></p>',"discoverCourseMap");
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
        let stop=()=>{},selected=0;
        const select=index=>{
          if(!valid()||!Number.isInteger(index)||!rows[index])return;
          const changed=selected!==index;
          selected=index;
          for(const button of target.parentElement?.querySelectorAll("[data-map-stop]")||[])
            button.setAttribute("aria-pressed",String(Number(button.dataset.mapStop)===index));
          const place=rows[index];
          k("#discover-map-selected").textContent=he(place)+" · "+dateAddressLabel(place);
          if(changed)stop.select?.(index);
          if(!fallback.hidden&&n.routeMap){n.routeMap.active=place.id;n.routeMap.paint();}
        };
        for(const button of target.parentElement?.querySelectorAll("[data-map-stop]")||[])
          button.onclick=()=>select(Number(button.dataset.mapStop));
        n.closeDiscoverCourseMap=close;
        beginDateHistory("discoverMap");
        stop=publicResultMap(target,status,rows,center,valid,()=>{
          if(!valid())return;
          drawPlacesMap(fallback,status,rows,id=>select(rows.findIndex(p=>p.id===id)),valid,{course:!nearby,active:()=>rows[selected].id});
        },{title:nearby?"주변 장소 지도":"데이트 코스 지도",course:!nearby,onPick:select});
        select(0);
      };
    }
    if(!messages.length)scroll.scrollTop=0;
    else if(nearBottom){
      const latest=log.querySelector(".discover-reply-row.latest");
      const tool=webSearch&&log.querySelector(".discover-web-search");
      if(tool?.getBoundingClientRect&&scroll.getBoundingClientRect){
        const box=tool.getBoundingClientRect(),viewport=scroll.getBoundingClientRect();
        scroll.scrollTop=box.height<=viewport.height?scroll.scrollHeight:Math.max(0,box.top-viewport.top+scroll.scrollTop-8);
      }else if(!pending&&(places.length||messages.at(-1)?.nearby||messages[lastReply]?.source==="grounded"&&groundedCards.get(messages[lastReply])?.phase==="done")&&latest?.getBoundingClientRect&&scroll.getBoundingClientRect){
        const top=latest.getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop;
        scroll.scrollTop=Math.max(0,top-10);
      }else scroll.scrollTop=scroll.scrollHeight;
    }else scroll.scrollTop=oldTop;
    snapshot();
  }
  // Stops waiting on this device only. The request may already have reached the
  // server, so nothing here claims it was cancelled or not counted. The old
  // client is sealed so its late answer cannot land; nothing is resent.
  function cancelWait(){
    if(turnBusy())return current()&&nextTurn.cancel();
    if(!current()||!chatWaiting())return false;
    const {row,target}=chatWait;
    chatWait=null;turn++;retryTurn=null;
    target.dispose(true,true);workers=makeWorkers();
    pending=false;workersPending=false;
    if(row?.role==="user"){
      row.failed="cancelled";
      row.failureText="답변 기다리기를 멈췄어요. 이미 전송된 메시지는 서버에서 처리되거나 사용량에 포함될 수 있어요.";
    }
    workerUi();
    paint();
    return true;
  }
  k("#discover-new-chat").onclick=()=>{
    if(!current())return;
    locality=null;collecting=null;cancelTurn();nextTurn?.forget();pendingConsent=null;resetWorkers(true);
    if(workers&&permission.status==="ok"&&!permission.consent&&!permission.declined){consent.hidden=false;workerUi();}
    contextPreview=null;pending=false;chooserPending=false;options=null;places=[];messages=[];waiting=null;ambiguousQuery="";session.tastesPaused=false;refreshTaste();
    paint();k("#discover-query").focus();
    // Reset can abort the initial check before it produced a status. A new
    // chat is an explicit action; restart that one unfinished check only.
    // Never replay the old message or retry terminal failures/declined AI.
    if(workers&&permission.status==="idle"&&!permission.declined)checkWorkers();
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if((chatWaiting()||turnBusy())&&chatCancelWord(k("#discover-query").value.trim())){
      if(cancelWait())k("#discover-query").value="";
      syncComposer();return;
    }
    if(!current()||pending||pendingConsent)return;
    const input=k("#discover-query"),query=input.value.trim();
    if(!query)return;
    if(connectingDraft(query)){workerUi("AI 연결 확인 중…");return;}
    if(nextBuild&&!nextTurn&&workersConnecting){workerUi("AI 연결 확인 중…");return;}
    const ready=permission.dialogueFirst&&permission.consent&&pairReady()&&Boolean(workers?.enabled());
    const shownCard=nextTurn?.ready()?groundedCards.get(messages.findLast(m=>m.source==="grounded")):null;
    const picking=shownCard?.turnCard&&shownCard.phase==="done"&&shownCard.result.verified.length>0&&answerReaction(query)==="pick";
    if(nextTurn&&!picking&&submitTurn(input,query))return;
    // A typed answer to the grounded turn on screen. Running it needs a search
    // verb and that exact offer; any other message replaces the turn.
    if(grounded.pending()){
      const entry=grounded.state(),{phase,semantic}=entry,answer=groundedReply(query);
      // A model-chosen offer is the only thing on screen to agree to, so a
      // plain yes confirms it; the older flow still needs a search verb.
      const reply=semantic&&phase==="offered"&&answer==="ack"?"confirm":answer;
      if(reply==="decline"){
        input.value="";followNext=true;push("user",query);
        if(phase==="consent")permission.groundedDeclined=true;
        grounded.cancel("declined");paint();return;
      }
      if(phase==="offered"&&reply==="confirm"&&ready){
        const offers=log.querySelectorAll?.("[data-grounded-offer]")||[];
        const offer=offers[0],bounds=offer?.getBoundingClientRect?.(),viewport=scroll.getBoundingClientRect?.();
        if(offers.length!==1||!offer.isConnected||!bounds||!viewport||bounds.bottom<=viewport.top||bounds.top>=viewport.bottom||
           F.open||groundedMessage!==messages.at(-1)||groundedCards.get(groundedMessage)!==entry||!groundedAllowed(entry)){
          workerUi("지금 보이는 검색어 카드에서 확인 버튼을 눌러 주세요.");return;
        }
        input.value="";followNext=true;push("user",query);paint();
        return grounded.confirm();
      }
      if(reply!=="other"){
        workerUi(phase==="offered"?"검색하려면 ‘응 찾아줘’라고 하거나 카드의 버튼을 눌러 주세요.":
          phase==="consent"?"카드에서 동의 여부를 먼저 골라 주세요.":"지금 확인 중이에요. 멈추려면 ‘취소’라고 말해 주세요.");
        return;
      }
      grounded.cancel("replaced");
    }
    // The same guidance under grounded cards.
    if((ready||picking)&&!webSearch&&answerReaction(query)==="pick"){
      const at=messages.findLastIndex(m=>m.source==="grounded");
      const shown=at<0?null:groundedCards.get(messages[at]);
      const count=shown?.phase==="done"?shown.result.verified.length+shown.result.independent.length:0;
      if(count&&(!groundedActionFresh(shown)||!groundedAllowed(shown))){
        input.value="";followNext=true;push("user",query);push("assistant","확인 시간이 지났거나 연결 상태가 바뀌었어요. 다시 물어봐 주세요.","local_tool");paint();return;
      }
      if(count&&!messages.slice(at+1).some(m=>m.course||m.nearby)){
        input.value="";contextPreview=null;followNext=true;push("user",query);
        push("assistant",(count>1?"카드가 "+count+"개예요. 담고 싶은 카드의 ‘일정에 담기’를 눌러 골라 주세요.":"카드의 ‘일정에 담기’를 누르면 초안에 담을 수 있어요.")+
          " 말만으로는 담거나 저장하지 않아요.","local_tool");
        paint();return;
      }
    }
    // "이거 담아줘" under a result card: point at its own buttons. Nothing is
    // added or saved from words alone.
    if(ready&&webSearch?.stage==="results"&&(webSearch.intent||webSearch.official)&&answerReaction(query)==="pick"){
      const shown=webSearch,fresh=keepableResult();
      const count=shown.official?shown.official.matched.length+shown.official.candidates.length:shown.rows?.length||0;
      if(count||!fresh){
        input.value="";contextPreview=null;followNext=true;push("user",query);
        if(!fresh)clearWebSearch();
        push("assistant",!fresh?"앞에서 본 정보는 시간이 지나 닫았어요. 다시 물어봐 주세요.":
          (count>1?"카드가 "+count+"개예요. 담고 싶은 카드의 버튼을 눌러 골라 주세요.":"아래 카드의 버튼을 누르면 초안에 담을 수 있어요.")+
          " 말만으로는 담거나 저장하지 않아요.","local_tool");
        paint();return;
      }
    }
    // A dated public event question is answered from the device and the
    // public feed, without handing the sentence to the AI.
    const shownIntent=webSearch?.stage==="results"&&webSearch.intent&&Date.now()<webSearch.keepUntil?
      {...webSearch.intent,expires:Date.now()+60000}:null;
    const dated=ready?answerDatedIntent(query,waiting||collecting?null:answerIntent||shownIntent,Date.now(),seoulDay(),answerPlace):null;
    // "오늘" alone is safe to discuss, so it keeps the model-first path.
    // With v4 consent the model reads dated questions from the dialogue.
    if(dated&&!(dated.range?.label==="오늘"&&safeWorkersTalk(query)&&!semanticOn())){
      input.value="";contextPreview=null;ambiguousQuery="";followNext=true;
      push("user",query);
      collecting=null;locality=null;waiting=null;answerIntent=dated;
      if(dated.area)answerPlace={area:dated.area,district:dated.district,expires:Date.now()+120000};
      publicWebContext=dated.district?{district:dated.district,category:dated.category,expires:dated.expires}:null;
      return showPublicAnswer(dated,workers,++turn);
    }
    // Grounded events (server opt-in). The sentence itself is not sent; only
    // the confirmed public district and kind are.
    // A v4 server never gets a front-end guess, consented or not.
    if(ready&&permission.groundedAvailable&&!permission.semanticAvailable&&!permission.groundedDeclined&&!waiting&&!collecting){
      const semantic=groundedOfferFromIntent(publicAnswerIntent(query,answerIntent||shownIntent,Date.now(),false,answerPlace));
      if(semantic)return startGrounded(input,query,semantic);
    }
    // A date-specific event question that the local parser cannot resolve must not become an undated semantic search.
    if(semanticOn()&&!dated&&answerEventTalk(query)&&answerDateRange(query,seoulDay())&&
       !/어제|지난|다녀|봤|갔|말고|싫|취소|안\s/.test(query)&&/추천|찾아|알려|볼\s*만|보고\s*싶|궁금|뭐.*있/.test(query)){
      input.value="";contextPreview=null;followNext=true;push("user",query);
      push("assistant","날짜 조건을 앱에서 정확히 확인하기 어려워요. ‘내일 마포구 전시’처럼 날짜와 지역, 행사 종류를 함께 말해 주세요. 검색은 아직 하지 않았어요.","local_tool");
      paint();return;
    }
    // Truthful fallback: a connected AI that was deliberately not sent this
    // message is not "disconnected".
    const unsent=fallback=>workers?.enabled()&&permission.consent&&!safeWorkersTalk(query)?
      "날짜·일정이나 개인적인 내용이 담긴 말로 보여 외부 AI로 보내지 않았어요. AI 연결은 그대로예요. 그런 내용을 빼고 말해 주면 이어서 이야기할게요.":fallback;
    // On capable servers, ordinary input is never an implicit local command.
    // Keep draft/record references and private constraints entirely on device.
    const intent=discoverContextIntent(query);
    const localContext=intent==="add"||intent==="edit"&&(!places.length||/일정/.test(query));
    const disconnected=permission.declined||(!workersConnecting&&permission.status!=="ok"&&!workers?.canSend?.());
    if(permission.dialogueFirst&&disconnected&&safeWorkersTalk(query)&&!localContext&&
       !discoverNavigationIntent(query)&&!discoverExplicitSearch(query)&&
       (!permission.declined||!discoverExplicitCourseRequest(query)&&
       !discoverExplicitConstraint(query,waiting,Boolean(options))&&!discoverSlotEdit(query,places))&&
       discoverSmallTalk(query)!=="cancel"){
      input.value="";contextPreview=null;followNext=true;push("user",query);
      workerUi(permission.declined?"AI 대화가 꺼져 있어요. AI 설정에서 켤 수 있어요.":
        workersChatConnectionMessage(permission.status,permission.quotaReason));
      paint();return;
    }
    if(discoverSmallTalk(query)==="cancel"){locality=null;collecting=null;}
    else if(aiBound(query)){
      if(workers?.cooldownStatus?.()){workerUi();return;}
      input.value="";contextPreview=null;ambiguousQuery="";followNext=true;
      push("user",query);
      const notice=discoverWeatherQuestion(query)?"weather":discoverReviewQuiet(query)?"review":"";
      if(!await generalWorkersTurn(query,notice)){
        workerUi(workersChatConnectionMessage(permission.status,permission.quotaReason));paint();
      }
      return;
    }
    // Explicit private numbers during a model-led course discussion remain
    // local. Keep the verified prior draft of criteria, not hidden chat
    // context; the next public turn can still ask the model for a proposal.
    if(permission.dialogueFirst&&collecting&&Date.now()<collecting.expires&&
       typeof workersChatExactPrivate!=="undefined"&&workersChatExactPrivate.test(query)&&
       !discoverChoicePrivate(query)&&!workersChatAppPrivate.test(query)){
      const before=collecting.options,next=discoverCourseOptions(query,before);
      const dateMention=/[0-9]{1,2}\s*월\s*[0-9]{1,2}\s*일|[0-9]{4}-[0-9]{2}-[0-9]{2}/.test(query);
      const dateInput=/[0-9]{1,2}월\s*[0-9]{1,2}일|[0-9]{4}-[0-9]{2}-[0-9]{2}/.test(query);
      const canonicalDate=/^\d{4}-\d{2}-\d{2}$/.test(next.date)&&Number.isFinite(Date.parse(next.date))&&
        new Date(next.date).toISOString().slice(0,10)===next.date;
      const parsed=(!dateMention||dateInput)&&(next.explicitClock||next.explicitCost||next.explicitTime||dateInput&&!next.missingDate);
      input.value="";contextPreview=null;followNext=true;push("user",query);
      if(parsed&&!next.conflictingArea&&!next.conflictingDate&&!next.conflictingPreference&&!next.conflictingQuantity&&!next.invalidClock&&
         next.count>=2&&next.count<=4&&canonicalDate&&next.date>=seoulDay()){
        collecting={options:next,expires:Date.now()+120000};
        workerUi("입력하신 날짜·시간·예산은 앱 안에서만 반영했어요. 장소를 더 이야기해 주세요.");
      }else workerUi("입력한 숫자 조건은 외부 AI에 보내지 않았어요. 날짜·시간·예산을 앱에서 다시 지정해 주세요.");
      paint();return;
    }
    if(permission.dialogueFirst&&typeof workersChatExactPrivate!=="undefined"&&workersChatExactPrivate.test(query)&&
       !discoverChoicePrivate(query)&&!discoverExplicitCourseRequest(query)&&!discoverExplicitConstraint(query,waiting,Boolean(options))){
      input.value="";contextPreview=null;collecting=null;followNext=true;push("user",query);
      workerUi("입력한 숫자 조건은 외부 AI에 보내지 않았어요. 날짜·시간·예산을 앱에서 지정해 주세요.");paint();return;
    }
    if(permission.dialogueFirst){locality=null;collecting=null;}
    const navigation=discoverNavigationIntent(query);
    if(navigation){
      if(navigation==="map"&&places.length){
        // Use the same scoped map action as the accepted course card, never
        // reset the explorer or discard conversation on a contextual request.
        input.value="";
        const map=log.querySelector("#discover-course-map");
        if(map)map.onclick();
      }
      else if(navigation==="explore"||navigation==="map"){resetExplorer();H("explore");}
      else if(navigation==="draft"){
        if(pairReady()&&storedDateDraft())openExplorerDraft();
        else if(!pairReady()&&courseBasket.size)createSearchCourse();
        else {input.value="";followNext=true;push("user",query);push("assistant","아직 작성 중인 일정이 없어요. 원하는 데이트를 먼저 말해 주세요.");paint();}
      }else H(navigation);
      return;
    }
    contextPreview=null;
    const contextIntent=discoverContextIntent(query);
    if(contextIntent&&(contextIntent!=="edit"||!places.length||/일정/.test(query))){
      input.value="";ambiguousQuery="";followNext=true;push("user",query);
      const context=discoverAssistantContext;
      if(contextIntent==="helpDate"){contextPreview={type:"helpDate",label:"데이트 화면에서 날짜부터 또는 장소부터 일정을 만들 수 있어요."};push("assistant","데이트 화면에서 일정 만들기를 선택하세요. 내용을 확인한 다음 저장하고 공유할 수 있어요.");}
      else if(contextIntent==="helpPlace"){contextPreview={type:"helpPlace",label:"지도에서 장소를 선택하고 일정에 담을 수 있어요."};push("assistant","원하는 장소를 검색한 뒤 상세 화면에서 일정에 담기를 선택하세요.");}
      else if(!validDiscoverAssistantContext(context))push("assistant","이 화면에서 연결된 장소나 일정이 없거나 바뀌었어요. 먼저 지도에서 장소를 선택하거나 작성 중인 일정 화면에서 찾아 주세요.");
      else if(contextIntent==="add"){
        const place=context.id&&ga(context.id);
        if(!place||!be(place.id)||place.custom||transientDatePlace(place)||!hasPoint(place))push("assistant","연결된 공개 장소가 없어요. 먼저 지도에서 장소를 선택해 주세요.");
        else {contextPreview={type:"add",context,label:he(place)+"을(를) "+(context.hasDraft?"작성 중인 일정에":"새 일정에")+" 담을까요?"};push("assistant","선택한 장소를 확인했어요. 아래에서 추가를 확인해 주세요.");}
      }else if(context.hasDraft&&storedDateDraft()?.body.stops.length>=2){
        contextPreview={type:"edit",context,label:"작성 중인 일정의 두 번째 장소를 편집하려면 기존 일정 편집 화면으로 이어갈게요."};push("assistant","일정 편집에서 장소를 바꾸고 확인한 뒤 저장할 수 있어요.");
      }else push("assistant","작성 중인 일정에 두 번째 장소가 없어요. 먼저 일정을 확인해 주세요.");
      paint();return;
    }
    const smallTalk=discoverSmallTalk(query);
    if(smallTalk){
      input.value="";followNext=true;push("user",query);
      if(smallTalk!=="cancel"&&smallTalk!=="help"&&await generalWorkersTurn(query))return;
      const replies={acknowledge:unsent("기기 안내: 지금은 일반 AI 대화에 연결되지 않아요."),identity:"기기 안내: 제 이름은 단둘이예요. 단둘이 앱의 AI 비서이며 외부 AI 연결 없이도 장소와 일정 기능을 안내해 드릴 수 있어요.",greeting:"기기 안내: 안녕하세요. 지금은 일반 AI 대화에 연결되지 않아요. 장소와 일정 기능은 사용할 수 있어요.",capability:workers?.enabled()?"저는 단둘이의 데이트 도우미예요. 지금은 일반 대화 AI가 연결돼 있고, 앱 기능과 일정은 기기에서 직접 확인해요. AI 답변이 실제 장소나 예약 사실을 보장하지는 않아요.":"저는 단둘이의 데이트 도우미예요. 장소와 조건을 기기에서 비교하고, AI 연결이 가능할 때는 공개 장소 후보 비교에도 AI를 활용해요. 모든 대답이 AI로 생성되는 것은 아니에요.",thanks:"기기 안내: 언제든지 장소나 일정 기능을 이용해 주세요. 일반 AI는 현재 연결되지 않아요.",help:"지역, 날짜, 예산을 알려 주시면 코스를 찾아요. ‘2번만 바꿔줘’, ‘지도 보여줘’도 가능해요.",cancel:"알겠어요. 기존 코스는 건드리지 않을게요."};
      if(smallTalk==="cancel"){waiting=null;ambiguousQuery="";}
      push("assistant",replies[smallTalk]);
      paint();return;
    }
    if(discoverTemporalConversation(query)&&!(discoverSafeQuery(query)&&$().some(p=>be(p.id)&&(p.name===query||he(p)===query)))){
      const notice=discoverWeatherQuestion(query)?"weather":"";
      input.value="";followNext=true;
      push("user",discoverChoicePrivate(query)?"개인정보가 포함된 메시지":query);
      if(await generalWorkersTurn(query,notice))return;
      push("assistant",notice?"지금은 실시간 날씨를 확인할 수 없어요.":unsent("기기 안내: 지금은 일반 AI 대화에 연결되지 않아요."),"",null,notice);
      paint();return;
    }
    if((discoverNeutralTalk(query)||discoverAbstractRecommendation(query))&&safeWorkersTalk(query)){
      input.value="";followNext=true;push("user",query);
      if(await generalWorkersTurn(query))return;
      push("assistant",unsent("기기 안내: 지금은 일반 AI 대화에 연결되지 않아요. 장소 찾기와 일정은 계속 도와드릴 수 있어요."));paint();return;
    }
    const hasPlan=Boolean(options&&places.length),explicitPlan=discoverExplicitCourseRequest(query);
    const skipPreference=waiting?.field==="preference"&&/^(?:알아서|바로|아무거나|상관없어(?:요)?)(?:\s*추천(?:해\s*줘|해주세요)?)?[.!?]?$/.test(query);
    const viewingPreference=waiting?.field==="preference"&&/^구경(?:할\s*곳)?(?:도|을|은)?(?:\s*(?:넣어(?:\s*줘|주세요)?|추가(?:해\s*줘|해주세요)?|포함(?:해\s*줘|해주세요)?|하고\s*싶어))?[.!?]?$/.test(query);
    const simplePreference=waiting?.field==="preference"&&/^(?:(?:카페|커피|맛집|식당|밥집|식사|전시|산책|소품숍|편집샵|체험|공방)(?:\s*(?:랑|하고|그리고|와|과|,|·|만|도|위주로?)?\s*))+[.!?]?$/.test(query);
    const structured=discoverExplicitConstraint(query,waiting,hasPlan)||skipPreference||simplePreference||viewingPreference,crowdPreference=discoverCrowdPreference.test(query);
    const slotEdit=hasPlan?discoverSlotEdit(query,places):null;
    const genericRefine=Boolean(hasPlan&&/바꿔|변경/.test(query)&&(structured||/^(?:코스|장소)?\s*(?:바꿔|변경해)\s*(?:줘|주세요)?[.!?]?$/.test(query)));
    const followArea=waiting?discoverAreaResponse(query):"";
    const search=discoverExplicitSearch(query);
    if(search&&!slotEdit&&!explicitPlan&&!structured&&!followArea){input.value="";return gt("",search);}
    const areaCorrection=Boolean(waiting?.field==="area"&&discoverAreaSuggestion(query));
    // Default to genuine conversation even while a plan is active or awaiting
    // data. Only a recognized explicit operation can enter the planner.
    if(!slotEdit&&!explicitPlan&&!structured&&!genericRefine&&!followArea&&!areaCorrection&&!crowdPreference&&!discoverReviewQuiet(query)&&!discoverChoicePrivate(query)){
      input.value="";ambiguousQuery="";followNext=true;push("user",query);
      if(await generalWorkersTurn(query))return;
      push("assistant",unsent("기기 안내: 지금은 일반 AI 대화에 연결되지 않아요. 장소 찾기와 일정 기능은 계속 사용할 수 있어요."));paint();return;
    }
    input.value="";ambiguousQuery="";followNext=true;
    const privateQuery=discoverChoicePrivate(query);
    push("user",privateQuery?"개인정보가 포함된 메시지":query);
    if(privateQuery){
      if(waiting)waiting.options={...waiting.options,providerAllowed:false};
      push("assistant","개인정보는 필요하지 않아요. 동네나 원하는 데이트 조건만 알려 주세요.");paint();return;
    }
    if(/영화|공연|팝업|축제/.test(query)&&(explicitPlan||structured||hasPlan)){
      push("assistant","실제 상영·공연·행사 정보는 ‘영화 보여줘’ 또는 ‘공연·행사 보여줘’라고 말해 먼저 확인해 주세요. 기존 코스는 바꾸지 않았어요.");paint();return;
    }
    if(waiting?.field==="area"&&!followArea&&!structured&&!explicitPlan){
      const suggestion=discoverAreaSuggestion(query);
      if(suggestion){push("assistant","혹시 ‘"+suggestion+"’를 말씀하신 걸까요? 맞다면 지명을 한 번만 확인해 주세요. 앞서 말씀하신 조건은 유지할게요.");paint();return;}
    }
    // Subjective ratings/noise are not verified catalogue facts. Ask the
    // actual AI for general advice when permitted, but never alter the plan.
    if(discoverReviewQuiet(query)&&!discoverSensitiveConstraint(query)&&(!structured&&!explicitPlan||/리뷰|평점|후기|인기|분위기 좋은/.test(query))){
      if(await generalWorkersTurn(query,"review"))return;
      push("assistant","실제 혼잡도와 리뷰는 확인할 수 없어요. 장소 종류를 바꾸거나 다른 코스를 찾아볼 수 있어요.","",null,"review");paint();return;
    }
    if(crowdPreference&&!structured&&!explicitPlan){
      if(await generalWorkersTurn(query,"review"))return;
      const area=options?.area||waiting?.options.area;
      push("assistant","한적한 곳에서 편하게 데이트하고 싶으시군요. 실제 혼잡도와 리뷰는 확인할 수 없어요. "+(area&&places.length?_(area)+"의 기존 조건은 유지할게요. ‘다른 코스 추천해줘’라고 하면 같은 조건으로 가까운 동선의 다른 장소를 찾을 수 있어요.":"카페, 전시 등 원하는 장소 종류와 동네를 알려 주시면 확인 가능한 조건으로 함께 찾아볼게요."));paint();return;
    }
    // No pretending a subjective or unsupported condition was satisfied.
    if(/알레르기|휠체어|주차|영업 중|영업시간|예약 가능|반려견|비건|가성비|리뷰|평점|인기|사진 잘|분위기 좋은|현재 날씨|날씨에 맞|비(?:가)?\s*안\s*오|비가 그치/.test(query)){
      push("assistant","그 조건은 현재 장소 정보만으로 확인할 수 없어요. 이전 코스는 그대로예요. 확인 가능한 조건이나 장소 이름을 알려 주세요.");paint();return;
    }
    if(slotEdit)return replaceCourseSlot(slotEdit);
    if(genericRefine&&hasPlan&&!structured&&!explicitPlan){
      push("assistant","몇 번째 장소를 바꿀까요? ‘2번만 바꿔줘’처럼 말해 주세요.");paint();return;
    }
    if(!explicitPlan&&!structured&&!waiting){
      if(await generalWorkersTurn(query))return;
      push("assistant",unsent("기기 안내: 지금은 일반 AI 대화에 연결되지 않아요. 장소 찾기와 일정 기능은 계속 사용할 수 있어요."));paint();return;
    }
    const alternate=Boolean(/다른\s*코스/.test(query)&&explicitPlan);
    const editingPrior=alternate||genericRefine||/기존|그대로|이전|아까|같은\s*조건|추가|빼고|대신|줄여|늘려/.test(query);
    const completingArea=Boolean(waiting?.field==="area"&&waiting.explicitCourse&&!hasPlan&&followArea);
    const fresh=explicitPlan&&(/새로|새\s*코스|처음부터/.test(query)||
      !completingArea&&!editingPrior&&Boolean(discoverCourseArea(query))&&/추천|데이트|코스/.test(query));
    const followWaiting=Boolean(waiting&&!fresh&&(!(explicitPlan&&followArea)||completingArea));
    const explicitCourse=Boolean(!alternate&&(followWaiting&&waiting.explicitCourse||!editingPrior&&explicitPlan&&(fresh||!hasPlan)));
    const base=fresh?null:followWaiting?waiting.options:options;
    let next=discoverCourseOptions(viewingPreference?"전시 포함":query,base);
    const baseline=next;
    const confirmedTasteArea=Boolean(/(?:저장한\s*)?취향\s*(?:대로|참고|반영).*추천/.test(query));
    const acceptsTaste=Boolean(next.area||confirmedTasteArea);
    const tastes=(!base||followWaiting&&waiting?.field==="area"&&followArea)&&explicitCourse&&acceptsTaste&&!session.tastesPaused&&preferenceStore?.profile&&
      !next.conflictingArea&&!next.conflictingDate&&!next.conflictingPreference&&!next.conflictingQuantity
      ? discoverWithPreferences(next,query,preferenceStore.profile):null;
    let tasteLabels=tastes?.labels||[];
    if(tasteLabels.length){
      next=tastes.options;
      if(next.missingDate||!next.area)push("assistant","요청에서 정하지 않은 조건엔 이 기기의 저장 취향("+tasteLabels.join(" · ")+")을 참고할게요.");
    }
    if(followWaiting&&!explicitPlan){
      const relevant={preference:skipPreference||simplePreference||structured,area:Boolean(followArea),date:/[월화수목금토일]요일|오늘|내일|모레|\d{4}-\d{2}-\d{2}|\d+월\s*\d+일/.test(query),cost:next.explicitCost,time:next.explicitTime,start:next.explicitClock};
      if(!relevant[waiting.field]&&(!structured||waiting.field==="area")&&!next.explicitCost&&!next.explicitTime&&!next.explicitClock){push("assistant","아직 "+({area:"동네",date:"방문할 날짜",cost:"예산",time:"전체 시간",start:"출발 시간"}[waiting.field]||"조건")+"이 필요해요. 기존 코스는 그대로예요.");paint();return;}
    }
    if(next.conflictingArea||next.conflictingDate||next.conflictingPreference||next.conflictingQuantity){
      push("assistant","서로 다른 조건이 함께 있어요. 해당 조건을 하나로 선택해 주세요. 이전 코스는 그대로예요.");paint();return;
    }
    if(next.invalidClock){push("assistant","출발 시간을 다시 확인해 주세요. 예: 오후 3시.");paint();return;}
    if(/늦춰|앞당겨|출발/.test(query)&&!next.explicitClock){
      waiting={options:next,field:"start",explicitCourse};push("assistant","출발 시간을 알려 주세요. 예: 오후 3시. 기존 코스는 그대로예요.");paint();return;
    }
    if(/예산/.test(query)&&!next.explicitCost&&!next.explicitTime){
      waiting={options:next,field:"cost",explicitCourse};push("assistant","전체 시간이나 두 사람 예산을 숫자로 알려 주세요. 예: 4만원으로, 2시간 이내.");paint();return;
    }
    if(/시간.*(?:줄여|늘려)/.test(query)&&!next.explicitTime){
      waiting={options:next,field:"time",explicitCourse};push("assistant","전체 시간을 알려 주세요. 예: 2시간 이내.");paint();return;
    }
    if(next.missingDate){waiting={options:next,field:"date",explicitCourse};push("assistant","방문할 요일을 알려 주세요. 토요일과 일요일 중 언제인가요?");paint();return;}
    if(next.count<2||next.count>4){push("assistant","코스는 2~4곳 사이에서 골라 주세요.");paint();return;}
    const requiredStops=[...new Set([...next.groups,...Object.keys(next.groupCounts)])].reduce((sum,group)=>sum+(next.groupCounts[group]||1),0);
    if(requiredStops>next.count){push("assistant","종류별로 요청한 장소가 최소 "+requiredStops+"곳이라 전체 "+next.count+"곳에 담기 어려워요. 전체 장소 수나 종류별 수를 조정해 주세요. 기존 코스는 그대로예요.");paint();return;}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(next.date)||!Number.isFinite(Date.parse(next.date))||new Date(next.date).toISOString().slice(0,10)!==next.date||next.date<seoulDay()){push("assistant","방문할 날짜를 다시 확인해 주세요.");paint();return;}
    const underspecified=!next.countStrict&&!next.groups.length&&!next.explicitExcluded.length&&!next.indoors&&next.time==null&&next.cost==null&&next.providerAllowed!==false;
    if(!next.area){
      waiting={options:next,field:"area",explicitCourse};
      const followup=(discoverRainFeedback.test(query)?"비가 온다고 하셨으니 실내 장소 위주로 찾아볼게요. ":"")+"어느 동네에서 데이트할까요? 예를 들어 홍대나 성수처럼 말해 주세요.";
      // Offer general ideas while still asking the locally required area.
      if(explicitCourse&&!followWaiting&&!hasPlan&&next.providerAllowed!==false&&safeWorkersTalk(query)){
        waiting.appPrompt=true;
        if(await generalWorkersTurn(query,"course"))return;
        waiting.appPrompt=false;
      }
      push("assistant",followup);paint();return;
    }
    if(explicitCourse&&underspecified&&!tasteLabels.length&&waiting?.field!=="preference"&&!/바로\s*추천|알아서\s*추천|아무거나/.test(query)){
      waiting={options:next,field:"preference",explicitCourse};
      if(next.providerAllowed!==false&&safeWorkersTalk(query)){
        waiting.appPrompt=true;
        if(await generalWorkersTurn(query,"course"))return;
        waiting.appPrompt=false;
      }
      push("assistant",_(next.area)+" 좋아요! 식사와 카페 위주로 갈까요? 전시나 체험을 넣고 싶다면 원하는 종류를 알려 주세요. ‘알아서 추천’이라고 해도 좋아요.");paint();return;
    }
    if(waiting&&!explicitPlan&&!structured&&!followArea){
      push("assistant","방금 물어본 조건을 다시 알려 주세요. 이전 코스는 그대로예요.");paint();return;
    }
    if(viewingPreference)push("assistant","구경할 곳은 전시 장소 위주로 찾아볼게요.");
    const editing=hasPlan&&!fresh&&!explicitCourse&&!alternate&&structured;
    // Keep the already chosen places when they satisfy the new condition.
    if(editing&&next.area===options.area&&(!next.explicitCount||places.length===next.count)&&discoverCourseAllowed(next,places)){
      options=discoverAcceptedOptions(next);waiting=null;
      recommend((discoverWalkingPermission.test(query)&&!/(?:산책|야외)/.test(query)?"장소 사이에 걸어도 괜찮다는 뜻으로 이해했어요. "+(next.indoors?"실내 장소 조건은 유지하고, ":"")+"기존 장소와 순서는 그대로 둘게요.":"요청한 조건만 바꿨어요. 기존 장소와 순서는 그대로 유지했어요.")+(crowdPreference?" 실제 혼잡도는 확인할 수 없어요.":""));paint();return;
    }
    pending=true;const ticket=++turn;paint();
    let timeout;
    try {
      if(!$().length)await Promise.race([ke(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("catalog_timeout")),12000);}),new Promise(resolve=>{cancelCatalog=resolve;})]);
      if(!current()||ticket!==turn)return;
      if(tasteLabels.length&&!preferenceStore?.ready){push("assistant","개인 취향을 읽을 수 없어요. 조건을 다시 알려 주세요.");return;}
      const candidates=discoverPublicCandidates(next.area);
      let result=discoverRankedCourse(next,candidates);
      if(tasteLabels.length&&(!discoverCourseAllowed(next,result.list)||result.unmatched?.length)){
        if(!baseline.area){waiting={options:baseline,field:"area"};push("assistant","기기 안내: 저장한 취향으로는 조건에 맞는 코스를 찾지 못했어요. 다른 동네를 알려 주세요.");return;}
        next={...baseline,providerAllowed:false};tasteLabels=[];
        push("assistant","저장한 취향에 맞는 코스가 부족해 이번에는 직접 요청한 조건만 사용했어요.");
        result=discoverRankedCourse(next,next.area===tastes.options.area?candidates:discoverPublicCandidates(next.area));
      }
      if(alternate&&hasPlan){
        result=alternateCourse(next,result,candidates);
        if(!result){push("assistant","같은 조건을 지키면서 다른 장소를 충분히 찾지 못했어요. 기존 코스는 그대로예요.");return;}
      }
      if(!discoverCourseAllowed(next,result.list)||result.unmatched?.length||(editing&&next.explicitCount&&result.list.length!==next.count)){
        push("assistant","조건에 맞는 코스를 충분히 찾지 못했어요. 시간·예산이나 장소 종류를 조정해 주세요."+(places.length?" 이전 추천은 위에서 확인할 수 있어요.":""));return;
      }
      const oldIds=new Set(places.map(p=>p.id));
      const accept=rows=>!alternate||rows.some(p=>!oldIds.has(p.id));
      const selected=(explicitCourse&&!editing||alternate)?await selectVerifiedCourse(next,result.list,candidates,ticket,accept):{};
      if(selected.stale||!current()||ticket!==turn)return;
      places=selected.rows||result.list;options=discoverAcceptedOptions(next);waiting=null;
      const tasteNote=tasteLabels.length?"이 기기에 저장한 취향("+tasteLabels.join(" · ")+")을 참고했어요. 원하면 “취향 없이 새 코스 추천”이라고 말해 주세요. ":"";
      const courseReply=selected.source?aiCourseReply(selected,next,places)+tasteNote:
        tasteNote+_(next.area)+"에서 "+places.length+"곳을 골랐어요. 기기에서 "+result.reason+"을 기준으로 추천했어요.";
      recommend(courseReply+(places.length<next.count?" 요청한 수보다 적지만 조건에 맞는 장소만 보여드려요.":"")+(crowdPreference?" 실제 혼잡도나 리뷰는 확인할 수 없어요. 요청하신 장소 종류와 동선으로 골랐어요.":""),selected.source||"");
    }catch{if(current()&&ticket===turn)push("assistant","장소 목록을 불러오지 못했어요. 다시 시도해 주세요.");}
    finally{clearTimeout(timeout);if(ticket===turn){cancelCatalog=null;pending=false;paint();}}
  };
  const savedScroll=session.scrollTop;
  paintContextChip();
  if(messages.length){paint();scroll.scrollTop=savedScroll;}
  if(workers&&!permission.declined)checkWorkers();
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
function eventVenueForPlan(event) {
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
  return place;
}
async function openEvent(id, options = {}) {
  const verified=options.verified;
  const event = verified || eventsData?.events?.find((item) => item.id === id);
  if(verified&&(!options.valid?.()||verified.id!==id))return;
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
      (verified?'<p class="meta">행사 기간에 맞는 날짜로 일정을 제안해요. 편집하면서 날짜를 바꾸면 행사 기간을 다시 확인해 주세요.</p>':"") +
      '<div id="event-place" class="event-actions"><button type="button" id="event-plan" class="primary wide">일정에 추가</button>' +
      (verified?"":'<button type="button" id="event-save" class="secondary wide">관심 행사 저장</button>') + '<div id="event-nearby"></div></div>' +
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
  if(!verified)k('#event-save').onclick = () => saveDiscovery('event',event,place);
  let place;
  place = eventVenueForPlan(event);
  k("#event-plan").onclick = () => {
    if(verified&&(!options.valid?.()||n.dialogKey!==sheet||!target.isConnected))return;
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
      pickPlanForPlace(place, event, verified?options.valid:undefined);
      return;
    }
    editCouplePlan(null, {
      title: event.title,
      date: event.start > today ? event.start : today,
      suggestedVenue: event.venue,
    });
  };
  if(verified){
    if(!options.valid?.()||!target.isConnected||n.dialogKey!==sheet||!place)return;
    target.innerHTML=T("https://map.kakao.com/link/map/"+encodeURIComponent(event.venue)+","+event.lat+","+event.lng,"공식 행사장 지도 보기");
    return;
  }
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
