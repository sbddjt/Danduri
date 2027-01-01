// Only explicit model navigation proposals can expose the separate public search.
const tavilyDistricts=Object.freeze("강남구 강동구 강북구 강서구 관악구 광진구 구로구 금천구 노원구 도봉구 동대문구 동작구 마포구 서대문구 서초구 성동구 성북구 송파구 양천구 영등포구 용산구 은평구 종로구 중구 중랑구".split(" "));
const tavilyCategories=Object.freeze({restaurant:"맛집",cafe:"카페",activity:"데이트 놀거리",exhibition:"전시",performance:"공연",event:"행사"});
const tavilyDisclosure="선택한 서울 지역과 장소 종류만 Tavily에 보내요. Tavily는 검색어를 보관하거나 서비스 개선에 이용할 수 있으며, 다른 검색 서비스에 전달할 수도 있어요. 해외에서 처리될 수 있어요. 채팅, 우리 기록, 기기의 현재 위치·일정·개인정보는 보내지 않아요.";
function tavilyPublicQuery(district,category){
  return tavilyDistricts.includes(district)&&Object.hasOwn(tavilyCategories,category)?"서울 "+district+" "+tavilyCategories[category]:"";
}
function tavilyPropose(proposal,query){
  return proposal==="open_explore"&&typeof query==="string"&&/검색|찾아|웹|인터넷|출처/.test(query)&&
    !/내\s*(?:주소|집|일정|기록|연락처)|개인정보|비밀번호|전화번호/.test(query);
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
async function tavilyWebRequest({mode,district,category,ticket,consent,signal,post=fetch}){
  const query=tavilyPublicQuery(district,category);
  if(!query||consent!==true||!["preview","search"].includes(mode)||signal.aborted||
    mode==="search"&&!(typeof ticket==="string"&&/^\d{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(ticket)))return {status:"invalid"};
  const payload={mode,district,category,consent:true,consentVersion:1};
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
