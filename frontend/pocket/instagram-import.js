function placeSheetFooter(view) {
  F.querySelector(":scope > :is(.import-footer,.plan-footer,.calendar-footer,#venue-basket)")?.remove();
  const selector = {import: ".import-footer", couplePlan: ".plan-footer", sharedCalendar: ".calendar-footer", search: "#venue-basket"}[view];
  const footer = selector && we.querySelector(selector);
  if (footer) F.append(footer);
}

async function pasteImportLink() {
  const input = k("#ig-url");
  if (!input) return;
  try {
    const text = (await navigator.clipboard.readText()).slice(0, 4200);
    if (!input.isConnected) return;
    if (ce(text)) window.danduriReceive(text);
    else N("인스타 게시물이나 지도 링크를 복사해 주세요.");
  } catch {
    if (!input.isConnected) return;
    input.focus();
    N("링크 칸을 길게 눌러 붙여넣어 주세요.");
  }
}
function openIphoneHelp() {
  E(
    "iPhone에서 단둘이 사용하기",
    '<ol class="web-instructions"><li>Safari 공유 메뉴에서 홈 화면에 추가를 선택해요. 웹 앱으로 열기가 보이면 켜 주세요.</li>' +
      "<li>인스타 공유 메뉴에 단둘이가 없으면 링크를 복사하고 단둘이에서 붙여넣어요.</li>" +
      "<li>공유 메뉴에서 바로 열려면 단축어 앱에서 공유 시트 표시를 켜고 URL 또는 텍스트를 받도록 설정해요. 입력을 URL 인코딩하고 아래 주소 뒤에 붙여 URL 열기를 사용해요.</li></ol>" +
      '<label class="field">단축어에 넣을 주소<input readonly value="' +
      O(location.origin + "/together/#incoming=") +
      '"></label>',
    "iphoneHelp",
  );
}
function applyImportCaption(value, field = k("#ig-note")) {
  if (!F.open || n.dialogKey !== "import" || !field?.isConnected) return;
  const caption = String(value || "")
    .trim()
    .slice(0, 500);
  if (!caption) {
    field.focus();
    N("복사한 캡션이 없어요. 장소 이름을 직접 입력할 수도 있어요.");
    return;
  }
  field.value = caption;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}
async function pasteImportCaption() {
  const field = k("#ig-note");
  if (typeof window.DanduriNative?.pasteCaption === "function") {
    window.DanduriNative.pasteCaption();
    return;
  }
  try {
    applyImportCaption(await navigator.clipboard.readText(), field);
  } catch {
    if (!field?.isConnected) return;
    field.focus();
    N("입력칸을 길게 눌러 캡션을 붙여넣어 주세요.");
  }
}
window.danduriPasteCaption = applyImportCaption;

