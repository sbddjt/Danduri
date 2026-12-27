function openNearbyPlaces({ walks = false } = {}) {
  if (!walks && !coupleState?.signed) return openCoupleLogin();
  E(walks ? "내 주변 공원·산책로" : "내 주변 식당·카페",
    (walks
      ? '<p class="meta">어린이공원, 소공원, 산책로처럼 잠깐 쉴 수 있는 곳을 직선 5km 안에서 찾아요.</p>'
      : '<p class="meta">현재 위치에서 직선 1.5km 안의 장소를 거리순으로 보여줘요.</p>') +
    '<div class="actions"><button type="button" id="nearby-locate" class="primary">내 위치로 찾기</button>' +
    '<button type="button" id="nearby-region" class="secondary">지역으로 찾기</button></div>' +
    '<label class="field" id="nearby-filter" hidden>장소 종류<select id="nearby-group">' +
    '<option value="">전체</option><option value="food">식당</option><option value="cafe">카페</option>' +
    '</select></label><p class="meta" role="status" id="nearby-status"></p>' +
    '<button type="button" id="nearby-use-approximate" class="secondary wide" hidden>이 위치로 검색</button>' +
    '<div id="nearby-results"></div><button type="button" id="nearby-more" class="secondary wide" hidden>더 보기</button>' +
    '<button type="button" id="nearby-retry" class="textlink" hidden>다시 시도</button>', "nearbyPlaces");
  const locate = k("#nearby-locate"), region = k("#nearby-region");
  const group = k("#nearby-group"), filter = k("#nearby-filter");
  const status = k("#nearby-status"), results = k("#nearby-results");
  const approximate = k("#nearby-use-approximate"), more = k("#nearby-more"), retry = k("#nearby-retry");
  let position = null, sequence = 0, places = [], walkResults = [], nextOffset = null, failedOffset = 0, lowAccuracy = false;
  function clearResults() {
    n.routeMap?.destroy();
    n.routeMap = null;
    results.replaceChildren();
  }
  region.onclick = () => {
    clearResults();
    gt();
  };
  function showList(places) {
    if (!places.length) {
      status.textContent = walks ? "5km 안에 등록된 공원이나 산책로가 없어요."
        : "주변에 찾은 장소가 없어요. 종류를 바꾸거나 지역으로 찾아보세요.";
      return;
    }
    status.textContent = places.length + "곳 · 직선거리순" + (walks ? "" : " · 공공 상가정보") +
      (lowAccuracy ? " · 대략적인 위치 기준" : "");
    results.innerHTML =
      '<details class="personal-options" id="nearby-map"><summary>결과 지도 보기</summary>' +
      '<p id="nearby-map-status" class="meta" role="status"></p>' +
      '<div class="mapbox" id="nearby-map-view" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>' +
      '<a class="textlink" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></details>' +
      places.map((place, index) => '<button type="button" class="search-result" data-nearby-index="' + index + '">' +
        S(place.group, 16) + "<strong>" + h(he(place)) + "</strong><small>" +
        h([walks ? place.categoryLabel || le.walk : le[place.group], straightDistanceLabel(place.distance_m), place.address].filter(Boolean).join(" · ")) +
        "</small></button>").join("");
    places.forEach(ta);
    function select(place) {
      if (!place) return;
      n.routeMap?.destroy();
      n.routeMap = null;
      ze(place);
    }
    results.querySelectorAll("[data-nearby-index]").forEach((button) => {
      button.onclick = () => select(places[Number(button.dataset.nearbyIndex)]);
    });
    const map = k("#nearby-map");
    map.ontoggle = () => {
      if (map.open) drawPlacesMap(k("#nearby-map-view"), k("#nearby-map-status"), places,
        (id) => select(places.find((place) => place.id === id)));
    };
  }
  async function search(offset = 0) {
    if (!position) return;
    const current = ++sequence;
    more.hidden = retry.hidden = true;
    if (!offset) {
      places = [];
      nextOffset = null;
      clearResults();
    }
    status.textContent = "주변 장소를 찾는 중이에요.";
    if (walks && !offset) {
      walkResults = Le(pe.filter((place) => place.group === "walk" &&
          Number.isFinite(place.lat) && Number.isFinite(place.lng)))
        .filter((place) => place.categoryLabel !== "묘지공원")
        .map((place) => ({ ...place, distance_m: Q(position, place) }))
        .filter((place) => place.distance_m <= 5000)
        .sort((a, b) => a.distance_m - b.distance_m || a.name.localeCompare(b.name, "ko"));
    }
    const result = walks ? {
      candidates: walkResults.slice(offset, offset + 24),
      nextOffset: offset + 24 < walkResults.length ? offset + 24 : null,
    } : await coupleRequest({ action: "nearbyCatalog", ...position, group: group.value, offset }).catch(() => null);
    if (current !== sequence || !results.isConnected) return;
    if (!Array.isArray(result?.candidates)) {
      status.textContent = navigator.onLine ? "주변 검색에 연결하지 못했어요. 다시 시도하거나 지역으로 찾아보세요."
        : "오프라인 상태예요. 인터넷에 연결한 뒤 다시 시도해 주세요.";
      failedOffset = offset;
      retry.hidden = false;
      return;
    }
    nextOffset = walks ? result.nextOffset
      : [24, 48].includes(result.nextOffset) && result.nextOffset > offset ? result.nextOffset : null;
    places = Le([...places, ...result.candidates]);
    clearResults();
    showList(places);
    more.hidden = nextOffset === null;
  }
  group.onchange = () => search();
  more.onclick = () => { if (nextOffset !== null) search(nextOffset); };
  retry.onclick = () => search(failedOffset);
  approximate.onclick = () => {
    approximate.hidden = true;
    filter.hidden = walks;
    search();
  };
  locate.onclick = () => {
    sequence++;
    position = null;
    filter.hidden = approximate.hidden = more.hidden = retry.hidden = true;
    clearResults();
    locate.disabled = true;
    status.textContent = "현재 위치를 확인하는 중이에요.";
    const unavailable = (error) => {
      if (!locate.isConnected) return;
      locate.disabled = false;
      status.textContent = error?.code === 1
        ? "위치 권한이 꺼져 있어요. 지역으로 찾아볼 수 있어요."
        : "현재 위치를 확인하지 못했어요. 지역으로 찾아볼 수 있어요.";
    };
    if (!navigator.geolocation) return unavailable();
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!locate.isConnected) return;
      position = walks ? { lat: coords.latitude, lng: coords.longitude }
        : { lat: Number(coords.latitude.toFixed(3)), lng: Number(coords.longitude.toFixed(3)) };
      locate.disabled = false;
      lowAccuracy = !Number.isFinite(coords.accuracy) || coords.accuracy > (walks ? 100 : 300);
      if (lowAccuracy) {
        status.textContent = walks && Number.isFinite(coords.accuracy)
          ? "위치 오차가 약 " + straightDistanceLabel(coords.accuracy) + "라 가까운 공원의 순서가 달라질 수 있어요."
          : "현재 위치가 대략적으로만 확인돼요. 이 위치로 검색하거나 지역을 직접 선택해 주세요.";
        approximate.hidden = false;
        return;
      }
      filter.hidden = walks;
      search();
    }, unavailable, { enableHighAccuracy: walks, timeout: walks ? 15000 : 10000, maximumAge: 0 });
  };
}
