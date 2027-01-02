let Ja = 0;
let venueCenter = null;
let venueLocationRequest = 0;
let venueLocationPending = false;
let venuePage = 1;
let venueRows = [];
let venueRemote = [];
const courseBasket = new Map();
let courseBasketExpanded = false;
const searchHistoryKey = "danduri:recent-searches:v1";
const kakaoLinksKey = "danduri:kakao-links:v1";
function cancelVenueSearchTimer() {
  clearTimeout(n.searchTimer);
  n.searchTimer = null;
}
function queueVenueSearch(input) {
  if (!F.open || !input.isConnected || input !== k("#place-search") || n.dialogKey !== "search") return;
  cancelVenueSearchTimer();
  Ja++;
  const query = input.value, scope = venueSearchContext();
  n.searchTimer = setTimeout(() => {
    n.searchTimer = null;
    if (F.open && input.isConnected && input === k("#place-search") && n.dialogKey === "search" &&
        input.value === query && scope === venueSearchContext()) aa(query);
  },350);
}
function readSearchList(key) {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function rememberSearch(value) {
  if (!value.trim()) return;
  try { localStorage.setItem(searchHistoryKey, JSON.stringify([value.trim(), ...readSearchList(searchHistoryKey)
    .filter(v => typeof v === "string" && v !== value.trim())].slice(0, 8))); } catch {}
}
function ta(place) {
  if (place && place.source !== "KAKAO") Qt.set(place.id, place);
}
function updateVenueScope(center, label) {
  // Explicit scope choices supersede any outstanding geolocation callback.
  venueLocationRequest++;
  if (venueLocationPending) {
    venueLocationPending = false;
    const button = k("#venue-locate");
    if (button) button.disabled = false;
  }
  venueCenter = center;
  k("#venue-position").textContent = label || (center ? "선택한 위치에서 5km 안을 검색해요." : "서울 25개 자치구에서 찾아요.");
  k("#venue-scope-clear").hidden = !center;
  const all = k("#search-district").querySelector('option[value=""]');
  if (all) all.textContent = center ? "지도 범위 안" : "서울 전체";
}
function gt(mode = "", query = "", center = null, group = "") {
  cancelVenueSearchTimer();
  n.venueMapOpen = false;
  n.venueSelection = "";
  n.searchMode = mode;
  n.countedSearch = false;
  venueCenter = center;
  venuePage = 1;
  venueRows = [];
  venueRemote = [];
  courseBasketExpanded = false;
  E(mode === "import" ? "게시물에 나온 장소 찾기" : mode === "saved" ? "저장한 장소 찾기" : "서울 장소 검색",
    '<form id="venue-form"><label class="field">장소·지점·주소<input id="place-search" type="search" maxlength="85" ' +
    'autocomplete="off" list="venue-suggestions" placeholder="예) 연남동 파스타, 성수 소품샵" value="' + O(query) + '"></label>' +
    '<datalist id="venue-suggestions"></datalist><div class="search-filters">' +
    '<select id="search-district" aria-label="지역"><option value="">서울 전체</option>' +
    Object.entries(B).map(([id, area]) => '<option value="' + id + '">' + h(area.name) + '</option>').join("") +
    '</select><select id="search-category" aria-label="종류"><option value="">모든 종류</option>' +
    Object.entries(Ut).map(([id, name]) => '<option value="' + id + '">' + h(name) + '</option>').join("") +
    '</select><select id="search-sort" aria-label="정렬"><option value="relevance">관련도순</option><option value="distance">거리순</option></select></div>' +
    '<div class="venue-toolbar"><button type="submit" class="primary">검색</button><button type="button" id="venue-locate" class="secondary"' +
    (coupleState?.signed ? ' data-act="nearbyPlaces"' : '') + '>내 주변</button>' +
    '<button type="button" id="venue-links" class="textlink">저장한 지도 링크</button></div></form>' +
    '<div class="j-scope"><p id="venue-position" class="meta" role="status"></p>' +
    '<button type="button" id="venue-scope-clear" class="textlink" hidden>지도 범위 해제</button></div>' +
    '<div id="venue-recents"></div><div id="venue-basket-options" hidden></div><div id="venue-basket"></div><div id="search-results" aria-live="polite"></div>' +
    '<button id="venue-more" type="button" class="secondary wide" hidden>더 보기</button>' +
    (mode === "import" ? u("backImport", "원본 링크로 돌아가기", "textlink") : ""), "search");
  const input = k("#place-search"), form = k("#venue-form");
  k("#search-category").value = Object.hasOwn(Ut,group) ? group : "";
  if (center) k("#search-sort").value = "distance";
  updateVenueScope(center);
  // Choosing a district explicitly replaces the map radius; the delegated change handler runs the search.
  k("#search-district").onchange = () => {
    if (venueCenter || venueLocationPending) k("#search-sort").value = "relevance";
    updateVenueScope(null, k("#search-district").value ? "선택한 자치구에서 찾아요." : undefined);
  };
  k("#venue-scope-clear").onclick = () => {
    updateVenueScope(null);
    k("#search-district").value = "";
    k("#search-sort").value = "relevance";
    aa(input.value);
  };
  form.onsubmit = event => { event.preventDefault(); clearTimeout(n.searchTimer); rememberSearch(input.value); input.blur(); aa(input.value); };
  k("#search-sort").onchange = () => {
    if (k("#search-sort").value === "distance" && !venueCenter) locate();
    else {
      if (venueLocationPending) updateVenueScope(venueCenter,
        k("#search-district").value ? "선택한 자치구에서 찾아요." : undefined);
      aa(input.value);
    }
  };
  function locate() {
    const status = k("#venue-position"), button = k("#venue-locate");
    const request = ++venueLocationRequest, scope = venueSearchContext();
    const current = () => request === venueLocationRequest && status.isConnected &&
      F.open && n.dialogKey === "search" && scope === venueSearchContext();
    const reset = message => {
      if (!current()) return;
      venueLocationPending = false;
      status.textContent = message;
      button.disabled = false;
      if (!venueCenter) k("#search-sort").value = "relevance";
    };
    if (!navigator.geolocation) return reset("위치를 확인할 수 없어요. 지역을 선택해 주세요.");
    venueLocationPending = true;
    button.disabled = true;
    status.textContent = "현재 위치를 확인하고 있어요…";
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (!current()) return;
      if (coords.latitude < 37.4 || coords.latitude > 37.72 || coords.longitude < 126.75 || coords.longitude > 127.2)
        return reset("서울 밖에서는 지역을 선택해 검색해 주세요.");
      updateVenueScope({lat: Number(coords.latitude.toFixed(3)), lng: Number(coords.longitude.toFixed(3))},
        "현재 위치에서 5km 안 · 직선거리 기준" + (coords.accuracy > 300 ? " · 대략적인 위치예요." : ""));
      button.disabled = false;
      k("#search-sort").value = "distance";
      k("#search-district").value = "";
      aa(input.value);
    }, error => reset(error?.code === 1 ? "위치 권한이 꺼져 있어요. 지역을 선택해 검색할 수 있어요." : "위치를 확인하지 못했어요. 지역을 선택해 주세요."),
    {enableHighAccuracy: false, timeout: 7000, maximumAge: 60000});
  }
  k("#venue-locate").onclick = event => {
    event.stopPropagation();
    if (coupleState?.signed && !coupleError) openNearbyPlaces();
    else locate();
  };
  k("#venue-links").onclick = showKakaoLinks;
  k("#venue-more").onclick = () => aa(input.value, venuePage + 1);
  input.onfocus = () => renderRecentSearches();
  input.addEventListener("input", () => { k("#venue-recents").hidden = Boolean(input.value.trim()); });
  input.addEventListener("change", () => rememberSearch(input.value));
  renderRecentSearches();
  renderCourseBasket();
  aa(query);
  input.focus();
}
function renderRecentSearches() {
  const target = k("#venue-recents");
  if (!target) return;
  const history = readSearchList(searchHistoryKey).filter(v => typeof v === "string").slice(0,8);
  target.hidden = Boolean(k("#place-search").value.trim());
  target.innerHTML = history.length ? '<div class="venue-history"><span class="meta">최근 검색</span><button type="button" id="venue-clear-history" class="textlink">지우기</button></div>' +
    '<div class="venue-chips">' + history.map((v,i) => '<button type="button" class="chip" data-recent="' + i + '">' + h(v) + '</button>').join("") + '</div>' : "";
  target.querySelectorAll("[data-recent]").forEach(button => button.onclick = () => {
    const value = history[Number(button.dataset.recent)]; k("#place-search").value = value; target.hidden = true; aa(value);
  });
  if (k("#venue-clear-history")) k("#venue-clear-history").onclick = () => {
    try { localStorage.removeItem(searchHistoryKey); } catch {} renderRecentSearches();
  };
}
// Only pass records from this search's independent SEMAS response. Never
// build an anchor from a merged display row, saved data or a provider link.
function publicCourseStop(p){
  return p?.source==="SEMAS"&&!p.custom&&/^semas-[a-zA-Z0-9]{1,30}$/.test(p.id)&&
    ["food","cafe"].includes(p.group)&&typeof p.name==="string"&&p.name.trim().length>0&&
    typeof p.address==="string"&&p.address.trim().length>0&&Number.isFinite(p.lat)&&
    Number.isFinite(p.lng)&&p.lat>=33&&p.lat<=39&&p.lng>=124&&p.lng<=132;
}
function publicCourseChoices(anchor,candidates){
  if(!publicCourseStop(anchor)||!Array.isArray(candidates))return [];
  const nearby=candidates.filter(p=>publicCourseStop(p)&&p.group!==anchor.group&&
    p.id!==anchor.id&&Q(anchor,p)<=1500).sort((a,b)=>Q(anchor,a)-Q(anchor,b));
  return Le([anchor,...nearby]).slice(1);
}
async function previewPublicPair(anchor,button,current){
  const valid=()=>current()&&button.isConnected&&pairReady();
  if(!valid()||button.disabled||button.hidden||!publicCourseStop(anchor))return;
  button.disabled=true;
  const panel=button.closest("article").querySelector("[data-public-pair]");
  panel.hidden=false;
  panel.textContent="주변 장소를 찾고 있어요.";
  const group=anchor.group==="food"?"cafe":"food";
  const result=await coupleRequest({action:"nearbyCatalog",lat:anchor.lat,lng:anchor.lng,group,offset:0}).catch(()=>null);
  if(!valid())return;
  const rows=publicCourseChoices(anchor,result?.candidates);
  if(!rows.length){
    panel.textContent=Array.isArray(result?.candidates)?"1.5km 안에서 함께 갈 "+(group==="food"?"식당":"카페")+"를 찾지 못했어요.":"주변 장소를 불러오지 못했어요.";
    button.disabled=false;return;
  }
  button.hidden=true;
  function show(index){
    const next=rows[index];
    panel.innerHTML='<p><strong>'+h(he(anchor))+' → '+h(he(next))+'</strong></p><p class="meta">'+
      h(next.address)+' · 직선 '+h(Vt(Q(anchor,next)))+' · 공공 상가 정보</p>'+
      (index+1<rows.length?'<button type="button" class="secondary wide" data-next-pair>다른 후보 보기</button>':'<p class="meta">이번 검색의 마지막 후보예요.</p>')+
      '<button type="button" class="primary wide" data-add-pair>두 곳을 일정 초안에 담기</button>';
    const more=panel.querySelector("[data-next-pair]"),add=panel.querySelector("[data-add-pair]");
    if(more)more.onclick=()=>{if(valid()&&more.isConnected)show(index+1);};
    add.onclick=()=>{
      if(!valid()||!add.isConnected||add.disabled)return;
      add.disabled=true;
      if(!appendToDate([anchor,next],45,true))add.disabled=false;
    };
  }
  show(0);
}