let importRequestId = 0;
let publicSearchRequest = 0;
function requestPublicSearch() {
  const input = k("#place-search"),
    output = k("#public-search-results");
  if (!input?.value.trim() || !output) return;
  output.dataset.query = input.value;
  output.innerHTML = waitingRows("장소 검색 중");
  const id = --publicSearchRequest;
  coupleRequest({ action: "searchCatalog", query: input.value.trim(), scope: n.searchMode ? undefined : "date" }).then((result) =>
    renderPublicSearch(id, result || {}),
  );
}
function renderPublicSearch(id, result) {
  const output = k("#public-search-results");
  if (id !== publicSearchRequest || !output || output.dataset.query !== k("#place-search")?.value) return;
  const places = (result.candidates || []).filter(
    (place) => isPublicPlace(place.id) && place.source === "SEMAS",
  );
  places.forEach(ta);
  output.innerHTML = places.length
    ? places
        .map((place) =>
          personalRow(
            "selectResult",
            he(place),
            [place.address, publicPlaceLabel(place), place.match_kind === "address" ? "상호 확인 필요" : ""]
              .filter(Boolean)
              .join(" · "),
            place.group,
            place.id,
          ),
        )
        .join("")
    : '<p class="meta">' +
      (result.reason === "beta_access_required" || result.detail === "unauthorized"
        ? "로그인하면 더 많은 장소를 찾을 수 있어요."
        : result.status === "unavailable"
          ? "지금은 검색할 수 없어요. 잠시 뒤 다시 시도해 주세요."
          : "일치하는 장소가 없어요. 가게 이름이나 주소로 다시 찾아보세요.") +
      "</p>";
}
function importAnalysisControls() {
  if (!analysisBridge()?.analysisAvailable?.()) return "";
  return (
    '<div class="rowactions">' +
    u("analyzeCaption", "캡션으로 장소 찾기", "textlink", "search") +
    u("analyzeCaptionWithAI", "AI로 캡션 분석", "textlink", "sparkle") +
    u("chooseImportImage", "스크린샷 선택 (최대 4장)", "secondary wide", "camera") +
    '<input id="import-screenshot" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>' +
    "</div>"
  );
}
function requestImportAnalysis(images = [], useAI = false, automatic = false) {
  const image = images.length > 0;
  const view = k("#import-analysis");
  if (!view || !F.open || n.dialogKey !== "import") return;
  const entry = Ye();
  const sourceUrl = Ma(entry.url);
  const url = !image && sourceUrl.startsWith("https://www.instagram.com/") ? sourceUrl : "";
  const caption = image || automatic ? "" : entry.note;
  view.dataset.source = image ? "image" : "text";
  if (image) {
    entry.place = "";
    entry.placeIds = [];
    n.autoPlace = "";
    qe();
  }
  view.classList.remove("has-candidates");
  if (!url && !caption && !image) {
    view.textContent = "인스타 링크나 장소 단서를 넣어 주세요.";
    return;
  }
  analysisBridge().analyzeImport(
    ++importRequestId,
    JSON.stringify({
      url,
      caption,
      ...(image ? { images_base64: images } : {}),
      use_ai: useAI,
    }),
  );
  view.classList.add("is-loading");
  view.textContent = image ? "스크린샷에서 장소를 찾는 중이에요…" : "장소를 찾는 중이에요…";
}
window.danduriRetryRemoteImport = () => requestImportAnalysis();
function showImportSearchHints(view, hints) {
  for (const hint of (Array.isArray(hints) ? hints : []).slice(0, 5)) {
    if (typeof hint !== "string" || !hint.trim()) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "textlink";
    button.textContent = hint + " 검색";
    button.onclick = () => {
      n.returnImport = { ...Ye() };
      gt("import", hint);
    };
    view.append(button);
    view.insertAdjacentHTML(
      "beforeend",
      T("https://map.naver.com/p/search/" + encodeURIComponent(hint), "전국 지도에서 검색"),
    );
  }
  if (instagramUrl(Ye().url) && analysisBridge()?.remoteAnalysisAvailable?.()) {
    const hint = (hints || [])[0] || k("#ig-note")?.value.trim() || "";
    if (hint && !(hints || []).length)
      view.insertAdjacentHTML(
        "beforeend",
        T("https://map.naver.com/p/search/" + encodeURIComponent(hint), "전국 지도에서 검색"),
      );
    const manual = document.createElement("button");
    manual.type = "button";
    manual.className = "textlink";
    manual.textContent = "지도에서 확인한 장소 직접 추가";
    manual.onclick = () => openManualPostPlace(hint);
    view.append(manual);
  }
}
window.danduriImportResult = async (id, raw) => {
  let result;
  try {
    result = JSON.parse(raw);
  } catch {
    result = { status: "unavailable", reason: "provider_unavailable" };
  }
  if (id < 0) {
    renderPublicSearch(id, result);
    return;
  }
  const view = k("#import-analysis");
  if (id !== importRequestId || !view || !F.open || n.dialogKey !== "import") return;
  view.classList.remove("is-loading");
  if (!result.candidates?.length) {
    view.classList.remove("has-candidates");
    const recovery = k("#import-evidence");
    if (recovery) recovery.open = true;
    const reasons = {
      provider_disabled: "링크의 내용을 가져올 수 없어요. 캡션, 스크린샷, 직접 검색으로 이어갈 수 있어요.",
      url_not_authorized: "이 링크는 바로 읽을 수 없어요. 캡션을 붙여넣거나 장소를 직접 찾아 주세요.",
      image_analysis_not_configured:
        "지금은 스크린샷을 분석할 수 없어요. 가게 이름이나 주소를 검색해 주세요.",
      analysis_unavailable: "분석을 끝내지 못했어요. 잠시 뒤 다시 시도하거나 장소를 직접 검색해 주세요.",
      couple_not_enabled: "이 커플 공간에서 아직 분석을 사용할 수 없어요.",
      ai_quota_reached: "오늘은 자동 분석을 더 사용할 수 없어요. 장소를 직접 찾아 주세요.",
      quota_unavailable: "지금은 자동 분석을 쓸 수 없어요. 장소를 직접 찾아 주세요.",
      provider_unavailable:
        "자동 분석에 연결하지 못했어요. 캡션 붙여넣기와 직접 검색은 계속 사용할 수 있어요.",
      provider_quota_reached:
        "자동으로 가져올 수 있는 양을 다 썼어요. 스크린샷이나 장소 검색으로 이어갈 수 있어요.",
      provider_recent: "이 링크를 방금 확인했어요. 잠시 뒤 다시 시도하거나 원본 링크를 먼저 저장해 주세요.",
      beta_access_required: "로그인하고 커플을 연결하면 분석을 쓸 수 있어요.",
      image_place_not_read:
        "스크린샷에서 장소 이름을 읽지 못했어요. 간판이나 위치 태그가 보이는 화면으로 다시 찍거나 캡션을 넣어 주세요.",
      image_place_not_indexed:
        "장소 이름은 읽었지만 지도에서 일치하는 곳을 찾지 못했어요. 아래 이름으로 직접 검색할 수 있어요.",
      no_catalog_match: "일치하는 장소가 없어요. 지점명이나 주소로 다시 검색해 주세요.",
    };
    view.textContent =
      reasons[result.reason] || "장소 단서를 읽지 못했어요. 캡션이나 장소 이름을 추가해 주세요.";
    showImportSearchHints(view, result.search_hints);
    if (result.reason === "beta_access_required")
      view.insertAdjacentHTML("beforeend", u("openCoupleLogin", "로그인", "textlink", "lock"));
    return;
  }
  try {
    await ke();
  } catch {
    view.textContent = "장소 데이터를 불러오지 못했어요.";
    return;
  }
  if (id !== importRequestId || !view.isConnected || !F.open) return;
  const choices = result.candidates
    .slice(0, 12)
    .map((candidate) => {
      const place =
        isPublicPlace(candidate.id) && candidate.source === "SEMAS" ? candidate : ga(candidate.id);
      if (place) ta(place);
      return place;
    })
    .filter(Boolean);
  if (!choices.length) {
    view.textContent = "기기의 장소 목록에서 일치하는 장소를 찾지 못했어요.";
    return;
  }
  view.classList.add("has-candidates");
  const readPlaces = Array.isArray(result.evidence_places)
    ? result.evidence_places.filter((value) => typeof value === "string").slice(0, 5)
    : [];
  const isPost = instagramUrl(Ye().url) && analysisBridge()?.remoteAnalysisAvailable?.();
  view.innerHTML =
    "<h3>" +
    (isPost ? "게시물에 나온 장소를 골라 주세요" : "어느 장소인가요?") +
    "</h3>" +
    (readPlaces.length
      ? '<p class="meta">스크린샷에서 읽은 이름 · ' + h(readPlaces.join(" · ")) + "</p>"
      : "") +
    choices
      .map(
        (place) =>
          '<button type="button" class="remote-choice" data-act="' +
          (isPost ? "postMatch" : "match") +
          '" data-id="' +
          O(place.id) +
          '" aria-pressed="' +
          (isPost ? n.importing.placeIds.includes(place.id) : n.importing.place === place.id) +
          '"><strong>' +
          h(he(place)) +
          "</strong><small>" +
          h(
            [
              { address: "같은 주소 · 상호 확인 필요", similar: "비슷한 이름" }[
                result.candidates.find((candidate) => candidate.id === place.id)?.match_kind
              ],
              place.address,
              publicPlaceLabel(place),
            ]
              .filter(Boolean)
              .join(" · "),
          ) +
          "</small>" +
          S("check", 18) +
          "</button>",
      )
      .join("") +
    (choices.some((place) => !isPublicPlace(place.id))
      ? '<p class="meta">© OpenStreetMap contributors</p>'
      : "");
  showImportSearchHints(view, result.search_hints);
  if (view.dataset.source === "image") {
    k("#import-evidence").open = false;
    we.scrollTop = 0;
  }
};
async function resizeImportImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function analyzeImportImage(input) {
  const view = k("#import-analysis"),
    files = Array.from(input.files);
  if (!view || !files.length) return;
  input.value = "";
  const request = ++importRequestId;
  view.classList.remove("is-loading", "has-candidates");
  if (files.length > 4 || files.some((file) => file.size > 8_000_000)) {
    view.textContent = "8MB 이하의 스크린샷을 최대 4장 골라 주세요.";
    return;
  }
  view.textContent = "선택한 스크린샷을 준비 중이에요…";
  try {
    const images = [];
    for (const file of files) images.push(await resizeImportImage(file));
    if (!view.isConnected || request !== importRequestId) return;
    if (images.reduce((total, image) => total + image.length, 0) > 4_000_000) {
      view.textContent = "이미지 용량이 커요. 장수를 줄여 다시 골라 주세요.";
      return;
    }
    requestImportAnalysis(images, true);
  } catch {
    if (view.isConnected && request === importRequestId)
      view.textContent = "이미지를 읽지 못했어요. 캡션을 입력하거나 장소를 검색해 주세요.";
  }
}

