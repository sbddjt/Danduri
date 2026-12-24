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
      u('placeNote', '메모·분류·방문 기록', 'textlink wide', 'pen', e.id) +
      (placeNote(e.id).memo ? '<p class="helperbox">' + h(placeNote(e.id).memo) + '</p>' : '') +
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
