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
    '<div role="status" class="wait-cards" aria-label="' + O(label) + '">' +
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
        else if (previous?.startsWith("event:")) openEvent(previous.slice(6));
        else { Se(); if (n.tab === "explore") showExplorerPanel(); }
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
function homeDateCard() {
  const today = seoulDay();
  const plans = plansByDate().filter(item => item.body.date === today);
  const current = plans.find(item => !item.body.completed && currentDestination(item)) ||
    plans.find(item => !item.body.completed);
  const completed = plans.reverse().find(item => item.body.completed && !memoryForPlan(item));
  const draft = storedDateDraft();
  const card = (label, title, detail, action) =>
    '<article class="next-card home-date">'+(label?'<div class="home-date-label">'+S("calendar",18)+h(label)+'</div>':"")+
    '<strong>'+h(title)+'</strong>'+
    (detail ? '<small>'+h(detail)+'</small>' : '')+action+'</article>';
  const info = body => [shortDay(body.date), body.start, body.stops?.length && body.stops.length+"곳"].filter(Boolean).join(" · ");
  if (current) {
    const destination = currentDestination(current);
    const course = u("dateDay","오늘의 코스 보기",destination ? "textlink" : "primary wide","",current.id);
    if (destination) {
      const target = "https://map.kakao.com/link/to/"+encodeURIComponent(destination.name)+","+destination.lat+","+destination.lng;
      return card("다음 장소는 여기예요", destination.name, current.body.title,
        '<div class="home-route">'+course+'<a data-ext class="primary" href="'+O(target)+'">길찾기</a></div>');
    }
    return card("오늘은 만나는 날이에요 ♡",current.body.title,info(current.body),course);
  }
  if (completed && coupleState.space.dateExperience)
    return card("오늘 하루는 어땠나요?", completed.body.title, "",
      u("pastDateMemory","추억 남기기","primary wide","",completed.id));
  if (draft?.body)
    return card("작성 중 · 아직 공유 전",draft.body.title || "작성 중인 데이트",info(draft.body),
      u("resumeDateDraft","이어서 계획하기","primary wide"));
  const next = upcomingPlan();
  if (!next) return card("","다음에는 어디로 갈까요?","",u("plans","데이트 계획하기","primary wide"));
  const days = Math.round((dayValue(next.body.date)-dayValue(today))/86400000);
  const {title,date,start,stops} = next.body;
  const [hour,minute] = (start || "").split(":").map(Number);
  const time = start && (hour < 12 ? "오전 " : "오후 ") + (hour%12 || 12) + "시" + (minute ? " "+minute+"분" : "");
  const summary = [shortDay(date),time,stops?.length && "장소 "+stops.length+"곳"].filter(Boolean).join(" · ");
  return '<button type="button" class="next-card home-date confirmed-date" data-act="viewPlan" data-id="'+O(next.id)+'">'+
    '<span class="home-date-label">'+S("calendar",18)+'다음 데이트<b>D-'+days+'</b></span>'+
    '<strong>'+h(title)+S("chevron",20)+'</strong><small>'+h(summary)+'</small></button>';
}

function partnerUpdates(readIds = readNoticeIds()) {
  const {seat, people} = coupleState.space;
  if (!people.some(person => person.seat === seat)) return null;
  const partner = people.find(person => person.seat && person.seat !== seat);
  if (!partner) return null;
  const excluded = new Set(sharedItems("plan").flatMap(item => (item.body.stops || []).map(stop => stop.id)));
  for (const stop of storedDateDraft()?.body?.stops || []) excluded.add(stop.id);
  const read = new Set(readIds);
  const now = Date.now();
  const hearts = sharedItems("heart");
  for (const {body} of hearts) if (body.visited) excluded.add(body.place.id);
  const fresh = hearts.filter(({id,body}) =>
    body.seat === partner.seat && body.place?.id && Number.isFinite(body.savedAt) &&
    body.savedAt <= now && now-body.savedAt < 30*86400_000 &&
    !read.has("place:"+id+":"+body.savedAt) && !excluded.has(body.place.id)
  ).sort((a,b) => b.body.savedAt-a.body.savedAt);
  const places = [...new Map(fresh.map(row => [row.body.place.id, row.body.place])).values()];
  return places.length ? {partner, places, minutes: Math.floor((now-fresh[0].body.savedAt)/60000)} : null;
}

function showPartnerPlaces() {
  const updates = pairReady() && partnerUpdates(k(".partner-news")?.readBeforeJump);
  if (!updates) return us();
  E("함께 가고 싶은 곳", updates.places.map(place =>
    personalRow("couplePlace", place.name, [le[place.group], G[place.area]?.name].filter(Boolean).join(" · "),
      place.group, place.id)).join(""), "partnerPlaces");
}

