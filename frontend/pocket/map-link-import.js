const mapProviders = {
  "map.naver.com": "네이버 지도",
  "m.map.naver.com": "네이버 지도",
  "m.place.naver.com": "네이버 지도",
  "pcmap.place.naver.com": "네이버 지도",
  "place.naver.com": "네이버 지도",
  "naver.me": "네이버 지도",
  "map.kakao.com": "카카오맵",
  "m.map.kakao.com": "카카오맵",
  "place.map.kakao.com": "카카오맵",
  "kko.to": "카카오맵",
  "kko.kakao.com": "카카오맵",
};
const shortMapHosts = new Set(["naver.me", "kko.to", "kko.kakao.com"]);
const mapShareUrls = /https?:\/\/[^\s<>"']+/gi;
const mapShareLabel = /^(?:\[\s*)?(?:네이버\s*지도|카카오\s*맵)\s*\]?\s*[:·-]?\s*/;
const mapShareAddress = /[가-힣a-zA-Z0-9·.-]+(?:대로|로|길|동|리)\s+\d+(?:-\d+)?/;

function mapSavedUrl(raw) {
  if (typeof raw !== "string" || raw.length > 4200) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !Object.hasOwn(mapProviders, url.hostname) || url.pathname.length > 1500 ||
        (shortMapHosts.has(url.hostname) && url.pathname === "/")) return "";
    const query = new URLSearchParams();
    if (!shortMapHosts.has(url.hostname)) {
      for (const key of ["itemId", "q", "map_type"]) {
        const value = url.searchParams.get(key);
        if (value && value.length <= 130) query.set(key, value);
      }
      const id = url.searchParams.get("id");
      if (url.pathname === "/scheme/place" && /^\d{1,20}$/.test(id || "")) query.set("id", id);
    }
    const tail = query.toString();
    return url.origin + url.pathname + (tail ? "?" + tail : "");
  } catch {
    return "";
  }
}

function privateMapLink(id) {
  const ownLink = coupleState?.personal?.find((item) => item.id === id)?.url;
  return mapSavedUrl(ownLink) || f.imports
    .filter((item) => item.place === id).map((item) => mapSavedUrl(item.url)).find(Boolean) || "";
}

function saveMapPlace(place, link) {
  if (coupleState?.signed && navigator.onLine) return saveAccountPlace(place.id, false, link);
  if (Yt({ url: link, raw: link, place: place.id, note: "" }, place.id)) {
    if (n.tab === "saved") $s();
    ze(place);
    N("이 기기의 내 장소에 원본 지도 링크를 저장했어요.");
  }
}

function mapShareData(value, pasted = false) {
  const raw = String(value || "").slice(0, 4200).trim();
  for (const token of raw.matchAll(mapShareUrls)) {
    let url;
    try {
      url = new URL(token[0].replace(/[),.\]]+$/, ""));
    } catch {
      continue;
    }
    if (url.protocol !== "https:" || url.port || url.username || url.password ||
        !Object.hasOwn(mapProviders, url.hostname)) continue;
    const provider = mapProviders[url.hostname];
    if (shortMapHosts.has(url.hostname) && (url.pathname === "/" ||
        (!pasted && raw !== token[0] && !raw.split(/\r?\n/).some((line) => mapShareLabel.test(line.trim()))))) continue;
    const lines = raw.replace(mapShareUrls, "").split(/\r?\n/).map((line) =>
      line.trim().replace(mapShareLabel, "").replace(/^(?:주소|장소명)\s*[:：]\s*/, "").trim(),
    ).filter((line) => line && !/^(?:전화|영업시간|자세히|지도에서|길찾기)/.test(line) && line.length <= 100);
    const address = lines.find((line) => mapShareAddress.test(line)) || "";
    const label = lines.find((line) => line !== address) || "";
    let fromLink = "";
    try {
      const path = decodeURIComponent(url.pathname);
      const search = path.match(/^\/(?:p\/|v5\/)?(?:link\/)?search\/([^/]+)/);
      const point = path.match(/^\/link\/map\/([^/]+),-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/);
      fromLink = (search?.[1] || point?.[1] || "").trim();
    } catch {}
    const query = [...new Set([label || fromLink, address].filter(Boolean))].join(" ").slice(0, 100);
    return { provider, url: url.href, query };
  }
  return null;
}

