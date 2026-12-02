function openNearbyPlaces() {
  if (!coupleState?.signed) return openCoupleLogin();
  E("내 주변 식당·카페",
    '<p class="meta">현재 위치에서 직선 1.5km 안의 장소를 거리순으로 보여줘요.</p>' +
    '<div class="actions"><button type="button" id="nearby-locate" class="primary">내 위치로 찾기</button>' +
    '<button type="button" id="nearby-region" class="secondary">지역으로 찾기</button></div>' +
    '<label class="field" id="nearby-filter" hidden>장소 종류<select id="nearby-group">' +
    '<option value="">전체</option><option value="food">식당</option><option value="cafe">카페</option>' +
    '</select></label><p class="meta" role="status" id="nearby-status"></p><div id="nearby-results"></div>', "nearbyPlaces");
  const locate = k("#nearby-locate"), region = k("#nearby-region");
  const group = k("#nearby-group"), filter = k("#nearby-filter");
  const status = k("#nearby-status"), results = k("#nearby-results");
  let position = null, sequence = 0;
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
    status.textContent = "직선거리순 · 공공 상가정보";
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
  async function search() {
    if (!position) return;
    const current = ++sequence;
    clearResults();
    status.textContent = "주변 장소를 찾는 중이에요.";
    const result = await coupleRequest({ action: "nearbyCatalog", ...position, group: group.value }).catch(() => null);
    if (current !== sequence || !results.isConnected) return;
    if (!Array.isArray(result?.candidates)) {
      status.textContent = "주변 검색에 연결하지 못했어요. 다시 시도하거나 지역으로 찾아보세요.";
      return;
    }
    showList(Le(result.candidates));
  }
  group.onchange = search;
  locate.onclick = () => {
    sequence++;
    position = null;
    filter.hidden = true;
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
      position = { lat: Number(coords.latitude.toFixed(4)), lng: Number(coords.longitude.toFixed(4)) };
      locate.disabled = false;
      filter.hidden = false;
      search();
    }, unavailable, { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
  };
}
