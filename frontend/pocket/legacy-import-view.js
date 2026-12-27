function ps(e) {
  return u(
    "legacy",
    e === "diary"
      ? "\uAE30\uC874 \uCF54\uC2A4 \uB2E4\uC774\uC5B4\uB9AC \uC5F4\uAE30"
      : "\uAE30\uC874 \uCF54\uC2A4 \uC77C\uC815 \uC5F4\uAE30",
    "action-link",
    "book",
    e,
  );
}
function Xs() {
  ((Ue.innerHTML =
    $e("이 기기 일기", u("write", "\uC77C\uAE30 \uC4F0\uAE30", "area", "pen")) +
    '<section class="section">' +
    ue("\uC774 \uAE30\uAE30\uC758 \uC77C\uAE30", f.diaries.length + "\uD3B8") +
    (f.diaries.length
      ? [...f.diaries]
          .sort((e, t) => t.date.localeCompare(e.date))
          .map(
            (e) =>
              '<article class="panel"><button class="record-preview" data-act="entry" data-id="' +
              O(e.id) +
              '">' +
              (e.photo
                ? '<img class="tiny-cover photo-load" data-key="' +
                  O(e.photo) +
                  '" alt="\uC77C\uAE30 \uC0AC\uC9C4">'
                : '<span class="tile">' + S("book", 24) + "</span>") +
              '<div><span class="kicker">' +
              h(e.date + (e.mood ? " \xB7 " + e.mood : "")) +
              "</span><strong>" +
              h(e.title) +
              '</strong><small class="meta">' +
              h((e.note || "").slice(0, 42)) +
              "</small></div>" +
              S("chevron", 16) +
              "</button></article>",
          )
          .join("")
      : sa(
          "book",
          "\uC624\uB298\uC744 \uD55C \uC7A5 \uB0A8\uACA8\uC694",
          "\uB2E4\uB140\uC628 \uCF54\uC2A4\uC5D0 \uC0AC\uC9C4 \uD55C \uC7A5, \uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uB9D0 \uD55C \uC904\uC774\uBA74 \uCDA9\uBD84\uD574\uC694.",
          "write",
          "\uCCAB \uC77C\uAE30 \uC4F0\uAE30",
        )) +
    ps("diary") +
    "</section>"),
    oa(Ue));
}
var We = [];
function eo() {
  for (let e of We) URL.revokeObjectURL(e);
  We = [];
}
async function oa(e) {
  for (let t of e.querySelectorAll(".photo-load"))
    try {
      let a = await ve("get", t.dataset.key);
      if (a && t.isConnected) {
        let s = URL.createObjectURL(a);
        (We.push(s), (t.src = s));
      }
    } catch (a) {}
}
function q() {
  homePhotoObserver?.disconnect();
  n.map?.destroy();
  n.map = null;
  eo();
  const tabs = k("#tabs");
  if (!tabs.firstElementChild) {
    tabs.innerHTML = Hs.map(
      ([tab, label, icon]) =>
        '<button type="button" class="tab" data-act="' + (tab === "us" ? "ourHome" : tab) +
        '"><i>' + S(icon, 20) + "</i>" + label + "</button>",
    ).join("");
  }
  const selected = { map: "home", us: "ourHome", diary: "ourHome" }[n.tab] || n.tab;
  for (const button of tabs.children) {
    const active = button.dataset.act === selected;
    button.classList.toggle("on", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  }
  const render = { home: us, events: eventsPage, map: Zs, us: Js, saved: $s, plans: Qs, diary: Xs }[n.tab];
  render();
}
var Fe = "danduri-import-draft-v1";
function Xe(e) {
  try {
    if (e === void 0) return JSON.parse(localStorage.getItem(Fe) || sessionStorage.getItem(Fe) || "null");
    (e ? localStorage.setItem(Fe, JSON.stringify(e)) : localStorage.removeItem(Fe),
      sessionStorage.removeItem(Fe));
  } catch (t) {}
}
var hs = "danduri-earlier-imports-v1";
function ra() {
  try {
    const entries = JSON.parse(localStorage.getItem(hs) || "[]");
    return Array.isArray(entries) ? entries.filter((entry) => entry && typeof entry.raw === "string") : [];
  } catch (e) {
    return [];
  }
}
function importHistoryRows(entries) {
  return entries.map((entry, index) => {
    const label = (entry.note || entry.url || entry.raw).slice(0, 46);
    return '<li>' + u("previousImport", label, "textlink", "link", String(index)) +
      '<button type="button" class="textlink" data-act="forgetImport" data-id="' + index +
      '" aria-label="' + O(label + " 이전 입력 지우기") + '">지우기</button></li>';
  }).join("");
}
function forgetImport(index) {
  const entries = ra();
  if (!Number.isInteger(index) || index < 0 || index >= entries.length) return;
  entries.splice(index, 1);
  try {
    localStorage.setItem(hs, JSON.stringify(entries));
  } catch {
    N("이전 입력을 지우지 못했어요. 다시 시도해 주세요.");
    return;
  }
  const list = k("#import-history-list");
  list.innerHTML = importHistoryRows(entries);
  if (!entries.length) list.closest("details").hidden = true;
  const next = list.querySelectorAll('[data-act="forgetImport"]');
  (next[index] || next[index - 1] || k("#import-save-options summary"))?.focus();
  N("이전 입력을 지웠어요.");
}
function to(e) {
  let t = Xe(),
    a = (o, i) => (o.url || o.raw) === (i.url || i.raw),
    s = ra().filter((o) => !a(o, e) && (!t || !a(o, t)));
  t != null && t.raw && !a(t, e) && s.unshift(t);
  try {
    localStorage.setItem(hs, JSON.stringify(s.slice(0, 8)));
  } catch (o) {
    N("\uAE30\uAE30 \uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
  }
}
function me(e = "", t = null) {
  importRequestId++;
  !e && !t && (t = Xe());
  let a = String(e).slice(0, 4200),
    s = (t == null ? void 0 : t.url) || ce(a),
    o =
      (t == null ? void 0 : t.note) ||
      a
        .replace(/https?:\/\/\S+/gi, "")
        .trim()
        .slice(0, 500);
  ((e || t) && to({ raw: (t == null ? void 0 : t.raw) || a, url: s }),
    (n.autoPlace = ""),
    (n.importing = {
      id: (t == null ? void 0 : t.id) || "",
      url: s,
      raw: (t == null ? void 0 : t.raw) || e || s,
      note: o,
      place: (t == null ? void 0 : t.place) || "",
    }));
  const historyRows = importHistoryRows(ra());
  E(
    "인스타에서 담기",
    '<label class="field import-link-field">게시물 링크<textarea id="ig-url" rows="' + (s ? 1 : 2) +
      '" maxlength="3800" placeholder="복사한 링크를 붙여넣어 주세요">' +
      h(t?.raw || s || a) +
      "</textarea></label>" +
      (!s && window.DanduriWeb
        ? u("pasteImportLink", "복사한 링크 붙여넣기", "secondary wide", "link")
        : "") +
      '<div id="import-analysis" role="status" aria-live="polite"></div><div id="match"></div>' +
      '<details class="import-options" id="import-evidence" ' +
      (!s || o ? "open" : "") +
      "><summary>캡션·스크린샷으로 장소 찾기</summary>" +
      '<label class="field">게시물 캡션 또는 장소 이름<textarea id="ig-note" rows="2" maxlength="500" placeholder="가게 이름이나 복사한 캡션을 넣어 주세요">' +
      h(o.slice(0, 500)) +
      "</textarea></label>" +
      u("pasteCaption", "캡션 붙여넣기", "textlink", "") +
      importAnalysisControls() +
      "</details>" +
      u("importSearch", "직접 장소 검색", "secondary wide", "search") +
      Me +
      '<details class="import-options" id="import-save-options"><summary>다른 저장 방법</summary>' +
      u("keepLink", "이 기기에 링크 저장", "textlink", "link") +
      u("customPin", "지도에 직접 찍기", "textlink", "plus") +
      '<div id="ig-source"></div></details>' +
      (historyRows ? '<details class="import-options"><summary>이전 입력</summary>' +
        '<ul id="import-history-list">' + historyRows + '</ul></details>' : "") +
      '<div class="import-footer">' +
      u("confirmImport", "장소 저장", "primary wide", "pin") +
      '<div id="import-plan-action"></div></div>',
    "import",
  );
  n.importing.sharedPost = !!t?.sharedPost;
  n.importing.placeIds = Array.isArray(t?.placeIds) ? t.placeIds : [];
  qe();
  const save = F.querySelector('[data-act="confirmImport"]');
  save.onclick = async (event) => {
    const entry = Ye();
    if (instagramUrl(entry.url) && analysisBridge()?.remoteAnalysisAvailable?.()) {
      event.stopPropagation();
      save.dataset.busy = "1";
      save.disabled = true;
      const snapshot = { ...entry };
      const selection = [...new Set([...entry.placeIds, entry.place].filter(Boolean))];
      const placeIds = selection.filter((id) => be(id) || isPublicPlace(id));
      const extra = selection.map(U).find((place) => place && !be(place.id) && !isPublicPlace(place.id));
      if (extra && !extra.address) {
        delete save.dataset.busy;
        qe();
        N("주소가 있는 장소를 골라 주세요.");
        return;
      }
      try {
        if (
          (await saveSharedPost(snapshot, {
            placeIds,
            manual: extra && { name: he(extra), address: extra.address },
          })) &&
          n.dialogKey === "import" &&
          n.importing === entry &&
          entry.url === snapshot.url
        ) {
          if (selection[0]) Yt(snapshot, selection[0]);
          Xe(null);
          openSharedPost(instagramUrl(snapshot.url));
        }
      } finally {
        delete save.dataset.busy;
        if (save.isConnected) qe();
      }
      return;
    }
    if (coupleState?.space?.people?.length !== 2) return;
    event.stopPropagation();
    if (!entry.url || !entry.place) return;
    const snapshot = { ...entry };
    save.dataset.busy = "1";
    save.disabled = true;
    try {
      if (await saveSharedPlace(snapshot.place, snapshot.url)) {
        if (
          n.importing !== entry ||
          n.dialogKey !== "import" ||
          entry.place !== snapshot.place ||
          entry.url !== snapshot.url
        )
          return;
        if (Yt(snapshot, snapshot.place)) {
          Se();
          H("saved");
        }
      }
    } finally {
      delete save.dataset.busy;
      if (save.isConnected) qe();
    }
  };
  $().length ||
    ke()
      .then(() => {
        if (F.open && n.dialogKey === "import") qe();
      })
      .catch(() => {});
  if (analysisBridge()?.analysisAvailable?.() && Ma(s).startsWith("https://www.instagram.com/")) {
    const draft = n.importing;
    const request = importRequestId;
    ke()
      .catch(() => null)
      .then(() => {
        if (
          F.open &&
          n.dialogKey === "import" &&
          n.importing === draft &&
          !draft.place &&
          request === importRequestId
        ) {
          requestImportAnalysis("", Boolean(e && o), !o);
        }
      });
  }
}
