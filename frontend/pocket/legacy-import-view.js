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
  if (n.tab!=="memories") stopGalleryThumbnails();
  const activeTab = ["explore", "saved", "events", "movies", "map"].includes(n.tab) ? "discover" : n.tab === "diary" ? "memories" : n.tab;
  Ue.dataset.page = n.tab;
  Ue.closest?.(".phone")?.classList.toggle("is-discover",n.tab==="assistant");
  var e;
  ((e = n.map) == null || e.destroy(),
    (n.map = null),
    eo(),
    (k("#tabs").innerHTML = Hs.map(
      ([t, a, s]) =>
        '<button type="button" class="tab ' +
        (activeTab === t ? "on" : "") +
        '" data-act="' +
        (t === "us" ? "ourHome" : t) +
        '" aria-current="' +
        (activeTab === t
          ? "page"
          : "false") +
        '"><i>' +
        (t==="assistant"?'<img class="tab-ai-heart" src="./danduri-heart-body.webp" alt="" width="30" height="30" decoding="async">':S(s,20)) +
        "</i>" +
        a +
        "</button>",
    ).join("")),
    { home: us, discover: discoverRootPage, assistant: discoveryPage, explore: explorePage, memories: memoryPage, events: eventsPage, movies: eventsPage, map: Zs, us: Js, saved: $s, plans: Qs, diary: Xs }[n.tab]());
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
    return JSON.parse(localStorage.getItem(hs) || "[]");
  } catch (e) {
    return [];
  }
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
  const historyActions = ra()
    .map((entry, index) =>
      u(
        "previousImport",
        "이전 입력 · " + (entry.note || entry.url || entry.raw).slice(0, 46),
        "textlink",
        "link",
        String(index),
      ),
    )
    .join("");
  E(
    "인스타에서 담기",
    '<div class="import-options"><p class="meta">링크를 붙여넣고 장소를 확인하면 저장할 수 있어요.</p>' +
      '<label class="field"><span class="visually-hidden">게시물 또는 지도 링크</span><textarea id="ig-url" rows="2" maxlength="3800" placeholder="복사한 링크를 붙여넣어 주세요">' +
      h(t?.raw || s || a) +
      "</textarea></label></div>" +
      (!s && window.DanduriWeb
        ? u("pasteImportLink", "복사한 링크 붙여넣기", "secondary wide", "link")
        : "") +
      '<div id="import-analysis" role="status" aria-live="polite"></div><div id="match"></div>' +
      '<details class="import-options" id="import-evidence" ' +
      (o ? "open" : "") +
      "><summary>캡션·스크린샷으로 장소 찾기</summary>" +
      '<label class="field">게시물 캡션 또는 장소 이름<textarea id="ig-note" rows="2" maxlength="500" placeholder="가게 이름이나 복사한 캡션을 넣어 주세요">' +
      h(o.slice(0, 500)) +
      "</textarea></label>" +
      u("pasteCaption", "캡션 붙여넣기", "textlink", "") +
      importAnalysisControls() +
      "</details>" +
      u("importSearch", "직접 장소 검색", "secondary wide", "search") +
      Me +
      '<div id="import-alternatives" class="import-options import-alternatives">' +
      u("keepLink", "이 기기에 링크만 저장", "secondary wide", "link") +
      u("customPin", "지도에 직접 찍기", "secondary wide", "plus") +
      '<div id="ig-source"></div></div>' +
      (historyActions ? '<details class="import-options"><summary>이전 입력</summary>' + historyActions + '</details>' : "") +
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
