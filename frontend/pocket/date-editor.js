// Use only exact public catalog identities; manual/Kakao links have no trusted address.
function transientDatePlace(place) {
  return place?.source === "KAKAO" || /^kakao-/.test(place?.id || "");
}
function datePublicPlace(place) {
  if (!place?.id || place.custom || transientDatePlace(place) || place.source === "manual" ||
      /^pin-/.test(place.id)) return null;
  const same = candidate => candidate?.id === place.id && candidate.group === place.group &&
    (candidate.name === place.name || he(candidate) === place.name || candidate.name === he(place));
  const known = pe.find(candidate => candidate.id === place.id) || ga(place.id);
  if (known) return same(known) ? known : null;
  // No download on opening a date. Use a verified already-loaded public
  // snapshot for old drafts only when its identity agrees exactly.
  const osm = /^osm-([nwr])(\d{1,16})$/.exec(place.id);
  const osmUrl = osm && "https://www.openstreetmap.org/"+{n:"node",w:"way",r:"relation"}[osm[1]]+"/"+osm[2];
  const semas = /^semas-[A-Za-z0-9]{1,30}$/.test(place.id);
  if (!osm && !semas) return null;
  return [Qt.get(place.id),...accountPlaces(),...sharedPlaces()].find(candidate =>
    same(candidate) && !candidate.custom && !transientDatePlace(candidate) &&
    (semas ? candidate.source === "SEMAS" : candidate.sourceLabel === "OpenStreetMap" && candidate.sourceUrl === osmUrl)) || null;
}
function datePublicAddress(place) {
  if (!place?.id || place.custom || transientDatePlace(place) || place.source === "manual" ||
      /^pin-/.test(place.id)) return "";
  const known = datePublicPlace(place);
  const publicId = /^osm-[nwr]\d{1,16}$/.test(place.id) || /^semas-[A-Za-z0-9]{1,30}$/.test(place.id);
  const clean = value => typeof value === "string" ? value.trim().slice(0,240) : "";
  // Existing canonical server snapshots or date-only local snapshots retain
  // their address. An exact lookup only fills a missing one, never replaces it.
  return known || publicId ? clean(place.address) || clean(known?.address) : "";
}
function dateStopPayload(place) {
  if (transientDatePlace(place)) throw Error("카카오맵 장소는 지도 링크만 저장할 수 있어요.");
  const result = couplePlacePayload(place);
  if (place.custom || place.source === "manual" || /^pin-/.test(place.id)) return result;
  // New snapshots accept addresses only from exact locally bundled records,
  // or the existing verified SEMAS search/saved-record contract. D1 still
  // verifies public IDs and writes canonical data independently.
  const known = datePublicPlace(place);
  const semas = /^semas-[A-Za-z0-9]{1,30}$/.test(place.id) && place.source === "SEMAS";
  const address = known?.address || (semas ? place.address : "");
  if (typeof address === "string" && address.trim()) result.address = address.trim().slice(0,240);
  return result;
}
function dateAddressLabel(place) {
  return datePublicAddress(place) || (place?.custom || /^pin-/.test(place?.id || "") ? "직접 찍은 위치" : "주소 정보 없음");
}

