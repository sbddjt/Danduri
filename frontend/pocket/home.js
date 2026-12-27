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
function homeMonthDay(date) {
  return Number(date.slice(5, 7)) + "월 " + Number(date.slice(8, 10)) + "일";
}

function homeNextDate(plan, today) {
  if (!plan) {
    return personalSection("다가오는 데이트",
      '<p class="home-empty-note">아직 예정된 데이트가 없어요.</p>');
  }
  const { date, title, start, stops } = plan.body;
  const remaining = (dayValue(date) - dayValue(today)) / 86400_000;
  const weekday = new Intl.DateTimeFormat("ko-KR", { timeZone: "UTC", weekday: "long" });
  const [hour, minute] = (start || "").split(":").map(Number);
  const time = start ? (hour < 12 ? "오전 " : "오후 ") + (hour % 12 || 12) + "시" + (minute ? " " + minute + "분" : "") : "";
  const summary = [[weekday.format(dayValue(date)), time].filter(Boolean).join(" "),
    stops?.length ? "장소 " + stops.length + "곳" : ""].filter(Boolean).join(" · ");
  return personalSection(remaining === 0 ? "오늘의 데이트" : "다가오는 데이트",
    '<button type="button" class="home-date" data-act="dateDay" data-id="' + O(plan.id) + '">' +
    '<time class="home-date-calendar" datetime="' + O(date) + '" aria-label="' + O(homeMonthDay(date)) + '"><span>' +
    Number(date.slice(5, 7)) + '월</span><strong>' + Number(date.slice(8, 10)) +
    '</strong></time><span class="home-date-copy">' +
    '<strong>' + h(title) + '</strong><small>' + h(summary) +
    '</small></span><span class="home-date-tail"><span class="home-date-countdown">' + (remaining ? "D-" + remaining : "오늘") +
    '</span><span aria-hidden="true">' + S("chevron", 15) + '</span></span></button>',
    '<button type="button" class="textlink home-date-all" data-act="sharedPlans" aria-label="데이트 일정 전체 보기">전체 보기' + S("chevron", 14) + '</button>');
}

function recentMemories() {
  const memories = sharedItems("diary").sort((a, b) => b.body.date.localeCompare(a.body.date) || b.updated - a.updated);
  if (!memories.length) return "";
  const photos = new Map();
  for (const part of sharedItems("part")) {
    const photo = part.body.album?.[0] || (part.body.photo ? part.id : "");
    if (photo && !photos.has(part.body.diary)) photos.set(part.body.diary, photo);
  }
  const illustrated = memories.filter((memory) => photos.has(memory.id));
  const rows = (illustrated.length ? illustrated : memories).slice(0, 2).map((memory) => {
    const photo = photos.get(memory.id);
    return '<button class="home-memory" type="button" data-act="sharedMemory" data-id="' + O(memory.id) + '">' +
      (photo ? '<img alt="" decoding="async" data-memory-thumb="' + O(photo) + '">' : '') +
      '<strong>' + h(memory.body.title) + '</strong><small>' + h(homeMonthDay(memory.body.date)) + '</small></button>';
  }).join("");
  return personalSection("우리의 추억", '<div class="home-memories">' + rows + '</div>',
    '<button type="button" class="textlink home-memory-all" data-act="sharedMemories" aria-label="우리의 추억 전체 보기">전체 보기' + S("chevron", 14) + '</button>');
}
function homePhotoCard(person, own) {
  const name = own ? (person.nickname || "나") : (profilePartnerName() || person.nickname);
  const photo = profilePhotoRecord(person.seat);
  const media = profileAvatarMedia(!own);
  const image = photo?.body.hasPhoto
    ? '<img alt="" decoding="async" data-profile-seat="' + person.seat + '" data-photo-revision="' + photo.revision + '">'
    : media?.present ? profileMediaImage(own ? "avatar" : "partner-avatar")
    : person.avatar ? '<img alt="" decoding="async" referrerpolicy="no-referrer" src="' + O(person.avatar) + '">' : "";
  const caption = own ? "내 사진 고르기" : "상대 사진 골라주기";
  const contents = '<span class="home-photo-frame"><span class="home-photo-placeholder">' + S("image", 23) +
    '<span>' + (couplePhotosAvailable() ? caption : "사진이 아직 없어요") + '</span></span>' + image +
    '</span><strong>' + h(name) + '</strong>';
  const actionable = image || couplePhotosAvailable();
  return '<div class="home-photo-person">' + (actionable
    ? '<button type="button" class="home-photo-button home-polaroid" data-act="homePhoto" data-id="' + person.seat +
      '" aria-label="' + O(image ? name + " 사진 크게 보기" : caption) + '">' + contents + '</button>'
    : '<div class="home-polaroid">' + contents + '</div>') + '</div>';
}

