let sharedQuery = "",
  sharedCategory = "",
  visitFilter = "";
function visitState(id) {
  const matching = sharedItems("plan").filter((item) => item.body.stops?.some((place) => place.id === id));
  if (
    matching.some((item) => item.body.completed) ||
    sharedItems("heart").some((item) => item.body.place.id === id && item.body.visited)
  )
    return "visited";
  return matching.some((item) => item.body.date >= seoulDay()) ? "planned" : "";
}
function pairReady() {
  return coupleState?.signed && coupleState.space?.people?.length === 2;
}
function placeInterests(id) {
  const seats = new Set(
    sharedItems("heart")
      .filter((item) => item.body.place.id === id)
      .map((item) => item.body.seat),
  );
  const me = coupleState?.space?.seat;
  return { mine: seats.has(me), both: seats.size === 2, theirs: [...seats].some((seat) => seat !== me) };
}
function filteredSharedPlaces(places) {
  const query = ye(sharedQuery);
  return places.filter(
    (place) =>
      (!sharedCategory || place.group === sharedCategory) &&
      (!visitFilter ||
        (visitFilter === "both" ? placeInterests(place.id).both : visitState(place.id) === visitFilter)) &&
      (!query || ye([place.name, place.address, _(place.area)].filter(Boolean).join(" ")).includes(query)),
  );
}
function sharedPlaceRows(places) {
  const results = filteredSharedPlaces(places);
  return results.length
    ? results
        .map((place) =>
          personalRow(
            "couplePlace",
            place.name,
            [
              place.address || _(place.area),
              placeInterests(place.id).both ? "둘 다 가고 싶어요" : "",
              { planned: "방문 예정", visited: "다녀옴" }[visitState(place.id)],
            ]
              .filter(Boolean)
              .join(" · "),
            place.group,
            place.id,
            place,
          ),
        )
        .join("")
    : '<p class="personal-empty">검색 조건과 일치하는 장소가 없어요.</p>';
}
function updateSharedShelf() {
  const list = k("#shared-place-list");
  if (list) list.innerHTML = sharedPlaceRows(sharedPlaces());
  else if (sharedPlaces().length) openSharedShelf(false);
}
function openSharedShelf(loadPosts = true) {
  if (coupleState?.space?.people?.length !== 2) return openSharedSpace();
  E("함께 갈 곳", (n.tab === "saved" ? u("close", "내 장소로", "textlink", "back") : roomBack()) + sharedPlacesPage(), "sharedShelf");
  we.querySelectorAll("[data-visit]").forEach(
    (button) =>
      (button.onclick = () => {
        visitFilter = button.dataset.visit;
        we.querySelectorAll("[data-visit]").forEach((chip) =>
          chip.setAttribute("aria-pressed", String(chip === button)),
        );
        updateSharedShelf();
      }),
  );
  const category = k("#shared-category"),
    map = k("#saved-map");
  if (category)
    category.onchange = () => {
      sharedCategory = category.value;
      updateSharedShelf();
    };
  if (map) map.onclick = () => openSavedMap(filteredSharedPlaces(sharedPlaces()));
  if (loadPosts) refreshSharedPosts();
}
function sharedPlacesPage() {
  const gate = coupleGate("공동 장소");
  if (gate) return gate;
  const places = sharedPlaces();
  const groups = [...new Set(places.map((place) => place.group))].sort();
  const labels = {
    cafe: "카페",
    food: "음식점",
    shop: "쇼핑",
    walk: "산책",
    culture: "문화",
    experience: "체험",
    exhibition: "전시",
    other: "기타",
  };
  return (
    staleCoupleNotice() +
    personalSection(
      "장소 목록",
      places.length
        ? '<button type="button" id="saved-map" class="secondary wide">공동 지도 보기</button>' +
            '<div class="shared-filters"><label class="field">저장한 장소 검색<input id="shared-search" type="search" maxlength="80" value="' +
            O(sharedQuery) +
            '" placeholder="이름, 동네, 주소"></label>' +
            '<label class="field">종류<select id="shared-category">' +
            eventOptions(
              [["", "전체"], ...groups.map((group) => [group, labels[group] || "기타"])],
              sharedCategory,
            ) +
            "</select></label></div>" +
            '<div class="shelf-tabs" aria-label="장소 표시">' +
            [
              ["", "전체"],
              ["both", "둘 다 가고 싶어요"],
              ["planned", "방문 예정"],
              ["visited", "다녀옴"],
            ]
              .map(
                ([value, label]) =>
                  '<button type="button" data-visit="' +
                  value +
                  '" class="chip" aria-pressed="' +
                  (visitFilter === value) +
                  '">' +
                  label +
                  "</button>",
              )
              .join("") +
            "</div>" +
            '<div id="shared-place-list" aria-live="polite">' +
            sharedPlaceRows(places) +
            "</div>"
        : '<p class="personal-empty">내 장소나 검색 결과에서 함께 갈 곳에 담아 보세요.</p>' +
            u("saved", "내 장소에서 고르기", "secondary wide", "bookmark"),
    )
  );
}
we.addEventListener("input", (event) => {
  if (event.target.id !== "shared-search") return;
  sharedQuery = event.target.value;
  updateSharedShelf();
});
async function openSavedMap(places, shared = true) {
  const points = places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
  if (!points.length) return N("지도에 표시할 장소가 없어요.");
  E(
    shared ? "공동 지도" : "내 장소 지도",
    (shared ? u("sharedShelf", "함께 갈 곳으로", "textlink") : "") +
      '<p id="saved-map-status" class="meta" role="status"></p>' +
      '<div id="saved-map-view" class="mapbox" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>' +
      '<div class="rowactions"><a class="textlink" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></div>' +
      points
        .map((place) =>
          personalRow(
            shared ? "couplePlace" : "detail",
            place.name,
            place.address || _(place.area),
            place.group,
            place.id,
          ),
        )
        .join(""),
    "savedMap",
  );
  await drawPlacesMap(k("#saved-map-view"), k("#saved-map-status"), points, (id) => {
    if (shared) openSharedPlace(id);
    else ze(U(id));
  });
}
async function drawPlacesMap(target, status, places, select, current = () => true, options = {}) {
  const points = places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
  status.textContent = "";
  if (!points.length) return;
  target.hidden = false;
  target.setAttribute("aria-busy", "true");
  try {
    await ls(true);
    if (!F.open || !target.isConnected || !points.length || !current()) return;
    const lats = points.map((place) => place.lat),
      lngs = points.map((place) => place.lng);
    const lat = (Math.min(...lats) + Math.max(...lats)) / 2,
      lng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
    const scale = Math.max(
      7,
      ((Math.max(...lats) - Math.min(...lats)) * 111200) / 190,
      ((Math.max(...lngs) - Math.min(...lngs)) * 88500) / 230,
    );
    points.forEach((place) => {
      if (!U(place.id)) ta(place);
    });
    target.hidden = false;
    status.textContent = points.some((place) => place.area === "outside")
      ? "서울 밖 장소는 위치 핀 중심으로 표시돼요."
      : "";
    n.routeMap?.destroy();
    n.routeMap = new _e(target, {
      area: "seoul",
      places: points.slice(0, 65),
      pose: { lat, lng, scale },
      start: [lng, lat],
      coursePins: options.course===true,
      active: options.active?.(),
    });
    target.onclick = (event) => {
      const id = event.target.closest("[data-place]")?.dataset.place;
      if (points.some((place) => place.id === id)) {
        event.stopPropagation();
        n.routeMap.active = id;
        n.routeMap.paint();
        select(id);
      }
    };
  } catch {
    if (current()) {
      target.hidden = true;
      if (status.isConnected) status.textContent = "지금은 지도를 볼 수 없어요. 목록에서 장소를 골라 주세요.";
    }
  } finally {
    if (current()) target.removeAttribute("aria-busy");
  }
}
function pickPlanForPlace(place, event, current=()=>true) {
  if (!place||!current()) return;
  if (!coupleState?.signed) return openCoupleLogin();
  if (!pairReady()) return openCouplePartner();
  const today = seoulDay();
  const choices = plansByDate().filter(
    (item) =>
      !item.body.completed &&
      item.body.date >= today &&
      (!event || (item.body.date >= event.start && item.body.date <= event.end)) &&
      (item.body.stops || []).length < 10 &&
      !item.body.stops?.some((stop) => stop.id === place.id),
  );
  const placeStop = { ...dateStopPayload(place), minutes: event ? 60 : 45, cost: -1 };
  const create = () =>
    current()&&editCouplePlan(null, {
      title: event?.title || he(place).slice(0, 68) + " 데이트",
      date: event && event.start > today ? event.start : today,
      add: placeStop,
    });
  if (!choices.length) return create();
  E(
    "일정에 추가",
    '<p class="meta">' +
      h(he(place)) +
      "</p>" +
      choices
        .map(
          (item) =>
            '<button type="button" class="secondary wide" data-add-plan="' +
            O(item.id) +
            '">' +
            h(item.body.title + " · " + item.body.date) +
            "</button>",
        )
        .join("") +
      '<button type="button" id="add-new-plan" class="primary wide">새 일정 만들기</button>',
    "pickPlan",
  );
  we.querySelectorAll("[data-add-plan]").forEach(
    (button) =>
      (button.onclick = () => {
        const item = choices.find((row) => row.id === button.dataset.addPlan);
        if (item&&current()&&n.dialogKey==="pickPlan"&&button.isConnected) editCouplePlan(item, { add: placeStop });
      }),
  );
  const addNew=k("#add-new-plan");
  addNew.onclick=()=>{if(n.dialogKey==="pickPlan"&&addNew.isConnected&&k("#add-new-plan")===addNew)create();};
}
Ue.addEventListener("change", (event) => {
  if (event.target.id !== "shared-category") return;
  sharedCategory = event.target.value;
  k("#shared-place-list").innerHTML = sharedPlaceRows(sharedPlaces());
});
function openSharedPlace(id) {
  const place = sharedPlaces().find((place) => place.id === id);
  if (!place) return;
  const entries = sharedItems("heart").filter((item) => item.body.place.id === id);
  const space = coupleState.space;
  const own = entries.find((item) => item.body.seat === space.seat);
  const partnerNotes = entries
    .filter((item) => item !== own && item.body.note)
    .map((item) => {
      const author = space.people.find((person) => person.seat === item.body.seat)?.nickname || "상대방";
      return (
        '<div class="shared-note"><strong>' +
        h(author) +
        "의 메모</strong><p>" +
        h(item.body.note) +
        "</p></div>"
      );
    })
    .join("");
  const saved = U(id) || { ...place, address: place.address || "", description: "" };
  const interests = placeInterests(id);
  const postSources =
    sharedPostsSpace === space.id
      ? (sharedPosts || [])
          .filter((post) => post.places.some((linked) => linked.id === id))
          .map((post) => post.url)
      : [];
  const sources = [
    ...new Set([
      ...entries
        .map((item) => item.body.url)
        .map(instagramUrl)
        .filter(Boolean),
      ...postSources,
    ]),
  ];
  E(
    saved.name,
    u("sharedShelf", "함께 갈 곳으로", "textlink") +
      "<p>" +
      h(saved.address || _(saved.area)) +
      '</p><p class="meta">' +
      h(
        entries
          .map((entry) => space.people.find((p) => p.seat === entry.body.seat)?.nickname)
          .filter(Boolean)
          .join(" · "),
      ) +
      (entries.length ? " 저장" : "") +
      "</p>" +
      (interests.both ? '<p class="shared-interest">둘 다 가고 싶어요</p>' : "") +
      '<button type="button" id="place-to-plan" class="primary wide">일정에 추가</button>' +
      (interests.theirs && !interests.mine
        ? u("placeAlsoInterested", "나도 가고 싶어요", "secondary wide", "heart", id)
        : "") +
      T(
        "https://map.naver.com/p/search/" + encodeURIComponent(place.name + " " + (place.address || "")),
        "지도에서 보기",
      ) +
      publicPlaceCredit(place) + placePhotoDetail(place) +
      sources
        .map((url, index) =>
          T(url, sources.length === 1 ? "원본 게시물 열기" : "원본 게시물 " + (index + 1) + " 열기"),
        )
        .join("") +
      partnerNotes +
      '<form id="couple-form"><label class="field">내 메모<textarea name="note" maxlength="180" rows="3">' +
      h(own?.body.note || "") +
      "</textarea></label>" +
      '<button type="submit" class="primary wide">메모 저장</button><p role="status"></p></form>' +
      '<button type="button" id="couple-place-detail" class="textlink">장소 상세 보기</button>' +
      (own ? '<button type="button" id="couple-place-remove" class="textlink">내 저장 취소</button>' : ""),
    "couplePlace",
  );
  const base = {
    action: "heart",
    space: space.id,
    place: couplePlacePayload(place),
    revision: own?.revision || 0,
  };
  wireCoupleForm(
    (form) => ({
      ...base,
      note: form.elements.note.value.trim(),
      url: own?.body.url || "",
      visited: own?.body.visited === true,
    }),
    () => N("메모를 저장했어요."),
  );
  k("#couple-place-detail").onclick = () => {
    ta(saved);
    ze(saved);
  };
  k("#place-to-plan").onclick = () => pickPlanForPlace(place);
  const interested = we.querySelector('[data-act="placeAlsoInterested"]');
  if (interested)
    interested.onclick = async () => {
      interested.disabled = true;
      ta(saved);
      try {
        if ((await saveSharedPlace(id, null)) && interested.isConnected) openSharedPlace(id);
      } finally {
        interested.disabled = false;
      }
    };
  const remove = k("#couple-place-remove");
  if (remove)
    remove.onclick = async () => {
      if (!window.confirm("내 저장과 메모를 지울까요?")) return;
      remove.disabled = true;
      const result = await coupleRequest({ ...base, remove: true });
      remove.disabled = false;
      if (!result?.ok) {
        N(userFacingError(result?.error, "저장을 취소하지 못했어요."));
        return;
      }
      Se();
      await refreshCouple();
    };
}
async function saveSharedPlace(id, sourceUrl) {
  if (placesBeingSaved.has(id)) return;
  placesBeingSaved.add(id);
  try {
    return await writeSharedPlace(id, sourceUrl);
  } finally {
    placesBeingSaved.delete(id);
  }
}
async function writeSharedPlace(id, sourceUrl) {
  const place = U(id);
  if (!place) return;
  if (!coupleState) {
    coupleState = await coupleRequest();
    if (typeof coupleState?.signed !== "boolean") {
      coupleState = null;
      N("공동 공간에 연결하지 못했어요.");
      return;
    }
  }
  if (!coupleState.signed) return openCoupleLogin();
  if (coupleState.space?.people?.length !== 2) return openCouplePartner();
  if (
    sharedItems("heart").some(
      (item) => item.body.place.id === id && item.body.seat === coupleState.space.seat,
    )
  ) {
    N("이미 함께 갈 곳에 있어요.");
    return true;
  }
  const result = await coupleRequest({
    action: "heart",
    space: coupleState.space.id,
    place: couplePlacePayload(place),
    url: sourceUrl === null ? "" : sourceUrl || f.imports.find((entry) => entry.place === id && !mapSavedUrl(entry.url))?.url || "",
  });
  if (!result?.ok) {
    N(userFacingError(result?.error, "공동 저장을 확인하지 못했어요."));
    return;
  }
  N("둘만의 공간에 올렸어요.");
  await refreshCouple();
  return true;
}
function couplePlacePayload(place) {
  return {
    id: place.id,
    name: he(place),
    area: place.area,
    group: place.group,
    lat: place.lat,
    lng: place.lng,
    custom: place.custom === true,
  };
}
function isPublicPlace(id) {
  return /^semas-[A-Za-z0-9]{1,30}$/.test(id);
}
function publicPlaceLabel(place) {
  if (place.source !== "SEMAS") return "";
  return place.source_status === "historic" ? "이전 상가정보 · 방문 전 확인" : "공공 상가정보";
}
function publicPlaceCredit(place) {
  return publicPlaceLabel(place)
    ? '<p class="meta">' +
        h(publicPlaceLabel(place) + (place.source_date ? " · " + place.source_date : "")) +
        (place.registered_name && place.registered_name !== place.name
          ? " · 공공 등록 상호 " + h(place.registered_name)
          : "") +
        "</p>"
    : "";
}
