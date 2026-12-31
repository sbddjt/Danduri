var se = "https://ohu-collect-seoul.pithyemu2.chatgpt.site",
  k = (e) => document.querySelector(e),
  Ue = k("#page"),
  F = k("#sheet"),
  we = k("#sheet-body"),
  pe = Ea,
  f = _t(),
  Hs = [
    ["home", "홈", "home"],
    ["discover", "둘러보기", "search"],
    ["assistant", "AI", "danduriAI"],
    ["plans", "데이트", "calendar"],
    ["memories", "추억", "image"],
  ],
  Ze = ["home", "discover", "assistant", "explore", "events", "movies", "map", "us", "saved", "plans", "diary", "memories"],
  ss,
  os,
  ns = window.DanduriWeb
    ? se
    : (location.protocol === "https:" &&
          !window.DanduriNative &&
          !((os = (ss = window.webkit) == null ? void 0 : ss.messageHandlers) != null && os.danduri)) ||
        location.hostname === "127.0.0.1" ||
        location.hostname === "localhost"
      ? location.origin
      : se,
  n = {
    tab: "home",
    area: "seongsu",
    filter: "all",
    selected: "",
    pose: null,
    map: null,
    importing: null,
    pin: null,
    shared: null,
    pick: null,
    dialogKey: "",
  },
  Qt = new Map(),
  Ve = () => [...new Map([...pe, ...f.pins, ...f.directory, ...Qt.values()].map((e) => [e.id, e])).values()],
  U = (e) =>
    pe.find((t) => t.id === e) ||
    f.pins.find((t) => t.id === e) ||
    f.directory.find((t) => t.id === e) ||
    Qt.get(e) ||
    ga(e),
  _ = (e) => {
    var t;
    return ((t = G[e]) == null ? void 0 : t.name) || "\uC11C\uC6B8";
  };