function toggleCoursePlace(place) {
  if (!place) return;
  if (courseBasket.has(place.id)) courseBasket.delete(place.id);
  else if (courseBasket.size < 10) courseBasket.set(place.id, place);
  else return N("한 코스에는 10곳까지 담을 수 있어요.");
  syncCourseButtons();
  renderCourseBasket();
}
function syncCourseButtons() {
  for (const button of we.querySelectorAll("[data-venue-add]")) {
    const place = U(button.dataset.venueAdd);
    if (!place) continue;
    const added = courseBasket.has(place.id);
    button.textContent = added ? "코스에서 빼기" : "코스에 추가";
    button.setAttribute("aria-label", he(place) + " " + button.textContent);
  }
}

function publicVenueMatches(matches,sources) {
  const knownById=new Map(sources.map(p=>[p.id,p]));
  return matches.filter(hasPoint).every(p=>{
    const known=knownById.get(p.id);
    return known && p.name===known.name && p.group===known.group &&
      p.lat===known.lat && p.lng===known.lng && publicResultMapPoint(p);
  });
}
function showVenueMap(matches, focusId, publicAllowed=false) {
  const panel = k("#venue-map-panel");
  const toggle = k("#venue-map-toggle");
  if (!panel) return;
  const points = matches.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng)).slice(0, 65);
  if (focusId && !points.some(p => p.id === focusId)) points.unshift(matches.find(p => p.id === focusId));
  const selected = points.find(p => p.id === (focusId || n.venueSelection)) || points[0];
  if (!selected) return;
  n.venueMapOpen = true;
  panel.hidden = false;
  toggle.textContent = "지도 접기";
  toggle.setAttribute("aria-expanded", "true");
  const target = k("#venue-map-view");
  const existing=target.venueController;
  if(existing?.matches===matches && existing.current() && (!focusId||existing.points.some(p=>p.id===focusId))) {
    if(focusId)existing.select(focusId,true);
    return;
  }
  target.stopVenueMap?.();
  target.stopVenueMap=null;
  target.classList?.remove("venue-provider-active");
  const searchId=Ja, scope=venueSearchContext(), mapRevision=(target.venueMapRevision||0)+1;
  target.venueMapRevision=mapRevision;
  const current=()=>searchId===Ja&&scope===venueSearchContext()&&F.open&&n.dialogKey==="search"&&target.isConnected&&!panel.hidden&&target.venueMapRevision===mapRevision;
  let selectedId=selected.id, providerActive=false;
  function select(id, center = false) {
    const place = points.find(p => p.id === id);
    if (!place || !current()) return;
    selectedId=n.venueSelection = id;
    for (const row of we.querySelectorAll("[data-venue-locate]")) {
      row.setAttribute("aria-pressed", String(row.dataset.venueLocate === id));
    }
    const add = courseBasket.has(id) ? "코스에서 빼기" : "코스에 추가";
    k("#venue-map-card").innerHTML = '<div><strong>' + h(he(place)) + '</strong><small>' +
      h(place.address || _(place.area)) + '</small></div><button type="button" class="secondary" data-venue-add="' +
      O(id) + '" aria-label="' + O(he(place) + " " + add) + '">' + add + '</button>';
    k("#venue-map-card button").onclick = () => toggleCoursePlace(place);
    if (target.onclick && n.routeMap && (center || n.routeMap.active !== id)) {
      n.routeMap.active = id;
      if (center) n.routeMap.recenter(place);
      else n.routeMap.paint();
    }
  }
  const status=k("#venue-map-status"), here=k("#venue-map-here");
  here.hidden=true;
  function enableSearch(pose) {
    if(!current())return;
    here.hidden=false;
    here.onclick=()=>{
      if(!current())return;
      const {lat,lng}=pose();
      updateVenueScope({lat,lng},"지도 중심에서 5km 안 · 직선거리순");
      k("#search-district").value="";
      k("#search-sort").value="distance";
      aa(k("#place-search").value);
    };
  }
  // Keep private saved/manual and location-scoped searches on the local map.
  // Public search pins only, never send the user's search string or GPS center.
  const publicPins=points.slice(0,40);
  let attemptedProvider=false, providerPose=null;
  target.venueController={matches,points,current,select(id,center){
    select(id,center);
    if(!providerActive)return;
    const index=publicPins.findIndex(p=>p.id===id);
    if(index>=0){
      if(center&&providerPose)providerPose={lat:publicPins[index].lat,lng:publicPins[index].lng,level:4};
      target.stopVenueMap?.select?.(index,center);
    } else {target.stopVenueMap?.();fallback();}
  }};
  if((typeof publicAllowed==="function"?publicAllowed():publicAllowed) && !venueCenter && points.every(publicResultMapPoint) && publicPins.includes(selected) &&
      window.DanduriWeb && !window.DanduriNative && window.isSecureContext && window===window.top && navigator.onLine!==false) {
    attemptedProvider=providerActive=true;
    n.routeMap?.destroy();n.routeMap=null;target.onclick=null;
    target.hidden=false;target.removeAttribute("aria-busy");target.classList.add("venue-provider-active");
    select(selected.id);
    const view=focusId?{lat:selected.lat,lng:selected.lng,scale:3}:mapViewport(publicPins,target);
    providerPose={lat:view.lat,lng:view.lng,level:Math.max(1,Math.min(14,Math.ceil(Math.log2(view.scale))+2)),active:publicPins.indexOf(selected)};
    target.stopVenueMap=publicResultMap(target,status,publicPins,providerPose,current,fallback,{
      title:"검색 결과 지도",
      onReady:()=>{
        if(points.length>publicPins.length)status.textContent="지도에는 최대 "+publicPins.length+"곳을 표시해요.";
        enableSearch(()=>providerPose);
        if(focusId)panel.scrollIntoView({block:"center"});
      },
      onPick:index=>target.venueController.select(publicPins[index].id,false),
      onPose:value=>{providerPose=value;}
    });
  } else fallback();
  function fallback() {
    if(!current())return;
    providerActive=false;
    here.hidden=true;
    target.classList.remove("venue-provider-active");
    target.onclick=null;
    select(selectedId);
    drawPlacesMap(target,status,points,id=>select(id),current).then(()=>{
      if(!current()||!target.onclick)return;
      if(attemptedProvider) status.textContent="기본 지도로 표시 중이에요.";
      select(selectedId,Boolean(focusId)||selectedId!==selected.id);
      if(focusId)panel.scrollIntoView({block:"center"});
      enableSearch(()=>n.routeMap.pose);
    });
  }
}