function openMapLinkImport(initial = "") {
  E("지도 링크 가져오기",
    '<form id="map-import-form"><label class="field">네이버 지도나 카카오맵에서 공유한 내용' +
    '<textarea name="share" rows="3" maxlength="4200" placeholder="링크나 공유 메시지를 붙여넣으세요.">' +
    h(String(initial).slice(0, 4200)) + "</textarea></label>" +
    '<div id="map-import-source"></div><label class="field">장소명 또는 주소' +
    '<input name="query" type="search" maxlength="100" placeholder="링크에 장소 정보가 없으면 입력해 주세요."></label>' +
    '<button type="submit" class="primary wide">장소 찾기</button></form>' +
    '<p id="map-import-status" role="status" class="meta"></p><div id="map-import-results"></div>', "mapLinkImport");
  const form = k("#map-import-form"), status = k("#map-import-status");
  const source = k("#map-import-source"), results = k("#map-import-results");
  const shareInput = form.elements.share, queryInput = form.elements.query;
  let link, sequence = 0;
  function parse() {
    const previous = link?.query || "";
    link = mapShareData(shareInput.value, true);
    if (!queryInput.value.trim() || queryInput.value === previous) queryInput.value = link?.query || "";
    source.innerHTML = link ? T(link.url, link.provider + " 원본 열기") : "";
  }
  async function search() {
    if (!link) {
      status.textContent = "네이버 지도나 카카오맵에서 복사한 HTTPS 링크를 확인해 주세요.";
      return;
    }
    const query = queryInput.value.trim();
    if (!query) {
      status.textContent = "원본 지도에서 장소명이나 주소를 확인해 입력해 주세요.";
      queryInput.focus();
      return;
    }
    const current = ++sequence, original = link;
    status.textContent = "일치하는 장소를 찾는 중이에요.";
    results.replaceChildren();
    const localSearch = ke().catch(() => []);
    if (!coupleState?.signed && (window.DanduriWeb || window.DanduriNative?.remoteAnalysisAvailable?.()))
      await refreshCouple();
    const [local, remote] = await Promise.all([localSearch, coupleState?.signed
      ? coupleRequest({ action: "searchCatalog", query }).catch(() => null) : null]);
    if (!form.isConnected || current !== sequence) return;
    const indexed = Mt([...pe, ...local], query, "", "", 12);
    const places = Le([...(Array.isArray(remote?.candidates) ? remote.candidates : []), ...indexed]).slice(0, 12);
    status.textContent = places.length ? "이름과 주소를 확인하고 저장할 장소를 골라 주세요."
      : "일치하는 장소를 찾지 못했어요. 지점명이나 도로명주소로 다시 찾아보세요.";
    results.innerHTML = places.map((place, index) =>
      '<button type="button" class="search-result" data-map-import-index="' + index + '">' + S(place.group, 16) +
      "<strong>" + h(he(place)) + "</strong><small>" + h(place.address || _(place.area)) + "</small></button>",
    ).join("");
    places.forEach(ta);
    results.querySelectorAll("[data-map-import-index]").forEach((button) => {
      button.onclick = () => {
        const place = places[Number(button.dataset.mapImportIndex)];
        ze(place, original.url);
      };
    });
  }
  function resetSearch() {
    sequence++;
    status.textContent = "";
    results.replaceChildren();
  }
  shareInput.oninput = () => {
    resetSearch();
    parse();
  };
  queryInput.oninput = resetSearch;
  form.onsubmit = (event) => {
    event.preventDefault();
    parse();
    search();
  };
  parse();
  if (link) search();
}
