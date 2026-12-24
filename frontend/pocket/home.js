function orderEvents(events) {
  return events.sort(
    (a, b) =>
      a.end.localeCompare(b.end) || a.start.localeCompare(b.start) || a.title.localeCompare(b.title, "ko"),
  );
}
function eventCards(events, today) {
  return (
    '<div class="event-cards">' +
    events
      .map((event) => {
        const ending = event.end === today ? "오늘 종료" : event.end.slice(5).replace("-", ".") + "까지";
        return (
          '<button type="button" class="event-card" data-act="eventDetail" data-id="' +
          O(event.id) +
          '">' +
          (event.image
            ? '<img class="event-card-image" src="' +
              O(event.image) +
              '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">'
            : "") +
          '<span class="event-card-copy"><span class="meta">' +
          h(event.kind + " · " + event.district) +
          "</span>" +
          "<strong>" +
          h(event.title) +
          '</strong><span class="event-ending">' +
          h(ending) +
          "</span></span></button>"
        );
      })
      .join("") +
    "</div>"
  );
}
function wireEventImages(container) {
  for (const image of container.querySelectorAll(".event-card-image, .event-poster")) {
    const remove = () => {
      if (image.classList.contains("movie-card-image")) image.replaceWith(moviePosterPlaceholder());
      else image.remove();
    };
    if (image.complete && !image.naturalWidth) remove();
    else image.addEventListener("error", remove, { once: true });
  }
}
function moviePosterPlaceholder() {
  const placeholder = document.createElement("span");
  placeholder.className = "movie-card-image movie-poster-placeholder";
  placeholder.textContent = "포스터 미제공";
  return placeholder;
}
function eventLoading(label) {
  return (
    '<div role="status"><p class="meta">' +
    h(label) +
    "</p>" +
    '<div class="event-cards" aria-hidden="true"><div class="event-placeholder"></div>' +
    '<div class="event-placeholder"></div></div></div>'
  );
}
function homeWeek() {
  const today = seoulDay(),
    now = new Date(dayValue(today));
  const sunday = new Date(now.getTime() + ((7 - now.getUTCDay()) % 7) * 86400_000).toISOString().slice(0, 10);
  if (!eventsData || eventsDay !== fe() || eventsData.status === "loading")
    return eventLoading("이번 주 행사를 불러오는 중이에요.");
  if (eventsData.status !== "ok")
    return '<p class="meta">행사 정보를 불러오지 못했어요.</p><button type="button" class="textlink" id="home-events-retry">다시 시도</button>';
  const rows = orderEvents(
    (eventsData.events || []).filter((event) => event.end >= today && event.start <= sunday),
  ).slice(0, 2);
  return rows.length ? eventCards(rows, today) : '<p class="meta">이번 주에 표시할 행사가 없어요.</p>';
}
function recommendSavedPlace(id) {
  const place = U(id);
  if (!place || !pairReady()) return;
  const previous = n.dialogKey;
  E(
    "함께 갈 곳에 담기",
    "<p><strong>" +
      h(place.name) +
      "</strong><br>" +
      h(place.address || _(place.area)) +
      "</p>" +
      '<p class="meta">상대방도 함께 갈 곳 목록과 공동 지도에서 볼 수 있어요.</p>' +
      '<button id="confirm-place-recommendation" type="button" class="primary wide">함께 담기</button>',
    "recommendSavedPlace",
  );
  const confirm = k("#confirm-place-recommendation");
  confirm.onclick = async () => {
    confirm.disabled = true;
    try {
      if ((await saveSharedPlace(id, null)) && confirm.isConnected) {
        if (previous === "place:" + id) ze(place);
        else if (previous.startsWith("event:")) openEvent(previous.slice(6));
        else Se();
      }
    } finally {
      confirm.disabled = false;
    }
  };
}
function upcomingMilestone(since, today) {
  const start = dayValue(since), now = dayValue(today);
  if (!Number.isFinite(start) || now < start) return null;
  const days = Math.round((now - start) / 86400000) + 1;
  const hundred = Math.ceil(days / 100) * 100;
  const day = new Date(start + (hundred - 1) * 86400000).toISOString().slice(0, 10);
  const first = new Date(start);
  let years = Math.max(1, new Date(now).getUTCFullYear() - first.getUTCFullYear());
  const annual = n => {
    const year = first.getUTCFullYear() + n, month = first.getUTCMonth();
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(first.getUTCDate(), last))).toISOString().slice(0, 10);
  };
  if (annual(years) < today) years++;
  return annual(years) <= day ? {date:annual(years), label:years + "주년"} : {date:day, label:hundred + "일"};
}
function us() {
  if (
    !coupleBusy &&
    Date.now() - coupleLastRefresh > 60_000 &&
    (window.DanduriWeb || window.DanduriNative?.remoteAnalysisAvailable())
  )
    refreshCouple();
  const people = coupleState?.space?.people || [],
    connected = people.length === 2,
    next = upcomingPlan();
  const since = coupleStart()?.body.since;
  const milestone = connected && since && upcomingMilestone(since, seoulDay());
  const together = since ? Math.round((dayValue(seoulDay()) - dayValue(since)) / 86400_000) + 1 : 0;
  const showPhotos = connected && couplePhotosAvailable();
  const photos = showPhotos
    ? '<div class="home-couple-profiles">' +
      people.map(person => homePhotoCard(person, person.seat === coupleState.space.seat)).join("") + "</div>"
    : "";
  const intro = connected
    ? '<section class="relationship-line"><div class="partner-line">' +
      people
        .map((person) =>
          !showPhotos && person.avatar ? '<img src="' + O(person.avatar) + '" alt="" referrerpolicy="no-referrer">' : "",
        )
        .join("") +
      '<div><span class="meta">우리가 함께한 지</span><strong>' +
      h(people.map((person) => person.nickname).join(" · ")) +
      "</strong></div></div>" +
      (together > 0
        ? "<b>D+" + together.toLocaleString("ko-KR") + "</b>"
        : coupleState.space.dateExperience
          ? '<button type="button" id="edit-home-since" class="textlink">시작일 설정</button>'
          : "") +
      "</section>"
    : coupleState?.signed
      ? personalSection(
          "우리 둘의 공간",
          personalRow("couplePartner", "상대방 초대", "링크로 함께 시작하기", "heart"),
        )
      : "";
  personalPage(
    "홈",
    intro + photos + draftResumeButton() +
      (connected ? todayDateSection() : "") +
      (milestone ? '<button type="button" class="textlink wide" id="plan-milestone">' +
        S("heart",16) + h(milestone.date.slice(5).replace("-", ".") + " · 우리 " + milestone.label + " 데이트 계획하기") + "</button>" : "") +
      '<button type="button" class="home-search" data-act="search">' + S("search",22) +
      '<span><strong>어디로 데이트 갈까요?</strong><small>서울의 가게·동네·업종 찾기</small></span>' + S("arrow",18) + '</button>' +
      '<div class="home-journey" aria-label="데이트 준비 순서"><span>장소 찾기</span><i>›</i><span>함께 담기</span><i>›</i><span>일정·추억</span></div>' +
      (connected
        ? '<div class="home-room">' +
          personalRow(
            "sharedSpace",
            "둘만의 공간",
            next && next.body.date > seoulDay() ? "다음 데이트 · " + next.body.title : "함께 갈 곳, 일정, 일기",
            "heart",
          ) +
          "</div>"
        : "") +
      (connected
        ? '<div class="home-quick-actions">' +
          u("sharedShelf", "함께 갈 곳", "secondary", "pin") +
          u("sharedPlans", "우리 캘린더", "secondary", "calendar") +
          "</div>"
        : "") +
      '<div class="home-actions">' +
      u("import", "인스타에서 발견한 곳 담기", "home-action", "ig") +
      "</div>" +
      '<div class="rowactions">' +
      u("mapLinkImport", "지도 링크 가져오기", "textlink", "link") + "</div>" +
      (coupleState?.signed
        ? personalSection("이번 주 가볼 만한 곳", homeWeek(), u("events", "더 보기", "textlink"))
        : ""),
  );
  wireEventImages(Ue);
  homePhotoObserver?.disconnect();
  loadCoupleThumbnails(Ue);
  Ue.querySelectorAll(".home-photo-person").forEach(card => homePhotoObserver?.observe(card));
  if (k("#plan-milestone")) k("#plan-milestone").onclick = () =>
    editCouplePlan(null, {title:"우리 " + milestone.label + " 데이트", date:milestone.date});
  if (k("#edit-home-since")) k("#edit-home-since").onclick = editRelationship;
  if (k("#home-events-retry"))
    k("#home-events-retry").onclick = () => {
      loadEvents();
      us();
    };
  if (coupleState?.signed && (!eventsData || eventsDay !== fe())) loadEvents();
}
