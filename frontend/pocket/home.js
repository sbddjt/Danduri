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
  return personalSection(remaining === 0 ? "오늘 데이트" : "다가오는 데이트",
    '<button type="button" class="home-date" data-act="dateDay" data-id="' + O(plan.id) + '">' +
    '<time class="home-date-calendar" datetime="' + O(date) + '" aria-label="' + O(homeMonthDay(date)) + '"><span>' +
    Number(date.slice(5, 7)) + '월</span><strong>' + Number(date.slice(8, 10)) +
    '</strong></time><span class="home-date-copy"><strong>' + h(title) + '</strong><small>' + h(summary) +
    '</small></span><span aria-hidden="true">' + S("chevron", 15) + '</span></button>',
    remaining > 0 ? '<span class="home-date-countdown">D-' + remaining + '</span>' : "");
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
  const name = person.nickname || (own ? "나" : "상대");
  const photo = profilePhotoRecord(person.seat);
  const image = photo?.body.hasPhoto
    ? '<img alt="" decoding="async" data-profile-seat="' + person.seat + '" data-photo-revision="' + photo.revision + '">'

    : person.avatar ? '<img alt="" decoding="async" referrerpolicy="no-referrer" src="' + O(person.avatar) + '">' : "";
  const chosenBy = photo?.body.hasPhoto && photo.body.by !== person.seat
    ? coupleState.space.people.find((member) => member.seat === photo.body.by)?.nickname : "";
  const caption = own ? "내 사진 고르기" : "상대 사진 골라주기";
  const contents = '<span class="home-photo-frame"><span class="home-photo-placeholder">' + S("image", 23) +
    '<span>' + (couplePhotosAvailable() ? caption : "사진이 아직 없어요") + '</span></span>' + image +
    '</span><strong>' + h(name) + '</strong>' +
    (chosenBy ? '<small>' + h(chosenBy) + '님이 고른 사진</small>' : '');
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
}

const homePhotoObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
  for (const entry of entries) entry.target.classList.toggle("home-photo-visible", entry.isIntersecting);
}) : null;
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("home-motion-paused", document.hidden);
});
document.documentElement.classList.toggle("home-motion-paused", document.hidden);

function us() {
  if (
    !coupleBusy &&
    Date.now() - coupleLastRefresh > 60_000 &&
    (window.DanduriWeb || window.DanduriNative?.remoteAnalysisAvailable())
  )
    refreshCouple();
  const people = coupleState?.space?.people || [];
  const connected = people.length === 2;
  const today = seoulDay();
  const since = coupleStart()?.body.since;
  const together = since ? (dayValue(today) - dayValue(since)) / 86400_000 + 1 : 0;
  const milestone = together > 0 ? Math.ceil(together / 100) * 100 : 0;
  const number = (value) => value.toLocaleString("ko-KR");
  const anniversary = milestone === together ? "오늘은 " + number(together) + "일 기념일" :
    number(milestone) + "일 기념일까지 D-" + number(milestone - together);
  const intro = connected
    ? '<section class="home-relationship" aria-label="커플 프로필">' +
      (together > 0
        ? '<div class="home-together-days"><span>우리가 함께한 지</span><b>' + number(together) + '<small class="home-day-unit">일</small></b><small>' + h(anniversary) + '</small></div>'
        : coupleState.space.dateExperience
          ? '<button type="button" id="edit-home-since" class="textlink">시작일 설정</button>'
          : "") +
      '<div class="home-quick-date">' + u("coupleNewPlan", "일정 만들기", "secondary", "calendar") +
      '</div><div class="home-couple-profiles">' +
      [...people].sort((a, b) => Number(b.seat === coupleState.space.seat) - Number(a.seat === coupleState.space.seat))
        .map((person) => homePhotoCard(person, person.seat === coupleState.space.seat)).join("") +
      '</div></section>'
    : coupleState?.signed
      ? '<section class="home-solo"><div class="home-solo-profile"><span class="couple-avatar" aria-hidden="true">' +
          h(Array.from(coupleState.nickname || "")[0] || "") + '</span><div><strong>' + h(coupleState.nickname) +
          '</strong><small>아직 연결된 상대가 없어요</small></div></div>' +
          u("couplePartner", "상대방 초대", "primary wide", "heart") + '</section>'
      : "";
  Ue.innerHTML = '<div class="personal-page home-page"><h1 class="visually-hidden">홈</h1>' +
    '<div class="home-personalized" data-profile-theme="sky">' + intro +
    '<div class="home-actions">' +
    u("screenshotCourse", "스크린샷으로 장소 찾기", "home-action", "camera") +
    '</div>' +
    (connected ? homeNextDate(upcomingPlan(), today) + recentMemories() : "") + '</div></div>';
  if (k("#edit-home-since")) k("#edit-home-since").onclick = editRelationship;
  loadCoupleThumbnails(Ue);
  for (const photo of Ue.querySelectorAll(".home-photo-person")) homePhotoObserver?.observe(photo);
}
