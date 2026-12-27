function openNearbyPlaces() {
  if (!coupleState?.signed) return openCoupleLogin();
  E("내 주변 식당·카페",
    '<p class="meta">현재 위치에서 직선 1.5km 안의 장소를 거리순으로 보여줘요.</p>' +
    '<div class="actions"><button type="button" id="nearby-locate" class="primary">내 위치로 찾기</button>' +
    '<button type="button" id="nearby-region" class="secondary">지역으로 찾기</button></div>' +
    '<label class="field" id="nearby-filter" hidden>장소 종류<select id="nearby-group">' +
    '<option value="">전체</option><option value="food">식당</option><option value="cafe">카페</option>' +
    '</select></label><div class="meta" role="status" id="nearby-status"></div>' +
    '<button type="button" id="nearby-use-approximate" class="secondary wide" hidden>이 위치로 검색</button>' +
    '<div id="nearby-results"></div><button type="button" id="nearby-more" class="secondary wide" hidden>더 보기</button>' +
    '<button type="button" id="nearby-retry" class="textlink" hidden>다시 시도</button>', "nearbyPlaces");
  const locate = k("#nearby-locate"), region = k("#nearby-region");
  const group = k("#nearby-group"), filter = k("#nearby-filter");
  const status = k("#nearby-status"), results = k("#nearby-results");
  const approximate = k("#nearby-use-approximate"), more = k("#nearby-more"), retry = k("#nearby-retry");
  let position = null, sequence = 0, places = [], nextOffset = null, failedOffset = 0, lowAccuracy = false;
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
      status.textContent = "주변에 찾은 장소가 없어요. 종류를 바꾸거나 지역으로 찾아보세요.";
      return;
    }
    status.textContent = places.length + "곳 · 직선거리순 · 공공 상가정보" +
      (lowAccuracy ? " · 대략적인 위치 기준" : "");
    results.innerHTML =
      '<details class="personal-options" id="nearby-map"><summary>결과 지도 보기</summary>' +
      '<p id="nearby-map-status" class="meta" role="status"></p>' +
      '<div class="mapbox" id="nearby-map-view" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>' +
      '<a class="textlink" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></details>' +
      places.map((place, index) => '<button type="button" class="search-result" data-nearby-index="' + index + '">' +
        S(place.group, 16) + "<strong>" + h(he(place)) + "</strong><small>" +
        h([le[place.group], straightDistanceLabel(place.distance_m), place.address].filter(Boolean).join(" · ")) +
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
    status.innerHTML = offset ? "" : waitingRows("주변 장소 검색 중");
    const result = await coupleRequest({ action: "nearbyCatalog", ...position, group: group.value, offset }).catch(() => null);
    if (current !== sequence || !results.isConnected) return;
    if (!Array.isArray(result?.candidates)) {
      status.textContent = navigator.onLine ? "주변 장소를 찾지 못했어요. 다시 시도하거나 지역으로 찾아보세요."
        : "오프라인 상태예요. 인터넷에 연결한 뒤 다시 시도해 주세요.";
      failedOffset = offset;
      retry.hidden = false;
      return;
    }
    nextOffset = [24, 48].includes(result.nextOffset) && result.nextOffset > offset ? result.nextOffset : null;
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
    filter.hidden = false;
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
      position = { lat: Number(coords.latitude.toFixed(3)), lng: Number(coords.longitude.toFixed(3)) };
      locate.disabled = false;
      lowAccuracy = !Number.isFinite(coords.accuracy) || coords.accuracy > 300;
      if (lowAccuracy) {
        status.textContent = "현재 위치가 대략적으로만 확인돼요. 이 위치로 검색하거나 지역을 직접 선택해 주세요.";
        approximate.hidden = false;
        return;
      }
      filter.hidden = false;
      search();
    }, unavailable, { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
  };
}
