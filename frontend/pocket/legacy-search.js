var Ja = 0;
function gt(e = "", t = "") {
  ((n.searchMode = e), (n.countedSearch = !1));
  let a = Object.entries(B)
    .map(([s, o]) => '<option value="' + s + '">' + h(o.name) + "</option>")
    .join("");
  (E(
    e === "screenshotCourse" ? "식당이나 카페 찾기" : e === "import"
      ? "\uAC8C\uC2DC\uBB3C\uC5D0 \uB098\uC628 \uC7A5\uC18C \uCC3E\uAE30"
      : e === "saved"
        ? "\uC800\uC7A5\uD55C \uC7A5\uC18C \uCC3E\uAE30"
        : e === "course" ? "출발 장소 고르기" : "\uC11C\uC6B8 \uC7A5\uC18C \uAC80\uC0C9",
    '<label class="field">\uC7A5\uC18C\xB7\uC9C0\uC810\xB7\uC8FC\uC18C<input id="place-search" type="search" maxlength="85" placeholder="\uC608) \uD504\uB9B3\uCE20 \uB3C4\uD654\uC810, \uC131\uC218 \uCE74\uD398" value="' +
      O(t) +
      '"></label><div class="search-filters"><select id="search-district" aria-label="\uC9C0\uC5ED"><option value="">\uC11C\uC6B8 \uC804\uCCB4</option>' +
      a +
      '</select><select id="search-category" aria-label="\uC885\uB958"><option value="">\uBAA8\uB4E0 \uC885\uB958</option>' +
      Object.entries(Ut)
        .map(([s, o]) => '<option value="' + s + '">' + h(o) + "</option>")
        .join("") +
      '</select></div>' +
      (!e && coupleState?.signed ? u("nearbyPlaces", "내 주변 식당·카페", "secondary wide", "pin") : "") +
      '<div id="search-results" aria-live="polite"></div>' +
      (e !== "saved" && analysisBridge()?.remoteAnalysisAvailable?.()
        ? u("publicSearch", "공공 상가정보도 검색", "secondary wide", "search") +
          '<div id="public-search-results" role="status"></div>'
        : "") +
      '<div id="provider-search"></div>' +
      (e === "import"
        ? u("backImport", "\uC6D0\uBCF8 \uB9C1\uD06C\uB85C \uB3CC\uC544\uAC00\uAE30", "textlink")
        : ""),
    "search",
  ),
    aa(t),
    k("#place-search").focus(),
    n.providerChecked
      ? Za()
      : fetch("/api/place-provider")
          .then((s) => s.json())
          .then((s) => {
            ((n.providerChecked = !0), (n.hasProvider = s.enabled === !0), Za());
          })
          .catch(() => {}));
}
function Za() {
  let e = k("#provider-search");
  e &&
    n.hasProvider &&
    (e.innerHTML = u("provider", "\uCE74\uCE74\uC624\uC5D0\uC11C \uCD94\uAC00 \uAC80\uC0C9", "textlink"));
}
function ta(e) {
  Qt.set(e.id, e);
}
async function aa(e) {
  var l, c;
  let t = ++Ja,
    a = ((l = k("#search-district")) == null ? void 0 : l.value) || "",
    s = ((c = k("#search-category")) == null ? void 0 : c.value) || "",
    o = k("#search-results");
  if (!o) return;
  let i = [...pe, ...f.pins, ...f.directory],
    r = (p, d = !1, y = !1) => {
      if (t !== Ja || !o.isConnected) return;
      let b = n.searchMode === "saved" ? Le([...accountPlaces(), ...savedPlaces()]) : p,
        m = !!(e.trim() || a || s || n.searchMode === "saved"),
        eligible = n.searchMode === "screenshotCourse" ? b.filter(isScreenshotVenue) : b,
        x = m ? Mt(eligible, e, a, s, 28) : n.searchMode === "course" ? []
          : (n.searchMode === "screenshotCourse" ? pe.filter(isScreenshotVenue) : pe).slice(0, 5);
      (m && !d && !n.countedSearch && (e.trim() || a || s) && ((n.countedSearch = !0), X("place_search")),
        x.forEach(ta),
        (n.lastResults = x));
      let C = x;
      o.innerHTML =
        (d
          ? '<p class="meta" role="status">\uC11C\uC6B8 \uC7A5\uC18C \uBAA9\uB85D\uC744 \uBD88\uB7EC\uC624\uB294 \uC911\u2026</p>'
          : y
            ? '<p class="meta">\uC774 \uAE30\uAE30\uC5D0 \uC788\uB294 \uC7A5\uC18C\uB97C \uBA3C\uC800 \uBCF4\uC5EC\uB4DC\uB824\uC694.</p>'
            : "") +
        (m
          ? ""
          : '<p class="meta">\uB3D9\uB124\uB098 \uAC00\uAC8C \uC774\uB984\uC73C\uB85C \uCC3E\uAC70\uB098 \uC9C0\uC5ED\uACFC \uC885\uB958\uB97C \uACE8\uB77C \uBCF4\uC138\uC694.</p>') +
        (m && x.length && !n.searchMode
          ? u(
              "searchMap",
              "\uACB0\uACFC\uB97C \uC9C0\uB3C4\uC5D0\uC11C \uBCF4\uAE30",
              "secondary wide",
              "map",
            )
          : "") +
        (C.length
          ? C.map(
              (j) =>
                '<button type="button" class="search-result" data-act="selectResult" data-id="' +
                O(j.id) +
                '">' +
                S(j.group, 16) +
                "<strong>" +
                h(he(j)) +
                "</strong><small>" +
                h((j.categoryLabel || le[j.group]) + " \xB7 " + (j.address || _(j.area))) +
                "</small></button>",
            ).join("")
          : !m && n.searchMode === "course" ? "" : '<p class="helperbox">\uAC80\uC0C9 \uACB0\uACFC\uAC00 \uC5C6\uC5B4\uC694. \uC9C0\uC810\uBA85\uC774\uB098 \uB3C4\uB85C\uBA85\uC73C\uB85C \uB2E4\uC2DC \uCC3E\uC544\uBCF4\uC138\uC694.</p>' +
            (n.searchMode === "import"
              ? u("searchKeepLink", "\uC6D0\uBCF8 \uB9C1\uD06C\uB9CC \uC800\uC7A5", "secondary wide", "link")
              : u("clearSearch", "\uAC80\uC0C9 \uC870\uAC74 \uC9C0\uC6B0\uAE30", "textlink"))) +
        (m
          ? '<small class="muted">\uB2E8\uB458\uC774 \uD3B8\uC9D1\uC2E4 \xB7 \uC11C\uC6B8\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \xA9 OpenStreetMap contributors</small>'
          : "");
      if (y && n.searchMode === "screenshotCourse") {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "secondary wide";
        retry.textContent = "서울 장소 목록 다시 불러오기";
        retry.onclick = () => aa(k("#place-search").value);
        o.append(retry);
      }
    };
  if (n.searchMode === "saved") {
    r(i);
    return;
  }
  if (!e.trim() && !a && !s) {
    (r(i), ke().catch(() => {}));
    return;
  }
  if ($().length) {
    r([...i, ...$()]);
    return;
  }
  r(i, !0);
  try {
    r([...i, ...(await ke())]);
  } catch (p) {
    r(i, !1, !0);
  }
}
function $a(e, t) {
  if (!e.length) return;
  let a = t || e[0];
  (Ee(a.area), (n.selected = a.id));
  let s = t ? [a, ...e.filter((l) => l.id !== a.id && l.area === a.area)] : e;
  n.mapped = { area: a.area, rows: s };
  let o = !t && s.length > 1,
    i = s.map((l) => l.lng),
    r = s.map((l) => l.lat);
  ((n.pose = o
    ? {
        lng: (Math.min(...i) + Math.max(...i)) / 2,
        lat: (Math.min(...r) + Math.max(...r)) / 2,
        scale: Math.max(
          4,
          ((Math.max(...i) - Math.min(...i)) * 88500) / 310,
          ((Math.max(...r) - Math.min(...r)) * 111200) / 235,
        ),
      }
    : { lng: a.lng, lat: a.lat, scale: 4.2 }),
    H("map"));
}
function ze(e, incomingMapUrl = "") {
  X("detail");
  const previousMapLink = privateMapLink(e.id);
  const mapLink = mapSavedUrl(incomingMapUrl) || previousMapLink;
  const saveLink = Boolean(mapLink && mapLink !== previousMapLink);
  let t = cs(e),
    a = e.booking,
    s = e.sourceUrl,
    o = ea(e);
  E(
    he(e),
    '<div class="actions"><span class="tag">' +
      h(le[e.group]) +
      '</span><span class="meta">' +
      h(_(e.area)) +
      "</span></div>" +
      '<p class="place-address">' +
      S("pin", 16) +
      " " +
      h(e.address || "직접 찍은 위치") +
      "</p>" +
      publicPlaceCredit(e) +
      placeActions(e, saveLink) +
      (mapLink ? T(mapLink, mapProviders[new URL(mapLink).hostname] + " 원본 열기") : "") +
      (o ? '<img class="record-image" src="./photos/' + O(o.file) + '" alt="' + O(o.caption) + '">' : "") +
      (e.description || e.civicId || e.custom
        ? "<p>" +
          h(
            e.description ||
              (e.civicId
                ? "\uC11C\uC6B8\uC2DC \uACF5\uAC1C \uC790\uB8CC\uC5D0 \uC218\uB85D\uB41C \uC7A5\uC18C\uC608\uC694. \uBC29\uBB38 \uAC00\uB2A5 \uC2DC\uAC04\uACFC \uC774\uC6A9 \uC870\uAC74\uC740 \uC6B4\uC601\uCC98\uC5D0\uC11C \uD655\uC778\uD574 \uC8FC\uC138\uC694."
                : be(e.id)
                  ? "2026\uB144 11\uC6D4 14\uC77C \uACF5\uAC1C \uC9C0\uB3C4 \uC790\uB8CC\uC608\uC694. \uBC29\uBB38 \uC804\uC5D0 \uD604\uC7AC \uC704\uCE58\uC640 \uC6B4\uC601 \uC5EC\uBD80\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694."
                  : e.custom
                    ? "\uC9C1\uC811 \uC704\uCE58\uB97C \uC9C0\uC815\uD55C \uC7A5\uC18C\uC608\uC694."
                    : ""),
          ) +
          "</p>"
        : "") +
      (t
        ? '<div class="helperbox"><b>' +
          (t.kind === "exhibition"
            ? "\uC9C4\uD589 \uC911\uC778 \uC804\uC2DC"
            : "\uC9C4\uD589 \uC911\uC778 \uD31D\uC5C5") +
          "</b><p>" +
          h(t.title) +
          "</p>" +
          h(t.start + " ~ " + t.end) +
          "<br>" +
          T(t.sourceUrl, "\uD589\uC0AC \uACF5\uC2DD \uC548\uB0B4") +
          "</div>"
        : e.popupKind === "venue"
          ? '<div class="helperbox">\uD31D\uC5C5\uC774 \uC5F4\uB9AC\uB294 \uACF5\uAC04\uC774\uC5D0\uC694. \uBC29\uBB38\uD560 \uB0A0\uC758 \uD589\uC0AC \uC77C\uC815\uC740 \uC6B4\uC601\uCC98\uC5D0\uC11C \uD655\uC778\uD574 \uC8FC\uC138\uC694.</div>'
          : "") +
      '<div class="rowactions">' +
      T(
        "https://map.naver.com/p/search/" + encodeURIComponent(e.address ? e.name + " " + e.address : e.name),
        "\uB124\uC774\uBC84\uC9C0\uB3C4 \uC5F4\uAE30",
      ) +
      (s ? T(s, e.sourceLabel || "\uACF5\uC2DD \uC548\uB0B4") : "") +
      ((e.visitorInfoUrl || e.officialUrl) && (e.visitorInfoUrl || e.officialUrl) !== s
        ? T(e.visitorInfoUrl || e.officialUrl, "\uC6B4\uC601\uCC98 \uD655\uC778")
        : "") +
      (!e.custom && !e.civicId && !be(e.id) && !isPublicPlace(e.id)
        ? T(se + "/places/" + encodeURIComponent(e.id), "\uBC29\uBB38 \uD6C4\uAE30 \uBCF4\uAE30")
        : "") +
      (a && (!a.end || fe() <= a.end)
        ? T(a.url || a.sourceUrl || a.link, a.label || "\uACF5\uC2DD \uC608\uC57D\uCC98")
        : "") +
      "</div>" +
      (e.checkedOn
        ? '<small class="muted">\uC7A5\uC18C \uC815\uBCF4 \uD655\uC778 ' + h(e.checkedOn) + "</small>"
        : "") +
      personalOptions(
        "주변 코스와 보관 관리",
        u("nearbyCourse", "주변 식당·카페 보기", "textlink", "route", e.id) +
          u("recommend", "여기서 코스 짜기", "textlink", "sparkle", e.id) +
          (coupleState?.signed &&
          f.saved.includes(e.id) &&
          !accountPlaces().some((place) => place.id === e.id)
            ? u("movePrivate", "이 기기 장소를 내 계정에 복사", "textlink", "lock", e.id)
            : ""),
      ),
    "place:" + e.id,
  );
  const saveMapLink = k("#save-map-place");
  if (saveMapLink) saveMapLink.onclick = () => saveMapPlace(e, mapLink);
}
function sa(e, t, a, s, o) {
  return (
    '<div class="empty"><span class="tile">' +
    S(e, 23) +
    "</span><h3>" +
    h(t) +
    "</h3><p>" +
    h(a) +
    "</p>" +
    u(s, o, "smallbtn") +
    "</div>"
  );
}