// A selected search result gets exactly one isolated, display-only map.
// No account, draft, provider name, or private pin crosses this channel.
function publicResultMapPoint(place) {
  if (!place || place.custom || place.source==="manual") return false;
  const known=!transientDatePlace(place)?datePublicPlace(place):null;
  return (/^kakao-\d{1,20}$/.test(place.id) && place.source==="KAKAO" ||
    !transientDatePlace(place) && (known && known.lat===place.lat && known.lng===place.lng ||
      /^semas-[A-Za-z0-9]{1,30}$/.test(place.id) && place.source==="SEMAS")) &&
    hasPoint(place) && place.lat>=37.4 && place.lat<=37.75 && place.lng>=126.7 && place.lng<=127.25;
}
function publicResultMap(target,status,points,initial,current,fallback,options={}) {
  if (!points.length || points.length>40 || (options.course===true && (points.length<2||points.length>4)) || !points.every(publicResultMapPoint) ||
      !window.DanduriWeb || window.DanduriNative || window!==window.top ||
      !window.isSecureContext || navigator.onLine===false) {
    fallback(); return ()=>{};
  }
  const validPose=p=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lng)&&
    p.lat>=37.4&&p.lat<=37.75&&p.lng>=126.7&&p.lng<=127.25&&Number.isInteger(p.level)&&p.level>=1&&p.level<=14;
  if(!validPose(initial)||!Number.isInteger(initial.active??0)||(initial.active??0)<-1||(initial.active??0)>=points.length){fallback();return ()=>{};}
  const frame=document.createElement("iframe");
  frame.title=options.title||"선택한 장소 지도";frame.className="date-provider-map";
  frame.setAttribute("sandbox","allow-scripts");frame.referrerPolicy="no-referrer";
  const challenge=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("");
  frame.src="/map-view#"+challenge;
  let port,stopped=false,ready=false,revision=0,pose=initial,active=initial.active??0;
  const valid=()=>!stopped && target.isConnected && current();
  const observer=new MutationObserver(()=>{if(!valid()) stop();});
  function stop(error=false) {
    if(stopped) return;
    stopped=true;clearTimeout(timer);observer.disconnect();window.removeEventListener("message",connect);
    port?.close();frame.remove();
    if(error && target.isConnected && current()) fallback();
  }
  function send() {
    if(!valid()||!port)return;
    const data=[++revision,pose.lat,pose.lng,pose.level,active,points.map(p=>[p.lat,p.lng])];
    if(options.course===true)data.push(true);
    port.postMessage(data);
  }
  stop.select=(index,center=false)=>{
    if(!valid()||!Number.isInteger(index)||index<0||index>=points.length)return;
    active=index;
    if(center)pose={lat:points[index].lat,lng:points[index].lng,level:4};
    send();
  };
  function connect(event) {
    if(port || !valid() || event.origin!=="null" || event.source!==frame.contentWindow ||
      event.data!=="danduri-map-view-1:"+challenge || event.ports.length!==1) return;
    port=event.ports[0];
    port.onmessage=({data})=>{
      if(!valid()) return stop();
      if(!Array.isArray(data)) return;
      if(data.length===1&&data[0]==="error") return stop(true);
      if(data.length===1&&data[0]==="tiles" && !ready) {
        ready=true;clearTimeout(timer);frame.classList.add("ready");status.textContent="";options.onReady?.();return;
      }
      if(!ready||data[1]!==revision)return;
      if(data[0]==="pick"&&data.length===3&&Number.isInteger(data[2])&&points[data[2]]) options.onPick?.(data[2]);
      if(data[0]==="pose"&&data.length===5){
        const next={lat:data[2],lng:data[3],level:data[4]};
        if(validPose(next)){pose=next;options.onPose?.(next);}
      }
    };
    send();
  }
  const timer=setTimeout(()=>stop(true),12000);
  status.textContent="지도를 불러오는 중이에요.";
  observer.observe(document.body,{childList:true,subtree:true});
  window.addEventListener("message",connect);
  frame.addEventListener("load",()=>frame.addEventListener("load",()=>stop(true),{once:true}),{once:true});
  target.append(frame);
  return stop;
}
function dateResultMap(target,status,place,current,fallback) {
  return publicResultMap(target,status,[place],{lat:place.lat,lng:place.lng,level:4,active:0},current,fallback);
}
function setupDatePlaceSearch(addPlace, stops) {
  const input=k("#date-place-query"), output=k("#date-place-results");
  let sequence=0, selected=null, stopMap;
  function clearMap() {
    stopMap?.();stopMap=null;selected=null;
    const old=output.querySelector(".date-inline-map");
    if(old) {
      old.remove();n.routeMap?.destroy();n.routeMap=null;
    }
    output.querySelectorAll("[data-date-pick]").forEach(button=>button.setAttribute("aria-expanded","false"));
  }
  function syncButtons() {
    output.querySelectorAll("[data-date-add]").forEach(button=>{
      button.disabled=stops.some(place=>place.id===button.dataset.placeId);
      button.textContent=button.disabled?"추가됨":"추가";
    });
  }
  async function search() {
    const query=input.value.trim();
    if(!query){input.focus();return;}
    const request=++sequence, scope=venueSearchContext();
    const current=()=>request===sequence && F.open && output.isConnected &&
      n.dialogKey==="couplePlan" && scope===venueSearchContext();
    input.blur();clearMap();output.textContent="장소를 찾는 중이에요…";
    let local=[], onlinePlaces=[], remote=[], response=null, next=null;
    let localDone=false, onlineDone=false, shown=false, paging=false, paged=false, pageFailure="";
    // Each source settles independently: a slow or stalled offline index must
    // not block a valid online result (and vice versa).
    function render(places,partial) {
      if(!current()) return;
      clearMap();
      const rows=explorerResults({query,rows:places.filter(p=>!transientDatePlace(p)),remote});
      const status=response?.kakao_status;
      const offline=onlineDone && !Array.isArray(response?.candidates);
      const login=needsLogin(response) || pageFailure==="login";
      const unavailable=!login && (offline || (onlineDone && status && status!=="ok"));
      output.innerHTML=(partial?'<div id="date-search-pending" role="status" class="meta">'+
        (onlineDone?"저장된 장소도 찾는 중이에요.":"온라인 결과를 찾는 중이에요.")+'</div>':"")+
        (login?searchLoginNotice(rows.length,partial):"")+
        (unavailable?'<p class="meta" role="status">'+(status==="quota_reached"?"오늘 검색 한도에 도달했어요.":"일부 장소 검색에 연결하지 못했어요.")+'</p>':"")+
        (rows.length?rows.map(({p:place,link},index)=>
          '<article class="date-search-result"><button type="button" class="date-result-pick" data-date-pick="'+index+'" aria-expanded="false">'+
          placeThumbnail(place)+'<span><strong>'+h(link?place.name:he(place))+'</strong><small>'+
          h(link?explorerLinkLine(place):[le[place.group],place.address||_(place.area)].filter(Boolean).join(" · "))+'</small>'+
          (place.source_status==="historic"?'<small>이전 상가정보 · 방문 전 확인</small>':"")+'</span></button>'+
          (link?'<button type="button" class="secondary" data-kakao-save="'+O(place.id)+'">링크 저장</button>':
            '<button type="button" class="secondary" data-date-add="'+index+'" data-place-id="'+O(place.id)+'" aria-label="'+O(he(place)+" 일정에 추가")+'">추가</button>')+
          '</article>').join(""):
          login?"":'<p class="meta" role="status">'+(partial?"장소를 찾는 중이에요…":unavailable?"다시 검색해 주세요.":"검색 결과가 없어요. 가게 이름이나 동네를 바꿔 보세요.")+'</p>')+
        (next?'<button type="button" class="secondary wide" data-date-more'+(pageFailure==="limit"?" disabled":"")+'>'+
          (pageFailure==="limit"?"검색 한도에 도달했어요.":pageFailure==="retry"?"다시 시도":"더 찾기")+'</button>':"");
      output.querySelectorAll("[data-date-pick]").forEach(button=>button.onclick=()=>{
        const row=rows[Number(button.dataset.datePick)];
        if(!current() || !row) return;
        const {p:place,link}=row, wasSelected=selected===place.id;
        clearMap();
        if(wasSelected) return;
        selected=place.id;button.setAttribute("aria-expanded","true");
        const panel=document.createElement("div");panel.className="date-inline-map";
        panel.innerHTML='<p class="meta" role="status"></p><div id="date-map-view" class="mapbox" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>'+
          '<a class="date-osm-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" hidden>© OpenStreetMap</a>'+
          (link?'<p class="meta">카카오맵 제공 · 이 장소는 지도 링크만 저장할 수 있어요.</p>':"");
        button.closest("article").append(panel);
        const map=panel.querySelector("#date-map-view"),status=panel.querySelector("[role=status]");
        const active=()=>current() && selected===place.id && panel.isConnected;
        stopMap=dateResultMap(panel,status,place,active,()=>{
          if(!active())return;
          if(link || !hasPoint(place)){status.textContent="지금은 위치 지도를 표시할 수 없어요.";return;}
          panel.querySelector(".date-osm-credit").hidden=false;
          drawPlacesMap(map,status,[place],()=>{},active).then(()=>{
            if(active() && !map.hidden) status.textContent="기본 지도로 표시 중이에요.";
          });
        });
      });
      output.querySelectorAll("[data-date-add]").forEach(button=>button.onclick=()=>{
        const row=rows[Number(button.dataset.dateAdd)];
        if(current() && row && !row.link) addPlace(row.p);
        syncButtons();
      });
      output.querySelectorAll("[data-kakao-save]").forEach(button=>button.onclick=()=>{
        const row=rows.find(row=>row.link&&row.p.id===button.dataset.kakaoSave);
        if(!current() || !row) return;
        const saved=saveKakaoLink(row.p);
        button.textContent=saved?"링크 저장됨":"다시 시도";button.disabled=Boolean(saved);
      });
      const more=output.querySelector("[data-date-more]");
      if(next && more) {
        more.disabled=pageFailure==="limit";
        more.onclick=async()=>{
          if(!current()||more.disabled||paging)return;
          const page=next, localWasDone=localDone;
          paging=true;pageFailure="";more.disabled=true;more.textContent="찾는 중…";
          const result=await coupleRequest({action:"venueSearch",query,page}).catch(()=>null);
          if(!current()||!more.isConnected)return;
          paging=false;
          if(needsLogin(result)){
            pageFailure="login";next=null;
            more.outerHTML=searchLoginNotice(true);focusSearchLogin(output);
            if(!localWasDone && localDone) refresh();
            return;
          }
          if(!Array.isArray(result?.candidates)||result.kakao_status!=="ok"){
            pageFailure=result?.kakao_status==="quota_reached"||result?.kakao_status==="rate_limited"?"limit":"retry";
            more.disabled=pageFailure==="limit";more.textContent=more.disabled?"검색 한도에 도달했어요.":"다시 시도";
            // If the index finished during pagination, keep the current list
            // usable and offer its results without discarding the failed page.
            if(!localWasDone && localDone) refresh();
            return;
          }
          paged=true;response=result;
          onlinePlaces=Le([...onlinePlaces,...result.candidates]).slice(0,48);
          remote=kakaoRows([...remote,...(result.kakao||[])]);
          next=kakaoPage(result,page);
          refresh(true);
        };
      }
      syncButtons();
      shown=true;
    }
    function refresh(force=false) {
      if(!current() || paging) return;
      if(!shown && !onlineDone && !local.length) return;
      const partial=!localDone || !onlineDone;
      if(shown && !force && (selected || output.contains(document.activeElement))){
        const pending=k("#date-search-pending");
        if(pending?.isConnected){
          const login=needsLogin(response)||pageFailure==="login";
          pending.innerHTML='<p class="meta">'+(login?"로그인이 필요해요.":Array.isArray(response?.candidates)?"추가 검색을 마쳤어요.":"온라인 검색에 연결하지 못했어요.")+'</p>'+
            '<button type="button" id="date-search-update" class="secondary wide">'+
            (login||Array.isArray(response?.candidates)?"전체 검색 결과 보기":"검색 상태 보기")+'</button>';
          k("#date-search-update").onclick=()=>refresh(true);
          return;
        }
      }
      render(Le([...onlinePlaces,...local]).slice(0,paged?48:16),partial);
    }
    const online=coupleRequest({action:"venueSearch",query}).then(result=>
      current() && result?.detail==="invalid_action" ? coupleRequest({action:"searchCatalog",query,scope:"date"}) : result
    ).catch(()=>null).then(result=>{
      if(!current())return;
      onlineDone=true;response=result;
      onlinePlaces=Array.isArray(result?.candidates)?result.candidates:[];
      remote=kakaoRows(result?.kakao);next=kakaoPage(result);
      refresh();
    });
    const indexed=ke().catch(()=>[]).then(index=>{
      if(!current())return;
      local=Mt([...pe,...index],query,"","",12).filter(p=>!transientDatePlace(p));
      localDone=true;
      refresh();
    });
    await Promise.all([online,indexed]);
  }
  input.onkeydown=event=>{
    if(event.key==="Enter"&&!event.isComposing&&event.keyCode!==229){event.preventDefault();search();}
  };
  input.oninput=()=>{sequence++;clearMap();output.textContent="";};
  k("#date-place-submit").onclick=search;
  return syncButtons;
}
function drawVisitDetails(stops) {
  const visit = k("#date-visit-info"),
    costs = k("#date-budget-items");
  k("#date-visit-open").hidden = !stops.length;
  k("#date-budget-open").hidden = !stops.length;
  visit.innerHTML = visitRows(stops);
  costs.innerHTML = stops
    .map(
      (place, index) =>
        '<label class="field">' +
        h(place.name) +
        '<input type="number" min="0" max="1000000" step="1" inputmode="numeric" data-stop-cost="' +
        index +
        '" placeholder="미정" value="' +
        (Number.isInteger(place.cost) && place.cost >= 0 ? place.cost : "") +
        '"></label>',
    )
    .join("");
  updateDateBudget(stops);
}
function updateDateBudget(stops) {
  const label = dateBudgetLabel(stops);
  k("#date-budget-total").textContent = label;
  k("#date-budget-preview").textContent = label;
}

