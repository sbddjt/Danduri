let personalQuery = "";
let personalCategory = "";
let savedView = "personal";

function openSavedView(view) {
  savedView = view;
  H("saved");
}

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
  if (savedView === "shared" && !pairReady()) savedView = "personal";
  if (savedView === "shared" && k("#shared-search") && document.activeElement === k("#shared-search")) {
    updateSharedShelf();
    if (navigator.onLine) refreshSharedPosts();
    return;
  }
  const sections = [
    ...(pairReady() ? [["shared", "함께 갈 곳"]] : []),
    ["personal", "내 장소"],
    ["posts", "게시물"],
  ];
  personalPage(
    "저장",
    '<div class="saved-entry-actions">' +
      personalRow("import", "인스타에서 장소 가져오기", "", "ig") +
      personalRow("mapLinkImport", "지도 링크 가져오기", "", "link") + '</div>' +
    '<div class="saved-views" aria-label="저장 목록">' + sections.map(([view, label]) =>
      '<button type="button" data-saved-view="' + view + '" aria-pressed="' + (savedView === view) + '">' + label + '</button>').join("") + '</div>' +
    (savedView === "shared" ? '<div id="saved-shared-panel">' + sharedPlacesPage() + '</div>' :
     savedView === "posts" ? (pairReady() ? '<div id="shared-posts-list">' + sharedPostsPage() + '</div>' : "") +
        (storedLinks ? personalSection("이 기기에 담은 게시물", storedLinks) :
          !pairReady() ? '<p class="personal-empty">저장한 게시물이 없어요.</p>' : "") :
    personalSection("내 장소",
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
      places.length ? '<button type="button" class="textlink" id="personal-map">지도 보기</button>' : "",
    ) + u("search", "직접 장소 찾기", "textlink", "search")),
  );
  Ue.querySelectorAll("[data-saved-view]").forEach(button => button.onclick = () => {
    if (savedView === button.dataset.savedView) return;
    savedView = button.dataset.savedView;
    $s();
    Ue.querySelector('[data-saved-view][aria-pressed="true"]')?.focus();
  });
  if (savedView === "shared") wireSharedShelf();
  if (pairReady() && savedView !== "personal" && navigator.onLine) refreshSharedPosts();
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
  const nextDate = connected ? nextDateSection(upcomingPlan({ afterToday: true })) : "";
  personalPage(
    "데이트",
    (connected
      ? u("coupleNewPlan", "데이트 일정 만들기", "primary wide personal-primary", "calendar") +
        (nextDate || personalSection("다가오는 데이트", '<p class="personal-empty">다가오는 데이트가 없어요. 날짜를 정하고 함께 갈 장소를 담아 보세요.</p>')) +
        personalSection("캘린더와 추억",
          personalRow("sharedPlans", "우리 캘린더", "날짜별로 일정 보기", "calendar") +
          personalRow("sharedMemories", "지난 데이트와 추억", "함께 남긴 사진과 글 보기", "book"))
      : coupleGate("공동 일정")) +
    personalSection(
      "어디 갈지 고민될 때",
      u("startDateCourse", "AI 코스 추천받기", "secondary wide", "sparkle"),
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
      ps("plans") + personalRow("backupMenu", "개인 기록 백업·복구", "", "lock"),
    "deviceRecords",
  );
}
