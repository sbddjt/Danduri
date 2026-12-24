function qs(e) {
  X("course_view");
  let t = e.stops.map(U).filter(Boolean);
  E(
    e.title,
    '<img class="record-image" src="./photos/' +
      O(e.photo) +
      '" alt="' +
      O(e.subject) +
      '"><span class="tag">\uD3B8\uC9D1\uC2E4 \uCD94\uCC9C \xB7 ' +
      h(_(e.area)) +
      "</span><p>" +
      h(e.summary) +
      '</p><p class="meta">\uC57D ' +
      e.time +
      "\uBD84 \xB7 2\uC778 \uACC4\uD68D \uC608\uC0B0 " +
      e.cost.toLocaleString("ko-KR") +
      "\uC6D0. " +
      h(
        e.costNote ||
          "\uCCB4\uB958\xB7\uC9C0\uCD9C \uACC4\uD68D \uC608\uC2DC\uC774\uBA70 \uC1FC\uD551 \uAE08\uC561\uC740 \uBCC4\uB3C4\uC608\uC694.",
      ) +
      "</p>" +
      t.map(wt).join("") +
      u("keepFeatured", "\uB0B4 \uCF54\uC2A4\uC5D0 \uAC00\uC838\uC624\uAE30", "primary", "route", e.id) +
      u("shareFeatured", "\uC5F0\uC778\uC5D0\uAC8C \uB9C1\uD06C \uACF5\uC720", "secondary", "share", e.id),
    "featured",
  );
}
function Js() {
  const other = coupleState?.space?.people?.find((user) => user.seat !== coupleState.space?.seat);
  personalPage(
    "프로필",
    (coupleState?.signed
      ? personalRow(
          "couplePartner",
          other ? "커플 연결 관리" : "커플 연결",
          other ? other.nickname + " · 커플 연결됨" : "상대방 초대",
          "heart",
        )
      : coupleGate("프로필")) +
      (other ? personalRow("sharedSpace", "둘만의 공간", "함께 남긴 기록", "book") : "") +
      (coupleState?.signed ? personalRow("accountSettings", "계정 관리", coupleState.nickname, "lock") : "") +
      (coupleState?.space?.dateExperience && other
        ? '<button type="button" id="profile-start-date" class="secondary wide">연애 시작일' +
          (coupleStart()?.body.since ? " · " + h(coupleStart().body.since) : " 설정") +
          "</button>"
        : "") +
      (profilePhotoRecord(coupleState?.space?.seat)?.body.hasPhoto
        ? personalRow("profileResetAvatar", "내 사진을 기본 이미지로 변경", "", "image") : "") +
      (coupleState?.feedbackAvailable || coupleState?.feedbackEmail
        ? personalRow("profileFeedback", "오류 및 개선 의견", "", "pen") : "") +
      (coupleState?.feedbackInbox?.length
        ? personalRow("feedbackInbox", "받은 의견", String(coupleState.feedbackInbox.length) + "건", "book") : "") +
      personalRow("deviceRecords", "이 기기 기록", "예전에 저장한 코스, 일기, 백업", "book") +
      personalOptions(
        "도움말 및 출처",
        personalRow("credits", "장소·지도 출처", "", "map") +
          (window.DanduriWeb ? personalRow("iphoneHelp", "iPhone 설치와 공유", "", "ig") : "") +
          "",
      ),
  );
  if (k("#profile-start-date")) k("#profile-start-date").onclick = editRelationship;
}

