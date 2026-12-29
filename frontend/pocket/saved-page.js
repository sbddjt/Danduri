let personalQuery = "";
let personalCategory = "";
function $s() {
  const device = savedPlaces();
  const places = [...new Map([...device, ...accountPlaces()].map((place) => [place.id, place])).values()];
  const groups = [...new Set(places.map((place) => place.group))].sort();
  if (!groups.includes(personalCategory)) personalCategory = "";
  const storedLinks = f.imports
    .map((link) => {
      const place = U(link.place);
      return (
        '<article class="personal-link"><strong>' +
        h((place && he(place)) || link.note || "인스타 게시물") +
        '</strong><div class="rowactions">' +
        T(link.url, "원본 보기") +
        u("editImport", link.place ? "장소 수정" : "장소 연결", "textlink", "pin", link.id) +
        u("removeLink", "삭제", "textlink", "", link.id) +
        "</div></article>"
      );
    })
    .join("");
  const matching = () => {
    const query = ye(personalQuery);
    return places.filter(
      (place) =>
        (!personalCategory || personalCategory === place.group) &&
        (!query || ye([he(place), place.address, _(place.area), placeNote(place.id).memo, placeNote(place.id).collection, placeNote(place.id).visited ? '다녀옴' : ''].filter(Boolean).join(" ")).includes(query)),
    );
  };
  function updateList() {
    const list = k("#personal-place-list");
    if (!list) return;
    list.innerHTML =
      matching()
        .map((place) => savedPlaceRow(place, true))
        .join("") || '<p class="personal-empty">검색 조건과 일치하는 장소가 없어요.</p>';
  }
  if (k("#personal-search") === document.activeElement && places.length) {
    updateList();
    return;
  }
  const linksOpen = k("#personal-posts")?.open;
  personalPage(
    "저장",
    u('discoverySaves','관심 영화·행사','secondary wide','calendar') +
    '<button type="button" id="saved-map-links" class="textlink wide">저장한 카카오맵 링크</button>' +
    personalSection(
      "내 장소",
      '<div class="personal-actions">' +
        u("search", "새 장소 찾기", "secondary", "search") +
        (places.length
          ? '<button type="button" class="textlink" id="personal-map">내 지도 보기</button>'
          : "") +
        "</div>" +
        (places.length
          ? '<div class="shared-filters"><label class="field">내 장소 검색<input id="personal-search" type="search" maxlength="80" value="' +
            O(personalQuery) +
            '" placeholder="이름, 동네, 주소"></label>' +
            '<label class="field">종류<select id="personal-category">' +
            eventOptions(
              [["", "전체"], ...groups.map((group) => [group, le[group] || "기타"])],
              personalCategory,
            ) +
            "</select></label></div>" +
            '<div id="personal-place-list" aria-live="polite"></div>'
          : '<p class="personal-empty">가보고 싶은 식당이나 카페를 찾아 저장해 보세요.</p>'),
    ) +
      (storedLinks
        ? '<details id="personal-posts" class="personal-options"' +
          (linksOpen ? " open" : "") +
          "><summary>이 기기에 담은 게시물</summary><div>" +
          storedLinks +
          "</div></details>"
        : ""),
  );
  const input = k("#personal-search"),
    category = k("#personal-category"),
    map = k("#personal-map");
  k('#saved-map-links').onclick = showKakaoLinks;
  if (input)
    input.oninput = () => {
      personalQuery = input.value;
      updateList();
    };
  if (category)
    category.onchange = () => {
      personalCategory = category.value;
      updateList();
    };
  if (map) map.onclick = () => openSavedMap(matching(), false);
  updateList();
}

function Qe(e) {
  return (
    '<ol class="timeline">' +
    e
      .map(
        (t, a) =>
          "<li><b>" +
          (a + 1) +
          "</b><strong>" +
          h(t.name) +
          "</strong><small>" +
          h(le[t.group] || "\uC7A5\uC18C") +
          "</small></li>",
      )
      .join("") +
    "</ol>"
  );
}
function Qs() {
  const draft = pairReady() && storedDateDraft();
  const focused = pairReady() && sharedItems("plan").find(row => row.id === n.planFocus);
  if (!focused && draft && !draft.item && draft.body?.stops?.length)
    return planPage({id:"",revision:0,body:draft.body});
  const plan = focused || (pairReady() && (sharedItems("plan").find(row => row.id === draft?.item) || upcomingPlan()));
  if (plan) return planPage(plan);

  personalPage(
    "데이트",
    personalSection(
      "데이트 준비",
      (pairReady()
        ? (draft ? u("resumeDateDraft", "작성 중인 일정 이어 쓰기", "primary wide") :
          u("proposeDate", "데이트 일정 만들기", "primary wide", "calendar")) +
          u("explore", "장소 모아서 코스 만들기", "secondary wide", "search")
        : u("explore", "장소 모아서 코스 만들기", "primary wide", "search")) +
      u("recommend", "조건에 맞는 코스 추천", "secondary wide", "sparkle") +
      (pairReady() ? u('pastDates','지난 데이트와 추억','textlink wide','book') : '') +
        (pairReady()
          ? personalRow("sharedPlans", "우리 캘린더", "함께 잡은 일정과 지난 데이트", "calendar")
          : coupleState?.signed
            ? personalRow("couplePartner", "상대방 초대", "", "heart")
            : ""),
    ) +
      (f.plans.length
        ? personalSection("내가 만든 코스", f.plans.map((plan) => planRow(plan)).join(""))
        : ""),
  );
}
function openDeviceRecords() {
  const featured = je.filter((course) => f.saved.includes("featured:" + course.id));
  E(
    "이 기기 기록",
    (f.plans.length ? personalSection("내가 만든 코스", f.plans.map((plan) => planRow(plan)).join("")) : "") +
      (featured.length
        ? personalSection(
            "저장한 추천 코스",
            featured.map((course) => personalRow("featured", course.title, "", "route", course.id)).join(""),
          )
        : "") +
      personalRow("diary", "이 기기 일기", "", "book") +
      ps("plans") +
      personalRow("backupMenu", "개인 기록 백업·복구", "", "lock"),
    "deviceRecords",
  );
}
