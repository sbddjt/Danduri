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
        (!query || ye([he(place), place.address, _(place.area)].filter(Boolean).join(" ")).includes(query)),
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
    '<div class="saved-entry-actions">' +
      u("import", "인스타에서 장소 가져오기", "primary wide", "ig") +
      '<div class="rowactions">' + u("search", "직접 장소 찾기", "textlink", "search") +
      u("mapLinkImport", "지도 링크 가져오기", "textlink", "link") + "</div></div>" +
    personalSection(
      "내 장소",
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
      places.length ? '<button type="button" class="textlink" id="personal-map">내 지도 보기</button>' : "",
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
  const connected = pairReady();
  personalPage(
    "데이트",
    (connected ? todayDateSection() || nextDateSection(upcomingPlan()) : "") +
    personalSection(
      "데이트 준비",
      (connected ? u("coupleNewPlan", "데이트 일정 만들기", "primary wide", "calendar") : "") +
      u("startDateCourse", "AI 코스 추천받기", "secondary wide", "sparkle") +
        (!connected && coupleState?.signed
            ? personalRow("couplePartner", "상대방 초대", "", "heart")
            : ""),
    ) +
      (connected ? personalSection("함께 보기",
        personalRow("sharedPlans", "우리 캘린더", "함께 잡은 일정과 지난 데이트", "calendar") +
        personalRow("sharedShelf", "함께 갈 곳", "서로 저장한 장소", "pin") +
        personalRow("sharedSpace", "둘만의 공간", "공동 지도, 인스타 게시물, 일기", "heart")) : "") +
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
