let coupleState = null;
let coupleBusy = false;
let coupleRefreshPending;
let coupleError = false;
let coupleLastRefresh = 0;
let coupleId = 0;
let coupleMonth = "";
let sharedPosts = null;
let sharedPostsSpace = "";
let sharedPostsError = false;
let sharedPostsRequest = 0;
const couplePending = new Map();
const placesBeingSaved = new Set();
// Only identical, still-pending venue reads share transport. Never retain a
// completed Kakao response, or reuse a pending request across account scopes.
const venueRequests = new Map();
let venueScope = null, venueEpoch = 0;
function invalidateVenueSearch() {
  if(typeof clearDiscoverPreferenceAccess==="function")clearDiscoverPreferenceAccess();
  if (typeof clearDiscoverSession === "function") clearDiscoverSession();
  if (typeof n !== "undefined") {n.closeDateAssistant?.();n.closeDiscoverCourseMap?.();n.cancelDiscoverProvider?.();}
  venueRequests.clear();
  venueEpoch++;
  // The same verified account/session transition invalidates private photo reads.
  if (typeof clearPrivateThumbnailSession === "function") clearPrivateThumbnailSession();
}
function venueSearchContext() {
  const scope = JSON.stringify([coupleState?.signed ?? null, coupleState?.space?.id ?? null,
    coupleState?.space?.seat ?? null]);
  if (scope !== venueScope) {
    venueScope = scope;
    invalidateVenueSearch();
  }
  return venueEpoch;
}
function venueRequestKey(payload) {
  // Unknown/future parameters and malformed requests keep their normal
  // validation path rather than sharing an ambiguously equivalent read.
  const fields = ["action","query","district","group","sort","page","lat","lng"];
  if (Object.keys(payload).some(key => !fields.includes(key))) return null;
  const {query="",district="",group="",sort="relevance",page=1,lat=null,lng=null}=payload;
  if (![query,district,group,sort].every(value=>typeof value==="string") ||
      !Number.isInteger(page) || !((lat===null && lng===null) ||
      (Number.isFinite(lat) && Number.isFinite(lng)))) return null;
  return JSON.stringify([query.trim().replace(/\s+/g," "),district,group,sort,page,lat,lng]);
}
window.danduriCoupleResult = (id, raw) => {
  try {
    couplePending.get(id)?.(JSON.parse(raw));
  } catch {
    couplePending.get(id)?.({ error: "공동 공간에 연결할 수 없어요." });
  }
};
function coupleRequest(payload) {
  if (["logout","passwordLogin","join","leave","deleteAccount","socialUnlink"].includes(payload?.action)) {
    invalidateVenueSearch();
    if(typeof beginDiscoverPreferenceAuth==="function"){
      beginDiscoverPreferenceAuth();
      return Promise.resolve().then(()=>sendCoupleRequest(payload)).finally(endDiscoverPreferenceAuth);
    }
  }
  if (payload?.action !== "venueSearch") return sendCoupleRequest(payload);
  const epoch=venueSearchContext(), key=venueRequestKey(payload);
  if (key===null) return sendCoupleRequest(payload);
  const existing=venueRequests.get(key);
  if (existing) return existing;
  const pending=Promise.resolve().then(()=> {
    if (epoch!==venueSearchContext()) return null;
    return sendCoupleRequest(payload);
  }).then(result=>epoch===venueSearchContext() ? result : null).finally(()=>{
    if (venueRequests.get(key)===pending) venueRequests.delete(key);
  });
  venueRequests.set(key,pending);
  return pending;
}
// Both bridges drop the HTTP status, so the 401 body is the only signal. Anything
// else (503, timeout, quota) stays an ordinary connection or provider failure.
function needsLogin(reply) {
  return !Array.isArray(reply?.candidates) && (reply?.detail === "unauthorized" || reply?.error === "unauthorized");
}
function searchLoginNotice(hasPlaces, pending = false) {
  return '<div class="search-login"><p class="meta" role="status">로그인이 필요해요.' +
    (hasPlaces ? " 지금 보이는 장소는 그대로 볼 수 있어요." : pending ? "" : " 기기에 있는 장소에서는 찾지 못했어요.") +
    "</p>" + u("searchLogin", "로그인", "secondary wide", "lock") + "</div>";
}
// A paging button replaced by the notice must not drop keyboard users to the page body.
function focusSearchLogin(root) {
  if (document.activeElement === document.body)
    root.querySelector('[data-act="searchLogin"]')?.focus({ preventScroll: true });
}
function sendCoupleRequest(payload) {
  if (window.DanduriWeb) return window.DanduriWeb.coupleRequest(payload);
  if (!window.DanduriNative?.coupleRequest || !window.DanduriNative.remoteAnalysisAvailable()) {
    return Promise.resolve({ error: "공동 공간은 연결된 앱에서 사용할 수 있어요." });
  }
  return new Promise((resolve) => {
    const id = ++coupleId;
    const finish = (value) => {
      clearTimeout(timer);
      couplePending.delete(id);
      resolve(value);
    };
    const timer = setTimeout(() => finish({ error: "연결이 지연되고 있어요." }), ["venueSearch","courseOptions","searchCatalog"].includes(payload?.action) ? 7000 : 90_000);
    couplePending.set(id, finish);
    window.DanduriNative.coupleRequest(id, payload ? JSON.stringify(payload) : null);
  });
}
function refreshCouple() {
  if (coupleRefreshPending) return coupleRefreshPending;
  coupleBusy = true;
  coupleRefreshPending = refreshCoupleState().finally(() => {
    coupleBusy = false;
    coupleRefreshPending = null;
  });
  return coupleRefreshPending;
}
async function refreshAfterChange() {
  await coupleRefreshPending;
  return refreshCouple();
}
async function refreshCoupleState() {
  const previous = coupleState;
  const preferenceReadEpoch=typeof discoverPreferenceReadEpoch==="function"?discoverPreferenceReadEpoch():null;
  const awaitingPartner = F.open && n.dialogKey === "couplePartner" && Boolean(k("#couple-invite"));
  const state = await Promise.resolve()
    .then(() => coupleRequest())
    .catch(() => null);
  const preferenceFresh=typeof validDiscoverPreferenceRead==="function"&&validDiscoverPreferenceRead(preferenceReadEpoch);
  coupleBusy = false;
  coupleLastRefresh = Date.now();
  coupleError = !state || typeof state.signed !== "boolean";
  const spaceChanged = !coupleError &&
    (previous?.space?.id !== state.space?.id || previous?.space?.seat !== state.space?.seat);
  const wasPaired = Boolean(previous?.signed && previous.space?.people?.length === 2);
  const paired = !coupleError && Boolean(state.signed && state.space?.people?.length === 2);
  const pairingChanged = !coupleError && wasPaired !== paired;
  if (!coupleError) {
    if (coupleState?.signed && !state.signed) {
      sharedPosts = null;
      sharedPostsSpace = "";
      eventsData = null;
      Se();
      showWelcome(true);
      N("로그인이 만료됐어요. 다시 로그인해 주세요.");
    }
    if (
      previous?.space?.id &&
      spaceChanged &&
      F.open &&
      [
        "sharedSpace",
        "sharedShelf",
        "sharedPosts",
        "sharedPost",
        "sharedCalendar",
        "sharedMemories",
        "savedMap",
        "discoverCourseMap",
        "couplePlace",
        "couplePlan",
        "draftPending",
        "draftConflict",
        "dateDay",
        "memory",
        "memoryEdit",
        "pickPlan",
        "recommendSavedPlace",
      ].includes(n.dialogKey)
    )
      Se();
    if (previous?.signed && (!state.signed || spaceChanged)) {
      resetExplorer();
      courseBasket.clear();
      n.planFocus = "";
    }
    k("#connection-banner")?.remove();
    coupleState = state;
    // Partner removal can keep the same signed account, space and seat.
    // Revoke the old private context and any AI consent/pending requests.
    // A newly joined partner only requires a readiness redraw; preserve the
    // local conversation when its verified account and space still match.
    if (pairingChanged && wasPaired && !spaceChanged && previous?.signed === state.signed)
      invalidateVenueSearch();
    venueSearchContext();
    if(preferenceFresh&&typeof verifyDiscoverPreferenceAccess==="function")verifyDiscoverPreferenceAccess(state);
    for (const place of accountPlaces()) if (!U(place.id)) ta(place);
  }
  if(coupleError&&typeof clearDiscoverPreferenceAccess==="function")clearDiscoverPreferenceAccess();
  if (n.tab === "saved") $s();
  if (F.open && n.dialogKey === "sharedShelf") updateSharedShelf();
  if (F.open && n.dialogKey === "sharedCalendar") refreshSharedCalendar();
  syncDateDay();
  if (n.tab === "plans") Qs();
  if (n.tab === "memories") memoryPage();
  if (n.tab === "explore" && (previous?.signed !== coupleState?.signed || spaceChanged)) explorePage();
  if (previous?.signed !== coupleState?.signed || spaceChanged || pairingChanged) {
    if (n.tab==="assistant") discoveryPage();
    else if (n.tab==="discover") discoverRootPage();
  }
  if (n.tab === "us") Js();
  if (n.tab === "home") us();
  updateNotifications();
  if (
    awaitingPartner &&
    !coupleError &&
    state.space?.people?.length === 2 &&
    F.open &&
    n.dialogKey === "couplePartner" &&
    k("#couple-invite")
  ) {
    openCouplePartner();
    N("두 사람이 연결됐어요.");
  }
  if (
    n.dialogKey === "import" &&
    F.open &&
    (previous?.signed !== coupleState?.signed || previous?.space?.id !== coupleState?.space?.id)
  )
    qe();
  if (F.open && ["sharedSpace", "sharedShelf", "sharedPosts"].includes(n.dialogKey)) refreshSharedPosts();
}
function refreshVisibleCouple() {
  if (
    !document.hidden &&
    navigator.onLine &&
    (coupleState?.signed || (coupleError && (window.DanduriWeb || window.DanduriNative))) &&
    (coupleError || Date.now() - coupleLastRefresh > 2500)
  )
    refreshCouple();
}
window.danduriResume = refreshVisibleCouple;
document.addEventListener("visibilitychange", refreshVisibleCouple);
window.addEventListener("online", refreshVisibleCouple);
window.addEventListener("offline", () => {
  const status = k("#date-day-status");
  if (F.open && n.dialogKey === "dateDay" && status)
    status.textContent = "오프라인 · 마지막으로 불러온 일정이에요.";
});
setInterval(() => {
  if (F.open && n.dialogKey === "dateDay" && !document.hidden && navigator.onLine) refreshCouple();
}, 30_000);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) refreshVisibleCouple();
});
function coupleGate(label) {
  if (coupleState?.space?.people?.length === 2) return "";
  if (coupleError)
    return (
      '<p role="status" class="personal-empty">함께 저장한 내용을 확인할 수 없어요.</p>' +
      u("coupleRefresh", "다시 시도", "textlink")
    );
  if (!coupleState) {
    if (!coupleBusy) refreshCouple();
    return waitingRows(label + " 확인 중");
  }
  return coupleState.signed
    ? u("couplePartner", "연인 연결하기", "secondary wide", "heart")
    : u("openCoupleLogin", "로그인", "secondary wide", "lock");
}
function staleCoupleNotice() {
  return coupleError
    ? '<p role="status" class="personal-empty">마지막으로 불러온 정보예요.</p>' +
        u("coupleRefresh", "새로고침", "textlink")
    : "";
}