// The optional information is a separate screen in the same live form.
// Navigation never recreates the editor or shares the local draft.
function returnFromDateDetails() {
  return Boolean(n.dateDetailsBack?.());
}
function bindDateDetails(form,currentEditor) {
  const screen = k("#date-details-screen"), visit = k("#date-visit-panel"),
    budget = k("#date-budget-panel"), visitButton = k("#date-visit-open"),
    budgetButton = k("#date-budget-open"), back = k("#date-details-back"),
    title = k("#sheet-title");
  let selected = "", origin = "", originScroll = 0;
  const restore = () => {
    if (!selected || !currentEditor() || !form.isConnected) return false;
    const focus = selected === "visit" ? visitButton : budgetButton;
    selected = "";
    n.dateDetailsBack = null;
    delete F.dataset.dateDetails;
    screen.hidden = true;
    title.textContent = origin;
    we.scrollTop = originScroll;
    focus.focus({preventScroll:true});
    finishDateHistory("details");
    return true;
  };
  const open = (view, trigger) => {
    if (!currentEditor() || selected || dateReturn || trigger.hidden || form.elements.namedItem("savePlan")?.disabled) return false;
    selected = view;
    origin = title.textContent;
    originScroll = we.scrollTop;
    n.dateDetailsBack = restore;
    F.dataset.dateDetails = view;
    screen.hidden = false;
    visit.hidden = view !== "visit";
    budget.hidden = view !== "budget";
    title.textContent = view === "visit" ? "방문 정보·길찾기" : "두 사람 예상 비용";
    we.scrollTop = 0;
    back.focus({preventScroll:true});
    beginDateHistory("details");
    return true;
  };
  visitButton.onclick = () => open("visit",visitButton);
  budgetButton.onclick = () => open("budget",budgetButton);
  back.onclick = restore;
  // Enter inside a cost field must never share the plan from this sub-screen.
  form.addEventListener("submit",event=>{
    if (!selected) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    restore();
  },true);
}


