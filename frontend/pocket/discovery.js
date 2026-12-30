const eventsSource = "https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do";
let eventsData = null;
let eventsDay = "";
let eventsRequest = 0;
const eventFilters = { period: "all", district: "", kind: "", free: false };

// A lightweight inspiration feed; no provider, weather or location request on
// entry. Only known bundled places and already-loaded event data are shown.
let discoverCategory="";
function discoverPreviewPlaces(group) {
  const known=pe.filter(p=>!p.custom&&hasPoint(p)&&!transientDatePlace(p));
  const candidates=key=>known.filter(p=>st(p,key)).sort((a,b)=>Number(Boolean(ea(b)))-Number(Boolean(ea(a))));
  return group?candidates(group).slice(0,3):
    Le(["food","cafe","experience"].map(key=>candidates(key)[0]).filter(Boolean));
}
function discoverRecommendationIntent(query) {
  // Only explicit date-planning phrases use the optional course helper.
  // Ordinary place/branch names always use the unified place search.
  return /(?:비\s*오는\s*날|비가\s*올|실내\s*데이트|데이트\s*코스|뭐\s*(?:하지|할까)|추천해\s*줘|\d+\s*만원\s*이내)/.test(query);
}
function discoveryPage() {
  const categories=[["events","공연·행사","culture","전시, 공연, 축제"],["movies","영화","experience","요즘 상영 중인 영화"]];
  const placeGroups=[["","전체"],["food","맛집"],["cafe","카페"],["experience","놀거리"]];
  const today=fe(), sunday=new Date(today+"T00:00:00Z");
  sunday.setUTCDate(sunday.getUTCDate()+(7-sunday.getUTCDay())%7);
  const weekEnd=sunday.toISOString().slice(0,10);
  const cached=eventsDay===today&&eventsData?.status==="ok"?eventsData:null;
  const arts={
    movies:[...(cached?.box_office?.movies||[]),...(cached?.movies||[])].find(p=>p.image),
    events:cached?.events?.find(p=>p.image&&p.start<=weekEnd&&p.end>=today),
  };
  const eventArt=key=>'<span aria-hidden="true">'+S(key==="movies"?"experience":"culture",38)+'</span>'+
    (arts[key]?.image?'<img class="event-card-image" src="'+O(arts[key].image)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':"");
  const artCredit=(arts.movies?'<aside class="movie-credit" aria-label="영화 데이터 출처"><img src="./tmdb-credit.svg" alt="TMDB" width="56"><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p></aside>':"")+
    (arts.events?'<p class="meta">'+T(eventsSource,"행사 이미지 출처 · 서울 열린데이터광장")+'</p>':"");
  personalPage("둘러보기",
    '<p class="discover-welcome">오늘 어디 갈까?</p>'+
    '<form id="discover-search-form" class="discover-search" role="search">'+
      '<label class="visually-hidden" for="discover-query">장소 검색</label>'+
      '<input id="discover-query" type="search" maxlength="85" autocomplete="off" placeholder="장소, 동네, 원하는 데이트">'+
      '<button type="submit" aria-label="장소 검색">'+S("search",22)+'</button>'+
      u("saved","저장","","bookmark")+'</form>'+
    '<aside class="discover-nudge">'+S("danduriAI",24)+'<span>오늘 둘이 뭘 하면 좋을까?</span>'+
      '<button type="button" id="discover-recommend">추천받기</button></aside>'+
    personalSection("이번 주 뭐 하지?",
      '<div class="discover-feature-cards">'+categories.map(([key,label,icon,description])=>
        '<button type="button" class="discover-feature '+key+'" data-find="'+key+'">'+
        '<span class="discover-feature-art">'+eventArt(key)+'</span>'+
        '<span class="discover-type-copy"><strong>'+h(label)+'</strong><small>'+h(description)+'</small></span>'+
        S("chevron",18)+'</button>').join("")+'</div>'+artCredit)+
    personalSection("가볼 만한 곳",
      '<div class="discover-place-filters">'+placeGroups.map(([key,label])=>
        '<button type="button" data-place-filter="'+key+'" aria-pressed="'+(discoverCategory===key)+'">'+h(label)+'</button>').join("")+'</div>'+
      '<div id="discover-place-preview"></div>',
      '<button type="button" id="discover-map" class="secondary">'+S("pin",17)+'지도 보기</button>')+
    '<div id="discover-action-card"></div>'+
    personalSection("다른 앱에서 발견한 장소",
      '<div class="discover-import-list">'+personalRow("mapLinkImport","지도 링크 가져오기","","link")+
      personalRow("import","인스타에서 담기","","ig")+'</div>'),"",true);
  const preview=k("#discover-place-preview");
  function map() {
    resetExplorer();explorer.group=discoverCategory;H("explore");
  }
  function added(place) {
    return pairReady()?Boolean(storedDateDraft()?.body.stops.some(p=>p.id===place.id)):courseBasket.has(place.id);
  }
  function renderActionCard(){
    const target=k("#discover-action-card"),draft=pairReady()?storedDateDraft():null;
    target.innerHTML=draft?'<div class="discover-draft-card">'+personalRow("dateReviewDraft","작성 중인 데이트"+
      (draft.body.stops.length?" · "+draft.body.stops.length+"곳":""),"일정 확인하기 · 아직 공유 전","calendar")+'</div>':
      !pairReady()&&courseBasket.size?'<button type="button" class="secondary wide" id="discover-course-review">담은 '+courseBasket.size+'곳 · 코스 확인</button>':"";
    const review=k("#discover-course-review");if(review)review.onclick=createSearchCourse;
  }
  function add(place) {
    if(added(place))return;
    if(pairReady()){
      if(!appendToDate([place],45,true,true))return;
    }else{
      ta(place);toggleCoursePlace(place);
      if(!courseBasket.has(place.id))return;
    }
    renderPreview();renderActionCard();
    N("데이트에 담았어요. 계속 둘러볼 수 있어요.");
  }
  function renderPreview() {
    const places=discoverPreviewPlaces(discoverCategory);
    preview.innerHTML=places.length?places.map((p,i)=>
      '<article class="discover-place-card"><button type="button" data-discover-place="'+i+'" class="discover-place-pick">'+
      placeThumbnail(p)+'<span><strong>'+h(he(p))+'</strong><small>'+h([le[p.group],p.neighborhood||_(p.area)].filter(Boolean).join(" · "))+'</small></span></button>'+
      '<button type="button" class="secondary discover-place-add" data-discover-add="'+i+'" aria-label="'+O(he(p)+(added(p)?" 담았어요":" 데이트에 담기"))+'"'+(added(p)?" disabled":"")+'>'+S(added(p)?"check":"plus",22)+'<span class="visually-hidden">'+(added(p)?"담았어요":"데이트에 담기")+'</span></button></article>').join(""):
      '<p class="meta">이 종류의 장소를 더 찾아보세요.</p><button class="secondary wide" type="button" id="discover-empty-map">지도에서 찾기</button>';
    if(k("#discover-empty-map")) k("#discover-empty-map").onclick=map;
    preview.querySelectorAll("[data-discover-place]").forEach(button=>button.onclick=()=>{
      const p=places[Number(button.dataset.discoverPlace)];
      if(!p)return;
      E(he(p),placePhotoDetail(p)+'<p class="meta">'+h([le[p.group],p.address||_(p.area)].filter(Boolean).join(" · "))+'</p>'+
        (p.description?'<p>'+h(p.description)+'</p>':"")+
        '<button type="button" class="primary wide" id="discover-detail-add">데이트에 담기</button>'+
        '<button type="button" class="secondary wide" id="discover-detail-map">지도에서 보기</button>',"discoverPreview");
      wireEventImages(F);
      const buttonAdd=k("#discover-detail-add");
      buttonAdd.disabled=added(p);if(buttonAdd.disabled)buttonAdd.textContent="담았어요";
      buttonAdd.onclick=()=>{add(p);buttonAdd.disabled=added(p);if(buttonAdd.disabled)buttonAdd.textContent="담았어요";};
      k("#discover-detail-map").onclick=()=>{resetExplorer();explorer.query=he(p);H("explore");};
    });
    preview.querySelectorAll("[data-discover-add]").forEach(button=>button.onclick=()=>{const p=places[Number(button.dataset.discoverAdd)];if(p)add(p);});
  }
  renderPreview();renderActionCard();
  const form=k("#discover-search-form");
  form.onsubmit=event=>{
    event.preventDefault();
    const query=k("#discover-query").value.trim();
    if(discoverRecommendationIntent(query)) {
      const area=rt(query)||Object.keys(B).find(id=>query.includes(B[id].name))||
        (/연신내|구산역|역촌동|불광역/.test(query)?"eunpyeong":undefined);
      return bt("",{text:query,...(area?{area}:{})});
    }
    gt("",query);
  };
  k("#discover-map").onclick=map;
  k("#discover-recommend").onclick=()=>bt("",{text:""});
  Ue.querySelectorAll("[data-place-filter]").forEach(button=>button.onclick=()=>{
    discoverCategory=button.dataset.placeFilter;
    Ue.querySelectorAll("[data-place-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    renderPreview();
  });
  Ue.querySelectorAll("[data-find]").forEach(button=>button.onclick=()=>H(button.dataset.find));
  wireEventImages(Ue);
}

function loadEvents() {
  eventsDay = fe();
  eventsData =
    typeof analysisBridge()?.loadEvents === "function"
      ? { status: "loading", events: [] }
      : { status: "not_configured", events: [] };
  renderEvents();
  if (eventsData.status === "loading") analysisBridge().loadEvents(++eventsRequest);
}
window.danduriEventsResult = (id, raw) => {
  if (id !== eventsRequest) return;
  try {
    eventsData = JSON.parse(raw);
  } catch {
    eventsData = { status: "unavailable", events: [] };
  }
  renderEvents();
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
  if (n.tab !== "events" && n.tab !== "movies") return;
  const events = eventsData.events || [];
  const movies = Array.isArray(eventsData.movies) ? eventsData.movies : [];
  const boxOffice = eventsData.box_office;
  const recentMovies = Array.isArray(boxOffice?.movies) ? boxOffice.movies : [];
  const hasMovies = Boolean(movies.length || recentMovies.length);
  const source = '<p class="personal-empty">' + T(eventsSource, "출처 · 서울 열린데이터광장") + "</p>";
  if (n.tab === "movies" && !hasMovies) {
    const loading = eventsData.status === "loading";
    personalPage("영화", loading ? eventLoading("상영 정보를 불러오는 중이에요.") :
      '<p class="personal-empty" role="status">지금은 상영 정보를 불러올 수 없어요.</p>' +
      u("retryEvents", "다시 불러오기", "textlink") +
      (eventsData.reason === "beta_access_required" ? u("openCoupleLogin","로그인","textlink","lock") : ""));
    return;
  }
  if (n.tab === "movies") {
    const entries = recentMovies.length ? recentMovies : movies;
    const credit = entries.some((movie) => movie.image)
      ? '<aside class="movie-credit" aria-label="영화 데이터 출처"><img src="./tmdb-credit.svg" alt="TMDB" width="56">' +
        "<p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p></aside>"
      : "";
    const count = (value) => (Number.isSafeInteger(value) ? value.toLocaleString("ko-KR") + "명" : "");
    personalPage(
      recentMovies.length ? "일별 박스오피스" : "국내 상영작",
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
      personalPage("공연·행사", eventLoading("서울 행사 일정을 불러오는 중이에요."));
      return;
    }
    const message =
      eventsData.status === "not_configured"
        ? "서울 행사 목록을 앱에서 아직 볼 수 없어요."
        : "지금은 행사 일정을 불러올 수 없어요.";
    personalPage(
      "공연·행사",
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
    "공연·행사",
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
