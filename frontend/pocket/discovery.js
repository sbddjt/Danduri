const eventsSource = "https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do";
let eventsData = null;
let eventsDay = "";
let eventsRequest = 0;
let discoveryFeed = "events";
const eventFilters = { period: "all", district: "", kind: "", free: false };

function weekCards() {
  const today = seoulDay(),
    now = new Date(dayValue(today));
  const sunday = new Date(now.getTime() + ((7 - now.getUTCDay()) % 7) * 86400_000).toISOString().slice(0, 10);
  if (!eventsData || eventsDay !== fe() || eventsData.status === "loading")
    return eventLoading("이번 주 행사를 불러오는 중이에요.");
  if (eventsData.status !== "ok")
    return '<p class="meta">행사 정보를 불러오지 못했어요.</p><button type="button" class="textlink" id="week-retry">다시 시도</button>';
  const rows = orderEvents(
    (eventsData.events || []).filter((event) => event.end >= today && event.start <= sunday),
  ).slice(0, 2);
  return rows.length ? eventCards(rows, today) : '<p class="meta">이번 주에 표시할 행사가 없어요.</p>';
}

function renderWeek() {
  const section = k("#discovery-week");
  if (!section) return;
  section.innerHTML = personalSection("이번 주 가볼 만한 곳", weekCards(), u("events", "더 보기", "textlink"));
  wireEventImages(section);
  const retry = k("#week-retry");
  if (retry) retry.onclick = loadEvents;
}
function discoveryPage() {
  const categories = [
    ["events", "공연·행사", "culture"], ["movies", "영화", "experience"],
    ["food", "맛집", "food"], ["cafe", "카페", "cafe"], ["experience", "놀거리", "walk"],
  ];
  personalPage("둘러보기",
    '<div class="discover-search">' + u("explore","동네, 장소, 업종 검색","","search") +
    u("saved","저장","","bookmark") + '</div>' +
    '<div class="discover-types">' + categories.map(([key,label,icon]) =>
      '<button type="button" data-find="'+key+'"><i>'+S(icon,23)+'</i>'+label+'</button>'
    ).join("") + '</div>' +
    '<div id="discovery-week"></div>' +
    '<div class="discover-links">'+u("mapLinkImport","지도 링크 가져오기","textlink","link")+
      u("import","인스타에서 담기","textlink","ig")+'</div>');
  for (const button of Ue.querySelectorAll("[data-find]")) button.onclick = () => {
    const key = button.dataset.find;
    if (key === "events" || key === "movies") {
      discoveryFeed = key;
      H("events");
    } else {
      resetExplorer();
      explorer.group = key;
      H("explore");
    }
  };
  if (!eventsData || eventsDay !== fe()) loadEvents();
  else renderWeek();
}

