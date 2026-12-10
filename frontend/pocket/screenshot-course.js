// Keep screenshot callbacks outside legacy import IDs and negative public search IDs.
const screenshotRequestBase = 1_000_000_000;
// A reloaded WebView can receive a callback queued by the previous document.
let screenshotSequence = screenshotRequestBase + Math.floor(Math.random() * 1_000_000_000);
let pendingScreenshot;

function cancelScreenshotAnalysis() {
  const request = pendingScreenshot;
  pendingScreenshot = null;
  clearTimeout(request?.timer);
  request?.controller?.abort();
  if (request) window.DanduriNative?.cancelScreenshotAnalysis?.(request.id);
}

function openScreenshotCourse() {
  const available = analysisBridge()?.analysisAvailable?.();
  E(
    "스크린샷으로 장소 찾기",
    '<p>가게 이름이나 주소가 보이는 스크린샷을 골라 주세요.</p>' +
      (available
        ? '<p class="meta">사진을 선택하면 장소 분석 서비스로 전송돼요. 이름이나 주소가 보이는 부분만 잘라 올려 주세요.</p>' +
          u("pickCourseScreenshot", "스크린샷 선택", "primary wide", "camera") +
          '<input id="course-screenshot" type="file" accept="image/png,image/jpeg,image/webp" hidden>'
        : '<p class="meta">이 환경에서는 사진 분석을 사용할 수 없어요.</p>') +
      u("searchScreenshotPlace", "가게 이름으로 검색", "secondary wide", "search") +
      '<div id="screenshot-places" role="status" aria-live="polite"></div>',
    "screenshotCourse",
  );
}

async function analyzeCourseScreenshot(input) {
  const view = k("#screenshot-places");
  const file = input.files[0];
  if (!view || !file) return;
  input.value = "";
  cancelScreenshotAnalysis();
  const id = ++screenshotSequence;
  if (file.size > 8_000_000) {
    view.textContent = "8MB 이하의 스크린샷을 골라 주세요.";
    return;
  }
  const timer = setTimeout(() => {
    if (pendingScreenshot?.id !== id) return;
    cancelScreenshotAnalysis();
    if (F.open && view.isConnected)
      view.textContent = "사진 분석 시간이 초과됐어요. 다시 선택하거나 가게 이름으로 검색해 주세요.";
  }, 95_000);
  const controller = window.DanduriNative ? null : new AbortController();
  pendingScreenshot = { id, view, timer, controller };
  view.textContent = "스크린샷에서 장소를 찾고 있어요…";
  try {
    const image = await resizeImportImage(file);
    if (!F.open || !view.isConnected || pendingScreenshot?.id !== id) return;
    if (image.length > 4_000_000) {
      cancelScreenshotAnalysis();
      view.textContent = "이미지 용량이 커요. 필요한 부분을 잘라 다시 골라 주세요.";
      return;
    }
    const payload = JSON.stringify({ image_base64: image, use_ai: true });
    if (controller) window.DanduriWeb.analyzeImport(id, payload, controller.signal);
    else window.DanduriNative.analyzeImport(id, payload);
  } catch {
    if (pendingScreenshot?.id !== id) return;
    cancelScreenshotAnalysis();
    if (F.open && view.isConnected)
      view.textContent = "사진을 읽거나 전송하지 못했어요. 다시 선택하거나 가게 이름으로 검색해 주세요.";
  }
}

function isScreenshotVenue(place) {
  return ["food", "cafe"].includes(place?.group) &&
    typeof place.name === "string" && Boolean(place.name.trim()) &&
    typeof place.area === "string" &&
    Number.isFinite(place.lat) && Math.abs(place.lat) <= 90 &&
    Number.isFinite(place.lng) && Math.abs(place.lng) <= 180;
}

function isScreenshotCandidate(candidate) {
  if (!candidate || typeof candidate.id !== "string") return false;
  return be(candidate.id) || (isPublicPlace(candidate.id) && candidate.source === "SEMAS" &&
    isScreenshotVenue(candidate) && (candidate.address == null || typeof candidate.address === "string") &&
    (candidate.branch == null || typeof candidate.branch === "string"));
}

