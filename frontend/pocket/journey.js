// The map and its bottom panel share a selection. Only public catalog places can become stops.
const explorer = { query:"", group:"", stage:"list", rows:[], sequence:0, paint:0, listExpanded:false };
function resetExplorer() {
  Object.assign(explorer,{pendingResults:null,partial:false,providerStatus:null,providerNext:null,providerExpanded:false,login:false,scope:null,scopeChanged:false,localRows:[],preferences:null,listPose:null,listExpanded:false,remote:[],scroll:0,query:"",group:"",stage:"list",rows:[],center:null,pose:null,id:null,loaded:false,sequence:explorer.sequence+1});
}
function shortDay(date) {
  if (!date) return "날짜 선택";
  return Number(date.slice(5,7))+"월 "+Number(date.slice(8))+"일";
}
function milestoneMessage(event) {
  const days = Math.round((dayValue(event.date)-dayValue(seoulDay()))/86400000);
  return days ? "우리의 "+event.label+"이 "+(days===2?"이틀":days+"일")+" 남았어요" : "오늘은 우리 "+event.label+"이에요";
}
function miniArt(place) { return placeThumbnail(place,"j-art"); }
function placeLine(place) {
  return [place.categoryLabel || place.category || le[place.group],place.address || place.district || _(place.area),
    Number.isFinite(place.distance_m) && straightDistanceLabel(place.distance_m)].filter(Boolean).join(" · ");
}
// Use detailed bundled OSM layers only where the entire viewport is covered.
function journeyArea(target, pose) {
  const dx=target.clientWidth*pose.scale/177000, dy=target.clientHeight*pose.scale/222400;
  return Object.keys(window.DanduriMaps||{}).find(key=>{
    const bounds=window.DanduriMaps[key]?.bbox;
    return key!=="seoul" && bounds && pose.lng-dx>=bounds[0] && pose.lng+dx<=bounds[2] &&
      pose.lat-dy>=bounds[1] && pose.lat+dy<=bounds[3];
  }) || "seoul";
}
function mapViewport(places, target) {
  const lat=places.map(p=>p.lat), lng=places.map(p=>p.lng);
  return {lat:(Math.min(...lat)+Math.max(...lat))/2,lng:(Math.min(...lng)+Math.max(...lng))/2,
    scale:Math.max(2.4,(Math.max(...lat)-Math.min(...lat))*111200/(target.id==="j-map" ? Math.max(16,target.clientHeight-64) : Math.max(80,target.clientHeight-94)),
      (Math.max(...lng)-Math.min(...lng))*88500/Math.max(120,target.clientWidth-72))};
}
function hasPoint(place) {
  return Number.isFinite(place?.lng) && Number.isFinite(place?.lat);
}
function mapFrame(id) {
  const source='<a class="j-source" data-ext href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>';
  return '<div id="'+id+'" class="mapbox j-map"><canvas aria-hidden="true"></canvas><div class="markers"></div>'+
    (id==="j-map" ? '</div>'+source : source+'</div>');
}
function exploreBack() {
  if (explorer.stage === "list") return false;
  explorer.stage = explorer.stage === "added" ? "detail" : "list";
  showExplorerPanel();
  return true;
}
function changeStage(stage) {
  explorer.stage=stage;
  if (window.DanduriWeb && location.hash==="#explore" && history.state?.stage!==stage) history.pushState({stage},"",location.href);
  showExplorerPanel();
}
// Pause automatic loads after failure until an explicit retry.
let mapAutoPaused=false;
function offerWebMap() {
  if(!window.DanduriWeb || window.DanduriNative || window!==window.top ||
     !window.isSecureContext || typeof IntersectionObserver==="undefined") return;
  const target=k("#j-map"), stage=target.parentElement, x=explorer;
  const button=document.createElement("button");
  button.type="button";button.id="j-kakao";button.textContent="카카오맵 열기";
  button.hidden=true;
  stage.append(button);
  const start=()=>{
    if(window.DanduriNative || !target.isConnected || target.stopView || document.hidden || !target.getClientRects().length) return;
    if(navigator.onLine===false) { button.hidden=false; return; }
    button.hidden=true;
    mapAutoPaused=false;
    const frame=document.createElement("iframe"), scope=venueSearchContext();
    frame.title="카카오맵";frame.className="j-provider-map";
    frame.setAttribute("sandbox","allow-scripts");
    frame.referrerPolicy="no-referrer";
    const challenge=Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte=>byte.toString(16).padStart(2,"0")).join("");
    frame.src="/map-view#"+challenge;
    let port, pins=[], revision=0, ready=false, stopped=false, last, list;
    const current=()=>!stopped && target.isConnected && scope===venueSearchContext() && !window.DanduriNative;
    const observer=new MutationObserver(()=>{if(!current()) stop();});
    const stop=(error=false)=>{
      if(stopped) return;
      stopped=true;clearTimeout(timer);observer.disconnect();
      window.removeEventListener("message",connect);
      port?.close();frame.remove();stage.classList.remove("provider-on");
      delete target.stopView;delete target.updateView;
      if(error && target.isConnected) { mapAutoPaused=true; button.hidden=false; }
      if(target.isConnected) {
        if(ready) paintExplorer();
      }
    };
    const send=()=>{
      if(!current()) return stop();
      if(!port || x.busy || !x.loaded) return;
      // Only the isolated map receives transient coordinates, never the bundled catalog.
      const eligible=explorerResults(x).map(row=>row.p).filter(p=>(/^kakao-\d{1,20}$/.test(p.id)||be(p.id)||(/^semas-[A-Za-z0-9]{1,30}$/.test(p.id)&&p.source==="SEMAS")) &&
        hasPoint(p)&&p.lat>=37.4&&p.lat<=37.75&&p.lng>=126.7&&p.lng<=127.25);
      pins=eligible.slice(0,40);
      const selected=eligible.find(p=>p.id===x.id);
      if(selected && !pins.includes(selected)) pins[39]=selected;
      const active=pins.findIndex(p=>p.id===x.id);
      if(list!==x.rows && !x.center) last=null;
      list=x.rows;
      const view=active>=0 ? {...pins[active],scale:3} : last ||
        (pins.length?mapViewport(pins,target):{lat:37.563,lng:126.985,scale:65});
      const level=Math.max(1,Math.min(14,Math.ceil(Math.log2(view.scale))+2));
      if(active<0) {
        last={lat:view.lat,lng:view.lng,scale:2**(level-2)};
        if(ready) x.pose={...last};
      }
      port.postMessage([++revision,view.lat,view.lng,level,active,pins.map(p=>[p.lat,p.lng])]);
    };
    function connect(event) {
      if(port || !current() || event.origin!=="null" || event.source!==frame.contentWindow ||
        event.data!=="danduri-map-view-1:"+challenge || event.ports.length!==1) return;
      port=event.ports[0];
      port.onmessage=({data:v})=>{
        if(!current()) return stop();
        if(!Array.isArray(v) || v.length>5 || typeof v[0]!=="string" || v[0].length>5) return;
        if(v.length===1 && v[0]==="error") return stop(true);
        if(v.length===1 && v[0]==="tiles" && !ready) {
          clearTimeout(timer);ready=true;stage.classList.add("provider-on");
          if(last && x.stage==="list") x.pose={...last};
          return;
        }
        if(!ready || v[1]!==revision || x.busy || list!==x.rows) return;
        if(v[0]==="pick" && v.length===3 && Number.isInteger(v[2]) && pins[v[2]] && x.stage==="list") {
          const id=pins[v[2]].id;
          selectExplorer(id);
        }
        if(v[0]==="pose" && v.length===5 && Number.isFinite(v[2]) && Number.isFinite(v[3]) &&
           v[2]>=37.4 && v[2]<=37.75 && v[3]>=126.7 && v[3]<=127.25 &&
           Number.isInteger(v[4]) && v[4]>=1 && v[4]<=14) {
          x.pose={lat:v[2],lng:v[3],scale:2**(v[4]-2)};
          if(x.stage==="list") last={...x.pose};
        }
      };
      send();
    }
    const timer=setTimeout(()=>stop(true),12000);
    target.stopView=stop;target.updateView=send;
    observer.observe(document.body,{childList:true,subtree:true});
    window.addEventListener("message",connect);
    frame.addEventListener("load",()=>{
      frame.addEventListener("load",()=>stop(true),{once:true});
    },{once:true});
    stage.append(frame);
  };
  button.onclick=start;
  if(mapAutoPaused) { button.hidden=false; return; }
  const visible=new IntersectionObserver(entries=>{
    if(!target.isConnected) return cleanup();
    if(entries.some(entry=>entry.isIntersecting) && !document.hidden) {
      cleanup();
      start();
    }
  });
  const watch=()=>{if(!target.isConnected) cleanup();else if(!document.hidden) visible.observe(target);};
  const removed=new MutationObserver(()=>{if(!target.isConnected) cleanup();});
  function cleanup(){
    visible.disconnect();
    removed.disconnect();
    document.removeEventListener("visibilitychange",watch);
  }
  document.addEventListener("visibilitychange",watch);
  removed.observe(document.body,{childList:true,subtree:true});
  watch();
}
function explorePage() {
  const x=explorer;
  Ue.innerHTML='<section class="j-explore"><form id="j-query" role="search">'+
    '<div class="j-input"><button type="submit" aria-label="검색">'+S("search",21)+'</button>'+
    '<input aria-label="장소 검색" type="search" maxlength="85" autocomplete="off" placeholder="동네, 장소, 업종 검색" value="'+O(x.query)+'">'+
    '<button id="j-reset" type="button" aria-label="검색 조건 모두 지우기">'+S("x",19)+'</button></div>'+
    '<div class="j-filters">'+[["cafe","카페"],["food","맛집"],["experience","놀거리"]].map(([key,label])=>
    '<button type="button" data-group="'+key+'" aria-pressed="'+(x.group===key)+'">'+S(key,16)+label+'</button>').join("")+
    '<button type="button" id="j-groups">업종 변경</button>'+u("saved","저장","","bookmark")+'</div></form>'+
    '<div class="j-stage">'+mapFrame("j-map")+'<button type="button" id="j-here">'+S("pin",17)+'이 지역에서 검색</button></div>'+
    '<section id="j-panel" aria-label="장소 목록"></section></section>';
  offerWebMap();
  if(x.group && !x.center) k("#j-query").classList.toggle("j-focused-group",true);
  const form=k("#j-query"), input=form.querySelector("input");
  const submit=()=>{
    clearTimeout(x.timer);
    if(!form.isConnected) return;
    x.query=input.value.trim().replace(/\s+/g," ");
    if (!x.center) {
      // A resize of the previous map must not restore its pose during a new search.
      x.paint++;
      x.pose=null;
    }
    searchExplorer();
  };
  form.onsubmit=e=>{ e.preventDefault(); input.blur(); rememberSearch(input.value); submit(); };
  input.addEventListener("focus",()=>ke().catch(()=>[]),{once:true});
  input.oninput=e=>{
    clearTimeout(x.timer);x.sequence++;x.loaded=false;x.query=input.value;
    if(!e.isComposing) x.timer=setTimeout(submit,420);
  };
  input.addEventListener("compositionend",()=>{clearTimeout(x.timer);x.timer=setTimeout(submit,420);});
  form.querySelectorAll("[data-group]").forEach(button=>button.onclick=()=>{
    x.group=x.group===button.dataset.group?"":button.dataset.group;
    input.blur(); submit();
  });
  k("#j-groups").onclick=()=>form.classList.toggle("j-focused-group",false);
  k("#j-reset").onclick=()=>{ input.value=""; x.group=""; x.center=null; x.pose=null; submit(); input.focus(); };
  k("#j-here").onclick=()=>{
    if(!x.pose) return;
    clearTimeout(x.timer); x.center={lat:x.pose.lat,lng:x.pose.lng};searchExplorer();
  };
  // Authentication can redraw this page before navigation completes. Never
  // turn that redraw into a new provider lookup. Keep only the local index.
  const scope=venueSearchContext();
  if(x.scope!=null && x.scope!==scope){
    clearTimeout(x.timer);
    x.sequence++;
    const rows=x.localRows||[];
    const active=Boolean(x.query||x.group||x.center);
    Object.assign(x,{scope,scopeChanged:active,rows,remote:[],pendingResults:null,
      login:false,providerStatus:null,providerNext:null,providerExpanded:false,
      offline:false,partial:false,busy:false,loaded:true});
    if(!rows.some(p=>p.id===x.id)){x.id=null;x.stage="list";}
    showExplorerPanel();
  }else if(x.loaded && !x.busy && (!x.partial || x.stage!=="list" || x.pendingResults)) showExplorerPanel(); else searchExplorer();
}
async function searchExplorer() {
  const x=explorer, seq=++x.sequence, panel=k("#j-panel"), scope=venueSearchContext();
  if(!panel) return;
  if (history.state?.stage) history.replaceState(null,"",location.href);
  x.busy=true; x.listPose=null; x.scroll=0; x.stage="list"; x.loaded=false; x.id=null; x.providerExpanded=false; x.login=false; x.scope=scope; x.scopeChanged=false; x.localRows=[];
  if(!x.group || x.center) k("#j-query").classList.toggle("j-focused-group",false);
  for(const button of Ue.querySelectorAll("[data-group]")) button.setAttribute("aria-pressed",String(x.group===button.dataset.group));
  panel.innerHTML=waitingRows("장소 검색 중");
  const center=x.center;
  const active=Boolean(x.query||x.group||center);
  x.pendingResults=null;
  let nearby=active?[]:pe.slice(0,16), response=null, localDone=!active, serverDone=!active||!navigator.onLine;
  const current=()=>seq===x.sequence && scope===venueSearchContext();
  function render() {
    if(!current()) return;
    const partial=!localDone || !serverDone;
    x.localRows=venueRadiusResults(nearby.filter(hasPoint),center).slice(0,40);
    let rows=venueRadiusResults([...(response?.candidates||[]),...nearby].filter(hasPoint),center);
    if(!center && x.query) {
      const term=ye(x.query);
      const rank=p=>{const name=ye(he(p));return name===term?0:name.startsWith(term)?1:name.includes(term)?2:3;};
      if(term) rows.sort((a,b)=>rank(a)-rank(b));
    }
    rows=rows.slice(0,40);
    const remote=kakaoRows(response?.kakao,center,center?"distance":"relevance");
    const waitingFor=partial?(serverDone?"내장 장소 확인 중":"온라인 장소 확인 중"):"";
    if(partial && !rows.length && !remote.length) {
      if(panel.isConnected) panel.innerHTML='<p class="j-waiting" role="status">'+waitingFor+'</p>'+waitingRows(waitingFor);
      return;
    }
    const login=needsLogin(response);
    const results={rows,remote,waitingFor,login,
      providerStatus:response?.kakao_status || (active && !login && serverDone && !Array.isArray(response?.candidates) ? "unavailable" : undefined),providerNext:kakaoPage(response),
      offline:active&&serverDone&&!Array.isArray(response?.candidates),partial};
    // A manual page may already have completed while the local index was loading.
    if(x.providerExpanded) Object.assign(results,{remote:x.remote,providerNext:x.providerNext,providerStatus:x.providerStatus,login:login||x.login});
    const live=k("#j-panel");
    if(!partial) {
      const waiting=live?.querySelector(".j-waiting");
      if(waiting) waiting.hidden=true;
    }
    // A slow reply with no additional places shouldn't repaint the list or map.
    if (x.loaded && !partial && (results.providerStatus===x.providerStatus || results.offline) && results.providerNext===x.providerNext && rows.length === x.rows.length &&
        rows.every((row, i) => row.id === x.rows[i].id) &&
        results.remote.length === x.remote.length && results.remote.every((row, i) => row.id === x.remote[i].id)) {
      x.partial = false;
      x.offline = results.offline;
      x.login = results.login;
      x.providerStatus = results.providerStatus;
      const status=live?.querySelector(".j-progress");
      if (results.login) {if(status && !live.querySelector(".search-login")) status.outerHTML=searchLoginNotice(rows.length);}
      else if (results.offline && rows.length && status) {
        status.hidden=false;
        status.textContent="일부 장소만 보여요 · 다시 검색";
        status.onclick=searchExplorer;
      } else status?.remove();
      return;
    }
    if(x.loaded && (x.stage!=="list" || live?.scrollTop>0 || live?.contains(document.activeElement) || live?.querySelector("[data-provider-more]")?.disabled)) {
      x.pendingResults=results;
      const status=live?.querySelector(".j-progress");
      if(status) {
        status.hidden=false;
        status.textContent="새 검색 결과 보기";
        status.onclick=()=>{if(current()) {x.scroll=0;showExplorerPanel();}};
      }
      return;
    }
    Object.assign(x,results,{loaded:true,busy:false});
    rows.forEach(ta);
    showExplorerPanel();
  }
  if(!active) {render();return;}
  if(!serverDone) {
    coupleRequest({action:"venueSearch",query:x.query,group:x.group,...(center||{}),sort:center?"distance":"relevance"})
      .catch(()=>null).then(value=>{response=value;serverDone=true;render();});
  }
  const index=await ke().catch(()=>[]);
  if(!current()) return;
  nearby=Mt([...pe,...index].filter(hasPoint),x.query,"",x.group,center?40:24,
    {center,sort:center?"distance":"relevance"});
  localDone=true;
  render();
}
function selectExplorer(id) {
  const x=explorer, p=explorerResults(x).find(row=>row.p.id===id)?.p;
  if(!p || x.busy) return;
  if(x.stage==="list") {
    if(x.pose) x.listPose={...x.pose};
    x.scroll=k("#j-panel")?.scrollTop||0;
  }
  x.id=id;
  if(!id.startsWith("kakao-") && hasPoint(p)) x.pose={lat:p.lat,lng:p.lng,scale:Math.min(4,x.pose?.scale||3)};
  changeStage("detail");
}
async function paintExplorer() {
  const target=k("#j-map"), x=explorer, generation=++x.paint;
  if(!target) return;
  try { await ls(true); } catch {
    if(target.isConnected && generation===x.paint) {
      target.querySelector(".markers").textContent="아래 목록에서 장소를 골라 주세요.";
      target.updateView?.();
    }
    return;
  }
  if(!target.isConnected || generation!==x.paint) return;
  n.map?.destroy();
  const transient=x.id?.startsWith("kakao-");
  const pose=(transient?x.listPose:x.pose) || (x.rows.length ? mapViewport(x.rows,target) : {lat:37.563,lng:126.985,scale:65});
  n.map=new _e(target,{area:journeyArea(target,pose),pose,places:transient?[]:x.rows,start:[pose.lng,pose.lat],
    active:transient?null:(x.id || x.rows[0]?.id),onPose:value=>{if(generation===x.paint && !target.parentElement?.classList.contains("provider-on")) x.pose={...value};}});
  target.updateView?.();
  target.onclick=event=>{
    const pin=event.target.closest("[data-place]");
    if(pin){event.stopPropagation();selectExplorer(pin.dataset.place);}
  };
}
// Keep provider objects out of catalog registration, drafts and local selection.
function explorerResults(x) {
  const normalize=value=>String(value||"").normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();
  const key=p=>normalize(p.name) && normalize(p.address) ?
    JSON.stringify([normalize(p.name),normalize(p.address)]) : null;
  const local=new Map(x.rows.map(p=>[key(p),p]).filter(([identity])=>Boolean(identity)));
  // Providers may abbreviate Seoul, insert shop-name spaces, or omit a floor.
  // Only broaden matching for the same fully specified Seoul road address,
  // same category and nearby verified coordinates. Never guess by name alone.
  const compactName=p=>normalize(p.name).replace(/\s+/g,"");
  const roadAddress=p=>normalize(p.address).replace(/^서울(?:특별시|시)\s+/,"서울 ")
    .match(/^(서울\s+\S+구\s+\S+(?:로|길)\s+\d+(?:-\d+)?)(?:\s+(.+))?$/);
  const localByName=new Map();
  for(const p of x.rows) {
    const name=compactName(p);
    if(name) localByName.set(name,[...(localByName.get(name)||[]),p]);
  }
  const isSameRoadPlace=(a,b)=>{
    if(!a.group || a.group!==b.group || !hasPoint(a) || !hasPoint(b) || venueDistance(a,b)>40) return false;
    const left=roadAddress(a), right=roadAddress(b);
    if(!left || !right || left[1]!==right[1]) return false;
    const first=left[2]||"", second=right[2]||"";
    return first===second || ((!first || !second) && /^(?:지하\s*)?\d+\s*층$/.test(first||second));
  };
  const rows=x.rows.map(p=>({p,link:false}));
  const providerRanks=new Map();
  for(const [index,p] of (x.remote||[]).entries()) {
    if(!/^kakao-\d{1,20}$/.test(p.id)) continue;
    const own=local.get(key(p)) || (localByName.get(compactName(p))||[]).find(candidate=>isSameRoadPlace(candidate,p));
    const id=own?.id||p.id;
    // A verified independent match keeps its own saveable identity and display fields.
    // Rank is temporary search presentation state, not persisted provider enrichment.
    if(!providerRanks.has(id)) providerRanks.set(id,index);
    if(!own) rows.push({p,link:true});
  }
  const term=ye(x.query||"");
  const matchRank=({p,link})=>{
    const name=ye(link?p.name:he(p));
    return !term?3:name===term?0:name.startsWith(term)?1:name.includes(term)?2:3;
  };
  const distance=p=>Number.isFinite(p.distance_m)?p.distance_m:venueDistance(x.center,p);
  const providerRank=p=>providerRanks.get(p.id)??Number.MAX_SAFE_INTEGER;
  return rows.sort((a,b)=>x.center?
    Number(matchRank(b)===0)-Number(matchRank(a)===0) || distance(a.p)-distance(b.p):
    term?matchRank(a)-matchRank(b) || providerRank(a.p)-providerRank(b.p):0);
}
// Present familiar category labels across sources; provider taxonomy stays out of the list.
function explorerLinkLine(p) {
  return placeLine(Object.hasOwn(le,p.group)?{...p,categoryLabel:le[p.group]}:p);
}
function explorerLinkCard(p) {
  return '<article class="j-result"><button type="button" class="j-pick j-link-place" data-link-place="'+O(p.id)+'">'+miniArt(p)+
    '<span><strong>'+h(p.name)+'</strong><small>'+h(explorerLinkLine(p))+'</small></span>'+S("chevron",18)+'</button></article>';
}
function explorerLinkDetail(p) {
  return '<div class="j-detail">'+miniArt(p)+'<div><h2>'+h(p.name)+'</h2><small>'+h(explorerLinkLine(p))+'</small></div></div>'+
    '<div class="j-link-info">'+(p.phone?'<p>'+h(p.phone)+'</p>':'')+
    '<p>카카오맵 제공 · 일정에 추가되지 않으며 링크만 저장돼요.</p>'+
    '<button type="button" class="secondary wide" data-kakao-save="'+O(p.id)+'">지도 링크 저장</button>'+
    T("https://place.map.kakao.com/"+p.id.slice(6),"카카오맵에서 열기")+'</div>';
}
function showExplorerPanel() {
  const panel=k("#j-panel"), x=explorer;
  if(!panel) return;
  if(x.stage==="list" && x.pendingResults) {
    Object.assign(x,x.pendingResults,{pendingResults:null});
    x.rows.forEach(ta);
  }
  const link=x.stage==="detail" && explorerResults(x).find(row=>row.link && row.p.id===x.id)?.p;
  const place=link || x.rows.find(p=>p.id===x.id);
  if(!place) x.stage="list";
  const list=x.stage==="list";
  if(list) { if(x.listPose) x.pose=x.listPose; x.listPose=null; x.id=null; }
  if(!list) k("#toast").classList.remove("show");
  panel.parentElement.dataset.stage=x.stage;
  const handleLabel=()=>list?(x.listExpanded?"지도 크게 보기":"목록 크게 보기"):
    x.stage==="added"?"장소 상세로":"검색 결과로";
  const handle='<button type="button" class="j-handle"'+(list?' aria-expanded="'+Boolean(x.listExpanded)+'"':'')+'>'+
    S(list?"layers":"back",18)+'<span>'+handleLabel()+'</span></button>';
  const draft=list && pairReady() ? storedDateDraft() : null;
  const review=draft ? '<button type="button" id="j-draft-review" class="j-draft-review" aria-label="'+
    O((draft.body.stops.length ? "담은 "+draft.body.stops.length+"곳" : "작성 중인 데이트")+" · 일정 확인하기")+'">'+
    S("calendar",17)+'<span>'+ (draft.body.stops.length ? draft.body.stops.length+"곳 · " : "")+'일정 확인</span>'+S("chevron",14)+'</button>' : "";
  const heading=(x.query||x.group||x.center?"검색 결과":"둘이 가볼 곳");
  const results=list?explorerResults(x):[];
  const count='<h2 class="j-count'+(review?' visually-hidden':'')+'"><span class="visually-hidden">'+heading+' </span><span class="j-total">'+
    results.length+'곳</span></h2>';
  const filter='<button type="button" class="textlink" id="j-more" aria-label="지역·정렬·최근 검색">'+S("layers",18)+'필터</button>';
  panel.innerHTML=list ? '<div class="j-panel-nav">'+handle+count+review+filter+'</div>' : handle;
  panel.parentElement.dataset.expanded=String(list && Boolean(x.listExpanded));
  if(review) k("#j-draft-review").onclick=openExplorerDraft;
  panel.scrollTop=0;
  panel.classList.toggle("expanded",list && Boolean(x.listExpanded));
  const handleButton=panel.querySelector("button");
  handleButton.onclick=()=>{
    if(list) {
      x.listExpanded=!x.listExpanded;
      panel.classList.toggle("expanded",x.listExpanded);
      panel.parentElement.dataset.expanded=String(x.listExpanded);
      handleButton.setAttribute("aria-expanded",String(x.listExpanded));
      handleButton.querySelector("span").textContent=handleLabel();
    } else if(window.DanduriWeb && history.state?.stage===x.stage) history.back();
    else exploreBack();
  };
  const body=document.createElement("div");
  panel.append(body);
  if(list) {
    const selected=new Set((storedDateDraft()?.body.stops||[]).map(p=>p.id));
    const params={action:"venueSearch",query:x.query,group:x.group,...(x.center||{}),sort:x.center?"distance":"relevance"};
    const unavailable=x.providerStatus && x.providerStatus!=="ok";
    const notice=x.providerStatus==="quota_reached"?"오늘의 추가 검색 한도에 도달했어요.":
      x.providerStatus==="rate_limited"?"잠시 후 다시 검색해 주세요.":"온라인 검색 결과를 모두 불러오지 못했어요.";
    body.innerHTML=(x.partial?'<p class="j-waiting" role="status">'+x.waitingFor+'</p>':"")+
      (x.partial?'<button type="button" class="textlink wide j-progress" hidden></button>':"")+
      (x.center?'<div class="j-scope"><small>선택한 위치에서 5km · 직선거리순</small><button type="button" id="j-all" class="textlink">서울 전체</button></div>':"")+
      (x.login?searchLoginNotice(results.length,x.partial):"")+
      (x.scopeChanged?'<p class="meta" role="status">온라인 장소는 다시 검색해 주세요.</p><button type="button" class="secondary wide" id="j-retry">다시 검색하기</button>':"")+
      (unavailable&&!x.offline?'<p class="meta" role="status">'+notice+'</p>':"")+
      (!x.login && !x.scopeChanged && !x.rows.length && !x.remote?.length ? (x.offline ?
        '<p class="personal-empty">지금은 이 장소를 찾을 수 없어요.</p><button type="button" class="secondary wide" id="j-retry">다시 검색하기</button>' :
        '<p class="personal-empty">이 지역에 맞는 장소가 없어요. 검색어나 필터를 바꿔 보세요.</p>'):"")+
      results.map(({p,link})=>link?explorerLinkCard(p):'<article class="j-result"><button class="j-pick" data-pick="'+O(p.id)+'">'+miniArt(p)+
        '<span><strong>'+h(he(p))+(selected.has(p.id)?'<em class="j-badge">담음</em>':'')+'</strong><small>'+h(placeLine(p))+'</small></span></button>'+
        '<button class="j-heart" aria-pressed="'+personalSaved(p.id)+'" data-private="'+O(p.id)+'" aria-label="'+O(he(p))+' 나만 보기 저장">'+S("heart",23)+'</button></article>').join("")+
      (x.providerNext?'<button type="button" class="secondary wide" data-provider-more>'+(unavailable?"더 보기 다시 시도":"더 보기")+'</button>':"")+
      (x.offline&&!x.login&&x.rows.length?'<button type="button" class="textlink wide j-progress">일부 장소만 보여요 · 다시 검색</button>':"")+
      '<p class="meta">영업 여부는 방문 전에 확인해 주세요.</p>';
    body.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>selectExplorer(b.dataset.pick));
    body.querySelectorAll("[data-link-place]").forEach(b=>b.onclick=()=>selectExplorer(b.dataset.linkPlace));
    if (x.providerNext) {
      const token=x.sequence, scope=venueSearchContext();
      const current=()=>token===x.sequence && scope===venueSearchContext() && body.isConnected;
      const rememberPage=(remote,providerStatus,providerNext,login=false)=>{
        if(!current()) return;
        // Provider rows are transient search state only, never saved as catalog places.
        const page={remote,providerStatus,providerNext,login};
        Object.assign(x,page,{providerExpanded:true});
        if(x.pendingResults) Object.assign(x.pendingResults,page);
        x.scroll=panel.scrollTop;
        showExplorerPanel();
        panel.scrollTop=x.scroll;
        if(login) focusSearchLogin(panel);
      };
      bindProvider(body,params,x.remote,x.providerNext,x.rows.length,current,undefined,rememberPage);
    }
    const retry = body.querySelector("#j-retry");
    if (retry) retry.onclick = searchExplorer;
    k("#j-more").onclick=()=>gt("",x.query,x.center,x.group);
    const all=body.querySelector("#j-all");
    if (all) all.onclick=()=>{clearTimeout(x.timer);x.center=null;x.pose=null;searchExplorer();};
    if (!x.partial && x.offline) {
      const status=body.querySelector(".j-progress");
      if (status) status.onclick=searchExplorer;
    }
    panel.scrollTop=x.scroll||0;
  } else if(link) {
    const scope=venueSearchContext(), token=x.sequence;
    body.innerHTML=explorerLinkDetail(link);
    const save=body.querySelector("[data-kakao-save]");
    save.onclick=()=>{
      if(!body.isConnected || x.sequence!==token || scope!==venueSearchContext() ||
         x.stage!=="detail" || x.id!==link.id || !x.remote.includes(link)) return;
      const saved=saveKakaoLink(link);
      save.textContent=saved?"지도 링크 저장됨":"저장 실패 · 다시 시도";
      save.disabled=Boolean(saved);
    };
  } else if(x.stage==="detail"){
    const inDraft=pairReady() && storedDateDraft()?.body.stops.some(stop=>stop.id===place.id);
    body.innerHTML='<div class="j-detail">'+miniArt(place)+'<div><h2>'+h(he(place))+'</h2><small>'+h([placeLine(place),publicPlaceLabel(place)].filter(Boolean).join(" · "))+'</small></div></div>'+
      '<div class="j-place-actions"><button type="button" class="primary" id="j-add">'+
      (inDraft?"담은 일정 보기":pairReady()?"데이트에 담기":"내 코스로 담기")+'</button>'+
      '<div class="j-place-secondary"><button type="button" class="secondary" data-private="'+O(place.id)+
      '" aria-pressed="'+personalSaved(place.id)+'">'+S("bookmark",19)+(personalSaved(place.id)?"나만 저장됨":"나만 저장")+'</button>'+
      (pairReady()?placeInterests(place.id).mine?'<span class="j-shared-state">'+S("check",18)+'함께 담음</span>':x.login?"":
      u("sharePersonal","함께 담기","secondary","heart",place.id):"")+
      u("detail","상세 정보","secondary","chevron",place.id)+'</div></div>';
    if(hasPoint(place)) {
      const nearby=document.createElement("div");
      nearby.className="j-near";
      for(const [group,label] of [["cafe","주변 카페"],["food","맛집"],["experience","놀거리"]]) {
        const button=document.createElement("button");
        button.type="button";button.textContent=label;
        button.onclick=()=>{
          clearTimeout(x.timer);
          x.query="";x.group=group;x.center={lat:place.lat,lng:place.lng};
          k("#j-query input").value="";
          searchExplorer();
        };
        nearby.append(button);
      }
      body.append(nearby);
    }
    if(inDraft) {
      const next=document.createElement("button");
      next.type="button";
      next.id="j-next";
      next.className="textlink";
      next.textContent="다음 장소 찾기";
      next.onclick=()=>changeStage("added");
      body.append(next);
    }
    k("#j-add").onclick=inDraft ? openExplorerDraft : ()=>addExplorerStop(place);
  } else showSuggestions(body,place);
  body.querySelectorAll("[data-private]").forEach(b=>b.onclick=async()=>{
    b.disabled=true;
    try {await uo(b.dataset.private);} finally {b.disabled=false;}
    if(!b.isConnected) return;
    const saved=personalSaved(b.dataset.private);
    b.setAttribute("aria-pressed",String(saved));
    if(!list) b.innerHTML=S("bookmark",19)+(saved?"나만 저장됨":"나만 저장");
  });
  paintExplorer();
}
function openExplorerDraft() {
  const draft=storedDateDraft(), key=dateDraftKey();
  if(!pairReady() || !draft || !key) {
    N("작성 중인 일정을 다시 확인해 주세요.");
    if(n.tab==="explore") showExplorerPanel();
    return false;
  }
  // Explicit review is the boundary between searching and managing a date.
  // Keep the map's previous list state for Back/return, not its old added sheet.
  if(n.tab==="explore") {
    clearTimeout(explorer.timer);
    if(explorer.stage==="list") explorer.scroll=k("#j-panel")?.scrollTop || 0;
    else if(explorer.listPose) explorer.pose={...explorer.listPose};
    explorer.stage="list"; explorer.id=null; explorer.listPose=null;
  }
  n.planFocus=draft.item || "";
  H("plans",true,false);
  if(!pairReady() || dateDraftKey()!==key) return false;
  // Canonical conflict/missing-item handling stays in resumeDateDraft; do not
  // silently replace the draft or write the shared plan during this handoff.
  resumeDateDraft(null);
  return true;
}
function addExplorerStop(place) {
  if(!pairReady()) {
    if(!courseBasket.has(place.id)) toggleCoursePlace(place);
    if(courseBasket.has(place.id)) createSearchCourse();
    return;
  }
  const draft=storedDateDraft();
  const item=draft?.item && sharedItems("plan").find(p=>p.id===draft.item);
  if(draft?.item && item?.revision!==draft.revision) {
    N("작성 중인 일정이 변경됐어요. 먼저 일정을 확인해 주세요.");
    return;
  }
  const stops=[...(draft?.body.stops||[])];
  if(!stops.some(p=>p.id===place.id)) {
    if(stops.length>=10) return N("한 일정에 10곳까지 담을 수 있어요.");
    stops.push({...dateStopPayload(place),minutes:45,cost:-1});
  }
  const value={item:draft?.item||"",revision:draft?.revision||0,
    body:{...(draft?.body||{title:(he(place)+" 데이트").slice(0,72),date:seoulDay(),start:"",note:""}),stops}};
  try { writeDateDraft(value); }
  catch { return editCouplePlan(item||null,{...value.body,resume:true}); }
  n.planFocus=value.item;
  changeStage("added");
}
function showSuggestions(body,place) {
  const draft=storedDateDraft()?.body, key=dateDraftKey();
  if(!pairReady() || !draft || !draft.stops.some(p=>p.id===place.id)) {
    explorer.stage="detail";
    return showExplorerPanel();
  }
  body.innerHTML='<h2 class="j-done">'+S("heart",23)+' 데이트에 담았어요</h2>'+
    '<div class="j-added-summary">'+miniArt(place)+'<div><strong>'+h(he(place))+
    '</strong><small>작성 중 · '+draft.stops.length+'곳</small></div></div>'+
    '<p class="meta j-added-hint">새로 담은 내용은 아직 공유 전이에요.</p>'+
    '<div class="j-added-actions"><button id="j-edit" type="button" class="primary wide">일정 확인하기</button>'+
    '<button id="j-direct" type="button" class="secondary wide">장소 더 담기</button></div>'+
    '<section id="j-ai" class="j-recommend-options" aria-label="주변 코스 추천"><button type="button" id="j-ai-start" class="secondary wide">'+S("danduriAI",22)+
    '주변 코스 추천받기</button><div id="j-ai-content" tabindex="-1"></div></section>';
  k("#j-edit").onclick=openExplorerDraft;
  k("#j-direct").onclick=()=>{
    explorer.stage="list"; showExplorerPanel();
    k(".j-handle")?.focus({preventScroll:true});
  };
  const startButton=body.querySelector("#j-ai-start"), slot=body.querySelector("#j-ai-content");
  let started=false;
  const current=()=>body.isConnected && slot.isConnected && body.querySelector("#j-ai-content")===slot &&
    n.tab==="explore" && explorer.stage==="added" && explorer.id===place.id && dateDraftKey()===key;
  // The recommendation is a direct action. No provider request happens until it is pressed.
  startButton.onclick=async()=>{
    if(started || !current()) return;
    started=true;
    startButton.disabled=true;
    slot.innerHTML=waitingRows("주변 코스 확인 중");
    const capability=await coupleRequest({action:"courseOptions"}).catch(()=>null);
    if(!current()) return;
    startButton.hidden=true;
    if(!capability?.allowed || !analysisBridge()?.recommendCourse || !(isPublicPlace(place.id)||/^osm-[nwr]\d+$/.test(place.id))) {
      slot.innerHTML='<p class="meta" role="status">'+(capability?.allowed===false?"이 계정에서는 자동 추천을 사용할 수 없어요.":"지금은 자동 추천을 이용할 수 없어요.")+'</p>';
      slot.focus({preventScroll:true});
      return;
    }
    const known=draft.stops.filter(p=>Number.isInteger(p.cost) && p.cost>=0);
    const budget=known.length?known.reduce((total,p)=>total+p.cost,0):50000;
    const minutes=Math.min(720,Math.max(45,draft.stops.reduce((t,p)=>t+(p.minutes||0),0)));
    const duration=(draft.stops.length>1 || storedDateDraft()?.item) ? minutes : 180;
    const preferences=explorer.preferences;
    const same=preferences?.id===place.id && preferences.key===key &&
      preferences.original===JSON.stringify([draft.date,draft.start,budget,duration]);
    function chips(name,icon,values,value) {
      if(!values.some(([num])=>num===value)) values[1]=[value,name==="minutes"?value+"분":value.toLocaleString("ko-KR")+"원"];
      return '<div class="j-chips">'+S(icon,18)+values.map(([num,label])=>'<label><input type="radio" name="'+name+'" value="'+num+'" '+(value===num?"checked":"")+'><span>'+h(label)+'</span></label>').join("")+'</div>';
    }
    slot.innerHTML='<p class="meta">시간과 두 사람의 예산에 맞춰 가까운 곳을 찾아요.'+
      (capability.method==="nearby"?"":" · AI 추천")+'</p><form id="j-recommend">'+
      '<input type="hidden" name="day" value="'+O(draft.date||seoulDay())+'"><input type="hidden" name="start" value="'+O(draft.start||"14:00")+'">'+
      chips("minutes","clock",[[120,"2시간"],[180,"3시간"],[360,"반나절"]],same?preferences.minutes:duration)+
      chips("budget","wallet",[[50000,"5만원"],[80000,"8만원"],[120000,"12만원"]],same?preferences.budget:budget)+
      '<button type="submit" class="secondary wide">추천받기</button><p role="status"></p></form>';
    const candidates=$().filter(p=>p.id!==place.id && Q(place,p)<=1500).sort((a,b)=>Q(place,a)-Q(place,b)).slice(0,18);
    candidates.forEach(ta);
    const form=slot.querySelector("#j-recommend");
    form.onchange=()=>{
      if(!current()) return;
      const fields=new FormData(form);
      explorer.preferences={id:place.id,key,original:JSON.stringify([draft.date,draft.start,budget,duration]),
        minutes:Number(fields.get("minutes")),budget:Number(fields.get("budget"))};
    };
    wireCourseAI(form,place,candidates,current);
    slot.focus({preventScroll:true});
  };
}
function memoryArt(diary) {
  const part=sharedItems("part").find(p=>p.body.diary===diary.id && (p.body.album?.length||p.body.photo));
  const key=part?.body.album?.[0] || part?.id;
  return '<i class="j-art">'+S("image",24)+(key?'<img alt="" decoding="async" data-memory-thumb="'+O(key)+'" data-memory-part="'+O(part.id)+'" data-memory-revision="'+O(part.revision)+'">':"")+'</i>';
}
function diaryRows() {
  return sharedItems("diary").sort((a,b)=>b.body.date.localeCompare(a.body.date));
}
function memoryButton(diary) {
  return '<button type="button" class="j-memory" data-act="sharedMemory" data-id="'+O(diary.id)+'">'+memoryArt(diary)+
    '<span><strong>'+h(diary.body.title)+'</strong><small>'+h(shortDay(diary.body.date))+'</small></span>'+S("arrow",17)+'</button>';
}
function memoryPage() {
  const pending=plansByDate().filter(p=>p.body.completed&&!memoryForPlan(p)).reverse();
  const diaries=diaryRows();
  personalPage("우리의 추억", (pairReady()?(
    (pending.length?personalSection("추억 남길 데이트",pending.map(({id,body})=>'<article class="j-memory">'+miniArt(body.stops?.[0])+
      '<span><strong>'+h(body.title)+'</strong><small>'+h([shortDay(body.date),body.stops?.[0]?.name].filter(Boolean).join(" · "))+
      '</small></span>'+u("pastDateMemory","추억 남기기","primary","",id)+'</article>').join("")):"")+
    (diaries.length?personalSection("지난 추억",'<div class="j-gallery">'+diaries.map(memoryButton).join("")+'</div>',u("pastDates","지난 일정 찾기","textlink","search")):
      (pending.length?"":'<p class="personal-empty">함께한 날의 사진과 이야기를 남겨 보세요.</p>')+
      personalRow("pastDates","지난 일정 찾기","","search"))
  ):u(coupleState?.signed?"couplePartner":"sharedSpace","둘만의 공간 연결","primary wide","heart"))+
    personalRow("diary","이 기기 일기","기기에 보관한 추억","book"), "", true);
  loadGalleryThumbnails(Ue);
}
// Shortest open path with the user's first stop fixed. At most ten stops.
function shortestDateOrder(stops) {
  if(stops.length<3 || stops.length>10 || !stops.every(hasPoint)) return stops;
  const costs=stops.map(a=>stops.map(b=>Q(a,b))), memo=new Map();
  function visit(i,remaining) {
    if(!remaining) return {length:0,path:[]};
    const key=remaining*16+i;
    if(memo.has(key)) return memo.get(key);
    let best={length:Infinity};
    for(let j=1;j<stops.length;j++) if(remaining&(1<<j)) {
      const tail=visit(j,remaining^(1<<j)), length=costs[i][j]+tail.length;
      if(length<best.length) best={length,path:[stops[j],...tail.path]};
    }
    memo.set(key,best);
    return best;
  }
  return [stops[0],...visit(0,(1<<stops.length)-2).path];
}
function planPage(plan) {
  const draft=storedDateDraft();
  const editing=draft?.item===plan.id && draft.revision===plan.revision;
  const body=editing?draft.body:plan.body;
  const stops=(body.stops||[]).map(p=>({...p}));
  const locked=!!draft && !editing;
  const today=plan.id && body.date<=seoulDay();
  personalPage(body.title||"데이트",'<p class="j-caption">'+(editing?"작성 중 · 저장하면 둘이 함께 봐요":"둘이 함께 보는 일정")+'</p>'+
    '<div class="j-summary"><span>'+S("calendar",19)+h(shortDay(body.date))+(body.start?' · '+h(body.start):'')+'</span><span>'+S("wallet",18)+h(dateBudgetLabel(stops))+'</span></div>'+
    '<button id="j-plan-save" class="primary wide">'+(locked?"작성 중인 일정 이어 쓰기":editing?"일정 확인하기":"일정 수정하기")+'</button>'+
    mapFrame("j-route")+'<div id="j-distance" aria-live="polite"></div><ol class="j-timeline" aria-label="방문 순서"></ol>'+
    (!locked?'<button id="j-plus" type="button" class="personal-row date-add-from-discover">'+
      '<span class="personal-row-icon">'+S("search",19)+'</span><span class="personal-row-copy"><strong>방문 장소 추가</strong><small>둘러보기에서 찾아요</small></span>'+S("chevron",15)+'</button>':"")+
    (today?u("dateDay",plan.body.completed?"추억과 방문 정보":"길찾기 · 방문 완료","secondary wide","route",plan.id):"")+
    personalSection("일정 관리",
      personalRow("proposeDate","새 데이트 만들기","","calendar")+
      personalRow("pastDates","지난 데이트와 추억","","book")+
      personalRow("recommend","조건 맞춰 추천받기","시간과 예산에 맞는 장소","sparkle"))+
    (f.plans.length?personalSection("내가 만든 코스",f.plans.map(planRow).join("")):""),
    kt("sharedPlans","우리 캘린더","calendar"), !body.title);
  const list=k(".j-timeline"), target=k("#j-route");
  const scope=dateDraftKey();
  let expectedDraft=JSON.stringify(draft);
  const viewAlive=()=>Boolean(scope && dateDraftKey()===scope && pairReady() && list.isConnected!==false);
  const latestPlan=()=>!plan.id || sharedItems("plan").find(row=>row.id===plan.id)?.revision===plan.revision;
  const canEdit=()=>{
    if(!viewAlive()) return false;
    const current=storedDateDraft();
    if(current && (current.item!==plan.id || current.revision!==plan.revision || !latestPlan())) {
      N("작성 중인 일정을 먼저 확인해 주세요.");resumeDateDraft(null);return false;
    }
    // The editor or another view may have captured a newer same-scope draft.
    // Never let an old overview reorder/add closure overwrite that snapshot.
    if(JSON.stringify(current)!==expectedDraft || !latestPlan()) {
      Qs();N("최신 일정을 확인해 주세요.");return false;
    }
    return true;
  };
  const storeDraft=()=>{
    const value={item:plan.id,revision:plan.revision,body:{...body,stops}};
    try {writeDateDraft(value);expectedDraft=JSON.stringify(storedDateDraft());return true;}
    catch {N("임시 저장 공간이 부족해요.");return false;}
  };
  const edit=()=>{
    if(!viewAlive()) return;
    const current=storedDateDraft();
    if(current) return resumeDateDraft(null);
    if(!latestPlan()) {Qs();N("최신 일정을 확인해 주세요.");return;}
    editCouplePlan(plan.id?plan:null,{...body,stops});
  };
  if(k("#j-plus")) k("#j-plus").onclick=()=>{if(canEdit()&&storeDraft()) H("explore");};
  k("#j-plan-save").onclick=edit;
  let undoOrder=null;
  function applyOrder(next,undo=false) {
    if(!canEdit()) return;
    const previous=stops.slice();
    stops.splice(0,stops.length,...next);
    if(!storeDraft()){stops.splice(0,stops.length,...previous);return;}
    undoOrder=undo?null:previous;
    draw();
    k(".j-caption").textContent="작성 중 · 저장하면 둘이 함께 봐요";
    k("#j-plan-save").textContent="일정 확인하기";
  }
  function move(i,j){
    if(i===j||j<0||j>=stops.length||!canEdit())return;
    undoOrder=null;
    const previous=stops.slice();
    stops.splice(j,0,stops.splice(i,1)[0]);
    if(!storeDraft()){stops.splice(0,stops.length,...previous);return;}
    draw();
    list.querySelectorAll(".j-grip")[j]?.focus({preventScroll:true});
    k(".j-caption").textContent="방문 순서 변경 중 · 저장하면 둘 다 볼 수 있어요";
    k("#j-plan-save").textContent="일정 확인하기";
  }
  function draw(){
    const info=k("#j-distance");
    info.replaceChildren();
    if(stops.length>1 && stops.every(hasPoint)) {
      const next=shortestDateOrder(stops), distance=Ke(stops), saved=distance-Ke(next);
      info.textContent="직선 합계 "+straightDistanceLabel(distance);
      if(undoOrder || saved>=10) {
        const action=document.createElement("button");
        action.type="button";action.className="textlink";
        action.textContent=undoOrder?"순서 되돌리기":"첫 장소 고정 · "+Vt(saved)+" 단축";
        action.onclick=()=>applyOrder(undoOrder||next,!!undoOrder);
        info.append(action);
      }
    }
    list.innerHTML=stops.map((p,i)=>'<li data-stop="'+i+'"><span class="j-time">'+h(!i&&body.start?body.start:String(i+1))+'</span>'+
      miniArt(U(p.id)||p)+'<div><strong>'+h(p.name)+'</strong><small>'+h([le[p.group],dateAddressLabel(p)].filter(Boolean).join(" · "))+'</small><small>'+h([p.minutes?p.minutes+"분":"",i&&hasPoint(p)&&hasPoint(stops[i-1])?"직선 "+straightDistanceLabel(Q(stops[i-1],p)):""].filter(Boolean).join(" · "))+'</small></div>'+
      dateStopControls(p,i,stops.length,"overview")+'</li>').join("");
    bindDateStopReorder(list,move);
    const points=stops.filter(hasPoint);
    target.hidden=!points.length;
    if(!points.length)return;
    ls(true).then(()=>{
      if(!target.isConnected)return;
      n.map?.destroy();
      const pose=mapViewport(points,target);
      n.map=new _e(target,{area:journeyArea(target,pose),places:points,route:points.length===stops.length?points:[],pose,start:[pose.lng,pose.lat]});
      target.onclick=e=>{
        const pin=e.target.closest("[data-place]");
        if(!pin)return;
        e.stopPropagation();
        const row=list.children[stops.findIndex(p=>p.id===pin.dataset.place)];
        row?.scrollIntoView({block:"nearest"});row?.querySelector("button").focus({preventScroll:true});
      };
    }).catch(()=>{target.hidden=true;});
  }
  draw();
}