function loadEvents() {
  eventsDay = fe();
  eventsData =
    typeof analysisBridge()?.loadEvents === "function"
      ? { status: "loading", events: [] }
      : { status: "not_configured", events: [] };
  if (n.tab === "discover") renderWeek();
  else renderEvents();
  if (eventsData.status === "loading") analysisBridge().loadEvents(++eventsRequest);
}
window.danduriEventsResult = (id, raw) => {
  if (id !== eventsRequest) return;
  try {
    eventsData = JSON.parse(raw);
  } catch {
    eventsData = { status: "unavailable", events: [] };
  }
  if (n.tab === "events") renderEvents();
  if (n.tab === "discover") renderWeek();
};
function eventsPage() {
  if (!eventsData || eventsDay !== fe()) loadEvents();
  else renderEvents();
}
function eventOptions(values, selected) {
  return values
    .map(
      ([value, label]) =>
        '<option value="' +
        O(value) +
        '"' +
        (selected === value ? " selected" : "") +
        ">" +
        h(label) +
        "</option>",
    )
    .join("");
}
function eventsInPeriod(events) {
  const today = fe();
  const day = new Date(today + "T00:00:00Z");
  const saturday = new Date(day);
  saturday.setUTCDate(day.getUTCDate() + (day.getUTCDay() === 0 ? -1 : 6 - day.getUTCDay()));
  const sunday = new Date(saturday);
  sunday.setUTCDate(saturday.getUTCDate() + 1);
  const last = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  const first = eventFilters.period === "weekend" ? saturday.toISOString().slice(0, 10) : today;
  const end =
    eventFilters.period === "weekend"
      ? sunday.toISOString().slice(0, 10)
      : eventFilters.period === "month"
        ? last
        : eventFilters.period === "today"
          ? today
          : "9999-12-31";
  return events.filter(
    (event) =>
      event.end >= today &&
      event.end >= first &&
      event.start <= end &&
      (eventFilters.period !== "running" || event.start <= today) &&
      (eventFilters.period !== "upcoming" || event.start > today) &&
      (!eventFilters.district || event.district === eventFilters.district) &&
      (!eventFilters.kind || event.kind === eventFilters.kind) &&
      (!eventFilters.free || event.free),
  );
}
function renderEvents() {
  if (n.tab !== "events") return;
  const events = eventsData.events || [];
  const movies = Array.isArray(eventsData.movies) ? eventsData.movies : [];
  const boxOffice = eventsData.box_office;
  const recentMovies = Array.isArray(boxOffice?.movies) ? boxOffice.movies : [];
  const hasMovies = Boolean(movies.length || recentMovies.length);
  const source = '<p class="personal-empty">' + T(eventsSource, "출처 · 서울 열린데이터광장") + "</p>";
  const showMovies = hasMovies && (discoveryFeed === "movies" || !events.length);
  const explore =
    hasMovies && events.length
      ? '<div class="shelf-tabs" aria-label="탐색 종류">' +
        [
          ["events", "행사"],
          ["movies", "영화"],
        ]
          .map(
            ([feed, label]) =>
              '<button type="button" class="chip" data-feed="' +
              feed +
              '" aria-pressed="' +
              ((feed === "movies") === Boolean(showMovies)) +
              '">' +
              label +
              "</button>",
          )
          .join("") +
        "</div>"
      : "";
  function wireFeeds() {
    Ue.querySelectorAll("[data-feed]").forEach(
      (button) =>
        (button.onclick = () => {
          discoveryFeed = button.dataset.feed;
          renderEvents();
          Ue.querySelector('[aria-pressed="true"][data-feed]')?.focus();
        }),
    );
  }
  if (eventsData.status === "ok" && discoveryFeed === "movies" && !hasMovies) {
    personalPage("영화", '<p class="personal-empty">지금은 상영 정보를 불러올 수 없어요.</p>' +
      u("retryEvents","다시 불러오기","textlink") + u("events","공연·행사 보기","secondary wide"));
    return;
  }
  if (showMovies) {
    const entries = recentMovies.length ? recentMovies : movies;
    const credit = entries.some((movie) => movie.image)
      ? '<aside class="movie-credit" aria-label="영화 데이터 출처"><img src="./tmdb-credit.svg" alt="TMDB" width="56">' +
        "<p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p></aside>"
      : "";
    const count = (value) => (Number.isSafeInteger(value) ? value.toLocaleString("ko-KR") + "명" : "");
    personalPage(
      "둘러보기",
      explore +
        "<h2>" +
        (recentMovies.length ? "일별 박스오피스" : "국내 상영작") +
        "</h2>" +
        (recentMovies.length
          ? '<p class="meta">' + h(boxOffice.day) + " 국내 극장 관객 집계 · 영화진흥위원회 KOBIS</p>"
          : "") +
        '<div class="event-cards">' +
        entries
          .map(
            (movie) =>
              '<button type="button" class="event-card" data-movie="' +
              O(movie.id) +
              '">' +
              (movie.image
                ? '<img class="event-card-image movie-card-image" src="' +
                  O(movie.image) +
                  '" alt="" loading="lazy" referrerpolicy="no-referrer">'
                : moviePosterPlaceholder().outerHTML) +
              '<span class="event-card-copy"><strong>' +
              h(movie.title) +
              "</strong>" +
              (movie.audience
                ? '<small class="meta">' +
                  h(
                    [movie.rank ? movie.rank + "위" : "", count(movie.audience) + " 관람"]
                      .filter(Boolean)
                      .join(" · "),
                  ) +
                  "</small>"
                : "") +
              "</span></button>",
          )
          .join("") +
        "</div>" +
        credit,
    );
    wireEventImages(Ue);
    wireFeeds();
    Ue.querySelectorAll("[data-movie]").forEach(
      (button) =>
        (button.onclick = () => {
          const movie = entries.find((item) => String(item.id) === button.dataset.movie);
          const details = [
            ["개봉일", movie.release],
            ["장르", movie.genres],
            ["상영 시간", movie.runtime ? movie.runtime + "분" : ""],
            ["관람 등급", movie.classification],
            ["감독", movie.directors],
            ["일일 관객", count(movie.audience)],
            ["누적 관객", count(movie.total)],
            ["상영 횟수", movie.showings ? movie.showings.toLocaleString("ko-KR") + "회" : ""],
          ].filter(([, value]) => value);
          E(
            movie.title,
            (movie.image
              ? '<img class="event-poster" src="' +
                O(movie.image) +
                '" alt="' +
                O(movie.title) +
                ' 포스터" referrerpolicy="no-referrer">'
              : "") +
              (details.length
                ? '<dl class="event-details">' +
                  details
                    .map(([label, value]) => "<dt>" + h(label) + "</dt><dd>" + h(value) + "</dd>")
                    .join("") +
                  "</dl>"
                : "") +
              '<p class="meta">상영 시간과 예매는 극장에서 확인해 주세요.</p>' +
              '<button type="button" class="primary wide" id="movie-save">관심 영화 저장</button>' +
              '<button type="button" class="secondary wide" id="movie-plan">영화 데이트 일정 만들기</button>',
            "movie",
          );
          wireEventImages(F);
          k('#movie-save').onclick = () => saveDiscovery('movie',movie);
          k('#movie-plan').onclick = () => {
            if (!pairReady()) return coupleState?.signed ? openCouplePartner() : openCoupleLogin();
            editCouplePlan(null,{title:(movie.title+' 영화 데이트').slice(0,72),placeHint:'관람할 영화관을 검색해 골라 주세요.'});
          };
        }),
    );
    return;
  }
  if (eventsData.status !== "ok") {
    const loading = eventsData.status === "loading";
    if (loading) {
      personalPage("둘러보기", eventLoading("서울 행사 일정을 불러오는 중이에요."));
      return;
    }
    const message =
      eventsData.status === "not_configured"
        ? "서울 행사 목록을 앱에서 아직 볼 수 없어요."
        : "지금은 행사 일정을 불러올 수 없어요.";
    personalPage(
      "둘러보기",
      '<button type="button" class="home-search" data-act="search">' + S("search",22) + '<span><strong>서울 장소 찾아보기</strong><small>가게 이름이나 동네로 검색해 보세요</small></span></button>' +
      '<p class="personal-empty" role="status">' +
        message +
        "</p>" +
        u("retryEvents", "다시 불러오기", "textlink", "") +
        (eventsData.reason === "beta_access_required"
          ? u("openCoupleLogin", "로그인", "textlink", "lock")
          : "") +
        source,
    );
    return;
  }
  const districts = [...new Set(events.map((event) => event.district))].sort((a, b) =>
    a.localeCompare(b, "ko"),
  );
  const kinds = ["전시", "축제", "팝업", "공연·기타", "체험"].filter((kind) =>
    events.some((event) => event.kind === kind),
  );
  if (eventFilters.kind && !kinds.includes(eventFilters.kind)) eventFilters.kind = "";
  if (eventFilters.district && !districts.includes(eventFilters.district)) eventFilters.district = "";
  const freshness = eventsData.stale
    ? '<p class="meta" role="status">' +
      h(eventsData.as_of || "") +
      "에 확인한 행사예요. 방문 전 공식 안내를 확인해 주세요.</p>"
    : "";
  personalPage(
    "둘러보기",
    explore +
      '<div class="events-filters"><label class="field">기간<select id="events-period">' +
      eventOptions(
        [
          ["all", "진행 중·예정"],
          ["running", "진행 중"],
          ["upcoming", "예정"],
          ["today", "오늘"],
          ["weekend", "이번 주말"],
          ["month", "이번 달"],
        ],
        eventFilters.period,
      ) +
      "</select></label>" +
      '<label class="field">지역<select id="events-district">' +
      eventOptions([["", "서울 전체"], ...districts.map((d) => [d, d])], eventFilters.district) +
      "</select></label>" +
      '<label class="field">종류<select id="events-kind">' +
      eventOptions([["", "모든 행사"], ...kinds.map((kind) => [kind, kind])], eventFilters.kind) +
      "</select></label>" +
      '<label class="event-free"><input type="checkbox" id="events-free" ' +
      (eventFilters.free ? "checked" : "") +
      "> 무료만</label></div>" +
      freshness +
      '<section id="event-list" aria-live="polite"></section>' +
      source,
  );
  let visible = 30;
  function showList() {
    const selected = orderEvents(eventsInPeriod(events));
    const today = fe();
    const list = k("#event-list");
    list.innerHTML = selected.length
      ? eventCards(selected.slice(0, visible), today)
      : '<p class="personal-empty">조건에 맞는 행사가 없어요.</p>';
    wireEventImages(list);
    if (selected.length > visible) {
      list.insertAdjacentHTML(
        "beforeend",
        '<button type="button" class="secondary wide" id="events-more">행사 더 보기</button>',
      );
      k("#events-more").onclick = () => {
        const first = visible;
        visible += 30;
        showList();
        list.querySelectorAll('[data-act="eventDetail"]')[first]?.focus({ preventScroll: true });
      };
    }
  }
  for (const field of ["period", "district", "kind", "free"]) {
    k("#events-" + field).addEventListener("change", ({ target }) => {
      eventFilters[field] = field === "free" ? target.checked : target.value;
      visible = 30;
      showList();
    });
  }
  showList();
  wireFeeds();
}
async function openEvent(id) {
  const event = eventsData?.events?.find((item) => item.id === id);
  if (!event || event.end < fe()) return;
  const sheet = "event:" + id;
  const official = event.detail_url || event.url;
  E(
    event.title,
    (event.image
      ? '<img id="event-poster" class="event-poster" src="' +
        O(event.image) +
        '" alt="' +
        O(event.title) +
        ' 포스터" decoding="async" referrerpolicy="no-referrer">'
      : "") +
      '<dl class="event-details"><dt>기간</dt><dd>' +
      h(event.start + (event.start === event.end ? "" : " ~ " + event.end)) +
      "</dd>" +
      (event.hours ? "<dt>시간</dt><dd>" + h(event.hours) + "</dd>" : "") +
      "<dt>장소</dt><dd>" +
      h(event.venue + " · " + event.district) +
      "</dd><dt>요금</dt><dd>" +
      h(event.price) +
      "</dd></dl>" +
      '<div id="event-place" class="event-actions"><button type="button" id="event-plan" class="primary wide">일정에 추가</button>' +
      '<button type="button" id="event-save" class="secondary wide">관심 행사 저장</button><div id="event-nearby"></div></div>' +
      (event.summary ? "<p>" + h(event.summary) + "</p>" : "") +
      (event.booking_url ? T(event.booking_url, "예약 페이지 열기") : "") +
      (official && official !== event.booking_url ? T(official, "공식 행사 안내") : "") +
      (event.url && event.url !== official && !event.booking_url ? T(event.url, "주최 측 페이지") : "") +
      '<p class="personal-empty">' +
      T(eventsSource, "출처 · 서울 열린데이터광장") +
      "</p>",
    sheet,
  );
  wireEventImages(F);
  const target = k("#event-nearby");
  k('#event-save').onclick = () => saveDiscovery('event',event,place);
  let place;
  const eventArea = Object.keys(B).find(id => B[id].name === event.district);
  if (eventArea && Number.isFinite(event.lat) && Number.isFinite(event.lng)) {
    // The Seoul official feed is an independent, saveable source for its own venue.
    place = {id: 'pin-event-' + String(event.id).replace(/[^a-zA-Z0-9-]/g,'').slice(0,65),
      name: event.venue.slice(0,45), area: eventArea, group: 'culture', lat: event.lat, lng: event.lng,
      address: event.venue, sourceLabel: '서울 열린데이터광장', sourceUrl: event.detail_url || eventsSource, custom: true};
    ta(place);
    if (!f.pins.some(p => p.id === place.id)) {
      // Keep the source in memory; persistence happens only when a user saves/creates an itinerary.
      n.eventVenues ||= new Map(); n.eventVenues.set(place.id,place);
    }
  }
  k("#event-plan").onclick = () => {
    if (!coupleState?.signed) {
      openCoupleLogin();
      return;
    }
    if (coupleState.space?.people?.length !== 2) {
      openCouplePartner();
      return;
    }
    const today = fe();
    if (event.end < today) {
      N("종료된 행사예요.");
      return;
    }
    if (place) {
      pickPlanForPlace(place, event);
      return;
    }
    editCouplePlan(null, {
      title: event.title,
      date: event.start > today ? event.start : today,
      suggestedVenue: event.venue,
    });
  };
  if (Number.isFinite(event.lat) && Number.isFinite(event.lng)) {
    try {
      const directory = await ke();
      place = Mt(directory, event.venue, "", "", 12).find(
        (candidate) =>
          (ye(candidate.name) === ye(event.venue) || ye(he(candidate)) === ye(event.venue)) &&
          Q(candidate, event) <= 250,
      ) || place;
    } catch {
      /* The public event stays readable if the map directory is unavailable. */
    }
  }
  if (!target.isConnected || n.dialogKey !== sheet) return;
  if (place) {
    ta(place);
    target.innerHTML =
      u("nearbyCourse", "주변 데이트 코스 만들기", "secondary wide", "route", place.id) +
      (pairReady() && !placeInterests(place.id).mine
        ? u("sharePersonal", "함께 갈 곳에 담기", "textlink", "heart", place.id)
        : "");
  }
}