function scheduleBasket() {
  if (!pairReady() || !courseBasket.size) return;
  if (appendToDate([...courseBasket.values()], 45, true)) courseBasket.clear();
}

function appendToDate(places, minutes, reviewInDate = false, stayInPlace = false, initial = {}) {
  const draft = storedDateDraft();
  const item = draft?.item ? sharedItems("plan").find(p => p.id === draft.item) : null;
  if (draft?.item && item?.revision !== draft.revision) {
    if(stayInPlace)N("작성 중인 일정이 변경됐어요. 일정을 먼저 확인해 주세요.");
    else if(reviewInDate) openExplorerDraft(); else resumeDateDraft();
    return false;
  }
  const stops = [...(draft?.body.stops || [])];
  for (const place of places) {
    if (!stops.some(stop => stop.id === place.id))
      stops.push({...dateStopPayload(place), minutes:typeof minutes==="function"?minutes(place):minutes, cost:-1});
  }
  if (stops.length > 10) return N("작성 중인 일정을 포함해 10곳까지 담을 수 있어요.");
  if (reviewInDate) {
    if (!pairReady() || !stops.length) return false;
    if(stayInPlace&&draft&&stops.length===draft.body.stops.length)return true;
    const value={item:draft?.item||"",revision:draft?.revision||0,
      body:{...(draft?.body||{title:(stops[0].name+" 데이트").slice(0,72),date:initial.date||seoulDay(),start:initial.start||"",note:""}),stops}};
    try {writeDateDraft(value);}
    catch {N("임시 저장 공간을 확인해 주세요. 담은 장소는 그대로 있어요.");return false;}
    return stayInPlace?true:openExplorerDraft();
  }
  editCouplePlan(item, {...(draft?.body || {title: (stops[0].name + " 데이트").slice(0,72)}), stops, resume:true});
  captureDateDraft();
  const captured = storedDateDraft()?.body.stops;
  return captured?.length === stops.length && stops.every((stop, i) => captured[i].id === stop.id);
}