function vt(e) {
  e && (be(e.id) || isPublicPlace(e.id)) && !f.directory.some((t) => t.id === e.id) && f.directory.push(e);
}
function Xt(e, t = "") {
  var l;
  let a = U(t) || f.saved.map(U).find((c) => (c == null ? void 0 : c.area) === e),
    s = (l = G[e]) == null ? void 0 : l.center,
    o = a || (s ? { lng: s[0], lat: s[1] } : null),
    i = $().filter((c) => Dt(c, e) && (!o || Q(c, o) < 3800)),
    r = o ? i.sort((c, p) => Q(o, c) - Q(o, p)).slice(0, 55) : i.slice(0, 55);
  return [...new Map([...r, ...Ve()].map((c) => [c.id, c])).values()];
}
var ht = new Map();
function Ya(e) {
  if (!ht.has(e)) {
    let t = new Promise((a, s) => {
      let o = document.createElement("script");
      ((o.src = e),
        (o.onload = a),
        (o.onerror = () => {
          (ht.delete(e),
            o.remove(),
            s(
              Error(
                "\uC9C0\uB3C4 \uD30C\uC77C\uC744 \uC5F4 \uC218 \uC5C6\uC5B4\uC694. \uC5F0\uACB0 \uD6C4 \uC9C0\uB3C4\uB97C \uB2E4\uC2DC \uC5F4\uC5B4 \uC8FC\uC138\uC694.",
              ),
            ));
        }),
        document.head.append(o));
    });
    ht.set(e, t);
  }
  return ht.get(e);
}
async function ls(e) {
  var t, a;
  (((t = window.DanduriMaps) != null && t.seongsu) || (await Ya("./maps.js")),
    e && !((a = window.DanduriMaps) != null && a.seoul) && (await Ya("./search/seoul-map.js")));
}
var zt = 0,
  De = () => {
    var e;
    return (
      ((e = crypto.randomUUID) == null ? void 0 : e.call(crypto)) ||
      Date.now().toString(36) + Math.random().toString(36).slice(2)
    );
  },
  fe = () => {
    let e = new Date();
    return [
      e.getFullYear(),
      String(e.getMonth() + 1).padStart(2, "0"),
      String(e.getDate()).padStart(2, "0"),
    ].join("-");
  },
  u = (e, t, a = "secondary", s = "", o = "") =>
    '<button type="button" class="' +
    a +
    '" data-act="' +
    e +
    '" data-id="' +
    O(o) +
    '">' +
    (s ? S(s, 17) : "") +
    h(t) +
    "</button>",
  kt = (e, t, a, s = "", o = !1) =>
    '<button type="button" class="iconbtn ' +
    (o ? "marked" : "") +
    '" data-act="' +
    e +
    '" data-id="' +
    O(s) +
    '" aria-label="' +
    O(t) +
    '" ' +
    (e === "save" ? 'aria-pressed="' + o + '"' : "") +
    ">" +
    S(a, 18) +
    "</button>",
  $e = (e, t = "", a = "") =>
    '<div class="heading"><div>' +
    (a ? '<p class="eyebrow">' + h(a) + "</p>" : "") +
    "<h1>" +
    h(e) +
    "</h1></div>" +
    t +
    "</div>",
  ue = (e, t = "") => '<div class="section-head"><h2>' + h(e) + "</h2><small>" + h(t) + "</small></div>",
  zs = (e) => (n.area === e ? " active" : ""),
  Y = (e, t) => e.find((a) => a.id === t),
  N = (e) => {
    let t = k("#toast");
    ((t.textContent = e),
      t.classList.add("show"),
      clearTimeout(N.timer),
      (N.timer = setTimeout(() => t.classList.remove("show"), 2700)));
  },
  z = (e) => {
    let t = k("#error");
    t ? (t.textContent = e) : N(e);
  },
  Me = '<p id="error" class="status-error" role="alert"></p>',
  Oe = () => {
    try {
      return (lt(f), !0);
    } catch (e) {
      return (
        Object.assign(f, _t()),
        z(
          (e == null ? void 0 : e.name) === "QuotaExceededError"
            ? "\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC774 \uBD80\uC871\uD574\uC694."
            : e.message ||
                "\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
        ),
        !1
      );
    }
  };
function E(e, t, a = "", calendarOrigin = null) {
  n.closeDiscoverCourseMap?.();
  stopGalleryThumbnails(false);
  cancelDateStopDrag();
  if (n.dialogKey === "search" || a === "search") cancelVenueSearchTimer();
  captureDateDraft();
  if (n.dateDetailsBack) finishDateHistory("details");
  n.dateDetailsBack = null;
  if (F.dataset) delete F.dataset.dateDetails;
  const dateEditor = a === "couplePlan";
  ((n.dialogKey = a),
    (n.dateCalendarReturn = calendarOrigin),
    (we.innerHTML =
      '<div class="sheet-head' + (calendarOrigin ? ' has-calendar-return' : '') + (dateEditor ? ' date-editor-nav' : '') + '">' +
      (calendarOrigin ? kt("dateCalendarBack", "우리 캘린더로", "back") : dateEditor ? kt("close", "닫기", "back") : "") +
      '<h2 id="sheet-title">' +
      h(e) +
      "</h2>" +
      (dateEditor && !calendarOrigin ? kt("sharedPlans", "우리 캘린더로", "calendar") :
        kt("close", "\uB2EB\uAE30", "x")) +
      '</div><div class="sheet-content">' +
      t +
      "</div>"),
    F.setAttribute("aria-labelledby", "sheet-title"),
    (F.dataset.view = a),
    placeSheetFooter(a),
    F.open || F.showModal(),
    (F.scrollTop = 0),
    (we.scrollTop = 0),
    (document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement) &&
      document.activeElement.blur());
}
var Se = (skipDraftCapture = false) => {
  n.closeDiscoverCourseMap?.();
    cancelDateStopDrag();
    if (n.dialogKey === "search") cancelVenueSearchTimer();
    if(skipDraftCapture!==true)captureDateDraft();
    if (n.dateDetailsBack) finishDateHistory("details");
    n.dateDetailsBack = null;
    if (F.dataset) delete F.dataset.dateDetails;
    F.open && F.close();
    n.dateCalendarReturn = null;
  },
  He = [];
