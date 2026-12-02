function setupDatePlaceSearch(addPlace, stops) {
  const input = k("#date-place-query"),
    output = k("#date-place-results");
  let sequence = 0;
  function syncButtons() {
    output.querySelectorAll("[data-date-add]").forEach((button) => {
      button.disabled = stops.some((place) => place.id === button.dataset.placeId);
      button.textContent = button.disabled ? "추가됨" : "추가";
    });
  }
  async function search() {
    const query = input.value.trim();
    if (!query) {
      input.focus();
      return;
    }
    const request = ++sequence;
    input.blur();
    if (k("#date-map-view")?.onclick) {
      n.routeMap?.destroy();
      n.routeMap = null;
    }
    output.textContent = "장소를 찾는 중이에요…";
    const [indexed, response] = await Promise.all([
      ke().catch(() => []),
      coupleRequest({ action: "searchCatalog", scope: "date", query }).catch(() => null),
    ]);
    if (request !== sequence || !output.isConnected) return;
    const local = Mt([...pe, ...indexed], query, "", "", 12);
    const candidates = Array.isArray(response?.candidates) ? response.candidates : [];
    const places = Le([...candidates, ...local]).slice(0, 16);
    const mapped = places.some((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
    output.innerHTML =
      (mapped
        ? '<details id="date-results-map" class="personal-options"><summary>결과 지도 보기</summary>' +
          '<p id="date-map-status" class="meta" role="status"></p>' +
          '<div id="date-map-view" class="mapbox" hidden><canvas aria-hidden="true"></canvas><div class="markers"></div></div>' +
          '<a class="textlink" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></details>'
        : "") +
      (places.length
        ? places
            .map(
              (place, index) =>
                '<div class="date-search-result">' +
                "<div><strong>" +
                h(he(place)) +
                "</strong><small>" +
                h([le[place.group], place.address || _(place.area)].filter(Boolean).join(" · ")) +
                "</small>" +
                (place.source_status === "historic" ? "<small>이전 상가정보 · 방문 전 확인</small>" : "") +
                "</div>" +
                '<button class="secondary" type="button" data-date-add="' +
                index +
                '" data-place-id="' +
                O(place.id) +
                '" aria-label="' +
                O(he(place) + " 일정에 추가") +
                '">추가</button></div>',
            )
            .join("")
        : '<p class="meta">' +
          (response && Array.isArray(response.candidates)
            ? "검색 결과가 없어요. 가게 이름이나 동네를 바꿔 보세요."
            : "장소 검색에 연결하지 못했어요. 다시 검색하거나 네이버 지도에서 확인할 수 있어요.") +
          "</p>" +
          T("https://map.naver.com/p/search/" + encodeURIComponent(query), "네이버 지도에서 검색"));
    const map = k("#date-results-map");
    if (map)
      map.ontoggle = () => {
        if (map.open)
          drawPlacesMap(k("#date-map-view"), k("#date-map-status"), places, (id) => {
            output
              .querySelector('[data-date-add="' + places.findIndex((place) => place.id === id) + '"]')
              ?.focus();
          });
      };
    output.querySelectorAll("[data-date-add]").forEach(
      (button) =>
        (button.onclick = () => {
          addPlace(places[Number(button.dataset.dateAdd)]);
          syncButtons();
        }),
    );
    syncButtons();
  }
  input.onkeydown = (event) => {
    if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      search();
    }
  };
  input.oninput = () => {
    sequence++;
    if (k("#date-map-view")?.onclick) {
      n.routeMap?.destroy();
      n.routeMap = null;
    }
    output.textContent = "";
  };
  k("#date-place-submit").onclick = search;
  return syncButtons;
}
function drawVisitDetails(stops) {
  const visit = k("#date-visit-info"),
    costs = k("#date-budget-items");
  visit.closest("details").hidden = !stops.length;
  costs.closest("details").hidden = !stops.length;
  const point = (place) => [encodeURIComponent(place.name), place.lat, place.lng].join(",");
  const mapped = (place) =>
    place &&
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lng) &&
    Math.abs(place.lat) <= 90 &&
    Math.abs(place.lng) <= 180;
  const maps = "https://map.kakao.com/link/";
  visit.innerHTML = stops
    .map((place, index) => {
      const previous = stops[index - 1];
      const hasSegment = mapped(previous) && mapped(place);
      const metres = hasSegment ? Q(previous, place) : null;
      const distance =
        metres === null
          ? ""
          : metres < 50
            ? "50m 미만"
            : metres < 950
              ? Math.round(metres / 10) * 10 + "m"
              : (metres / 1000).toFixed(1) + "km";
      const route = hasSegment
        ? maps + "from/" + point(previous) + "/to/" + point(place)
        : mapped(place)
          ? maps + "to/" + point(place)
          : "";
      const address = place.address || U(place.id)?.address || "";
      const naver =
        "https://map.naver.com/p/search/" +
        encodeURIComponent([place.name, address || _(place.area)].filter(Boolean).join(" "));
      return (
        "<li><strong>" +
        h(place.name) +
        "</strong>" +
        (distance ? "<small>이전 장소에서 직선 " + h(distance) + "</small>" : "") +
        '<div class="rowactions">' +
        (route ? T(route, hasSegment ? "이 구간 길찾기" : "이 장소 길찾기") : "") +
        T(naver, "영업시간·휴무 확인") +
        "</div></li>"
      );
    })
    .join("");
  costs.innerHTML = stops
    .map(
      (place, index) =>
        '<label class="field">' +
        h(place.name) +
        '<input type="number" min="0" max="1000000" step="1" inputmode="numeric" data-stop-cost="' +
        index +
        '" placeholder="미정" value="' +
        (Number.isInteger(place.cost) && place.cost >= 0 ? place.cost : "") +
        '"></label>',
    )
    .join("");
  updateDateBudget(stops);
}
function updateDateBudget(stops) {
  const known = stops.filter((place) => Number.isInteger(place.cost) && place.cost >= 0);
  const subtotal = known.reduce((sum, place) => sum + place.cost, 0);
  const missing = stops.length - known.length;
  k("#date-budget-total").textContent = known.length
    ? (missing ? "입력한 금액 합계 " : "두 사람 예상 합계 ") +
      subtotal.toLocaleString("ko-KR") +
      "원" +
      (missing ? " · 미정 " + missing + "곳" : "")
    : "비용 미정";
}
function editCouplePlan(item, draft) {
  const body = item?.body || draft;
  const memory = memoryForPlan(item);
  const canDelete = item && coupleState.space.planDeletion === true;
  const stops = (body?.stops || []).map((place) => ({ ...place }));
  if (draft?.add && stops.length < 10 && !stops.some((place) => place.id === draft.add.id))
    stops.push(draft.add);
  const places = [
    ...new Map(
      [...sharedPlaces(), ...accountPlaces(), ...savedPlaces(), ...stops].map((place) => [place.id, place]),
    ).values(),
  ];
  E(
    item ? "데이트 코스 편집" : draft?.proposal ? "데이트 제안하기" : "새 데이트 일정",
    u("sharedPlans", "우리 캘린더로", "textlink") +
      (draft?.proposal ? '<p class="meta">저장한 데이트는 두 사람의 캘린더에 바로 표시돼요.</p>' : "") +
      (item?.body.completed && coupleState.space.dateExperience
        ? '<button type="button" id="plan-memory" class="secondary wide">' +
          (memory ? "사진·추억 보기" : "추억 남기기") +
          "</button>"
        : "") +
      '<form id="couple-form"><label class="field">일정 이름<input name="title" required maxlength="72" value="' +
      O(body?.title || "") +
      '"></label>' +
      '<div class="date-grid"><label class="field">날짜<input name="date" type="date" required value="' +
      O(body?.date || fe()) +
      '"></label>' +
      '<label class="field">출발 시간<input name="start" type="time" value="' +
      O(body?.start || "") +
      '"></label></div>' +
      (draft?.suggestedVenue
        ? '<p class="meta">공식 행사 장소 · ' +
          h(draft.suggestedVenue) +
          "<br>일정에 넣을 장소를 골라 주세요.</p>"
        : "") +
      '<section class="date-place-picker" aria-labelledby="date-places-heading"><h3 id="date-places-heading">방문 장소</h3>' +
      '<ol id="couple-stops" aria-label="방문 순서"></ol>' +
      '<details class="personal-options" hidden><summary>방문 정보·길찾기</summary>' +
      '<ol id="date-visit-info"></ol></details>' +
      '<div class="date-place-query"><label class="field">장소 검색<input id="date-place-query" type="search" maxlength="100" placeholder="연남동 카페, 가게 이름, 주소"></label>' +
      '<button id="date-place-submit" type="button" class="secondary">검색</button></div>' +
      '<div id="date-place-results" aria-live="polite"></div>' +
      (places.length
        ? '<details class="personal-options"><summary>저장한 장소에서 고르기</summary>' +
          '<label class="field">저장한 장소<select id="couple-stop-select"><option value="">장소 선택</option>' +
          places
            .map((place) => '<option value="' + O(place.id) + '">' + h(place.name) + "</option>")
            .join("") +
          "</select></label></details>"
        : "") +
      "</section>" +
      '<details class="personal-options" hidden><summary>두 사람 예상 비용</summary>' +
      '<p class="meta">장소별로 두 사람이 쓸 금액을 입력해요. 모르면 비워 두세요.</p>' +
      '<div id="date-budget-items"></div><p id="date-budget-total" role="status"></p></details>' +
      '<label class="field">일정 메모<textarea name="note" maxlength="500" rows="2">' +
      h(body?.note || "") +
      "</textarea></label>" +
      '</form><div class="plan-footer"><p role="status"></p>' +
      '<button class="primary wide" type="submit" form="couple-form" name="savePlan">일정 저장</button></div>' +
      (item && coupleState.space.dateExperience && body.date <= seoulDay()
        ? '<button type="button" id="plan-complete" class="textlink">' +
          (body.completed ? "방문 완료 취소" : "방문 완료로 표시") +
          "</button>"
        : "") +
      (item
        ? '<div class="plan-management"><button type="button" id="plan-reload" class="secondary wide" hidden>최신 일정 열기</button>' +
          (canDelete
            ? '<button type="button" id="plan-delete" class="textlink" aria-expanded="false" aria-controls="plan-delete-confirm">일정 삭제</button>' +
              '<section id="plan-delete-confirm" hidden><p>이 일정을 두 사람의 캘린더에서 지울까요?</p>' +
              '<div class="personal-actions"><button type="button" id="plan-delete-cancel" class="secondary">취소</button>' +
              '<button type="button" id="plan-delete-apply" class="primary">일정 삭제 확인</button></div><p role="status"></p></section>'
            : "") +
          "</div>"
        : ""),
    "couplePlan",
  );
  const list = k("#couple-stops");
  const draw = () => {
    list.innerHTML = stops
      .map(
        (place, i) =>
          "<li><strong>" +
          h(place.name) +
          "</strong><div>" +
          '<button type="button" data-index="' +
          i +
          '" data-step="-1" class="textlink" ' +
          (i === 0 ? "disabled " : "") +
          'aria-label="' +
          O(place.name + " 위로") +
          '">위로</button>' +
          '<button type="button" data-index="' +
          i +
          '" data-step="1" class="textlink" ' +
          (i === stops.length - 1 ? "disabled " : "") +
          'aria-label="' +
          O(place.name + " 아래로") +
          '">아래로</button>' +
          '<button type="button" data-remove="' +
          i +
          '" class="textlink" aria-label="' +
          O(place.name + " 빼기") +
          '">빼기</button></div></li>',
      )
      .join("");
    drawVisitDetails(stops);
  };
  k("#date-budget-items").oninput = ({ target }) => {
    const stop = stops[Number(target.dataset.stopCost)];
    if (!stop) return;
    stop.cost = target.value && target.validity.valid ? target.valueAsNumber : -1;
    updateDateBudget(stops);
  };
  const savedSelect = k("#couple-stop-select");
  const addPlace = (place) => {
    if (!place) return false;
    if (stops.some((item) => item.id === place.id)) {
      N("이미 일정에 추가했어요.");
      return false;
    }
    if (stops.length >= 10) {
      N("방문 장소는 최대 10곳까지 추가할 수 있어요.");
      return false;
    }
    stops.push({ ...couplePlacePayload(place), minutes: 45, cost: -1 });
    draw();
    N("일정에 추가했어요.");
    return true;
  };
  const syncSearch = setupDatePlaceSearch(addPlace, stops);
  if (savedSelect)
    savedSelect.onchange = () => {
      addPlace(places.find((item) => item.id === savedSelect.value));
      savedSelect.value = "";
      syncSearch();
    };
  list.onclick = ({ target }) => {
    if (target.dataset.step) {
      const i = Number(target.dataset.index),
        next = i + Number(target.dataset.step);
      [stops[next], stops[i]] = [stops[i], stops[next]];
      draw();
      (
        list.querySelector(
          'button[data-index="' + next + '"][data-step="' + target.dataset.step + '"]:enabled',
        ) || list.querySelector('button[data-remove="' + next + '"]')
      )?.focus();
    } else if (target.dataset.remove !== undefined) {
      const i = Number(target.dataset.remove);
      stops.splice(i, 1);
      draw();
      syncSearch();
      (
        list.querySelector('button[data-remove="' + Math.min(i, stops.length - 1) + '"]') ||
        k("#date-place-query")
      ).focus();
    }
  };
  draw();
  const id = item?.id || crypto.randomUUID();
  const space = coupleState.space.id;
  const form = k("#couple-form");
  const reload = k("#plan-reload");
  const showConflict = () => {
    if (reload) reload.hidden = false;
  };
  wireCoupleForm(
    (form) => {
      if (!stops.length) throw Error("방문할 장소를 하나 이상 골라 주세요.");
      return {
        action: "plan",
        space,
        id,
        revision: item?.revision || 0,
        title: form.elements.title.value.trim(),
        date: form.elements.date.value,
        start: form.elements.start.value,
        note: form.elements.note.value.trim(),
        stops,
      };
    },
    () => {
      coupleMonth = form.elements.date.value.slice(0, 7);
      openSharedCalendar();
      N("일정을 저장했어요.");
    },
    showConflict,
  );
  if (!item) return;
  if (k("#plan-memory")) k("#plan-memory").onclick = () => openMemory(item);
  if (k("#plan-complete"))
    k("#plan-complete").onclick = async (event) => {
      if (form.elements.namedItem("savePlan").disabled) return;
      const button = event.currentTarget;
      button.disabled = true;
      const response = await coupleRequest({
        action: "completePlan",
        space,
        id,
        revision: item.revision,
        completed: !body.completed,
      });
      if (!button.isConnected) return;
      button.disabled = false;
      if (!response?.ok) {
        if (response?.conflict) showConflict();
        N(response?.error || "방문 상태를 바꾸지 못했어요.");
        return;
      }
      await refreshAfterChange();
      const updated = sharedItems("plan").find((row) => row.id === id);
      if (updated && button.isConnected) editCouplePlan(updated);
      N(body.completed ? "방문 완료를 취소했어요." : "방문 완료로 표시했어요.");
    };
  reload.onclick = async () => {
    if (!window.confirm("이 화면의 편집 내용을 지우고 최신 일정을 열까요?")) return;
    const status = F.querySelector(".plan-footer [role=status]");
    reload.disabled = true;
    const latest = await coupleRequest();
    reload.disabled = false;
    if (n.dialogKey !== "couplePlan" || !form.isConnected) return;
    if (latest?.space?.id !== space) {
      status.textContent = "최신 일정을 불러오지 못했어요.";
      return;
    }
    coupleState = latest;
    const updated = sharedItems("plan").find((plan) => plan.id === id);
    if (updated) {
      editCouplePlan(updated);
      return;
    }
    Se();
    Qs();
    N("이미 삭제된 일정이에요.");
  };
  if (!canDelete) return;
  const remove = k("#plan-delete"),
    confirm = k("#plan-delete-confirm");
  const cancel = k("#plan-delete-cancel"),
    apply = k("#plan-delete-apply");
  remove.onclick = () => {
    if (form.querySelector("button[type=submit]").disabled) return;
    remove.setAttribute("aria-expanded", "true");
    confirm.hidden = false;
    cancel.focus();
  };
  cancel.onclick = () => {
    confirm.hidden = true;
    remove.setAttribute("aria-expanded", "false");
    remove.focus();
  };
  apply.onclick = async () => {
    const save = form.querySelector("button[type=submit]");
    if (save.disabled) return;
    const status = confirm.querySelector("[role=status]");
    apply.disabled = cancel.disabled = save.disabled = true;
    status.textContent = "일정을 지우고 있어요…";
    const result = await coupleRequest({ action: "deletePlan", space, id, revision: item.revision });
    apply.disabled = cancel.disabled = save.disabled = false;
    if (!result?.ok) {
      status.textContent = result?.error || "삭제를 확인하지 못했어요. 다시 시도해 주세요.";
      if (result?.conflict) showConflict();
      return;
    }
    if (form.isConnected) Se();
    await refreshCouple();
    N("일정을 삭제했어요.");
  };
}
function openSharedPlanFromDevice(id) {
  const plan = Y(f.plans, id);
  if (!plan) return;
  if (!coupleState?.signed) return openCoupleLogin();
  if (coupleState.space?.people?.length !== 2) return openCouplePartner();
  editCouplePlan(null, {
    title: plan.title,
    stops: plan.stops
      .map(U)
      .filter(Boolean)
      .map((place) => ({
        ...couplePlacePayload(place),
        minutes: 45,
        cost: -1,
      })),
  });
}
