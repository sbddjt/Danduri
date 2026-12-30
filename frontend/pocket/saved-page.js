let personalQuery = "";
let personalCategory = "";
function openDevicePosts() {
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
  E("이 기기에 담은 게시물",
    '<p class="meta">이 기기에서만 보이는 게시물이에요.</p>' +
    (storedLinks || '<p class="personal-empty">아직 담아 둔 게시물이 없어요.</p>') +
    u("import", "게시물 담기", "secondary wide", "link"), "devicePosts");
}
function $s() {
  const device = savedPlaces();
  const places = [...new Map([...device, ...accountPlaces()].map((place) => [place.id, place])).values()];
  const groups = [...new Set(places.map((place) => place.group))].sort();
  if (!groups.includes(personalCategory)) personalCategory = "";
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
  personalPage(
    "저장",
    (pairReady() ? '<div class="saved-shared-shortcut">' +
      personalRow("sharedShelf", "함께 갈 곳", "둘이 가고 싶은 곳과 공동 지도", "heart") + '</div>' : "") +
    personalSection(
      "내 장소 · 나만 보기",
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
    ) + personalSection("다른 저장 항목",
      u('discoverySaves','관심 영화·행사','secondary wide','calendar') +
      u('mapLinkImport','지도 링크 가져오기','secondary wide','link') +
      '<button type="button" id="saved-map-links" class="secondary wide">저장한 카카오맵 링크</button>' +
      personalRow("devicePosts", "이 기기에 담은 게시물", f.imports.length + "건 · 이 기기에서만 보기", "link")),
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
  const paired=pairReady(), draft=paired && storedDateDraft();
  const focused=paired && sharedItems("plan").find(row => row.id===n.planFocus);
  if (!focused && draft && !draft.item && draft.body?.stops?.length)
    return planPage({id:"",revision:0,body:draft.body});
  const item=draft?.item && sharedItems("plan").find(row=>row.id===draft.item);
  const plan=focused || item || (!draft && paired && upcomingPlan());
  if (plan) return planPage(plan);
  // Only an empty, paired Date root has the two illustrated start choices.
  // A real plan/draft or an unpaired account keeps its existing primary action.
  if (paired && !draft) {
    return personalPage("데이트",
      '<div class="date-start-choices">'+
      '<button type="button" class="primary wide date-start-card date-start-primary" data-act="proposeDate">'+
      '<span class="date-start-icon">'+S("calendar",25)+'</span><span class="date-start-copy"><strong>날짜부터 일정 만들기</strong>'+
      '<small>날짜와 시간을 정하고 장소를 담아요.</small></span>'+S("chevron",20)+'</button>'+
      '<button type="button" class="date-start-card date-start-secondary" data-act="explore">'+
      '<span class="date-start-icon">'+S("search",25)+'</span><span class="date-start-copy"><strong>장소부터 고르기</strong>'+
      '<small>가고 싶은 곳을 담아 일정으로 연결해요.</small></span>'+S("chevron",20)+'</button></div>'+
      personalSection("우리 일정 관리", '<div class="date-manage-list">'+
        personalRow("sharedPlans","우리 캘린더","","calendar")+
        personalRow("pastDates","지난 데이트와 추억","","book")+
        personalRow("recommend","조건 맞춰 추천받기","시간과 예산에 맞게 찾아요","sparkle")+'</div>')+
      (f.plans.length?personalSection("내가 만든 코스",f.plans.map(planRow).join("")):""), "", true);
  }
  const primary=paired
    ? draft ? u("resumeDateDraft","작성 중인 일정 이어 쓰기","primary wide","calendar")
      : u("proposeDate","날짜부터 일정 만들기","primary wide","calendar")
    : u("explore","내 코스 만들기","primary wide","search");
  personalPage("데이트",
    personalSection(paired?"우리 데이트":"내 데이트 코스",
      (draft?'<p class="date-landing-note">'+h(draft.body.title||"작성 중인 데이트")+
        ' · '+draft.body.stops.length+'곳 · 아직 공유 전</p>':
       '<p class="date-landing-note">'+(paired?"언제 만날지 먼저 정하고 방문 장소를 담아요.":"장소를 모아 내 코스로 저장할 수 있어요.")+'</p>')+primary+
      (paired?'<div class="date-start-option">'+personalRow("explore","장소부터 고르기","둘러보기에서 원하는 장소를 담아요","search")+'</div>':""))+
    (paired?personalSection("일정 관리",
      personalRow("sharedPlans","우리 캘린더","","calendar")+
      personalRow("pastDates","지난 데이트와 추억","","book")):
      coupleState?.signed?personalSection("커플 일정",
        personalRow("couplePartner","상대방 초대","연결하면 함께 캘린더를 써요","heart")):"")+
    personalRow("recommend","조건 맞춰 추천받기","시간과 예산에 맞게 찾아요","sparkle")+
    (f.plans.length?personalSection("내가 만든 코스",f.plans.map(planRow).join("")):""), "", true);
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