function partnerNews() {
  const updates = partnerUpdates();
  if (!updates) return "";
  const {partner, places, minutes} = updates;
  const place = places[0], extra = places.length-1;
  const age = minutes < 1 ? "방금 전" : minutes < 60 ? minutes+"분 전" :
    minutes < 1440 ? Math.floor(minutes/60)+"시간 전" : Math.floor(minutes/1440)+"일 전";
  const region = place.neighborhood || place.district || G[place.area]?.name;
  const detail = [le[place.group],region,age].filter(Boolean).join(" · ");
  const name = partner.nickname || "상대방";
  const last = name.charCodeAt(name.length-1);
  const subject = last >= 0xac00 && last <= 0xd7a3 ? name+((last-0xac00)%28 ? "이" : "가") : name+" 님이";
  return '<section class="partner-news"><div class="partner-heading"><h2>'+S("heart",18)+h(subject)+
    ' 함께 가고 싶은 곳</h2>'+
    (extra ? '<button type="button" class="textlink" id="partner-more">모두 보기'+S("chevron",15)+'</button>' : "")+
    '</div><div class="partner-place"><button type="button" class="partner-detail" data-act="couplePlace" data-id="'+O(place.id)+'">'+
    miniArt(place)+'<span><strong>'+h(place.name)+'</strong><small>'+h(detail)+'</small></span></button>'+
    '<button type="button" class="partner-add" data-act="homeAddPlace" data-id="'+O(place.id)+'" aria-label="'+
    O(place.name+' 데이트에 담기')+'">'+S("plus",22)+'</button></div></section>';
}

function addPartnerPlace(id) {
  if (!pairReady()) return;
  const place = sharedItems("heart").find(item => item.body.seat !== coupleState.space.seat && item.body.place.id === id)?.body.place;
  if (!place) return N("함께 저장한 장소를 다시 확인해 주세요.");
  const draft = storedDateDraft();
  if (!draft) return pickPlanForPlace(place);
  const item = draft.item ? sharedItems("plan").find(row => row.id === draft.item) : null;
  if (draft.item && item?.revision !== draft.revision) return resumeDateDraft();
  if (draft.body.stops.length >= 10) return N("작성 중인 일정에는 10곳까지 담을 수 있어요.");
  editCouplePlan(item,{...draft.body,resume:true,add:{...dateStopPayload(place),minutes:45,cost:-1}});
}

F.addEventListener("close", () => {
  if (F.open || n.tab !== "home" || !pairReady()) return;
  const news = k(".partner-news");
  if (n.dialogKey === "notifications" && news?.readBeforeJump) {
    news.querySelector(".partner-detail").focus({preventScroll:true});
    news.scrollIntoView({block:"center"});
    return;
  }
  if (n.dialogKey === "homePhoto" || n.dialogKey === "partnerPlaces") return;
  us();
});

function us() {
  if (
    !coupleBusy &&
    Date.now() - coupleLastRefresh > 60_000 &&
    (window.DanduriWeb || window.DanduriNative?.remoteAnalysisAvailable())
  )
    refreshCouple();
  const people = coupleState?.space?.people || [],
    connected = pairReady();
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
      '<div><span class="meta">우리가 함께한 지</span>' +
      (showPhotos ? "" : "<strong>" + h(people.map(person => person.nickname).join(" · ")) + "</strong>") +
      "</div></div>" +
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
  const hadNews = !!k(".partner-news");
  personalPage(
    "홈",
    intro + photos +

      (milestone ? '<button type="button" class="textlink wide" id="plan-milestone">' +
        S("heart",17) + "<span>" + h(milestoneMessage(milestone)).replace(milestone.label, "<b>"+h(milestone.label)+"</b>") +
        "</span>" + (milestone.date === seoulDay() ? S("sparkle",17) : "") + "</button>" : "") +
      (connected ? homeDateCard() + partnerNews() : ""),
  );
  if (!hadNews) k(".partner-news")?.classList.add("news-arrival");
  homePhotoObserver?.disconnect();
  loadCoupleThumbnails(Ue);
  Ue.querySelectorAll(".home-photo-person").forEach(card => homePhotoObserver?.observe(card));
  if (k("#partner-more")) k("#partner-more").onclick = showPartnerPlaces;
  if (k("#plan-milestone")) k("#plan-milestone").onclick = () =>
    editCouplePlan(null, {title:"우리 " + milestone.label + " 데이트", date:milestone.date});
  if (k("#edit-home-since")) k("#edit-home-since").onclick = editRelationship;
}