// One reorder behavior for the edit sheet and date overview. Tap reveals
// accessible buttons; dragging is limited to rows of this ordered list.
const dateReorderClicks = new WeakMap();
let activeDateStopDrag = null;
function cancelDateStopDrag() { activeDateStopDrag?.(); }

// Scroll only the editor's inner viewport, not the page; bound scrolling to
// the ordered stops, so holding at an edge cannot run into unrelated fields.
function dateDragEdge(scroller,list,x,y,scale=1) {
  if (!scroller || scroller.isConnected === false || list.isConnected === false) return 0;
  const rect = scroller.getBoundingClientRect(), bounds = list.getBoundingClientRect();
  if (x < Math.max(rect.left,bounds.left) || x > Math.min(rect.right,bounds.right) ||
      y < rect.top || y > rect.bottom) return 0;
  const edge = Math.min(56,(rect.bottom-rect.top)/3);
  if (edge <= 0) return 0;
  if (y < rect.top+edge) {
    const magnitude = 12*scale*(rect.top+edge-y)/edge;
    return -Math.min(magnitude,scroller.scrollTop,Math.max(0,rect.top-bounds.top));
  }
  if (y > rect.bottom-edge) {
    const magnitude = 12*scale*(y-rect.bottom+edge)/edge;
    return Math.min(magnitude,Math.max(0,scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop),
      Math.max(0,bounds.bottom-rect.bottom));
  }
  return 0;
}
function dateStopControls(place, index, count, prefix, removable = false) {
  const controlsId = prefix + "-moves-" + index;
  return '<button type="button" class="j-grip" aria-label="' + O(place.name + " 순서 변경") +
    '" aria-expanded="false" aria-controls="' + controlsId + '" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"' +
    (count < 2 ? ' disabled' : '') + '>' + S("grip",22) + '</button>' +
    (removable ? '<button type="button" class="date-stop-remove" data-remove="' + index +
      '" aria-label="' + O(place.name + " 빼기") + '">' + S("trash",20) + '</button>' : '') +
    '<div id="' + controlsId + '" class="j-move" hidden><button type="button" data-step="-1" aria-label="' +
      O(place.name + " 위로") + '"' + (!index ? ' disabled' : '') + '>' + S("up",18) + '위로</button>' +
    '<button type="button" data-step="1" aria-label="' + O(place.name + " 아래로") + '"' +
      (index === count - 1 ? ' disabled' : '') + '>' + S("down",18) + '아래로</button></div>';
}
function bindDateStopReorder(list, move) {
  let state = dateReorderClicks.get(list);
  if (!state) {
    state = {suppress: false};
    dateReorderClicks.set(list, state);
    list.addEventListener("click", event => {
      if (state.suppress && event.detail > 0 && event.target.closest(".j-grip")) {
        state.suppress = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
  }
  state.cancel?.();
  const rows = [...list.querySelectorAll("[data-stop]")];
  rows.forEach((row,i) => {
    const grip = row.querySelector(".j-grip"), options = row.querySelector(".j-move");
    if (!grip || !options) return;
    const close = () => {options.hidden = true; grip.setAttribute("aria-expanded","false");};
    const choose = step => move(i,i+step);
    grip.onclick = () => {
      if (grip.disabled) return;
      const opening = options.hidden;
      rows.forEach(line => {
        const other = line.querySelector(".j-move"), handle = line.querySelector(".j-grip");
        if (other && handle) {other.hidden=true;handle.setAttribute("aria-expanded","false");}
      });
      if (opening) {options.hidden=false;grip.setAttribute("aria-expanded","true");}
    };
    options.querySelectorAll("[data-step]").forEach(button => {
      button.onclick = () => {if (!button.disabled) choose(Number(button.dataset.step));};
    });
    const keyboard = event => {
      if (event.key === "Escape" && !options.hidden) {
        event.preventDefault();event.stopPropagation();close();grip.focus();
      } else if (event.altKey && ["ArrowUp","ArrowDown"].includes(event.key) && !grip.disabled) {
        event.preventDefault();choose(event.key === "ArrowUp" ? -1 : 1);
      }
    };
    grip.onkeydown = options.onkeydown = keyboard;
    let drag = null, frame = null;
    const scroller = list.closest?.("#sheet-body");
    const live = () => list.isConnected !== false && grip.isConnected !== false && !document.hidden &&
      (!scroller || (F.open && list.closest("#sheet-body") === scroller));
    const hit = position => {
      const target = document.elementFromPoint(position.x,position.y)?.closest("[data-stop]");
      return target && list.contains(target) ? target : null;
    };
    const paint = () => {
      if (!drag) return;
      const target = hit(drag);
      row.classList.add("date-stop-dragging");
      rows.forEach(line=>line.classList.toggle("j-drop",line===target && line!==row));
    };
    const clear = () => {
      const previous = drag;
      drag=null;
      if (frame !== null) {cancelAnimationFrame(frame); frame=null;}
      if (state.cancel === cancel) state.cancel=null;
      if (activeDateStopDrag === cancel) activeDateStopDrag=null;
      rows.forEach(line=>line.classList.remove("j-drop","date-stop-dragging"));
      if (previous && grip.hasPointerCapture?.(previous.id)) {
        try {grip.releasePointerCapture(previous.id);} catch {}
      }
    };
    const cancel = () => {
      if (drag?.moved) state.suppress=true;
      clear();
    };
    const tick = now => {
      frame=null;
      if (!drag || !drag.moved || !live()) return cancel();
      const scale = drag.lastFrame === undefined ? 1 : Math.min(2,Math.max(.1,(now-drag.lastFrame)/16.7));
      drag.lastFrame = now;
      const delta = dateDragEdge(scroller,list,drag.x,drag.y,scale);
      if (Math.abs(delta)<1) return;
      const before=scroller.scrollTop;
      // Do not scroll beyond the last/first stop, even on integer scroll hosts.
      scroller.scrollTop += Math.trunc(delta);
      paint(); // stationary pointer can now be over another stop
      if (scroller.scrollTop !== before && dateDragEdge(scroller,list,drag.x,drag.y))
        frame=requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (frame===null && Math.abs(dateDragEdge(scroller,list,drag.x,drag.y))>=1) {
        drag.lastFrame=undefined;
        frame=requestAnimationFrame(tick);
      }
    };
    grip.onpointerdown = event => {
      if (grip.disabled || event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
      cancelDateStopDrag();
      state.suppress = false;
      drag = {id:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,moved:false};
      activeDateStopDrag = state.cancel = cancel;
      try {grip.setPointerCapture(event.pointerId);} catch {clear();}
    };
    grip.onpointermove = event => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!live()) return cancel();
      drag.x=event.clientX; drag.y=event.clientY;
      drag.moved ||= Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>12;
      if (!drag.moved) return;
      paint();
      schedule();
    };
    grip.onpointerup = event => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!live()) return cancel();
      const moved=drag.moved || Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>12;
      const target=moved ? hit({x:event.clientX,y:event.clientY}) : null;
      state.suppress=moved;
      clear();
      if (target && target!==row) move(i,Number(target.dataset.stop));
    };
    grip.onpointercancel = grip.onlostpointercapture = event => {
      if (drag && (!event || drag.id === event.pointerId)) cancel();
    };
  });
}

