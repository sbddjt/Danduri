// Read-only addenda to an answered, consented chat turn. No provider
// arguments or saved preferences are used to resolve the public request.
const answerKinds=Object.freeze({
  전시:"exhibition",전시회:"exhibition",공연:"performance",행사:"event",축제:"festival",
  팝업:"popup",팝업스토어:"popup",카페:"cafe",커피숍:"cafe",맛집:"restaurant",식당:"restaurant",음식점:"restaurant",
  놀거리:"activity",소품샵:"shop",소품숍:"shop",영화:"movie",상영작:"movie",영화관:"cinema"
});
const answerAliases=Object.freeze({
  성수:"성동구",서울숲:"성동구",뚝섬:"성동구",왕십리:"성동구",홍대:"마포구",홍대입구:"마포구",
  연남:"마포구",합정:"마포구",망원:"마포구",서교:"마포구",상수:"마포구",안국:"종로구",
  북촌:"종로구",삼청:"종로구",인사동:"종로구",익선:"종로구",구산:"은평구",연신내:"은평구",
  역촌:"은평구",불광:"은평구",건대:"광진구",건대입구:"광진구",잠실:"송파구",여의도:"영등포구",
  이태원:"용산구",한남:"용산구",압구정:"강남구",신사역:"강남구",가로수길:"강남구"
});
function answerRegion(token){
  if(tavilyDistricts.includes(token))return {district:token,area:token};
  if(!token)return null;
  const district=tavilyDistricts.find(d=>token.length>=2&&d===token+"구");
  if(district)return {district,area:district};
  const key=Object.hasOwn(answerAliases,token)?token:token.replace(/(?:동|역)$/,"");
  return Object.hasOwn(answerAliases,key)?{area:key,district:answerAliases[key]}:null;
}
// A whole sentence naming an area and expressing a desire to go there.
// Past visits and negations do not match.
function answerStatedRegion(text){
  const said=text.match(/^(?:(?:음+|아+|그럼|그러면|난|나는|오늘은?|이번엔?|이번에는)[,.]?\s+)*([가-힣]{2,7}?)(?:\s*(?:쪽|근처))?(?:(?:으로|로|에서|에|은|는|을|를|이|도)?\s*(?:한번\s*)?(?:가\s*보고\s*싶(?:었어요?|어요?|네요?|다)|가고\s*싶(?:었어요?|어요?|네요?|다)|갈래|가\s*볼래|가\s*볼까|갈까|가자|어때|놀러\s*(?:가고\s*싶어|가자)|데이트(?:\s*(?:하고\s*싶어|할래|하자|갈래))?)|이요|요)?\s*[.!?~ㅎㅋ\s]*$/);
  return said?answerRegion(said[1]):null;
}
// Local only, two minutes, dropped with the view, chat or consent. Anything
// that may withdraw or replace the area forgets it.
function answerArea(raw,intent,prior=null,now=Date.now()){
  if(typeof raw!=="string"||typeof workersChatSafeInput!=="function"||!workersChatSafeInput(raw)||discoverChoicePrivate(raw)||discoverSensitiveConstraint(raw))return null;
  const text=raw.trim().replace(/\s+/g," ");
  const region=intent?.area?intent:answerStatedRegion(text);
  if(region)return {area:region.area,district:region.district,expires:now+120000};
  if(/말고|아니|싫|취소|그만|빼|제외|안\s|다녀|갔|봤|회사|학교|(?:^|\s)(?:우리\s*)?집/.test(text)||
     [...tavilyDistricts,...Object.keys(answerAliases)].some(name=>text.includes(name)))return null;
  return prior&&prior.expires>now&&prior.expires<=now+120000?prior:null;
}
// Talk about what is on (not about a hall or gallery) is never answered with
// a venue from the bundled list. 팝업 is also a bundled place group.
function answerEventTalk(text){
  return /전시(?!장|관|실)|공연(?!장)|축제|행사(?!장)/.test(text)&&
    !/미술관|박물관|갤러리|전시장|전시관|공연장|소품|카페|커피|맛집|식당|음식점|밥/.test(text);
}
// strict: a course is being collected, so a bare "동네 종류" is a course
// detail and only an explicit question may start a lookup.
function publicAnswerIntent(raw,previous=null,now=Date.now(),strict=false,remembered=null){
  if(typeof raw!=="string"||typeof workersChatSafeInput!=="function"||!workersChatSafeInput(raw)||
     discoverChoicePrivate(raw)||discoverSensitiveConstraint(raw))return null;
  const text=raw.trim().replace(/\s+/g," ");
  const live=previous&&previous.expires>now&&previous.expires<=now+120000?previous:null;
  // "홍대는?" or a bare area answering "어느 동네?" keeps the asked kind.
  const areaOnly=live&&text.match(/^(?:(?:그럼|그러면) )?([가-힣]{2,7}?)(?:은|는|도|에서|쪽|쪽으로|으로|로|이요|요)?\s*[?!.]*$/);
  const moved=areaOnly&&answerRegion(areaOnly[1])||live?.need&&answerStatedRegion(text);
  if(moved){
    const {type,kind,category,today,expires}=live;
    return {...moved,type,kind,category,today,expires};
  }
  // Entire sentence must be a single public question/request. In particular,
  // a bare mention, negation, past visit or two places cannot trigger a read.
  // A wish to see an exhibition asks for events only, never a venue lookup.
  const want=text.match(/^(.*?)\s*(?:보고\s*싶(?:어|어요|은데|다|네)|보러\s*(?:가고\s*싶(?:어|어요)|갈래|갈까|가자)|가\s*보고\s*싶(?:어|어요)|가고\s*싶(?:어|어요)|구경(?:하고|\s*가고)\s*싶(?:어|어요)|볼래|보자)\s*[.!?~ㅎㅋ]*$/);
  const ask=want||text.match(/^(.*?)(?:\s*(?:추천(?:해\s*(?:줘|주세요|줄래)|좀|해)?|보여\s*(?:줘|주세요)|알려\s*(?:줘|주세요)|찾아\s*(?:줘|주세요)|뭐(?:가|뭐)?\s*있(?:어|을까|어요|나요|지|니)|있(?:을까|나요|니)|있(?:어|지|어요)(?=\s*[?])|어떤\s*게\s*있(?:어|을까|나요)|어디가\s*좋(?:아|을까)|뭐가\s*좋(?:아|을까)|뭐\s*(?:볼까|보지)|어때)\s*[?!.]*|[?]+)$/);
  if(!ask&&strict)return null;
  const phrase=(ask?ask[1]:text.replace(/[.!]+$/,"")).trim().replace(/^(?:(?:그럼|그러면|음+|아) )+/,"")
    .replace(/(?:을|를|이|가|는|은|도)?(?: 좀)?$/,"").trim();
  const parts=phrase.match(/^(?:서울\s+)?(?:(오늘|지금|현재|요즘)\s*)?(?:(?!(?:실내|인기|후기|어떤|데이트|볼만한|하는|열리는|즐길|갈만한)\s)([가-힣]{2,7}?)(?:에서|에| 근처| 쪽)?\s*)?(?:(오늘|지금|현재|요즘)\s*)?(?:(?:열리는|볼 ?만한|즐길 ?만한|즐길|갈 ?만한|가볼 ?만한|하는|진행 중인|영업 중인|어떤|상영 중인|데이트|실내|인기(?: ?있는| ?많은)?|후기 ?(?:좋은|많은))\s*)*(전시회?|공연|축제|행사|팝업스토어|팝업|카페|커피숍|맛집|식당|음식점|놀거리|소품샵|소품숍|영화관|영화|상영작)$/);
  if(!parts)return null;
  const [,before,token,after,kind]=parts;
  const category=answerKinds[kind];
  const type=category==="movie"?"movies":["exhibition","performance","event","festival","popup"].includes(category)?"events":"places";
  if(want&&type!=="events")return null;
  let region=answerRegion(token);
  const continuation=!token&&live&&/^(?:그럼 |그러면 )|(?:은|는|도)\s*\?/.test(text);
  if(continuation&&live.area)region=answerRegion(live.area);
  if(!region&&!token&&type==="events"&&remembered&&remembered.expires>now&&remembered.expires<=now+120000)
    region={area:remembered.area,district:remembered.district};
  // A bare noun phrase is a lookup only when it names a known area.
  if(!ask&&!(token&&region))return null;
  if(token&&!region)return null;
  // "영화 보여줘" without an area stays the existing open-that-screen command.
  if(!region&&/보여\s*(?:줘|주세요)[?!.]*$/.test(text))return null;
  const today=Boolean(before||after||/열리는|진행 중인|영업 중인/.test(phrase));
  const intent={type,kind,category:["festival","popup"].includes(category)?"event":category,today,
    expires:continuation?live.expires:now+120000};
  if(region)return {...intent,...region};
  return type==="movies"?intent:{...intent,need:"region"};
}