function Zs() {
  var C, j;
  let e = n.area;
  B[e] &&
    !$().length &&
    ke()
      .then(() => {
        n.tab === "map" && n.area === e && q();
      })
      .catch(() => {});
  let t = !!(B[e] || n.mapped);
  ((C = window.DanduriMaps) != null && C[t ? "seoul" : e]) ||
    ls(t)
      .then(() => {
        n.tab === "map" && n.area === e && q();
      })
      .catch((v) => {
        n.tab === "map" && n.area === e && N(v.message);
      });
  let o = (
      ((j = n.mapped) == null ? void 0 : j.area) === e ? n.mapped.rows : B[e] ? Xt(e, n.selected) : Ve()
    ).filter((v) => (n.mapped || v.area === n.area) && ds(v, n.filter)),
    i = G[n.area].center,
    r = o.find((v) => v.id === n.selected) || o[0],
    l = G[n.area],
    c = n.selected && r ? [r, ...o.filter((v) => v.id !== r.id)] : o,
    p = ["all", "cafe", "shop", "exhibition", "experience", "popup", "walk", "food", "culture"]
      .map(
        (v) =>
          '<button aria-pressed="' +
          (v === n.filter) +
          '" class="chip ' +
          (v === n.filter ? "active" : "") +
          '" data-act="filter" data-id="' +
          v +
          '">' +
          S(v, 14) +
          h(v === "all" ? "\uC804\uCCB4" : Ut[v] || le[v]) +
          "</button>",
      )
      .join(""),
    d = Ge.find((v) =>
      v.file.startsWith(n.area === "seongsu" ? "seongsu" : n.area === "hongdae" ? "yeonnam" : "anguk"),
    ),
    y = Ve().find((v) => v.area === n.area && ea(v)),
    b =
      !B[n.area] && d && y && !n.pin && n.filter === "all"
        ? '<button class="spotlight" data-act="detail" data-id="' +
          O(y.id) +
          '"><img alt="' +
          O(d.caption) +
          '" src="./photos/' +
          O(d.file) +
          '"><span><small>' +
          h(_(n.area)) +
          " \xB7 \uB3D9\uB124 \uC0B0\uCC45</small><strong>" +
          h(y.name) +
          "</strong></span><i>" +
          S("arrow", 18) +
          "</i></button>"
        : "";
  Ue.innerHTML =
    $e("\uB458\uC774 \uAC08 \uC9C0\uB3C4", Ys(), "\uC11C\uC6B8 " + l.district) +
    '<div class="filters" aria-label="\uC7A5\uC18C \uC885\uB958">' +
    p +
    '</div><button type="button" id="map-search-here" class="secondary wide">현 지도 위치에서 다시 검색</button><div class="mapwrap">' +
    (n.pin
      ? '<div class="pin-mode"><span>\uC9C0\uB3C4\uC5D0\uC11C \uAC00\uAC8C \uC704\uCE58\uB97C \uB20C\uB7EC \uC8FC\uC138\uC694</span>' +
        u("cancelPin", "\uCDE8\uC18C", "") +
        "</div>"
      : "") +
    '<div class="mapbox" id="map-view" aria-label="\uC11C\uC6B8 ' +
    h(_(n.area)) +
    ' \uC7A5\uC18C \uC9C0\uB3C4"><canvas aria-hidden="true"></canvas><div class="markers"></div><div class="map-controls">' +
    u("plus", "", "", "plus") +
    u("minus", "", "", "minus") +
    u("recenter", "", "", "aim") +
    '</div><div class="map-info"><span class="scale"></span><a class="credit" data-ext href="https://www.openstreetmap.org/copyright">\xA9 OpenStreetMap contributors</a></div></div></div><button class="map-plan" data-act="recommend">' +
    S("sparkle", 21) +
    "<strong>\uB458\uC774 \uC88B\uC544\uD560 \uCF54\uC2A4 \uC9DC\uAE30</strong>" +
    S("arrow", 18) +
    "</button>" +
    b +
    '<section class="section">' +
    ue(
      n.filter === "all"
        ? "\uC774 \uB3D9\uB124\uC5D0\uC11C \uAC00\uBCFC \uACF3"
        : (n.filter === "popup" ? "\uD31D\uC5C5" : le[n.filter]) + " \uB458\uB7EC\uBCF4\uAE30",
      c.length + "\uACF3",
    ) +
    c.slice(0, 36).map(wt).join("") +
    (c.length
      ? ""
      : '<p class="empty-state">\uC774 \uB3D9\uB124\uC5D0 \uD655\uC778\uD55C \uC7A5\uC18C\uAC00 \uC544\uC9C1 \uC5C6\uC5B4\uC694. \uC778\uC2A4\uD0C0 \uB9C1\uD06C\uB97C \uB2F4\uC544 \uC9C1\uC811 \uD540\uC744 \uCD94\uAC00\uD560 \uC218 \uC788\uC5B4\uC694.</p>') +
    '</section><section class="section">' +
    T(
      se + "/?view=courses",
      "\uC0AC\uB78C\uB4E4\uC774 \uB2E4\uB140\uC628 \uCF54\uC2A4 \uAD6C\uACBD\uD558\uAE30",
    ) +
    (B[n.area]
      ? '<small class="muted">\uC11C\uC6B8 \uAC1C\uC694 \uC9C0\uB3C4 \xB7 \uC8FC\uC694 \uB3C4\uB85C\uC640 \uC704\uCE58</small>'
      : "") +
    '<div class="section-foot">\uC11C\uC6B8 \uC7A5\uC18C \uC9C0\uB3C4' +
    u("credits", "\uC9C0\uB3C4 \xB7 \uC0AC\uC9C4 \uCD9C\uCC98", "") +
    "</div></section>";
  let m = k("#map-view");
  k("#map-search-here").onclick = () => {
    const pose = n.pose || {lng: i[0], lat: i[1]};
    gt("", "", {lat: pose.lat, lng: pose.lng});
  };
  [
    ["plus", "\uC9C0\uB3C4 \uD655\uB300"],
    ["minus", "\uC9C0\uB3C4 \uCD95\uC18C"],
    ["recenter", "\uC774 \uB3D9\uB124 \uB2E4\uC2DC \uBCF4\uAE30"],
  ].forEach(([v, I]) => m.querySelector('[data-act="' + v + '"]').setAttribute("aria-label", I));
  let x = n.pose || {
    lng: i[0],
    lat: i[1],
    scale: B[n.area] ? 12 : n.area === "hongdae" ? 5.6 : n.area === "anguk" ? 3.3 : 3.65,
  };
  n.map = new _e(m, {
    area: n.mapped && new Set(o.map((v) => v.area)).size > 1 ? "seoul" : n.area,
    places: o.slice(0, 65),
    active: r == null ? void 0 : r.id,
    pose: x,
    start: i,
    onMapPoint: n.pin ? so : null,
    onPose: (v) => {
      n.pose = v;
      let I = m.querySelector(".scale"),
        M = v.scale * 44,
        P = M > 160 ? 100 : M > 78 ? 50 : 25;
      ((I.textContent = P + " m"), (I.style.width = P / v.scale + "px"));
    },
  });
}