function editCouplePlan(item, draft, calendarOrigin = calendarEditorOrigin()) {
  if (!draft?.resume) {
    captureDateDraft();
    const pending = storedDateDraft();
    if (pending) {
      if (item?.id && pending.item === item.id && pending.revision === item.revision) {
        draft = {...pending.body, ...draft, resume: true};
      } else {
        E("작성 중인 일정이 있어요",
          '<p>‘' + h(pending.body.title || "이름 없는 일정") +
          '’을 이어 쓰거나 임시 작성 내용을 지우고 다른 일정을 열 수 있어요. 이미 공유한 일정은 지워지지 않아요.</p>' +
          u("resumeDateDraft", "작성 중인 일정 이어 쓰기", "primary wide") +
          '<button type="button" id="replace-date-draft" class="secondary wide">임시 작성 지우고 계속하기</button>',
          "draftPending", calendarOrigin);
        const pendingKey = dateDraftKey();
        k("#replace-date-draft").onclick = () => {
          if (!F.open || n.dialogKey !== "draftPending" || dateDraftKey() !== pendingKey) return;
          clearDateDraft();
          editCouplePlan(item, draft, calendarOrigin);
        };
        return;
      }
    }
  }
  const body = draft?.resume ? draft : item?.body || draft;
  const memory = memoryForPlan(item);
  const canDelete = item && coupleState.space.planDeletion === true;
  const stops = (body?.stops || []).map((place) => ({ ...place }));
  if (draft?.add && stops.length < 10 && !stops.some((place) => place.id === draft.add.id))
    stops.push(draft.add);
  const places = [
    ...new Map(
      [...sharedPlaces(), ...accountPlaces(), ...savedPlaces(), ...stops].map((place) => [place.id, place]),
    ).values(),
  ];
  E(
    item ? "데이트 일정 수정" : "데이트 일정 만들기",
    (item?.body.completed && coupleState.space.dateExperience
        ? '<button type="button" id="plan-memory" class="secondary wide">' +
          (memory ? "사진·추억 보기" : "추억 남기기") +
          "</button>"
        : "") +
      '<form id="couple-form"><section class="date-editor-section" aria-labelledby="date-basic-heading"><h3 id="date-basic-heading" class="visually-hidden">데이트 정보</h3>' +
      '<label class="field">일정 이름<input name="title" required maxlength="72" placeholder="예: 성수동 데이트" value="' +
      O(body?.title || "") +
      '"></label>' +
      '<div class="date-grid"><label class="field">날짜<input name="date" type="date" required value="' +
      O(body?.date || fe()) +
      '"></label>' +
      '<label class="field">출발 시간 (선택)<input name="start" type="time" aria-label="출발 시간" value="' +
      O(body?.start || "") +
      '"></label></div></section>' +
      (draft?.placeHint ? '<p class="meta">' + h(draft.placeHint) + '</p>' : '') +
      (draft?.suggestedVenue
        ? '<p class="meta">공식 행사 장소 · ' +
          h(draft.suggestedVenue) +
          "<br>일정에 넣을 장소를 골라 주세요.</p>"
        : "") +
      '<section class="date-editor-section date-place-picker" aria-labelledby="date-places-heading"><h3 id="date-places-heading">방문 장소 <span id="date-stop-count"></span></h3>' +
      '<p id="date-place-help" class="meta" role="status"></p>' +
      '<ol id="couple-stops" aria-label="방문 순서"></ol><p id="date-stop-announcement" class="visually-hidden" aria-live="polite"></p>' +
      '<div id="date-stop-undo" class="date-undo" hidden><span>장소를 뺐어요</span><button type="button" id="date-undo-remove" class="textlink">되돌리기</button></div>' +
      '<div id="date-suggest"></div>' +
      '<div id="date-place-add" class="date-add-panel"><div class="date-add-body">' +
      '<div class="date-place-query"><input id="date-place-query" type="search" aria-label="장소 검색" maxlength="100" placeholder="장소 이름이나 동네 검색">' +
      '<button id="date-place-submit" type="button" aria-label="검색">' + S("search",22) + '</button></div>' +
      '<div id="date-place-results" aria-live="polite"></div>' +
      (places.length
        ? '<label class="field date-saved-choice">저장한 장소에서 고르기<select id="couple-stop-select"><option value="">장소 선택</option>' +
          places
            .map((place) => '<option value="' + O(place.id) + '">' + h(place.name) + "</option>")
            .join("") +
          "</select></label>"
        : "") +
      '</div></div><button type="button" id="date-visit-open" class="secondary date-detail-entry" hidden>' + S("pin",20) +
      '<span><strong>방문 정보·길찾기</strong><small>이동 거리와 영업시간 확인</small></span>' + S("chevron",18) + '</button></section>' +
      '<section class="date-editor-section" aria-labelledby="date-optional-heading"><h3 id="date-optional-heading">추가 정보 <span>선택</span></h3>' +
      '<button type="button" id="date-budget-open" class="secondary date-detail-entry" hidden>' + S("wallet",20) +
      '<span><strong>두 사람 예상 비용</strong><small id="date-budget-preview">비용 미정</small></span>' + S("chevron",18) + '</button>' +
      '<label class="field">일정 메모<textarea name="note" aria-label="일정 메모" maxlength="500" rows="2">' +
      h(body?.note || "") +
      "</textarea></label></section>" +
      '<section id="date-details-screen" hidden aria-label="일정 추가 정보">' +
      '<div id="date-visit-panel" hidden><ol id="date-visit-info" aria-label="방문 순서"></ol></div>' +
      '<div id="date-budget-panel" hidden><p class="meta">장소별로 두 사람이 쓸 금액을 입력해요. 모르면 비워 두세요.</p>' +
      '<div id="date-budget-items"></div><p id="date-budget-total" role="status"></p></div>' +
      '<button type="button" id="date-details-back" class="primary wide">일정 편집으로 돌아가기</button></section>' +
      '</form><div class="plan-footer"><small class="plan-share-hint">저장하면 두 사람의 캘린더에 바로 반영돼요.</small><p role="status"></p>' +
      '<button class="primary wide" type="submit" form="couple-form" name="savePlan">저장하고 함께 보기</button></div>' +
      (item && coupleState.space.dateExperience && body.date <= seoulDay()
        ? '<button type="button" id="plan-complete" class="secondary wide date-management-action">' + S("check",19) +
          (body.completed ? "방문 완료 취소" : "방문 완료로 표시") +
          "</button>"
        : "") +
      (item
        ? '<div class="plan-management"><button type="button" id="plan-reload" class="secondary wide" hidden>최신 일정 열기</button>' +
          (canDelete
            ? '<button type="button" id="plan-delete" class="date-danger-action" aria-expanded="false" aria-controls="plan-delete-confirm">' + S("trash",19) + '일정 삭제</button>' +
              '<section id="plan-delete-confirm" hidden><p>이 일정을 두 사람의 캘린더에서 지울까요?</p>' +
              '<div class="personal-actions"><button type="button" id="plan-delete-cancel" class="secondary">취소</button>' +
              '<button type="button" id="plan-delete-apply" class="primary">일정 삭제 확인</button></div><p role="status"></p></section>'
            : "") +
          "</div>"
        : ""),
    "couplePlan", calendarOrigin,
  );
  const list = k("#couple-stops");
  const placePicker = k("#date-place-add");
  let removed = null;
  let refreshAssistant;
  const draw = () => {
    n.closeDateAssistant?.();
    refreshAssistant?.();
    k("#date-stop-count").textContent = stops.length ? stops.length + "곳" : "필수";
    k("#date-place-help").textContent = stops.length === 10 ? "최대 10곳까지 담을 수 있어요." :
      stops.length ? "" : "방문할 장소를 한 곳 이상 골라 주세요.";
    placePicker.hidden = stops.length >= 10;
    k("#date-stop-undo").hidden = !removed;
    list.innerHTML = stops.map((place,i) =>
      '<li class="date-stop-row" data-stop="' + i + '"><span class="date-stop-index">' + (i+1) +
      '</span><div class="date-stop-copy"><strong>' + h(place.name) + '</strong><small>' +
      h([le[place.group],dateAddressLabel(place)].filter(Boolean).join(" · ")) + '</small></div>' +
      dateStopControls(place,i,stops.length,"editor",true) + '</li>').join("");
    bindDateStopReorder(list,moveStop);
    drawVisitDetails(stops);
    const anchor = stops.length === 1 && stops[0];
    const suggest = k("#date-suggest");
    suggest.innerHTML = "";
    if (anchor && Number.isFinite(anchor.lat) && Number.isFinite(anchor.lng) && !item?.body.completed) {
      const place = U(anchor.id) || anchor;
      ta(place);
      suggest.innerHTML = u("nearbyCourse", "이곳 주변 코스 추천", "date-secondary-action", "sparkle", anchor.id);
    }
  };
  k("#date-budget-items").oninput = ({ target }) => {
    const stop = stops[Number(target.dataset.stopCost)];
    if (!stop) return;
    stop.cost = target.value && target.validity.valid ? target.valueAsNumber : -1;
    updateDateBudget(stops);
  };
  const savedSelect = k("#couple-stop-select");
  const addPlace = (place) => {
    if (!place || !canEditStops()) return false;
    if (stops.some((item) => item.id === place.id)) {
      N("이미 일정에 추가했어요.");
      return false;
    }
    if (stops.length >= 10) {
      N("방문 장소는 최대 10곳까지 추가할 수 있어요.");
      return false;
    }
    removed = null;
    stops.push({ ...dateStopPayload(place), minutes: 45, cost: -1 });
    draw();
    captureEditor();
    N("일정에 추가했어요.");
    return true;
  };
  const syncSearch = setupDatePlaceSearch(addPlace, stops);
  if (savedSelect)
    savedSelect.onchange = () => {
      addPlace(places.find((item) => item.id === savedSelect.value));
      savedSelect.value = "";
      syncSearch();
    };
  function announce(text) {k("#date-stop-announcement").textContent = text;}
  function moveStop(i,j) {
    if (!canEditStops() || !Number.isInteger(i) || !Number.isInteger(j) || i===j ||
        i<0 || j<0 || i>=stops.length || j>=stops.length) return;
    removed=null;
    const [place]=stops.splice(i,1);
    stops.splice(j,0,place);
    draw();
    captureEditor();
    announce(place.name + ", " + (j+1) + "번째 장소");
    list.querySelectorAll(".j-grip")[j]?.focus({preventScroll:true});
  }
  list.onclick = ({target}) => {
    const button=target.closest?.("[data-remove]");
    if (!button || !list.contains(button) || !canEditStops()) return;
    const i=Number(button.dataset.remove);
    if (!Number.isInteger(i) || i<0 || i>=stops.length) return;
    const [place]=stops.splice(i,1);
    removed={place,index:i};
    draw();
    syncSearch();
    captureEditor();
    announce(place.name + " 장소를 뺐어요");
    if (!stops.length) k("#date-place-query").focus();
    else list.querySelectorAll("[data-remove]")[Math.min(i,stops.length-1)]?.focus({preventScroll:true});
  };
  k("#date-undo-remove").onclick = () => {
    if (!removed || !canEditStops() || stops.length>=10 || stops.some(place=>place.id===removed.place.id)) return;
    const {place,index}=removed;
    removed=null;
    const i=Math.min(index,stops.length);
    stops.splice(i,0,place);
    draw();syncSearch();captureEditor();
    announce(place.name + " 장소를 다시 담았어요");
    list.querySelectorAll("[data-remove]")[i]?.focus({preventScroll:true});
  };
  draw();
  const id = item?.id || crypto.randomUUID();
  const space = coupleState.space.id;
  const editorKey = dateDraftKey();
  const form = k("#couple-form");
  const editorTab = n.tab;
  const sameEditor = () => dateDraftKey() === editorKey && n.dialogKey === "couplePlan" &&
    form.isConnected && k("#couple-form") === form && n.tab === editorTab;
  const currentEditor = () => F.open && sameEditor();
  bindDateDetails(form,currentEditor);
  const canEditStops = () => currentEditor() && !form.elements.namedItem("savePlan")?.disabled;
  const captureEditor = () => {if (currentEditor()) captureDateDraft();};
  const draftValue = () => ({item: item?.id || '', revision: item?.revision || 0,
    body: {title: form.elements.title.value, date: form.elements.date.value, start: form.elements.start.value,
      note: form.elements.note.value, stops: stops.map(p => ({...p}))}});
  const initialDraft = JSON.stringify(draftValue());
  if (typeof mountDateAssistant === "function" && editorKey && !item?.body.completed) {
    refreshAssistant = mountDateAssistant(form, editorKey, draftValue, () => canEditStops() &&
      (!item || sharedItems("plan").some(p => p.id === id && p.revision === item.revision)), next => {
        writeDateDraft(next);
        keepDraft = true;
        removed = null;
        stops.splice(0, stops.length, ...next.body.stops);
        draw();
        syncSearch();
        announce("초안에 적용했어요. 함께 보려면 저장해 주세요.");
      });
    refreshAssistant();
  }
  let keepDraft = Boolean(draft?.resume || draft?.add || (!item && draft?.stops?.length));
  n.captureDateDraft = () => {
    if (dateDraftKey() !== editorKey) return null;
    const value = draftValue();
    if (!keepDraft && JSON.stringify(value) === initialDraft) return null;
    keepDraft = true;
    return value;
  };
  form.addEventListener('input', captureEditor);
  form.addEventListener('change', captureEditor);
  form.addEventListener('click', () => queueMicrotask(captureEditor));
  const reload = k("#plan-reload");
  const showConflict = () => {
    if (reload) reload.hidden = false;
  };
  wireCoupleForm(
    (form) => {
      if (!form.elements.title.value.trim()) {
        form.elements.title.focus();
        throw Error("일정 이름을 입력해 주세요.");
      }
      if (!stops.length) {
        k("#date-place-help").textContent = "방문할 장소를 한 곳 이상 골라 주세요.";
        placePicker.hidden = false;
        k("#date-place-query").focus();
        throw Error("방문할 장소를 하나 이상 골라 주세요.");
      }
      return {
        action: "plan",
        space,
        id,
        revision: item?.revision || 0,
        title: form.elements.title.value.trim(),
        date: form.elements.date.value,
        start: form.elements.start.value,
        note: form.elements.note.value.trim(),
        stops,
      };
    },
    () => {
      // The save may have finished just as the account/space changed on another device.
      if (dateDraftKey() !== editorKey) return;
      coupleMonth = form.elements.date.value.slice(0, 7);
      selectedCalendarDate = form.elements.date.value;
      openSharedCalendar();
      showCalendarSavedNotice(selectedCalendarDate);
    },
    showConflict,
  );
  if (!item) return;
  if (k("#plan-memory")) k("#plan-memory").onclick = () => openMemory(item);
  const complete = k("#plan-complete");
  if (complete) wirePlanCompletion(complete, item, {
    blocked: () => form.elements.namedItem("savePlan").disabled,
    conflict: () => {
      showConflict();
      N("상대방이 일정을 수정했어요. 최신 내용을 확인해 주세요.");
    },
    render: editCouplePlan,
  });
  reload.onclick = async () => {
    if (!window.confirm("이 화면의 편집 내용을 지우고 최신 일정을 열까요?")) return;
    const status = F.querySelector(".plan-footer [role=status]");
    reload.disabled = true;
    const latest = await coupleRequest();
    reload.disabled = false;
    if (!currentEditor()) return;
    if (latest?.space?.id !== space) {
      status.textContent = "최신 일정을 불러오지 못했어요.";
      return;
    }
    coupleState = latest;
    const updated = sharedItems("plan").find((plan) => plan.id === id);
    if (updated) {
      clearDateDraft();
      editCouplePlan(updated);
      return;
    }
    Se();
    Qs();
    N("이미 삭제된 일정이에요.");
  };
  if (!canDelete) return;
  const remove = k("#plan-delete"),
    confirm = k("#plan-delete-confirm");
  const cancel = k("#plan-delete-cancel"),
    apply = k("#plan-delete-apply");
  remove.onclick = () => {
    if (form.elements.namedItem("savePlan")?.disabled) return;
    remove.setAttribute("aria-expanded", "true");
    confirm.hidden = false;
    cancel.focus();
  };
  cancel.onclick = () => {
    confirm.hidden = true;
    remove.setAttribute("aria-expanded", "false");
    remove.focus();
  };
  apply.onclick = async () => {
    if (!currentEditor()) return;
    const save = form.elements.namedItem("savePlan");
    if (save.disabled) return;
    const status = confirm.querySelector("[role=status]");
    apply.disabled = cancel.disabled = save.disabled = true;
    status.textContent = "일정을 지우고 있어요…";
    const result = await coupleRequest({ action: "deletePlan", space, id, revision: item.revision });
    apply.disabled = cancel.disabled = save.disabled = false;
    if (!currentEditor()) return;
    if (!result?.ok) {
      status.textContent = userFacingError(result?.error, "삭제를 확인하지 못했어요. 다시 시도해 주세요.");
      if (result?.conflict) showConflict();
      return;
    }
    clearDateDraft();
    Se();
    await refreshCouple();
    if (sameEditor() && !F.open) N("일정을 삭제했어요.");
  };
}
function openSharedPlanFromDevice(id) {
  const plan = Y(f.plans, id);
  if (!plan) return;
  if (!coupleState?.signed) return openCoupleLogin();
  if (coupleState.space?.people?.length !== 2) return openCouplePartner();
  editCouplePlan(null, {
    title: plan.title,
    stops: plan.stops
      .map(U)
      .filter(Boolean)
      .map((place) => ({
        ...dateStopPayload(place),
        minutes: 45,
        cost: -1,
      })),
  });
}
