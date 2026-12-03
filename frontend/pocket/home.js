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
function recentMemories() {
  const memories = sharedItems("diary").sort((a, b) => b.body.date.localeCompare(a.body.date) || b.updated - a.updated).slice(0, 2);
  if (!memories.length) return "";
  const parts = sharedItems("part");
  const rows = memories.map((memory) => {
    const part = parts.find((entry) => entry.body.diary === memory.id && (entry.body.album?.length || entry.body.photo));
    const photo = part?.body.album?.[0] || (part?.body.photo ? part.id : "");
    return '<button class="home-memory" type="button" data-act="sharedMemory" data-id="' + O(memory.id) + '">' +
      (photo ? '<img alt="" data-memory-thumb="' + O(photo) + '">' : '') +
      '<strong>' + h(memory.body.title) + '</strong><small>' + h(memory.body.date) + '</small></button>';
  }).join("");
  return personalSection("최근 추억", '<div class="home-memories">' + rows + '</div>',
    u("sharedMemories", "전체 보기", "textlink"));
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
  const together = since ? Math.round((dayValue(seoulDay()) - dayValue(since)) / 86400_000) + 1 : 0;
  const intro = connected
    ? '<section class="home-relationship"><div class="home-couple-profiles">' +
      people.map(coupleProfile).join('<span class="home-couple-heart" aria-hidden="true">' + S("heart", 18) + '</span>') + '</div>' +
      (together > 0
        ? '<div class="home-together-days"><span>우리가 함께한 지</span><b>D+' + together.toLocaleString("ko-KR") + '</b></div>'
        : coupleState.space.dateExperience
          ? '<button type="button" id="edit-home-since" class="textlink">시작일 설정</button>'
          : "") +
      "</section>"
    : coupleState?.signed
      ? '<section class="home-solo"><div class="home-solo-profile"><span class="couple-avatar" aria-hidden="true">' +
          h(Array.from(coupleState.nickname || "")[0] || "") + '</span><div><strong>' + h(coupleState.nickname) +
          '</strong><small>아직 연결된 상대가 없어요</small></div></div>' +
          u("couplePartner", "상대방 초대", "primary wide", "heart") + '</section>'
      : "";
  personalPage(
    "홈",
    intro +
      (connected
        ? (todayDateSection(false) || nextDateSection(next)) + recentMemories()
        : ""),
  );
  if (k("#edit-home-since")) k("#edit-home-since").onclick = editRelationship;
  loadCoupleThumbnails(Ue);
}
