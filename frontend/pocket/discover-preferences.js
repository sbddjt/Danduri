// Device-only, explicitly selected tastes. No transcript, account IDs, GPS,
// exact schedule/budget, or provider payload is persisted by this module.
const discoverPreferenceGroups=Object.freeze({food:"맛집",cafe:"카페",culture:"전시",walk:"산책",shop:"소품숍",experience:"체험",popup:"팝업"});
const discoverPreferenceAreas=Object.freeze({mapo:"마포구",seongdong:"성동구",jongno:"종로구",eunpyeong:"은평구"});
const discoverPreferencePrefix="danduri:ai-tastes:v1:";
let discoverPreferenceVerified=false,discoverPreferenceAuthEpoch=0,discoverPreferenceAuthPending=0,discoverPreferenceSocialPending=false;

function discoverPreferenceScope(state,verified){
  const space=state?.space;
  // A server-verified active UUID and seat identify an immutable pair member.
  // The duo_members UNIQUE(space,seat) constraint and closing the whole space
  // on leave prevent a future partner from reusing this membership.
  if(!verified||state?.signed!==true||space?.closed!=null||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(space?.id||"")||
    ![1,2].includes(space.seat)||!Array.isArray(space.people)||space.people.length!==2||
    ![1,2].every(seat=>space.people.filter(person=>person?.seat===seat).length===1))return "";
  return space.id.toLowerCase()+":"+space.seat;
}

function validatedDiscoverPreference(value){
  if(!value||typeof value!=="object"||Array.isArray(value)||
    Object.keys(value).sort().join(",")!=="area,groups,indoors,v"||
    value.v!==1||typeof value.indoors!=="boolean"||
    typeof value.area!=="string"||(value.area!==""&&!Object.hasOwn(discoverPreferenceAreas,value.area))||
    !Array.isArray(value.groups)||value.groups.length>2||
    value.groups.some(g=>typeof g!=="string"||!Object.hasOwn(discoverPreferenceGroups,g))||
    new Set(value.groups).size!==value.groups.length||
    (value.indoors&&value.groups.includes("walk")))return null;
  return {v:1,groups:[...value.groups],indoors:value.indoors,area:value.area};
}

