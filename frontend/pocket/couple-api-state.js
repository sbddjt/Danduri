let coupleState = null;
let coupleBusy = false;
let coupleRefreshPending;
let coupleError = false;
let coupleLastRefresh = 0;
let coupleLastSuccessfulRefresh = 0;
let coupleId = 0;
let coupleMonth = "";
let coupleDay = "";
let sharedPosts = null;
let sharedPostsSpace = "";
let sharedPostsError = false;
let sharedPostsRequest = 0;
const couplePending = new Map();
const placesBeingSaved = new Set();
window.danduriCoupleResult = (id, raw) => {
  try {
    couplePending.get(id)?.(JSON.parse(raw));
  } catch {
    couplePending.get(id)?.({ error: "공동 공간에 연결할 수 없어요." });
  }
};
function coupleRequest(payload) {
  if (!navigator.onLine) {
    return Promise.resolve({ error: "오프라인이에요. 연결한 뒤 다시 시도해 주세요." });
  }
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
    const timer = setTimeout(() => finish({ error: "연결이 지연되고 있어요." }), 90_000);
    couplePending.set(id, finish);
    try {
      window.DanduriNative.coupleRequest(id, payload ? JSON.stringify(payload) : null);
    } catch {
      finish({ error: "공동 공간에 연결할 수 없어요." });
    }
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
  const awaitingPartner = F.open && n.dialogKey === "couplePartner" && Boolean(k("#couple-invite"));
  const state = await Promise.resolve()
    .then(() => coupleRequest())
    .catch(() => null);
  coupleBusy = false;
  coupleLastRefresh = Date.now();
  coupleError = !state || typeof state.signed !== "boolean";
  if (!coupleError) {
    coupleLastSuccessfulRefresh = state.signed ? coupleLastRefresh : 0;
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
      previous.space.id !== state.space?.id &&
      F.open &&
      [
        "sharedSpace",
        "sharedShelf",
        "sharedPosts",
        "sharedPost",
        "sharedCalendar",
        "sharedMemories",
        "savedMap",
        "couplePlace",
        "couplePlan",
        "dateDay",
        "memory",
        "profilePhoto",
        "pickPlan",
        "recommendSavedPlace",
        "proposalHistory",
        "proposalDetail",
        "pushPreferences",
        "profileSettings",
      ].includes(n.dialogKey)
    )
      Se();
    coupleState = state;
    refreshPushStatus();
    for (const place of accountPlaces()) if (!U(place.id)) ta(place);
  }
  if (n.tab === "saved") $s();
  if (!coupleError && F.open && n.dialogKey === "sharedCalendar") openSharedCalendar();
  syncDateDay();
  if (n.tab === "plans") Qs();
  if (n.tab === "us") Js();
  if (n.tab === "home") us();
  updateNotifications();
  if (pushStartupReady && pendingPushProposal) openPushTarget().catch(() => {});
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
  else if (n.tab === "home" && placeProposalsAvailable() && !document.hidden && navigator.onLine) refreshCouple();
  else if (Array.isArray(coupleState?.feedbackInbox) && !document.hidden && navigator.onLine) refreshVisibleCouple();
}, 30_000);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) refreshVisibleCouple();
});
function coupleGate(label) {
  if (coupleState?.space?.people?.length === 2) return "";
  if (coupleError)
    return (
      '<p role="status" class="personal-empty">공동 정보를 불러오지 못했어요.</p>' +
      u("coupleRefresh", "다시 시도", "textlink")
    );
  if (!coupleState) {
    if (!coupleBusy) refreshCouple();
    return (
      '<p role="status" class="personal-empty">' +
      h(label) +
      "을 불러오는 중이에요. 처음에는 조금 걸릴 수 있어요.</p>"
    );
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