function H(e, t = !0, refresh = true) {
  const assistantOrigin=e!==n.tab&&e==="assistant"?n.tab:null;
  // Final editor capture must happen before taking the context stamp. If
  // local storage fails, keep the editor open and do not switch tabs.
  const enteringFromEditor=Boolean(assistantOrigin&&F.open&&n.dialogKey==="couplePlan");
  if(enteringFromEditor&&captureDateDraft()===false)return false;
  if(assistantOrigin){Se(enteringFromEditor);captureDiscoverAssistantContext(assistantOrigin);}
  else if(e!==n.tab&&n.tab==="assistant")discoverAssistantContext=null;
  if(e!==n.tab){n.stopDiscoverView?.();n.cancelDiscoverProvider?.();n.stopDiscoverMotion?.();}
  if (e !== n.tab) k("#toast").classList.remove("show");
  var a, s;
  if (
    (window.DanduriNative && t && e !== n.tab && (He.push(n.tab), He.length > 24 && He.shift()),
    t && Ze.includes(e) && location.hash !== "#" + e)
  ) {
    let o =
      window.DanduriNative ||
      ((s = (a = window.webkit) == null ? void 0 : a.messageHandlers) != null && s.danduri)
        ? "replaceState"
        : "pushState";
    try {
      history[o](null, "", location.pathname + "#" + e);
    } catch (i) {}
  }
  (assistantOrigin||Se(),
    (n.tab = e),
    (n.pin = null),
    q(),
    window.scrollTo({ top: 0, behavior: "instant" }),
    refresh && coupleState?.signed && ["saved", "plans", "us"].includes(e) && refreshCouple());
}
function Ee(e) {
  Object.hasOwn(G, e) &&
    ((n.area = e), (n.mapped = null), (n.pose = null), (n.selected = ""), (n.filter = "all"));
}
function Jt(e) {
  ((n.selected = e.id), e.area !== n.area && Ee(e.area), (n.selected = e.id));
}
function cs(e) {
  return e.event && e.event.start <= fe() && fe() <= e.event.end ? e.event : null;
}
var ds = (e, t) => st(e, t, fe());
function Ws(e) {
  return placeThumbnail(e, "tile "+(Object.hasOwn(le,e.group) ? e.group : "other"));
}
function wt(e) {
  let t = f.saved.includes(e.id),
    a = cs(e);
  return (
    '<article class="place-row">' +
    Ws(e) +
    '<button class="row-main" data-act="detail" data-id="' +
    O(e.id) +
    '"><strong>' +
    h(he(e)) +
    '</strong><span class="meta">' +
    h(
      (a
        ? a.kind === "exhibition"
          ? "\uC804\uC2DC \uC911"
          : "\uD31D\uC5C5 \uC9C4\uD589 \uC911"
        : e.categoryLabel || le[e.group]) +
        " \xB7 " +
        (e.address || "\uC9C1\uC811 \uCC0D\uC740 \uD540"),
    ) +
    "</span></button>" +
    kt("save", t ? "\uC800\uC7A5 \uD574\uC81C" : "\uC7A5\uC18C \uC800\uC7A5", "bookmark", e.id, t) +
    "</article>"
  );
}
var Ys = () =>
  '<div class="map-head-actions"><button class="area search-trigger" data-act="search" aria-label="\uC7A5\uC18C \uAC80\uC0C9">' +
  S("search", 16) +
  '</button><button class="area" data-act="areas">' +
  S("pin", 14) +
  h(_(n.area)) +
  S("down", 13) +
  "</button></div>";
const analysisBridge = () => window.DanduriNative || window.DanduriWeb;