function answerAnchor(intent){
  const group=rt(intent.area);
  if(!group||!G[group]||G[group].district!==intent.district)return null;
  return {lat:G[group].center[1],lng:G[group].center[0],label:G[group].name};
}
function answerDistance(p,center){
  return Math.round(Q(p,center));
}
// Returns {rows,wide}. wide: the named neighbourhood could not be narrowed
// from bundled data, so the card must say the whole district was used.
function answerPlaces(intent,rows){
  const area=intent.area, local=area!==intent.district, center=answerAnchor(intent);
  const allowed={cafe:["cafe"],restaurant:["food"],activity:["culture","experience","shop"],shop:["shop"],cinema:["culture"]};
  const group=allowed[intent.category];
  if(!group)return {rows:[],wide:false};
  const pool=[];
  for(const p of rows){
    if(!p||p.district!==intent.district||!group.includes(p.group)||!be(p.id)||p.custom||
       transientDatePlace(p)||!hasPoint(p)||!p.address||!p.name||p.sourceLabel!=="OpenStreetMap"||
       /[0-9]+\s*호$/.test(p.name)||p.lat<37.40||p.lat>37.72||p.lng<126.75||p.lng>127.20)continue;
    if(intent.category==="cinema"&&p.categoryLabel!=="영화관")continue;
    if(intent.category==="activity"&&/도서관|주차장/.test(p.categoryLabel))continue;
    pool.push({p,distance:center?answerDistance(p,center):null,
      named:local&&Boolean(p.neighborhood?.startsWith(area)||p.address.includes(area+"동")||p.address.includes(area+"로"))});
  }
  let picked=local?pool.filter(row=>row.named||center&&row.distance<=2100):pool;
  const wide=local&&!picked.length;
  if(wide)picked=pool;
  // District-wide lists have no ranking signal. Keep the few close together
  // around the middle of the matches instead of the alphabetically first.
  let middle=null;
  if((wide||!local)&&picked.length){
    middle={lat:0,lng:0};
    for(const {p} of picked){middle.lat+=p.lat/picked.length;middle.lng+=p.lng/picked.length;}
  }
  const order=row=>middle?Q(row.p,middle):row.distance||0;
  const seen=new Set();
  return {wide,rows:picked.sort((a,b)=>Number(b.named)-Number(a.named)||order(a)-order(b)||
    a.p.name.localeCompare(b.p.name,"ko")).filter(({p})=>{
      const key=p.name.replace(/\s/g,"");
      if(seen.has(key)||ga(p.id)!==p)return false;
      seen.add(key);return true;
    }).slice(0,3).map(({p,distance})=>({id:p.id,label:p.categoryLabel||intent.kind,
      reason:center&&!wide?center.label+" 기준점에서 직선 "+Vt(distance):p.district+(p.neighborhood?" · "+p.neighborhood:"")}))};
}