function renderCourseBasket() {
  const target = k("#venue-basket"), options = k("#venue-basket-options");
  if (!target || !options) return;
  const first = courseBasket.values().next().value;
  if (!first || n.searchMode) {
    courseBasketExpanded = false;
    target.basketSignature = null;
    target.innerHTML = options.innerHTML = "";
    options.hidden = true;
    return;
  }
  const paired = pairReady(), hasDraft = Boolean(paired && storedDateDraft());
  const signature = JSON.stringify([paired,hasDraft,courseBasketExpanded,[...courseBasket].map(([id,place])=>[id,he(place)])]);
  // An identical local/server paint must not replace the focused disclosure or choice.
  if (target.basketSignature === signature) return;
  target.basketSignature = signature;
  target.innerHTML = '<div class="venue-basket"><button type="button" id="venue-basket-toggle" aria-expanded="'+
    courseBasketExpanded+'" aria-controls="venue-basket-options" aria-label="담은 '+courseBasket.size+'곳과 코스 옵션">'+
    S("route",18)+'<strong>'+courseBasket.size+'곳</strong>'+S(courseBasketExpanded?"down":"chevron",14)+'</button>'+
    '<button type="button" class="primary" id="'+(paired?"venue-schedule":"venue-create-course")+'">'+
    (paired?(hasDraft?"작성 중인 일정에 추가":"데이트 일정 만들기"):"코스만 저장")+'</button></div>';
  options.hidden = !courseBasketExpanded;
  options.innerHTML = courseBasketExpanded ? '<section class="venue-basket-options"><h3>담은 장소 '+courseBasket.size+'곳</h3>'+
    '<ol>'+[...courseBasket.values()].map(place=>'<li>'+h(he(place))+'</li>').join("")+'</ol>'+
    (paired?'<button type="button" class="secondary wide" id="venue-create-course">코스만 저장</button>':"")+
    (courseBasket.size===1?u("nearbyCourse","주변 코스 추천","secondary wide","sparkle",first.id):"")+
    '<button type="button" class="textlink" id="venue-clear-course">담은 장소 비우기</button></section>' : "";
  k("#venue-basket-toggle").onclick = () => {
    courseBasketExpanded = !courseBasketExpanded;
    renderCourseBasket();
    k("#venue-basket-toggle").focus({preventScroll:true});
    if(courseBasketExpanded) options.scrollIntoView({block:"nearest"});
  };
  if (k("#venue-schedule")) k("#venue-schedule").onclick = scheduleBasket;
  if (k("#venue-create-course")) k("#venue-create-course").onclick = createSearchCourse;
  if (k("#venue-clear-course")) k("#venue-clear-course").onclick = () => {
    courseBasket.clear();
    syncCourseButtons();
    renderCourseBasket();
    k("#place-search")?.focus({preventScroll:true});
  };
}
function createSearchCourse() {
  const places = [...courseBasket.values()];
  if (!places.length) return;
  places.forEach(place => { ta(place); vt(place); });
  E(pairReady()?"우리 데이트 코스":"내 데이트 코스", '<label class="field">코스 이름<input id="venue-course-title" maxlength="72" value="우리의 서울 데이트"></label>' +
    Qe(places) + '<p class="meta">검색한 순서로 담았어요. 저장한 뒤 순서와 일정을 바꿀 수 있어요.</p>' +
    '<button type="button" class="primary wide" id="venue-save-course">코스 저장하고 다음 단계로</button>', "searchCourse");
  k("#venue-save-course").onclick = () => {
    const plan = {id: "plan-" + Date.now().toString(36), title: k("#venue-course-title").value.trim() || "우리의 서울 데이트",
      area: places[0].area, stops: places.map(p => p.id), created: fe()};
    f.plans.unshift(plan);
    if (!Oe()) return;
    courseBasket.clear();
    H("plans"); Pe(plan);
  };
}
async function aa(query, page = 1) {
  cancelVenueSearchTimer();
  const id = ++Ja, output = k("#search-results"), scope = venueSearchContext();
  if (!output) return;
  const district = k("#search-district")?.value || "", group = k("#search-category")?.value || "";
  const sort = k("#search-sort")?.value || "relevance", center = venueCenter;
  const active = Boolean(query.trim() || district || group || center || n.searchMode === "saved");
  const mode = n.searchMode;
  if (page === 1) { venueRows = []; venueRemote = []; venuePage = 1; }
  const current = () => id === Ja && F.open && output.isConnected && n.dialogKey === "search" &&
    scope === venueSearchContext();
  let selectedMap = null, afterMap = null, indexedPublic = [];
  function render(rows, state = "", remote = page > 1 ? venueRemote : [], response = null) {
    if (!current()) return;
    // Keep the map under the user's fingers until they close it.
    if (selectedMap?.isConnected && !selectedMap.hidden) {
      afterMap = () => render(rows, state, remote, response);
      return;
    }
    let matches = active ? Mt(rows, query, district, group, 150, {center,sort}) : pe.slice(0,5);
    // The server also matches registered names and neighbourhood aliases that
    // are absent from the display label. Keep these verified results available.
    if (active && mode !== "saved" && venueRows.length) {
      const verified = venueRows.filter(p => (!district || p.area === district) && (!group || st(p,group)));
      matches = [...verified, ...matches];
    }
    matches = venueRadiusResults(matches, center, sort).filter(p=>p.source!=="KAKAO"&&!/^kakao-/.test(p.id)).slice(0,75);
    remote = venueRadiusResults(remote, center, sort, false);
    matches.forEach(ta);
    n.lastResults = matches;
    output.setAttribute("aria-busy", String(state === "loading"));
    const hint = !active ? "가고 싶은 동네와 가게를 찾아서 우리 코스에 모아 보세요." : "";
    const previousMap=k("#venue-map-view");
    previousMap?.stopVenueMap?.();
    if (previousMap?.onclick) { n.routeMap?.destroy(); n.routeMap = null; }
    if (state === "loading" && !matches.length) {
      if (!output.querySelector(".wait-rows")) output.innerHTML = waitingRows("장소 검색 중");
      k("#venue-more").hidden = true;
      return;
    }
    const canMap = !mode && matches.some(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    // Verify provenance against this public search's independent catalog/server
    // records; a saved/manual/derived-only match must not enter a third-party map.
    const publicAllowed=()=>canMap&&active&&!center&&window.DanduriWeb&&!window.DanduriNative&&
      publicVenueMatches(matches,[...pe,...indexedPublic,...venueRows]);
    const params = {action:"venueSearch",query,district,group,sort,...(center||{})};
    const login = needsLogin(response);
    const next = kakaoPage(response,page);
    const unified = !mode && active;
    const provider = !unified && active && mode !== "saved" && state !== "loading"
      ? providerSection(params,remote,login ? undefined : state==="offline" ? "unavailable" : response?.kakao_status,next,matches.length) : "";
    const pairSources=new Map();
    if(unified&&!login&&pairReady()&&state!=="loading")for(const row of venueRows){
      if(publicCourseStop(row)&&matches.includes(row))pairSources.set(row.id,row);
    }
    const shown = unified ? explorerResults({query,center,rows:matches,remote}) : matches.map(p=>({p,link:false}));
    const unavailable = unified && state !== "loading" && response?.kakao_status && response.kakao_status !== "ok";
    const loadMore = unified && !login && (next || ((state==="offline" || response?.kakao_status==="unavailable") && page>1 && page<=3 && remote.length ? page : null));
    output.innerHTML = (login ? searchLoginNotice(shown.length || remote.length) : "") + provider +
      (unavailable?'<p class="meta" role="status">'+(response.kakao_status==="quota_reached"?"오늘 검색 한도에 도달했어요.":"일부 검색에 연결하지 못했어요.")+'</p>':"") + (hint ? '<p class="meta" role="status">' + h(hint) + '</p>' : "") +
      (canMap ? '<button id="venue-map-toggle" class="secondary wide" type="button" aria-expanded="false" aria-controls="venue-map-panel">결과를 지도에서 보기</button>' +
        '<section id="venue-map-panel" hidden><p class="meta" id="venue-map-status" role="status"></p>' +
        '<div class="mapbox" id="venue-map-view" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>' +
        '<div id="venue-map-card"></div><div class="venue-toolbar"><button type="button" class="textlink" id="venue-map-here" hidden>이 위치에서 재검색</button>' +
        u("searchMap", "큰 지도", "textlink", "map") + '</div></section>' : "") +
      '<div class="venue-result-count">' + (active ? (provider ? '일정에 담을 수 있는 장소 ' : '') + shown.length + '곳' : '먼저 가볼 만한 곳') + '</div>' +
      (shown.length ? shown.map(({p:place,link}) => link ?
        '<article class="venue-result"><div class="search-result venue-link-result">'+placeThumbnail(place)+'<strong>'+h(place.name)+
        '</strong><small>'+h(explorerLinkLine(place))+'</small></div><div class="venue-row-actions">'+
        '<button type="button" class="secondary" data-kakao-save="'+O(place.id)+'">지도 링크 저장</button></div>'+
        '<p class="meta">카카오맵 · 지도 링크만 저장할 수 있어요. 코스에는 공개 장소를 선택해 주세요.</p></article>' :
        '<article class="venue-result"><button type="button" class="search-result" data-act="selectResult" data-id="' + O(place.id) + '">' +
        placeThumbnail(place) + '<strong>' + h(he(place)) + '</strong><small>' + h([place.categoryLabel || le[place.group], center ? Vt(Q(center,place)) : "", place.address || _(place.area)].filter(Boolean).join(" · ")) +
        '</small></button>' + (!mode ? '<div class="venue-row-actions">' +
        (canMap && Number.isFinite(place.lat) && Number.isFinite(place.lng) ? '<button type="button" class="textlink" aria-label="' + O(he(place) + " 지도에서 보기") + '" data-venue-locate="' + O(place.id) + '">위치</button>' : "") +
        '<button type="button" class="textlink" data-venue-save="' + O(place.id) + '" aria-label="' + O(he(place) + ' 저장') + '">' +
        (personalSaved(place.id) ? '저장됨' : '저장') + '</button><button type="button" class="secondary" data-venue-add="' + O(place.id) + '" aria-label="' + O(he(place) + (courseBasket.has(place.id) ? ' 코스에서 빼기' : ' 코스에 추가')) + '">' +
        (courseBasket.has(place.id) ? '코스에서 빼기' : '코스에 추가') + '</button>' + (pairReady() && !login ? u("sharePersonal", "함께 갈 곳에 담기", "textlink", "heart", place.id) : '') + '</div>' : '') +
        (pairSources.get(place.id)===place?'<button type="button" class="secondary wide" data-pair-anchor="'+O(place.id)+'">이곳부터 두 곳 코스 짜기</button><div data-public-pair role="status" hidden></div>':'')+'</article>').join("") :
        (remote.length || login ? '' : state === "offline" ? '<p class="meta">지금은 이 장소를 찾을 수 없어요.</p>' : '<div class="helperbox"><strong>찾은 장소가 없어요</strong><p>동네와 업종을 함께 써 보세요. 예: 연남동 파스타</p><button type="button" id="venue-reset" class="textlink">' + (district || group || center ? "필터만 초기화" : "검색어 수정") + '</button></div>')) +
      (loadMore?'<button type="button" class="secondary wide" data-provider-more>'+((state==="offline"||response?.kakao_status==="unavailable")?"다시 시도":"더 찾기")+'</button>':"")+
      '<p class="venue-credit meta">' + T("https://www.openstreetmap.org/copyright", "© OpenStreetMap contributors") +
      (unified && remote.length?' · 카카오맵 제공':"")+
      (response?.source_date ? ' · 공공 상가정보 ' + h(response.source_date) : '') + ' · 현재 영업 여부는 방문 전 확인해 주세요.</p>' +
      (state === "offline" && !login && !loadMore ? '<button type="button" id="venue-retry" class="secondary wide">다시 검색하기</button>' : '');
    output.querySelectorAll("[data-pair-anchor]").forEach(button=>{
      button.onclick=()=>previewPublicPair(pairSources.get(button.dataset.pairAnchor),button,current);
    });
    output.querySelectorAll("[data-venue-add]").forEach(button =>
      button.onclick = () => toggleCoursePlace(U(button.dataset.venueAdd)));
    if (canMap) {
      const panel = k("#venue-map-panel"), toggle = k("#venue-map-toggle");
      toggle.onclick = () => {
        if (panel.hidden) {
          selectedMap = panel;
          return showVenueMap(matches,undefined,publicAllowed);
        }
        n.venueMapOpen = false;
        panel.hidden = true;
        const map=k("#venue-map-view");
        map?.stopVenueMap?.();
        if(map){map.venueMapRevision=(map.venueMapRevision||0)+1;map.removeAttribute("aria-busy");}
        toggle.textContent = "결과를 지도에서 보기";
        toggle.setAttribute("aria-expanded", "false");
        for (const row of output.querySelectorAll("[data-venue-locate]")) row.setAttribute("aria-pressed","false");
        afterMap?.();
      };
      output.querySelectorAll("[data-venue-locate]").forEach(button =>
        button.onclick = () => {
          selectedMap = panel;
          showVenueMap(matches, button.dataset.venueLocate,publicAllowed);
        });
      if (n.venueMapOpen) showVenueMap(matches,undefined,publicAllowed);
    }
    output.querySelectorAll('[data-venue-save]').forEach(button => button.onclick = async () => {
      button.disabled = true;
      try { await uo(button.dataset.venueSave); if (button.isConnected) button.textContent = personalSaved(button.dataset.venueSave) ? '저장됨' : '저장'; }
      finally { button.disabled = false; }
    });
    if (unified) {
      output.querySelectorAll("[data-kakao-save]").forEach(button=>button.onclick=()=>{
        const place=remote.find(p=>p.id===button.dataset.kakaoSave);
        if(!current()||!place)return;
        const saved=saveKakaoLink(place);
        button.textContent=saved?"지도 링크 저장됨":"저장 실패 · 다시 시도";
        button.disabled=Boolean(saved);
      });
      const more=output.querySelector("[data-provider-more]");
      if(loadMore&&more) more.onclick=()=>{
        if(!current()||more.disabled)return;
        more.disabled=true;more.textContent="찾는 중…";aa(query,loadMore);
      };
    }
    if (provider) {
      bindProvider(output,params,remote,next,matches.length,current,p=>aa(query,p));
      const moreRows = output.querySelector(".provider-results details");
      if (page > 1 && moreRows) moreRows.open = true;
    }
    if (k('#venue-reset')) k('#venue-reset').onclick = () => {
      const field = k("#place-search");
      if (!district && !group && !center) return field.focus();
      updateVenueScope(null);
      k("#search-district").value = k("#search-category").value = "";
      k("#search-sort").value = "relevance";
      aa(field.value);
    };
    if (k('#venue-retry')) k('#venue-retry').onclick = () => aa(query);
    renderCourseBasket();
    if (login && page > 1) focusSearchLogin(output);
    const more = k('#venue-more'); if (more) more.hidden = Boolean(next || loadMore) || !response?.nextPage;
    const suggestions = k('#venue-suggestions');
    if (suggestions) suggestions.innerHTML = [...new Set([...readSearchList(searchHistoryKey).filter(v => typeof v === 'string'), ...matches.map(he)])].slice(0,12).map(v => '<option value="' + O(v) + '"></option>').join('');
  }
  const own = mode === 'saved' ? Le([...accountPlaces(), ...savedPlaces()]) : [...pe, ...f.pins, ...f.directory, ...$()];
  render(own, active && mode !== 'saved' ? 'loading' : '');
  if (mode === 'saved') return;
  const localPromise = ke().catch(() => []);
  const remotePromise = active && navigator.onLine ? (async () => {
    const result = await coupleRequest({action:'venueSearch',query,district,group,sort,page,...(center || {})}).catch(() => null);
    // Keep the existing beta server useful until the new server is approved for deployment.
    if (current() && result?.detail === 'invalid_action' && query.trim() && coupleState?.signed)
      return coupleRequest({action:'searchCatalog',query,scope:'date'}).catch(() => null);
    return result;
  })() : Promise.resolve(null);
  const indexed = await localPromise;
  indexedPublic=indexed;
  if (!current()) return;
  if (!active) return;
  render([...own,...indexed], 'loading');
  const response = await remotePromise;
  if (!current()) return;
  if (Array.isArray(response?.candidates)) {
    venueRows = Le([...venueRows,...venueRadiusResults(response.candidates,center,"relevance",false)]);
    const kakao = kakaoRows(response.kakao,center,sort);
    venueRemote = page === 1 ? kakao : [...venueRemote,...kakao].filter((p,i,a) => a.findIndex(v => v.id === p.id) === i);
    venuePage = page;
  }
  render([...own,...indexed], active && !Array.isArray(response?.candidates) ? 'offline' : '', venueRemote, response);
}
// Provider records live only in the search UI. Never pass these rows to the
// public catalog, itinerary, photo lookup or draft storage.
function kakaoRows(rows, center, sort) {
  const unique = new Map();
  for (const p of venueRadiusResults(Array.isArray(rows) ? rows : [], center, sort, false)) {
    if (/^kakao-\d{1,20}$/.test(p?.id) && typeof p.name === "string") unique.set(p.id, p);
  }
  return [...unique.values()];
}
function kakaoPage(response, page = 1) {
  const next = response?.kakaoNextPage === undefined ? response?.nextPage : response.kakaoNextPage;
  return response?.kakao_status === "ok" && next === page + 1 && next <= 3 ? next : null;
}
function providerSection(params, rows, status, next, localCount, compact=false) {
  const query = params.query || "";
  const messages = {
    not_configured:"카카오맵 검색이 설정되지 않았어요.",
    quota_reached:"오늘 카카오맵 검색 한도에 도달했어요.",
    rate_limited:"카카오맵 요청이 많아 잠시 검색을 멈췄어요.",
    unavailable:"카카오맵 검색에 연결하지 못했어요.",
  };
  const unavailable = status && status !== "ok";
  if (!status && !rows.length && !next) return "";
  const term = ye(query);
  const exact = p => Boolean(term && ye(p.name) === term);
  const sorted = [...rows].sort((a,b) => Number(exact(b))-Number(exact(a)));
  const cards = sorted.map(p => '<article class="provider-card"><strong>'+h(p.name)+'</strong>'+
    '<p>'+h([p.categoryLabel,p.address].filter(Boolean).join(" · "))+'</p>'+
    (p.phone ? '<p>'+h(p.phone)+'</p>' : "")+
    T("https://place.map.kakao.com/"+p.id.slice(6),"카카오맵에서 보기")+
    '<button type="button" class="secondary" data-kakao-save="'+O(p.id)+'">지도 링크 저장</button></article>');
  const featured = rows.length && (exact(sorted[0]) || !localCount || rows.length===1) ? cards.shift() : "";
  return '<section class="provider-results" aria-label="카카오맵 검색 결과">'+
    '<p class="provider-count" role="status">카카오맵 '+(unavailable && !rows.length ? "확인 불가" : rows.length+"곳")+
    (compact && rows.length ? ' · 핀 없이 링크만 저장 · 일정 추가 불가' : ' · 일정에 담을 수 있는 장소 '+localCount+'곳')+'</p>'+
    (unavailable ? '<p role="status">'+h(messages[status] || messages.unavailable)+'</p>' : "")+
    (rows.length && !compact ? '<p>카카오맵 제공 · 지도 링크만 저장할 수 있어요. 일정에는 아래 공개 장소를 선택해 주세요.</p>' : "")+
    featured+
    (cards.length ? '<details class="personal-options"><summary>카카오맵 결과 '+cards.length+'곳 더 보기</summary>'+cards.join("")+'</details>' : "")+
    (next ? '<button type="button" class="secondary wide" data-provider-more>카카오에서 더 찾기</button>' : "")+
    (query && (unavailable || !rows.length) ? T("https://map.kakao.com/link/search/"+encodeURIComponent(query),"카카오맵에서 직접 검색") : "")+
    "</section>";
}
function bindProvider(root, params, rows, next, localCount, current, onPage, onUpdate) {
  const panel = onUpdate ? root : root.querySelector(".provider-results");
  if (!panel) return;
  panel.querySelectorAll("[data-kakao-save]").forEach(button => button.onclick = () => {
    const place = rows.find(p => p.id === button.dataset.kakaoSave);
    if (!current() || !place) return;
    const saved = saveKakaoLink(place);
    button.textContent = saved ? "지도 링크 저장됨" : "저장 실패 · 다시 시도";
    button.disabled = Boolean(saved);
  });
  const more = panel.querySelector("[data-provider-more]");
  if (!more || !next) return;
  more.onclick = async () => {
    if (more.disabled || !current()) return;
    more.disabled = true;
    more.textContent = "찾는 중…";
    if (onPage) return onPage(next);
    const response = await coupleRequest({...params, page:next}).catch(()=>null);
    if (!current() || !panel.isConnected) return;
    const center = Number.isFinite(params.lat) ? params : null;
    const merged = kakaoRows([...rows,...(Array.isArray(response?.kakao) ? response.kakao : [])],center,params.sort);
    const status = response?.kakao_status || "unavailable";
    // A transient connection failure may retry the same page explicitly; quota and
    // rate limits still stop pagination. Keep the already displayed results.
    const following = onUpdate && status === "unavailable" ? next : kakaoPage(response,next);
    if (onUpdate) return needsLogin(response) ? onUpdate(merged,undefined,null,true) : onUpdate(merged,status,following);
    panel.outerHTML = providerSection(params,merged,status,following,localCount,Boolean(onUpdate));
    bindProvider(root,params,merged,following,localCount,current,undefined,onUpdate);
    const list = root.querySelector(".provider-results details");
    if (list) list.open = true;
    const added = merged.find(p=>!rows.some(old=>old.id===p.id));
    if (added) root.querySelector('[data-kakao-save="'+added.id+'"]')?.closest("article")?.scrollIntoView({block:"nearest"});
  };
}
function saveKakaoLink(place) {
  if (!/^kakao-\d{1,20}$/.test(place?.id || '')) return;
  // Only ID and canonical URL persist. API-supplied names/coordinates are never copied.
  const links = readSearchList(kakaoLinksKey).filter(p => /^kakao-\d{1,20}$/.test(p?.id || '') && p.id !== place.id);
  try {
    localStorage.setItem(kakaoLinksKey, JSON.stringify([{id: place.id, url:'https://place.map.kakao.com/' + place.id.slice(6)},...links].slice(0,100)));
    return true;
  } catch { N('저장 공간을 확인해 주세요.'); }
}
function showKakaoLinks() {
  const links = readSearchList(kakaoLinksKey).filter(p => /^kakao-\d{1,20}$/.test(p?.id || ''));
  E('저장한 지도 링크', '<p class="meta">매장 정보는 링크를 열어 확인할 수 있어요.</p>' +
    (links.length ? links.map((p,i) => '<div class="venue-result">' + T('https://place.map.kakao.com/' + p.id.slice(6), '카카오맵 장소 ' + (i+1)) +
      '<button type="button" class="textlink" data-link-remove="' + i + '">삭제</button></div>').join('') : '<p class="personal-empty">아직 저장한 지도 링크가 없어요.</p>') +
    '<button id="venue-links-back" class="secondary wide" type="button">장소 검색으로</button>', 'kakaoLinks');
  k('#venue-links-back').onclick = () => gt();
  F.querySelectorAll('[data-link-remove]').forEach(button => button.onclick = () => {
    try { localStorage.setItem(kakaoLinksKey, JSON.stringify(links.filter((_,i) => i !== Number(button.dataset.linkRemove)))); showKakaoLinks(); }
    catch { N('링크를 삭제하지 못했어요.'); }
  });
}