function receiveScreenshotAnalysis(id, result) {
  if (pendingScreenshot?.id !== id) return;
  const { view } = pendingScreenshot;
  cancelScreenshotAnalysis();
  if (!F.open || !view.isConnected) return;
  if (!result || typeof result !== "object" || Array.isArray(result) ||
      (result.candidates !== undefined && !Array.isArray(result.candidates)) ||
      (result.reason !== undefined && typeof result.reason !== "string") ||
      (result.candidates === undefined && typeof result.reason !== "string")) {
    view.textContent = "사진 분석 응답을 읽지 못했어요. 다시 시도하거나 가게 이름으로 검색해 주세요.";
    return;
  }
  const candidates = (result.candidates || []).filter(isScreenshotCandidate);
  if (result.candidates?.length && !candidates.length) {
    view.textContent = "받은 장소 정보를 확인할 수 없어요. 가게 이름으로 검색해 주세요.";
    return;
  }
  showScreenshotPlaces(id, { ...result, candidates }, view);
}

async function showScreenshotPlaces(id, result, view) {
  const reasons = {
    beta_access_required: "로그인하고 커플을 연결하면 사진을 분석할 수 있어요.",
    couple_not_enabled: "이 커플 공간에서는 아직 사진을 분석할 수 없어요.",
    ai_quota_reached: "오늘의 사진 분석 한도에 도달했어요. 가게 이름으로 검색해 주세요.",
    analysis_timeout: "사진 분석 시간이 초과됐어요. 다시 선택하거나 가게 이름으로 검색해 주세요.",
    image_analysis_not_configured: "사진 분석을 사용할 수 없어요. 가게 이름으로 검색해 주세요.",
    image_place_not_indexed: "사진에서 읽은 장소와 일치하는 가게를 찾지 못했어요.",
    image_place_not_read: "가게 이름을 읽지 못했어요. 간판이나 주소가 보이는 사진을 골라 주세요.",
  };
  if (result.candidates.some((candidate) => be(candidate.id))) {
    view.textContent = "장소 목록을 확인하고 있어요…";
    try {
      await ke();
    } catch {
      if (!F.open || !view.isConnected || id !== screenshotSequence) return;
      view.textContent = "서울 장소 목록을 불러오지 못했어요.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "secondary wide";
      retry.textContent = "장소 목록 다시 불러오기";
      retry.onclick = () => showScreenshotPlaces(id, result, view);
      view.append(retry);
      return;
    }
  }
  if (!F.open || !view.isConnected || id !== screenshotSequence) return;
  const seen = new Set();
  const choices = result.candidates.flatMap((candidate) => {
    const place = isPublicPlace(candidate.id) && candidate.source === "SEMAS" ? candidate : ga(candidate.id);
    if (!isScreenshotVenue(place) || seen.has(place.id)) return [];
    seen.add(place.id);
    ta(place);
    const address = typeof place.address === "string" ? place.address.trim() : "";
    const match = candidate.match_kind === "address" ? "주소만 일치 · 상호 확인 필요"
      : !address ? "주소 정보 부족 · 지점 확인 필요"
      : candidate.match_kind === "similar" ? "비슷한 상호 · 지점 확인 필요"
      : candidate.match_kind === "exact" && candidate.ambiguous === false ? "상호 일치"
      : "지점 확인 필요";
    return [{ place, address, match }];
  });
  if (choices.length) {
    view.innerHTML = '<h3>사진에 나온 가게가 어디인가요?</h3>' + choices.slice(0, 8).map(({ place, address, match }) =>
      '<button type="button" class="remote-choice" data-act="confirmScreenshotPlace" data-id="' +
      O(place.id) + '"><strong>' + h(he(place)) + '</strong><small>' +
      h(address || _(place.area)) + '</small><small>' + h(match) +
      '</small><small>이 장소로 코스 추천받기</small></button>',
    ).join("");
    return;
  }
  view.textContent = (Object.hasOwn(reasons, result.reason) ? reasons[result.reason] : "") || (result.reason
    ? "사진 분석에 연결하지 못했어요. 다시 시도하거나 가게 이름으로 검색해 주세요."
    : "코스에 넣을 식당이나 카페를 찾지 못했어요. 가게 이름으로 검색해 주세요.");
  if (result.reason === "beta_access_required")
    view.insertAdjacentHTML("beforeend", u("openCoupleLogin", "로그인", "textlink", "lock"));
  for (const hint of (Array.isArray(result.search_hints) ? result.search_hints : []).slice(0, 3)) {
    if (typeof hint === "string" && hint.trim())
      view.insertAdjacentHTML("beforeend", u("searchScreenshotPlace", hint + " 검색", "secondary wide", "search", hint.slice(0, 85)));
  }
}