function createDiscoverPreferenceStore({scope,storage,hash}){
  let generation=0,activeScope="",key="",profile=null,state="unresolved";
  function reset(){
    generation++;activeScope="";key="";profile=null;state="unresolved";
  }
  function valid(){return Boolean(key&&activeScope&&scope()===activeScope);}
  async function refresh(){
    reset();
    const subject=scope(),ticket=generation;
    if(!subject)return false;
    let digest;
    try { digest=await hash(discoverPreferencePrefix+subject); }
    catch {if(ticket===generation)state="unavailable";return false;}
    if(ticket!==generation||scope()!==subject||typeof digest!=="string"||!/^[a-f0-9]{64}$/.test(digest))return false;
    activeScope=subject;key=discoverPreferencePrefix+digest;
    try {
      const raw=storage().getItem(key);
      if(raw&&raw.length<=256){
        try {profile=validatedDiscoverPreference(JSON.parse(raw));}catch{}
      }
      state="ready";
      return true;
    }catch{key="";activeScope="";state="unavailable";return false;}
  }
  function save(value){
    const next=validatedDiscoverPreference(value);
    if(!valid()||!next)return false;
    try{
      if(!next.area&&!next.indoors&&!next.groups.length){
        if(!clear())return false;
      }else{
        storage().setItem(key,JSON.stringify(next));profile=next;
      }
      return true;
    }catch{return false;}
  }
  function clear(){
    if(!valid())return false;
    profile=null;
    try{storage().removeItem(key);return true;}catch{return false;}
  }
  return {refresh,reset,save,clear,get ready(){return valid()&&state==="ready";},
    get profile(){return valid()&&profile?validatedDiscoverPreference(profile):null;}};
}
const discoverPreferenceStore=createDiscoverPreferenceStore({
  scope:()=>discoverPreferenceScope(typeof coupleState==="undefined"?null:coupleState,discoverPreferenceVerified),
  storage:()=>window.localStorage,
  hash:async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("")
});
function clearDiscoverPreferenceAccess(){
  discoverPreferenceAuthEpoch++;
  discoverPreferenceVerified=false;
  discoverPreferenceStore.reset();
  if(typeof n!=="undefined"){
    if(n.dialogKey==="discoverTastes"&&F.open)Se();
    n.refreshDiscoverPreferenceAccess?.();
  }
}
function beginDiscoverPreferenceAuth(){discoverPreferenceAuthPending++;clearDiscoverPreferenceAccess();}
function endDiscoverPreferenceAuth(){discoverPreferenceAuthPending=Math.max(0,discoverPreferenceAuthPending-1);clearDiscoverPreferenceAccess();}
function setDiscoverPreferenceSocialPending(value){discoverPreferenceSocialPending=value;clearDiscoverPreferenceAccess();}
function discoverPreferenceReadEpoch(){
  return discoverPreferenceAuthPending||discoverPreferenceSocialPending?null:discoverPreferenceAuthEpoch;
}
function validDiscoverPreferenceRead(epoch){
  return epoch!==null&&epoch===discoverPreferenceReadEpoch();
}
function verifyDiscoverPreferenceAccess(state){
  if(discoverPreferenceAuthPending||discoverPreferenceSocialPending)return Promise.resolve(false);
  discoverPreferenceVerified=state?.signed===true;
  return discoverPreferenceStore.refresh().then(()=>n.refreshDiscoverPreferenceAccess?.());
}
// Only the explicitly selected values are read for a fresh course; direct
// user instructions always win. Recommendations incorporating memory stay local.
function discoverWithPreferences(parsed,query,profile){
  if(!profile||/취향.*(?:반영하지|반영 말|빼|무시|없이)|아무거나|랜덤/.test(query))return {options:parsed,labels:[]};
  let next={...parsed,groups:[...parsed.groups],excluded:[...parsed.excluded]},labels=[];
  if(!parsed.area&&profile.area&&!parsed.conflictingArea&&!/어디든|다른\s*동네|지역\s*상관없/.test(query)){
    next.area=profile.area;labels.push(discoverPreferenceAreas[profile.area]);
  }
  const explicitIndoor=parsed.indoors||/실내|야외|산책|걷|비가|비 오는|눈 오는|우천|추워|추운|날씨/.test(query);
  if(profile.indoors&&!explicitIndoor){
    next.indoors=true;next.excluded=[...new Set([...next.excluded,"walk"])];labels.push("실내 선호");
  }
  const explicitGroup=parsed.groups.length||Object.keys(parsed.groupCounts||{}).length||parsed.explicitExcluded.length||
    Object.values(discoverGroupPatterns).some(pattern=>pattern.test(query));
  if(!explicitGroup&&profile.groups.length){
    const wanted=profile.groups.filter(g=>!next.excluded.includes(g)).slice(0,next.count);
    if(wanted.length){next.groups=wanted;labels.push(...wanted.map(g=>discoverPreferenceGroups[g]));}
  }
  if(!labels.length)return {options:parsed,labels};
  next.text=[next.indoors?"실내":"",...next.groups.map(g=>discoverGroupWords[g])].filter(Boolean).join(" ");
  next.providerAllowed=false;
  return {options:next,labels};
}
function openDiscoverTasteSettings({current,paused,setPaused,onChange}){
  if(!current()||!discoverPreferenceStore.ready)return;
  const previous=discoverPreferenceStore.profile;
  E("내 데이트 취향",'<p class="meta">이 기기에서만 내 추천에 참고해요. 대화 기록·위치·일정·예산은 저장하지 않으며 상대방과 외부 AI에 보내지 않아요.</p>'+
    '<form id="discover-taste-form" class="discover-taste-form"><fieldset><legend>좋아하는 장소 (최대 2개)</legend>'+
    Object.entries(discoverPreferenceGroups).map(([value,label])=>'<label class="discover-taste-choice"><input type="checkbox" name="groups" value="'+value+'"'+(previous?.groups.includes(value)?' checked':'')+'> '+label+'</label>').join("")+
    '</fieldset><label class="discover-taste-choice"><input type="checkbox" name="indoors"'+(previous?.indoors?' checked':'')+'> 실내 장소 선호</label>'+
    '<label class="field">선호 지역 (선택)<select name="area"><option value="">상관없어요</option>'+
    Object.entries(discoverPreferenceAreas).map(([value,label])=>'<option value="'+value+'"'+(previous?.area===value?' selected':'')+'>'+label+'</option>').join("")+
    '</select></label><p class="meta">요청에서 장소 종류나 지역을 직접 정하면 그 조건을 우선해요.</p>'+
    '<button type="submit" class="primary wide">이 기기에 저장</button>'+
    (previous?'<button type="button" id="discover-taste-pause" class="secondary wide">'+(paused?"이번 대화에 취향 참고하기":"이번 대화만 취향 참고 안 함")+'</button><button type="button" id="discover-taste-clear" class="secondary wide">저장한 취향 삭제</button>':'')+
    '<p id="discover-taste-status" role="status"></p></form>',"discoverTastes");
  const form=k("#discover-taste-form"),status=k("#discover-taste-status");
  const valid=()=>current()&&discoverPreferenceStore.ready&&F.open&&n.dialogKey==="discoverTastes"&&form.isConnected;
  const close=()=>{onChange();Se();};
  form.onsubmit=event=>{
    event.preventDefault();if(!valid())return;
    const groups=[...form.querySelectorAll('input[name="groups"]:checked')].map(input=>input.value);
    const choice={v:1,groups,indoors:form.elements.indoors.checked,area:form.elements.area.value};
    if(!validatedDiscoverPreference(choice)){
      status.textContent="최대 2개를 고르고, 실내 선호와 산책 중 하나를 선택해 주세요.";return;
    }
    if(!discoverPreferenceStore.save(choice)){status.textContent="기기에 저장하지 못했어요. 브라우저 저장 권한을 확인해 주세요.";return;}
    setPaused(false);close();
  };
  const clear=k("#discover-taste-clear");
  if(clear)clear.onclick=()=>{
    if(!valid())return;
    if(!discoverPreferenceStore.clear()){status.textContent="저장한 취향을 삭제하지 못했어요. 기기 저장 설정에서 삭제해 주세요.";return;}
    setPaused(false);close();
  };
  const pause=k("#discover-taste-pause");
  if(pause)pause.onclick=()=>{if(valid()){setPaused(!paused);close();}};
}