function Ye() {
  let e = n.importing;
  if (k("#ig-url")) {
    let t = k("#ig-url").value;
    ((e.raw = t),
      (e.url = ce(t)),
      (e.note =
        k("#ig-note").value.trim() ||
        t
          .replace(/https?:\/\/\S+/gi, "")
          .trim()
          .slice(0, 500)));
  }
  return (Xe(e), e);
}
function qe() {
  var r, l;
  let e = Ye();
  (e.place === n.autoPlace && (e.place = ""), (n.autoPlace = ""));
  let t = Ia(e.url, e.note, f.imports, U, [pe, $()]),
    a = t.choices;
  if (!a.length && e.note) {
    let c = Aa(e.note, Ve()),
      p = $().length ? Mt($(), e.note, "", "", 4) : [];
    a = [...new Map([...c, ...p].map((d) => [d.id, d])).values()].slice(0, 5);
  }
  (a.forEach(ta),
    !e.place &&
      t.selected &&
      e.url &&
      !(analysisBridge()?.analysisAvailable?.() && Ma(e.url).startsWith("https://www.instagram.com/")) &&
      k("#import-analysis")?.dataset.source !== "image" &&
      ((e.place = t.selected.id), (n.autoPlace = e.place)));
  let s = e.place && U(e.place);
  (s && !a.some((c) => c.id === s.id) && (a = [s, ...a]), Xe(e));
  const alternatives = k("#import-alternatives");
  if (alternatives) {
    const linkOnly = alternatives.querySelector('[data-act="keepLink"]');
    const directPin = alternatives.querySelector('[data-act="customPin"]');
    if (linkOnly) linkOnly.hidden = !e.url;
    if (directPin) directPin.hidden = !e.url;
  }
  let o = k("#ig-source");
  (o &&
    (o.innerHTML = e.url
      ? '<div class="source-preview"><span class="tile">' +
        S("link", 18) +
        "</span><div><strong>" +
        h(
          new URL(e.url).hostname.includes("instagram")
            ? e.url.includes("/reel")
              ? "\uC778\uC2A4\uD0C0\uADF8\uB7A8 \uB9B4\uC2A4"
              : "\uC778\uC2A4\uD0C0\uADF8\uB7A8 \uAC8C\uC2DC\uBB3C"
            : "\uACF5\uC720\uBC1B\uC740 \uC9C0\uB3C4 \uB9C1\uD06C",
        ) +
        "</strong><small>" +
        h(new URL(e.url).pathname) +
        "</small></div>" +
        T(e.url, "\uC6D0\uBCF8 \uC5F4\uAE30") +
        "</div>" +
        (f.imports.some((c) => c.url === e.url)
          ? '<p class="meta">\uC774\uBBF8 \uB2F4\uC740 \uB9C1\uD06C\uC608\uC694. \uC7A5\uC18C \uC5F0\uACB0\uC744 \uD655\uC778\uD558\uAC70\uB098 \uBC14\uAFC0 \uC218 \uC788\uC5B4\uC694.</p>'
          : "")
      : (r = e.raw) != null && r.trim()
        ? '<p class="status-error">\uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C\xB7\uB9B4\uC2A4 \uB610\uB294 \uC9C0\uB3C4 \uB9C1\uD06C\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.</p>'
        : ""),
    (k("#match").innerHTML = a.length
      ? (s
          ? "<h3>" +
            h(he(s)) +
            ', \uC5EC\uAE30\uB97C \uB2F4\uC744\uAE4C\uC694?</h3><p class="meta">' +
            h(
              ((l = t.selected) == null ? void 0 : l.id) === s.id
                ? t.reason
                : "\uC120\uD0DD\uD55C \uC9C0\uC810\uACFC \uC8FC\uC18C\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
            ) +
            (t.source ? " " + T(t.source, "\uC6B4\uC601\uCC98 \uC548\uB0B4") : "") +
            "</p>"
          : '<h3>\uC5B4\uB290 \uC7A5\uC18C\uB97C \uB2F4\uC744\uAE4C\uC694?</h3><p class="meta">\uC9C0\uC810\uACFC \uC8FC\uC18C\uB97C \uBCF4\uACE0 \uD558\uB098\uB97C \uACE8\uB77C \uC8FC\uC138\uC694.</p>') +
        '<div class="choice-list">' +
        a
          .map(
            (c) =>
              '<button class="choice ' +
              (e.place === c.id ? "active" : "") +
              '" data-act="match" data-id="' +
              O(c.id) +
              '">' +
              S(c.group, 17) +
              "<strong>" +
              h(he(c)) +
              "</strong><small>" +
              h(c.address || _(c.area)) +
              "</small>" +
              (c.id === e.place ? S("check", 16) : "") +
              "</button>",
          )
          .join("") +
        "</div>"
      : '<p class="helperbox">' +
        (e.note
          ? "\uC77C\uCE58\uD558\uB294 \uC7A5\uC18C\uB97C \uCC3E\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC544\uB798\uC5D0\uC11C \uC11C\uC6B8 \uC804\uCCB4\uB97C \uAC80\uC0C9\uD558\uAC70\uB098 \uC6D0\uBCF8 \uB9C1\uD06C\uB97C \uBA3C\uC800 \uB2F4\uC544 \uB450\uC138\uC694."
          : "링크와 함께 장소 단서가 오지 않았어요. 게시물 캡션을 붙여넣거나 장소 이름을 검색해 주세요.") +
        "</p>"));
  let i = F.querySelector('[data-act="confirmImport"]');
  if (i) {
    const selected = [...new Set([...e.placeIds, e.place].filter(Boolean))];
    const planAction = k("#import-plan-action");
    if (planAction)
      planAction.innerHTML =
        pairReady() && selected.length === 1 && U(selected[0])
          ? u("planFromPlace", "일정에 추가", "secondary wide", "calendar", selected[0])
          : "";
    const shared = instagramUrl(e.url) && analysisBridge()?.remoteAnalysisAvailable?.();
    if (shared) {
      const count = selected.length;
      i.disabled = i.dataset.busy === "1" || (e.sharedPost && !count);
      i.textContent = count
        ? count + "곳 함께 담기"
        : e.sharedPost
          ? "추가할 장소를 골라 주세요"
          : "게시물 함께 담기";
      return;
    }
    i.disabled = !e.url || !s || i.dataset.busy === "1";
    i.textContent = !e.url
      ? "게시물 링크를 입력해 주세요"
      : s
        ? coupleState?.space?.people?.length === 2
          ? "공동 저장"
          : "장소 저장"
        : "장소를 선택해 주세요";
  }
}
function Yt(e, t) {
  if (!e.url)
    return (
      z(
        "\uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C, \uB9B4\uC2A4, \uB124\uC774\uBC84\uC9C0\uB3C4 \uB610\uB294 \uCE74\uCE74\uC624\uB9F5 \uB9C1\uD06C\uB97C \uB123\uC5B4 \uC8FC\uC138\uC694.",
      ),
      !1
    );
  let { updated: a, entry: s, duplicate: o } = Va(f.imports, e, t, De()),
    i = f.imports.find((r) => r.id === s.id);
  return (
    (f.imports = a),
    t && vt(U(t)),
    t && !f.saved.includes(t) && f.saved.unshift(t),
    Oe()
      ? (new URL(s.url).hostname === "www.instagram.com" &&
          (o || X("source_saved"), t && !(i != null && i.place) && X("source_linked")),
        Xe(null),
        { entry: s, duplicate: o })
      : null
  );
}
function ao() {
  let e = Ye();
  if (!e.url) {
    z(
      "\uBA3C\uC800 \uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C\uC774\uB098 \uB9B4\uC2A4 \uB9C1\uD06C\uB97C \uB123\uC5B4 \uC8FC\uC138\uC694.",
    );
    return;
  }
  E(
    "\uC0C8 \uC7A5\uC18C \uD540",
    '<label class="field">\uAC00\uAC8C \uC774\uB984<input id="pin-name" maxlength="45" placeholder="\uAC04\uD310\uC5D0 \uC801\uD78C \uAC00\uAC8C \uC774\uB984" value="' +
      O(e.note.slice(0, 45)) +
      '"></label><label class="field">\uB3D9\uB124<select id="pin-area">' +
      Object.entries(G)
        .map(
          ([t, a]) =>
            '<option value="' +
            t +
            '" ' +
            (t === (rt(e.note) || n.area) ? "selected" : "") +
            ">" +
            h(a.name) +
            "</option>",
        )
        .join("") +
      '</select></label><label class="field">\uC885\uB958<select id="pin-group">' +
      Object.entries(le)
        .map(([t, a]) => '<option value="' + t + '">' + h(a) + "</option>")
        .join("") +
      "</select></label>" +
      Me +
      u("positionPin", "\uC9C0\uB3C4\uC5D0\uC11C \uC704\uCE58 \uC120\uD0DD", "primary", "pin"),
    "pin",
  );
}
function so(e) {
  let t = n.pin;
  if (t) {
    if (Q({ lat: G[t.area].center[1], lng: G[t.area].center[0] }, e) > 6500) {
      N("\uC120\uD0DD\uD55C \uB3D9\uB124 \uC548\uC758 \uC704\uCE58\uB97C \uB20C\uB7EC \uC8FC\uC138\uC694.");
      return;
    }
    ((n.pin = { ...t, ...e }),
      E(
        "\uC774 \uC704\uCE58\uC5D0 \uB2F4\uC744\uAE4C\uC694?",
        "<p><b>" +
          h(t.name) +
          "</b> \xB7 " +
          h(_(t.area)) +
          '</p><p class="meta">\uC9C1\uC811 \uC120\uD0DD\uD55C \uC704\uCE58\uB85C \uAE30\uB85D\uD574\uC694.</p><div class="actions grow">' +
          u("retryPin", "\uC704\uCE58 \uB2E4\uC2DC \uC120\uD0DD", "secondary") +
          u("commitPin", "\uD540\uACFC \uB9C1\uD06C \uB2F4\uAE30", "primary", "check") +
          "</div>",
        "pinConfirm",
      ));
  }
}