async function openScreenshotCourseDraft(id) {
  const anchor = U(id);
  if (!isScreenshotVenue(anchor)) {
    N("주소를 확인할 수 있는 식당이나 카페를 골라 주세요.");
    return;
  }
  E("추천 데이트 코스", '<p id="screenshot-anchor"><strong>' + h(he(anchor)) + '</strong>' +
    (anchor.address ? '<br><small>' + h(anchor.address) + '</small>' : "") +
    '</p><p role="status">가까운 곳을 찾고 있어요…</p>', "screenshotDraft");
  const status = k(".sheet-content [role=status]");
  let directory;
  try {
    directory = await ke();
  } catch {
    if (!F.open || !status.isConnected) return;
    status.textContent = "주변 장소 목록을 불러오지 못했어요.";
    status.insertAdjacentHTML("afterend",
      u("confirmScreenshotPlace", "주변 장소 다시 불러오기", "secondary wide", "search", id));
    return;
  }
  if (!F.open || !status.isConnected) return;
  const group = anchor.group === "food" ? "cafe" : "food";
  const label = group === "cafe" ? "카페" : "식당";
  const options = directory.filter((place) => place.group === group && place.id !== id)
    .map((place) => ({ place, distance: Q(anchor, place) }))
    .filter(({ distance }) => Number.isFinite(distance) && distance <= 1500)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);
  if (!options.length) {
    status.textContent = he(anchor) + " 주변 1.5km에서 추천할 " + (group === "cafe" ? "카페를" : "식당을") + " 찾지 못했어요.";
    status.insertAdjacentHTML("afterend", u("searchScreenshotPlace", "다른 장소 찾기", "secondary wide", "search"));
    return;
  }
  options.forEach(({ place }) => ta(place));
  k("#screenshot-anchor").remove();
  let destination = pairReady() ? coupleState.space.id : null;
  const saveLabel = () => destination ? "공동 일정 작성" : "이 기기에 코스 저장";
  status.outerHTML =
    '<div id="screenshot-stops"></div><label class="field">추천 ' + label +
    '<select id="screenshot-companion">' +
    options.map(({ place, distance }) =>
      '<option value="' + O(place.id) + '">' + h(he(place) + " · " + Vt(distance)) + "</option>",
    ).join("") + '</select></label><p class="meta">거리는 직선거리 기준이에요. 방문 전에 영업시간을 확인해 주세요.</p>' +
    '<button type="button" id="screenshot-save-plan" class="primary wide">' + saveLabel() + '</button>' +
    '<p class="meta">© OpenStreetMap contributors</p>';
  const select = k("#screenshot-companion");
  const stops = () => group === "cafe" ? [anchor, U(select.value)] : [U(select.value), anchor];
  const render = () => {
    k("#screenshot-stops").innerHTML = "<ol>" + stops().map((place) =>
      '<li><strong>' + h(he(place)) + '</strong><p class="meta">' +
      (place === anchor ? "내가 확인한 장소" : "주변 추천 장소") + " · " +
      h(place.address || _(place.area)) + "</p></li>",
    ).join("") + "</ol>";
  };
  select.onchange = render;
  render();
  const save = k("#screenshot-save-plan");
  save.onclick = () => {
    const currentDestination = pairReady() ? coupleState.space.id : null;
    if (currentDestination !== destination) {
      destination = currentDestination;
      save.textContent = saveLabel();
      N("저장 위치가 바뀌었어요. 버튼을 확인하고 다시 눌러 주세요.");
      return;
    }
    const selected = stops();
    const title = (he(anchor) + " 데이트 코스").slice(0, 72);
    if (destination) {
      editCouplePlan(null, {
        title,
        date: fe(),
        stops: selected.map((place) => ({ ...couplePlacePayload(place), minutes: 30, cost: -1 })),
      });
      return;
    }
    n.pick = { title, area: anchor.area, stops: selected.map((place) => place.id) };
    const saved = ft(n.pick);
    if (!saved) return;
    H("plans");
    Pe(saved);
    N("이 기기에 코스를 저장했어요.");
  };
}
