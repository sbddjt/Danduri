function consumeIncoming(hash) {
  const pushTarget = /^#notification=((?:feedback)|[a-zA-Z0-9-]{2,80}:[a-f0-9]{64})$/.exec(hash);
  if (pushTarget) {
    history.replaceState(null, "", location.pathname + location.search);
    window.danduriNotification(pushTarget[1]);
    return true;
  }
  const codes = new URLSearchParams(hash.slice(1)).getAll("invite");
  if (codes.length === 1 && /^[a-f0-9]{48}$/i.test(codes[0])) {
    persistCoupleInvite(codes[0].toLowerCase());
    history.replaceState(null, "", location.pathname + location.search);
    refreshCouple().then(() => {
      if (coupleState?.signed) {
        showWelcome(false);
        if (!F.open) openCouplePartner(true);
      } else openIncomingInvite();
    });
    return true;
  }
  if (!hash.startsWith("#incoming=")) return false;
  history.replaceState(null, "", location.pathname);
  try {
    if (hash.length <= 50_500) window.danduriReceive(decodeURIComponent(hash.slice(10)).slice(0, 4200));
    else me();
  } catch {
    me();
  }
  return true;
}
k("#brand").addEventListener("click", (e) => {
  (e.preventDefault(), H("home"));
});
window.danduriReceive = (e) => {
  let t = String(e || "").match(
    /https:\/\/ohu-collect-seoul\.pithyemu2\.chatgpt\.site\/together\/(?:index\.html)?(#course=[^\s]+)/,
  );
  if (t) {
    et(t[1]);
    return;
  }
  if (mapShareData(e)) {
    openMapLinkImport(e);
    return;
  }
  me(e);
};
window.danduriBack = () => {
  if (F.open)
    return (
      n.dialogKey === "search" && n.searchMode === "import" && n.returnImport ? me("", n.returnImport) : Se(),
      !0
    );
  if (n.pin) return ((n.pin = null), q(), !0);
  if (He.length || n.tab !== "home") {
    let e = He.pop() || "home";
    return (H(e, !1), history.replaceState(null, "", location.pathname + "#" + e), !0);
  }
  return !1;
};
X("visit");
var de = new URL(location.href),
  as = de.hash.slice(1);
Ze.includes(as) && (n.tab = as);
q();
if (consumeIncoming(de.hash)) {
} else if (de.hash.startsWith("#viewmap="))
  Promise.resolve(de.hash.includes("osm-") ? ke() : [])
    .then(() => {
      let e = it("#course=" + de.hash.slice(9), [...pe, ...$()]);
      e && yt({ title: e.title, area: e.stops[0].area, id: "preview" }, e.stops);
    })
    .catch(() => N("\uACF5\uC720 \uC9C0\uB3C4\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694."));
else if (de.hash.startsWith("#course=")) et(de.hash);
else if (de.searchParams.has("text") || de.searchParams.has("url")) {
  let e = ["title", "text", "url"]
    .map((t) => de.searchParams.get(t) || "")
    .filter(Boolean)
    .join("\n")
    .trim();
  try {
    history.replaceState(null, "", location.pathname);
  } catch (t) {}
  window.danduriReceive(e);
}
window.addEventListener("hashchange", () => {
  if (consumeIncoming(location.hash)) return;
  if (location.hash.startsWith("#course=")) et(location.hash);
  else {
    let e = location.hash.slice(1);
    Ze.includes(e) ? H(e, !1) : e || H("home", !1);
  }
});
var rs, is;
!window.DanduriWeb &&
  !window.DanduriNative &&
  !((is = (rs = window.webkit) == null ? void 0 : rs.messageHandlers) != null && is.danduri) &&
  location.protocol === "https:" &&
  "serviceWorker" in navigator &&
  navigator.serviceWorker.register("/sw.js").catch(() => {});
we.addEventListener("change", (e) => {
  ["search-district", "search-category"].includes(e.target.id) && aa(k("#place-search").value);
});
window.danduriNavigate = async (e) => {
  if (e.startsWith("viewmap=") || e.startsWith("course="))
    if ((e.includes("osm-") && (await ke().catch(() => {})), e.startsWith("course="))) et("#" + e);
    else {
      let t = it("#course=" + e.slice(8), [...pe, ...$()]);
      t && yt({ title: t.title, area: t.stops[0].area }, t.stops);
    }
  else Ze.includes(e) && H(e);
};
function ia() {
  let e = k("#offline-banner");
  if (navigator.onLine) {
    e == null || e.remove();
    return;
  }
  (e ||
    ((e = document.createElement("div")),
    (e.id = "offline-banner"),
    (e.className = "netnote"),
    e.setAttribute("role", "status"),
    document.querySelector(".top").after(e)),
    (e.textContent =
      "\uC624\uD504\uB77C\uC778 \xB7 \uD734\uB300\uD3F0\uC5D0 \uB2F4\uC740 \uC7A5\uC18C\uC640 \uC77C\uC815\uC740 \uACC4\uC18D \uBCFC \uC218 \uC788\uC5B4\uC694."));
}
window.addEventListener("online", ia);
window.addEventListener("offline", ia);
ia();
document.documentElement.setAttribute("data-danduri-ready", "1");
initWelcome().catch(() => {
  showWelcome(false);
}).finally(() => {
  pushStartupReady = true;
  openPushTarget().catch(() => {});
});

// Safari can keep the layout viewport tall while the keyboard covers the sheet.
const sheetViewport = window.visualViewport;
if (sheetViewport) {
  const fitFocusedSheet = () => {
    const editing = F.open && F.contains(document.activeElement) &&
      document.activeElement.matches('textarea, input:not([type="button"], [type="checkbox"], [type="radio"], [type="file"])');
    const inset = editing && sheetViewport.scale === 1
      ? Math.max(0, window.innerHeight - sheetViewport.height - sheetViewport.offsetTop)
      : 0;
    if (inset > 1) {
      F.style.setProperty("--sheet-keyboard-inset", inset + "px");
      F.style.setProperty("--sheet-visible-height", Math.max(0, sheetViewport.height - 8) + "px");
    } else {
      F.style.removeProperty("--sheet-keyboard-inset");
      F.style.removeProperty("--sheet-visible-height");
    }
  };
  sheetViewport.addEventListener("resize", fitFocusedSheet);
  sheetViewport.addEventListener("scroll", fitFocusedSheet);
  F.addEventListener("focusout", () => requestAnimationFrame(fitFocusedSheet));
  F.addEventListener("close", fitFocusedSheet);
}