function openHomePhoto(seat, button) {
  const image = button.querySelector("img");
  if (!image) return chooseCouplePhoto(seat);
  const name = button.querySelector("strong").textContent;
  E(name + "의 사진", '<figure class="home-photo-viewer"></figure>' +
    (couplePhotosAvailable() ? u("chooseProfilePhoto", "사진 바꾸기", "secondary wide", "image", seat) : ""),
    "homePhoto");
  const preview = image.cloneNode();
  preview.alt = name + "의 사진";
  F.querySelector(".home-photo-viewer").append(preview);
  loadCoupleThumbnails(F);
  loadProfileMedia(F);
}

function homeAnniversaryDates(today) {
  const occasions = [
    ["valentine", "밸런타인데이", "02-14"],
    ["white", "화이트데이", "03-14"],
    ["pepero", "빼빼로데이", "11-11"],
    ["christmas", "크리스마스", "12-25"],
  ];
  return [
    ...profileAnniversaryDates(today).filter((entry) => entry.next >= today),
    ...occasions.map(([id, title, date]) => ({id, title, next: profileNextYear("2000-" + date, today)})),
  ].sort((a, b) => a.next.localeCompare(b.next));
}

function homeAnniversaries(today) {
  const [{id, title, next}] = homeAnniversaryDates(today);
  const gap = (dayValue(next) - dayValue(today)) / profileDay;
  return '<section class="home-anniversary-section"><button type="button" class="home-anniversary-row" ' +
    'data-act="profileAnniversaries" data-anniversary="' + O(id) + '"><span class="home-anniversary-icon" aria-hidden="true">' +
    S("calendar", 19) + '</span><span class="home-anniversary-copy"><span>다가오는 기념일</span><strong>' + h(title) +
    '</strong></span><span class="home-anniversary-timing"><b>' + (gap ? "D-" + gap : "오늘") +
    '</b><time datetime="' + O(next) + '">' + h(homeMonthDay(next)) + '</time></span>' +
    '<span aria-hidden="true">' + S("chevron", 14) + '</span></button></section>';
}

const homePhotoObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
  for (const entry of entries) entry.target.classList.toggle("home-photo-visible", entry.isIntersecting);
}) : null;
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("home-motion-paused", document.hidden);
});
document.documentElement.classList.toggle("home-motion-paused", document.hidden);

function homePersonalized(prefs, today) {
  const people = coupleState?.space?.people || [];
  const connected = people.length === 2;
  const since = coupleStart()?.body.since;
  const together = since ? (dayValue(today) - dayValue(since)) / 86400_000 + 1 : 0;
  const count = together > 0 ? profileCount(prefs.count, together, since, today) : "";
  const countLabel = count.endsWith("일")
    ? h(count.slice(0, -1)) + '<small class="home-day-unit">일</small>'
    : h(count);
  const plan = prefs.today === false ? upcomingPlan({afterToday: true}) : upcomingPlan();
  const visiblePlan = plan && (plan.body.date === today || prefs.next !== false) ? plan : null;
  const own = connected ? people.find((person) => person.seat === coupleState.space.seat) : null;
  const partner = connected ? people.find((person) => person.seat !== coupleState.space.seat) : null;
  const intro = connected
    ? '<section class="home-relationship" aria-label="커플 프로필">' +
      (together > 0
        ? '<div class="home-together-days"><span>우리가 함께한 지</span><b>' + countLabel + '</b>' +
          '</div>'
        : coupleState.space.dateExperience
          ? '<button type="button" id="edit-home-since" class="textlink">시작일 설정</button>'
          : "") +
      '<div class="home-quick-date">' +
      u("coupleNewPlan", "일정 만들기", "secondary", "calendar") +
      '</div><div class="home-couple-profiles">' + homePhotoCard(own, true) + homePhotoCard(partner, false) + '</div></section>'
    : coupleState?.signed
      ? '<section class="home-solo"><div class="home-solo-profile">' + profileAvatar(null) +
          '<div><strong>' + h(coupleState.nickname) +
          '</strong><small>아직 연결된 상대가 없어요</small></div></div>' +
          u("couplePartner", "상대방 초대", "primary wide", "heart") + '</section>'
      : "";
  return '<div class="home-personalized" data-profile-theme="' + profileTheme(prefs.theme) + '">' +
    (connected ? profileHomeBackdrop() : "") + intro +
    (connected ? (visiblePlan || (!plan && prefs.next !== false) ? homeNextDate(visiblePlan, today) : "") +
      (prefs.anniversary !== false ? homeAnniversaries(today) : "") : "") + '</div>';
}
function us() {
  if (!coupleBusy && Date.now() - coupleLastRefresh > 60_000 &&
      (window.DanduriWeb || window.DanduriNative?.remoteAnalysisAvailable())) refreshCouple();
  const connected = coupleState?.space?.people?.length === 2;
  Ue.innerHTML = '<div class="personal-page home-page"><h1 class="visually-hidden">홈</h1>' +
    homePersonalized(profilePrefs(), seoulDay()) +
    (connected ? incomingProposals() + recentMemories() + pushOffer() : "") + '</div>';
  if (k("#edit-home-since")) k("#edit-home-since").onclick = editRelationship;
  loadCoupleThumbnails(Ue);
  loadProfileMedia(Ue);
  for (const photo of Ue.querySelectorAll(".home-photo-person")) homePhotoObserver?.observe(photo);
}