function answerMovies(data,today){
  const day=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);
  const box=data?.box_office;
  const daily=box?.day===day&&Array.isArray(box.movies)&&box.movies.length>0&&box.movies.length<=10;
  const rows=daily?box.movies:data?.movies;
  if(!Array.isArray(rows)||rows.length>12)return [];
  const seen=new Set(),out=[];
  for(const item of rows){
    if(!item||typeof item.title!=="string"||!item.title.trim()||item.title.length>120||/[<>\p{C}]/u.test(item.title)||
       seen.has(item.id))continue;
    if(daily){
      if(typeof item.id!=="string"||!/^\d{8}$/.test(item.id)||!Number.isSafeInteger(item.audience)||item.audience<1)continue;
    }else if(!Number.isSafeInteger(item.id)||item.id<=0)continue;
    seen.add(item.id);
    out.push({title:item.title,reason:daily?day+" · 전국 관객 "+item.audience.toLocaleString("ko-KR")+"명":"국내 상영작 목록에 포함된 영화",
      source:daily?"영화진흥위원회 KOBIS":"TMDB",url:daily?"https://www.kobis.or.kr/kobis/business/stat/boxs/findDailyBoxOfficeList.do":"https://www.themoviedb.org/movie/"+item.id});
  }
  return out.slice(0,3);
}

async function readPublicAnswer(intent,day,signal){
  if(signal.aborted)return null;
  if(intent.type==="places"){
    const rows=$().length?$():await ke();
    return signal.aborted?null:answerPlaces(intent,rows);
  }
  if(intent.type==="movies"){
    const response=await fetch("/v1/events",{method:"GET",mode:"same-origin",credentials:"same-origin",cache:"no-store",
      redirect:"error",referrerPolicy:"no-referrer",signal});
    if(!response.ok||signal.aborted)return null;
    const data=await response.json();
    return signal.aborted?null:answerMovies(data,day);
  }
  return tavilyOfficialResults({sources:[],district:intent.district,category:intent.category,today:day,signal,
    filter:row=>(!intent.today||row.start<=day)&&(intent.kind!=="축제"||row.kind==="축제")&&
      (!intent.kind.startsWith("팝업")||row.kind==="팝업"),
    center:answerAnchor(intent)});
}
