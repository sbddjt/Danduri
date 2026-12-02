function straightDistanceLabel(metres) {
  return metres < 50 ? "50m 미만" : metres < 950
    ? Math.round(metres / 10) * 10 + "m"
    : (metres / 1000).toFixed(1) + "km";
}

function visitRows(stops, showCosts = false) {
  const point = (place) => [encodeURIComponent(place.name), place.lat, place.lng].join(",");
  const mapped = (place) => place && Number.isFinite(place.lat) && Number.isFinite(place.lng)
    && Math.abs(place.lat) <= 90 && Math.abs(place.lng) <= 180;
  const maps = "https://map.kakao.com/link/";
  return stops.map((place, index) => {
    const previous = stops[index - 1];
    const hasSegment = mapped(previous) && mapped(place);
    const distance = hasSegment ? straightDistanceLabel(Q(previous, place)) : "";
    const route = hasSegment ? maps + "from/" + point(previous) + "/to/" + point(place)
      : mapped(place) ? maps + "to/" + point(place) : "";
    const address = place.address || U(place.id)?.address || "";
    const naver = "https://map.naver.com/p/search/" +
      encodeURIComponent([place.name, address || _(place.area)].filter(Boolean).join(" "));
    const cost = place.cost === 0 ? "무료" : Number.isInteger(place.cost) && place.cost > 0
      ? place.cost.toLocaleString("ko-KR") + "원" : "미정";
    return "<li><strong>" + h(place.name) + "</strong>" +
      (showCosts && address ? "<small>" + h(address) + "</small>" : "") +
      (distance ? "<small>이전 장소에서 직선 " + h(distance) + "</small>" : "") +
      (showCosts ? "<small>예상 비용 " + cost + "</small>" : "") +
      '<div class="rowactions">' +
      (route ? T(route, hasSegment ? "이 구간 길찾기" : showCosts && index === 0
        ? "첫 장소 길찾기" : "이 장소 길찾기") : "") +
      T(naver, "영업시간·휴무 확인") + "</div></li>";
  }).join("");
}

function dateBudgetLabel(stops) {
  const known = stops.filter((place) => Number.isInteger(place.cost) && place.cost >= 0);
  const subtotal = known.reduce((sum, place) => sum + place.cost, 0);
  const missing = stops.length - known.length;
  return known.length
    ? (missing ? "입력한 금액 합계 " : "두 사람 예상 합계 ") + subtotal.toLocaleString("ko-KR") +
      "원" + (missing ? " · 미정 " + missing + "곳" : "")
    : "비용 미정";
}

function wirePlanCompletion(button, item, { blocked, conflict, render }) {
  const space = coupleState.space.id;
  button.onclick = async () => {
    if (blocked?.()) return;
    button.disabled = true;
    const response = await coupleRequest({
      action: "completePlan", space, id: item.id, revision: item.revision, completed: !item.body.completed,
    }).catch(() => null);
    if (!response?.ok) {
      if (!button.isConnected) return;
      button.disabled = false;
      if (response?.conflict) await conflict?.();
      else N(response?.error || "방문 상태를 바꾸지 못했어요.");
      return;
    }
    await refreshAfterChange();
    if (!button.isConnected || coupleState?.space?.id !== space) return;
    const updated = sharedItems("plan").find((row) => row.id === item.id);
    if (updated && updated.revision !== item.revision) {
      render(updated);
      N(item.body.completed ? "방문 완료를 취소했어요." : "방문 완료로 표시했어요.");
    } else {
      button.disabled = false;
      N("상태를 저장했어요. 최신 일정을 다시 확인해 주세요.");
    }
  };
}

function todayDateSection() {
  const today = seoulDay();
  const plans = plansByDate().filter((plan) => plan.body.date === today);
  return plans.length ? personalSection("오늘 데이트", plans.map((plan) => {
    const { start, title, stops, completed } = plan.body;
    const summary = [completed ? "다녀옴" : start && start + " 출발", stops?.length ? "장소 " + stops.length + "곳" : ""]
      .filter(Boolean).join(" · ");
    return personalRow("dateDay", title, summary, "route", plan.id);
  }).join("")) : "";
}

function openDateDay(id) {
  if (!pairReady()) return;
  const item = sharedItems("plan").find((plan) => plan.id === id);
  if (!item) {
    Se();
    N("일정을 찾을 수 없어요.");
    return;
  }
  const { title, start, date, note, completed, stops = [] } = item.body;
  const canComplete = coupleState.space.dateExperience;
  E(title,
    '<p class="meta">' + h(date + (start ? " · " + start + " 출발" : "") + (completed ? " · 다녀옴" : "")) + "</p>" +
    (note ? '<p class="date-day-note">' + h(note) + "</p>" : "") +
    (stops.length ? '<ol class="date-visit-list" aria-label="방문 순서">' + visitRows(stops, true) +
      '</ol><p class="date-budget-summary">' + h(dateBudgetLabel(stops)) + "</p>"
      : '<p class="meta">예정된 방문 장소가 없어요.</p>') +
    (canComplete ? completed
      ? '<button type="button" id="date-day-memory" class="primary wide">' +
        (memoryForPlan(item) ? "사진·추억 보기" : "추억 남기기") + "</button>"
      : '<button type="button" id="date-day-complete" class="primary wide">데이트 완료</button>' : "") +
    '<button type="button" id="date-day-edit" class="secondary wide">일정 편집</button>', "dateDay");
  k("#date-day-edit").onclick = () => editCouplePlan(item);
  const memory = k("#date-day-memory");
  if (memory) memory.onclick = () => openMemory(item);
  const complete = k("#date-day-complete");
  if (complete) wirePlanCompletion(complete, item, {
    render: () => openDateDay(id),
    conflict: async () => {
      await refreshAfterChange();
      if (complete.isConnected) openDateDay(id);
      N("상대방이 일정을 수정했어요. 최신 내용을 확인해 주세요.");
    },
  });
}
