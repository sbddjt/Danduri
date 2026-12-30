// Use only exact public catalog identities; manual/Kakao links have no trusted address.
function transientDatePlace(place) {
  return place?.source === "KAKAO" || /^kakao-/.test(place?.id || "");
}
function datePublicPlace(place) {
  if (!place?.id || place.custom || transientDatePlace(place) || place.source === "manual" ||
      /^pin-/.test(place.id)) return null;
  const same = candidate => candidate?.id === place.id && candidate.group === place.group &&
    (candidate.name === place.name || he(candidate) === place.name || candidate.name === he(place));
  const known = pe.find(candidate => candidate.id === place.id) || ga(place.id);
  if (known) return same(known) ? known : null;
  // No download on opening a date. Use a verified already-loaded public
  // snapshot for old drafts only when its identity agrees exactly.
  const osm = /^osm-([nwr])(\d{1,16})$/.exec(place.id);
  const osmUrl = osm && "https://www.openstreetmap.org/"+{n:"node",w:"way",r:"relation"}[osm[1]]+"/"+osm[2];
  const semas = /^semas-[A-Za-z0-9]{1,30}$/.test(place.id);
  if (!osm && !semas) return null;
  return [Qt.get(place.id),...accountPlaces(),...sharedPlaces()].find(candidate =>
    same(candidate) && !candidate.custom && !transientDatePlace(candidate) &&
    (semas ? candidate.source === "SEMAS" : candidate.sourceLabel === "OpenStreetMap" && candidate.sourceUrl === osmUrl)) || null;
}
function datePublicAddress(place) {
  if (!place?.id || place.custom || transientDatePlace(place) || place.source === "manual" ||
      /^pin-/.test(place.id)) return "";
  const known = datePublicPlace(place);
  const publicId = /^osm-[nwr]\d{1,16}$/.test(place.id) || /^semas-[A-Za-z0-9]{1,30}$/.test(place.id);
  const clean = value => typeof value === "string" ? value.trim().slice(0,240) : "";
  // Existing canonical server snapshots or date-only local snapshots retain
  // their address. An exact lookup only fills a missing one, never replaces it.
  return known || publicId ? clean(place.address) || clean(known?.address) : "";
}
function dateStopPayload(place) {
  if (transientDatePlace(place)) throw Error("카카오맵 장소는 지도 링크만 저장할 수 있어요.");
  const result = couplePlacePayload(place);
  if (place.custom || place.source === "manual" || /^pin-/.test(place.id)) return result;
  // New snapshots accept addresses only from exact locally bundled records,
  // or the existing verified SEMAS search/saved-record contract. D1 still
  // verifies public IDs and writes canonical data independently.
  const known = datePublicPlace(place);
  const semas = /^semas-[A-Za-z0-9]{1,30}$/.test(place.id) && place.source === "SEMAS";
  const address = known?.address || (semas ? place.address : "");
  if (typeof address === "string" && address.trim()) result.address = address.trim().slice(0,240);
  return result;
}
function dateAddressLabel(place) {
  return datePublicAddress(place) || (place?.custom || /^pin-/.test(place?.id || "") ? "직접 찍은 위치" : "주소 정보 없음");
}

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
    const request = ++sequence, scope = venueSearchContext();
    const current = () => request === sequence && F.open && output.isConnected &&
      n.dialogKey === "couplePlan" && scope === venueSearchContext();
    input.blur();
    if (k("#date-map-view")?.onclick) {
      n.routeMap?.destroy();
      n.routeMap = null;
    }
    output.textContent = "장소를 찾는 중이에요…";
    // Start the online request in parallel, but don't make the existing
    // on-device catalog wait for Render or the provider to respond.
    let onlineReady = false;
    const online = coupleRequest({ action: "venueSearch", query }).then(result =>
      current() && result?.detail === "invalid_action" ? coupleRequest({action:"searchCatalog", query, scope:"date"}) : result
    ).catch(() => null).then(result => { onlineReady = true; return result; });
    const indexed = await ke().catch(() => []);
    if (!current()) return;
    const local = Mt([...pe, ...indexed], query, "", "", 12);
    function render(places, response, partial = false) {
      if (!current()) return;
      if (k("#date-map-view")?.onclick) {
        n.routeMap?.destroy();
        n.routeMap = null;
      }
      const mapped = places.some((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
      const params = {action:"venueSearch", query};
      const remote = kakaoRows(response?.kakao);
      const next = kakaoPage(response);
      const provider = partial ? "" : providerSection(params, remote, Array.isArray(response?.candidates)
        ? response.kakao_status : "unavailable", next, places.length);
      output.innerHTML = (partial ? '<div id="date-search-pending" role="status" class="meta">내장 장소 · 온라인 결과를 찾는 중이에요.</div>' : "") + provider +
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
                  '<div class="date-search-result">' + placeThumbnail(place) +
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
          : remote.length ? "" : '<p class="meta" role="status">' +
            (response && Array.isArray(response.candidates)
              ? "검색 결과가 없어요. 가게 이름이나 동네를 바꿔 보세요."
              : "장소 검색에 연결하지 못했어요. 다시 검색하거나 네이버 지도에서 확인할 수 있어요.") +
            "</p>" +
            T("https://map.naver.com/p/search/" + encodeURIComponent(query), "네이버 지도에서 검색"));
      if (provider) bindProvider(output,params,remote,next,places.length,current);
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
    const shownLocal = local.length > 0 && !onlineReady;
    if (shownLocal) render(local, null, true);
    const response = await online;
    if (!current()) return;
    const candidates = Array.isArray(response?.candidates) ? response.candidates : [];
    const places = Le([...candidates, ...local]).slice(0, 16);
    // Never replace a map the user is exploring or a result with keyboard
    // focus. Offer the completed results instead of moving their controls.
    if (shownLocal && (k("#date-results-map")?.open || output.contains(document.activeElement))) {
      const pending = k("#date-search-pending");
      if (pending?.isConnected) {
        pending.innerHTML = '<p class="meta">'+(Array.isArray(response?.candidates) ?
          "온라인 검색을 마쳤어요." : "온라인 검색에 연결하지 못했어요.")+'</p>'+
          '<button type="button" id="date-search-update" class="secondary wide">'+
          (Array.isArray(response?.candidates) ? "전체 검색 결과 보기" : "검색 상태 보기")+'</button>';
        k("#date-search-update").onclick = () => render(places, response);
        return;
      }
    }
    render(places, response);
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
  visit.innerHTML = visitRows(stops);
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
  k("#date-budget-total").textContent = dateBudgetLabel(stops);
}

// One reorder behavior for the edit sheet and date overview. Tap reveals
// accessible buttons; dragging is limited to rows of this ordered list.
const dateReorderClicks = new WeakMap();
let activeDateStopDrag = null;
function cancelDateStopDrag() { activeDateStopDrag?.(); }

// Scroll only the editor's inner viewport, not the page; bound scrolling to
// the ordered stops, so holding at an edge cannot run into unrelated fields.
function dateDragEdge(scroller,list,x,y,scale=1) {
  if (!scroller || scroller.isConnected === false || list.isConnected === false) return 0;
  const rect = scroller.getBoundingClientRect(), bounds = list.getBoundingClientRect();
  if (x < Math.max(rect.left,bounds.left) || x > Math.min(rect.right,bounds.right) ||
      y < rect.top || y > rect.bottom) return 0;
  const edge = Math.min(56,(rect.bottom-rect.top)/3);
  if (edge <= 0) return 0;
  if (y < rect.top+edge) {
    const magnitude = 12*scale*(rect.top+edge-y)/edge;
    return -Math.min(magnitude,scroller.scrollTop,Math.max(0,rect.top-bounds.top));
  }
  if (y > rect.bottom-edge) {
    const magnitude = 12*scale*(y-rect.bottom+edge)/edge;
    return Math.min(magnitude,Math.max(0,scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop),
      Math.max(0,bounds.bottom-rect.bottom));
  }
  return 0;
}
function dateStopControls(place, index, count, prefix, removable = false) {
  const controlsId = prefix + "-moves-" + index;
  return '<button type="button" class="j-grip" aria-label="' + O(place.name + " 순서 변경") +
    '" aria-expanded="false" aria-controls="' + controlsId + '" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"' +
    (count < 2 ? ' disabled' : '') + '>' + S("grip",22) + '</button>' +
    (removable ? '<button type="button" class="date-stop-remove" data-remove="' + index +
      '" aria-label="' + O(place.name + " 빼기") + '">' + S("trash",20) + '</button>' : '') +
    '<div id="' + controlsId + '" class="j-move" hidden><button type="button" data-step="-1" aria-label="' +
      O(place.name + " 위로") + '"' + (!index ? ' disabled' : '') + '>' + S("up",18) + '위로</button>' +
    '<button type="button" data-step="1" aria-label="' + O(place.name + " 아래로") + '"' +
      (index === count - 1 ? ' disabled' : '') + '>' + S("down",18) + '아래로</button></div>';
}
function bindDateStopReorder(list, move) {
  let state = dateReorderClicks.get(list);
  if (!state) {
    state = {suppress: false};
    dateReorderClicks.set(list, state);
    list.addEventListener("click", event => {
      if (state.suppress && event.detail > 0 && event.target.closest(".j-grip")) {
        state.suppress = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
  }
  state.cancel?.();
  const rows = [...list.querySelectorAll("[data-stop]")];
  rows.forEach((row,i) => {
    const grip = row.querySelector(".j-grip"), options = row.querySelector(".j-move");
    if (!grip || !options) return;
    const close = () => {options.hidden = true; grip.setAttribute("aria-expanded","false");};
    const choose = step => move(i,i+step);
    grip.onclick = () => {
      if (grip.disabled) return;
      const opening = options.hidden;
      rows.forEach(line => {
        const other = line.querySelector(".j-move"), handle = line.querySelector(".j-grip");
        if (other && handle) {other.hidden=true;handle.setAttribute("aria-expanded","false");}
      });
      if (opening) {options.hidden=false;grip.setAttribute("aria-expanded","true");}
    };
    options.querySelectorAll("[data-step]").forEach(button => {
      button.onclick = () => {if (!button.disabled) choose(Number(button.dataset.step));};
    });
    const keyboard = event => {
      if (event.key === "Escape" && !options.hidden) {
        event.preventDefault();event.stopPropagation();close();grip.focus();
      } else if (event.altKey && ["ArrowUp","ArrowDown"].includes(event.key) && !grip.disabled) {
        event.preventDefault();choose(event.key === "ArrowUp" ? -1 : 1);
      }
    };
    grip.onkeydown = options.onkeydown = keyboard;
    let drag = null, frame = null;
    const scroller = list.closest?.("#sheet-body");
    const live = () => list.isConnected !== false && grip.isConnected !== false && !document.hidden &&
      (!scroller || (F.open && list.closest("#sheet-body") === scroller));
    const hit = position => {
      const target = document.elementFromPoint(position.x,position.y)?.closest("[data-stop]");
      return target && list.contains(target) ? target : null;
    };
    const paint = () => {
      if (!drag) return;
      const target = hit(drag);
      row.classList.add("date-stop-dragging");
      rows.forEach(line=>line.classList.toggle("j-drop",line===target && line!==row));
    };
    const clear = () => {
      const previous = drag;
      drag=null;
      if (frame !== null) {cancelAnimationFrame(frame); frame=null;}
      if (state.cancel === cancel) state.cancel=null;
      if (activeDateStopDrag === cancel) activeDateStopDrag=null;
      rows.forEach(line=>line.classList.remove("j-drop","date-stop-dragging"));
      if (previous && grip.hasPointerCapture?.(previous.id)) {
        try {grip.releasePointerCapture(previous.id);} catch {}
      }
    };
    const cancel = () => {
      if (drag?.moved) state.suppress=true;
      clear();
    };
    const tick = now => {
      frame=null;
      if (!drag || !drag.moved || !live()) return cancel();
      const scale = drag.lastFrame === undefined ? 1 : Math.min(2,Math.max(.1,(now-drag.lastFrame)/16.7));
      drag.lastFrame = now;
      const delta = dateDragEdge(scroller,list,drag.x,drag.y,scale);
      if (Math.abs(delta)<1) return;
      const before=scroller.scrollTop;
      // Do not scroll beyond the last/first stop, even on integer scroll hosts.
      scroller.scrollTop += Math.trunc(delta);
      paint(); // stationary pointer can now be over another stop
      if (scroller.scrollTop !== before && dateDragEdge(scroller,list,drag.x,drag.y))
        frame=requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (frame===null && Math.abs(dateDragEdge(scroller,list,drag.x,drag.y))>=1) {
        drag.lastFrame=undefined;
        frame=requestAnimationFrame(tick);
      }
    };
    grip.onpointerdown = event => {
      if (grip.disabled || event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
      cancelDateStopDrag();
      state.suppress = false;
      drag = {id:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,moved:false};
      activeDateStopDrag = state.cancel = cancel;
      try {grip.setPointerCapture(event.pointerId);} catch {clear();}
    };
    grip.onpointermove = event => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!live()) return cancel();
      drag.x=event.clientX; drag.y=event.clientY;
      drag.moved ||= Math.hypot(drag.x-drag.startX,drag.y-drag.startY)>12;
      if (!drag.moved) return;
      paint();
      schedule();
    };
    grip.onpointerup = event => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!live()) return cancel();
      const moved=drag.moved || Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>12;
      const target=moved ? hit({x:event.clientX,y:event.clientY}) : null;
      state.suppress=moved;
      clear();
      if (target && target!==row) move(i,Number(target.dataset.stop));
    };
    grip.onpointercancel = grip.onlostpointercapture = event => {
      if (drag && (!event || drag.id === event.pointerId)) cancel();
    };
  });
}

function editCouplePlan(item, draft, calendarOrigin = calendarEditorOrigin()) {
  if (!draft?.resume) {
    captureDateDraft();
    const pending = storedDateDraft();
    if (pending) {
      if (item?.id && pending.item === item.id && pending.revision === item.revision) {
        draft = {...pending.body, ...draft, resume: true};
      } else {
        E("작성 중인 일정이 있어요",
          '<p>‘' + h(pending.body.title || "이름 없는 일정") +
          '’을 이어 쓰거나 임시 작성 내용을 지우고 다른 일정을 열 수 있어요. 이미 공유한 일정은 지워지지 않아요.</p>' +
          u("resumeDateDraft", "작성 중인 일정 이어 쓰기", "primary wide") +
          '<button type="button" id="replace-date-draft" class="secondary wide">임시 작성 지우고 계속하기</button>',
          "draftPending", calendarOrigin);
        const pendingKey = dateDraftKey();
        k("#replace-date-draft").onclick = () => {
          if (!F.open || n.dialogKey !== "draftPending" || dateDraftKey() !== pendingKey) return;
          clearDateDraft();
          editCouplePlan(item, draft, calendarOrigin);
        };
        return;
      }
    }
  }
  const body = draft?.resume ? draft : item?.body || draft;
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
    item ? "데이트 일정 수정" : "데이트 일정 만들기",
    (item?.body.completed && coupleState.space.dateExperience
        ? '<button type="button" id="plan-memory" class="secondary wide">' +
          (memory ? "사진·추억 보기" : "추억 남기기") +
          "</button>"
        : "") +
      '<form id="couple-form"><section class="date-editor-section" aria-labelledby="date-basic-heading"><h3 id="date-basic-heading">데이트 정보</h3>' +
      '<label class="field">일정 이름<input name="title" required maxlength="72" placeholder="예: 성수동 데이트" value="' +
      O(body?.title || "") +
      '"></label>' +
      '<div class="date-grid"><label class="field">날짜<input name="date" type="date" required value="' +
      O(body?.date || fe()) +
      '"></label>' +
      '<label class="field">출발 시간 (선택)<input name="start" type="time" aria-label="출발 시간" value="' +
      O(body?.start || "") +
      '"></label></div></section>' +
      (draft?.placeHint ? '<p class="meta">' + h(draft.placeHint) + '</p>' : '') +
      (draft?.suggestedVenue
        ? '<p class="meta">공식 행사 장소 · ' +
          h(draft.suggestedVenue) +
          "<br>일정에 넣을 장소를 골라 주세요.</p>"
        : "") +
      '<section class="date-editor-section date-place-picker" aria-labelledby="date-places-heading"><h3 id="date-places-heading">방문 장소 <span id="date-stop-count"></span></h3>' +
      '<p id="date-place-help" class="meta" role="status"></p>' +
      '<ol id="couple-stops" aria-label="방문 순서"></ol><p id="date-stop-announcement" class="visually-hidden" aria-live="polite"></p>' +
      '<div id="date-stop-undo" class="date-undo" hidden><span>장소를 뺐어요</span><button type="button" id="date-undo-remove" class="textlink">되돌리기</button></div>' +
      '<div id="date-suggest"></div>' +
      '<details id="date-place-add" class="date-add-panel"' + (!stops.length ? ' open' : '') + '><summary>' +
      S("plus",21) + '<span>장소 추가</span>' + S("down",18) + '</summary><div class="date-add-body">' +
      '<div class="date-place-query"><input id="date-place-query" type="search" aria-label="장소 검색" maxlength="100" placeholder="장소 이름이나 동네 검색">' +
      '<button id="date-place-submit" type="button" aria-label="검색">' + S("search",22) + '</button></div>' +
      '<div id="date-place-results" aria-live="polite"></div>' +
      (places.length
        ? '<details class="personal-options date-info-row"><summary>저장한 장소에서 고르기</summary>' +
          '<label class="field">저장한 장소<select id="couple-stop-select"><option value="">장소 선택</option>' +
          places
            .map((place) => '<option value="' + O(place.id) + '">' + h(place.name) + "</option>")
            .join("") +
          "</select></label></details>"
        : "") +
      '</div></details><details class="personal-options date-info-row" hidden><summary>방문 정보·길찾기</summary>' +
      '<ol id="date-visit-info"></ol></details></section>' +
      '<section class="date-editor-section" aria-labelledby="date-optional-heading"><h3 id="date-optional-heading">추가 정보 <span>선택</span></h3>' +
      '<details class="personal-options date-info-row" hidden><summary>두 사람 예상 비용</summary>' +
      '<p class="meta">장소별로 두 사람이 쓸 금액을 입력해요. 모르면 비워 두세요.</p>' +
      '<div id="date-budget-items"></div><p id="date-budget-total" role="status"></p></details>' +
      '<label class="field">일정 메모<textarea name="note" aria-label="일정 메모" maxlength="500" rows="2">' +
      h(body?.note || "") +
      "</textarea></label></section>" +
      '</form><div class="plan-footer"><small class="plan-share-hint">저장하면 두 사람의 캘린더에 바로 반영돼요.</small><p role="status"></p>' +
      '<button class="primary wide" type="submit" form="couple-form" name="savePlan">저장하고 함께 보기</button></div>' +
      (item && coupleState.space.dateExperience && body.date <= seoulDay()
        ? '<button type="button" id="plan-complete" class="secondary wide date-management-action">' + S("check",19) +
          (body.completed ? "방문 완료 취소" : "방문 완료로 표시") +
          "</button>"
        : "") +
      (item
        ? '<div class="plan-management"><button type="button" id="plan-reload" class="secondary wide" hidden>최신 일정 열기</button>' +
          (canDelete
            ? '<button type="button" id="plan-delete" class="date-danger-action" aria-expanded="false" aria-controls="plan-delete-confirm">' + S("trash",19) + '일정 삭제</button>' +
              '<section id="plan-delete-confirm" hidden><p>이 일정을 두 사람의 캘린더에서 지울까요?</p>' +
              '<div class="personal-actions"><button type="button" id="plan-delete-cancel" class="secondary">취소</button>' +
              '<button type="button" id="plan-delete-apply" class="primary">일정 삭제 확인</button></div><p role="status"></p></section>'
            : "") +
          "</div>"
        : ""),
    "couplePlan", calendarOrigin,
  );
  const list = k("#couple-stops");
  const placePicker = k("#date-place-add");
  let removed = null;
  const draw = () => {
    k("#date-stop-count").textContent = stops.length ? stops.length + "곳" : "필수";
    k("#date-place-help").textContent = stops.length === 10 ? "최대 10곳까지 담을 수 있어요." :
      stops.length ? "" : "방문할 장소를 한 곳 이상 골라 주세요.";
    if (!stops.length) placePicker.open = true;
    k("#date-stop-undo").hidden = !removed;
    list.innerHTML = stops.map((place,i) =>
      '<li class="date-stop-row" data-stop="' + i + '"><span class="date-stop-index">' + (i+1) +
      '</span><div class="date-stop-copy"><strong>' + h(place.name) + '</strong><small>' +
      h([le[place.group],dateAddressLabel(place)].filter(Boolean).join(" · ")) + '</small></div>' +
      dateStopControls(place,i,stops.length,"editor",true) + '</li>').join("");
    bindDateStopReorder(list,moveStop);
    drawVisitDetails(stops);
    const anchor = stops.length === 1 && stops[0];
    const suggest = k("#date-suggest");
    suggest.innerHTML = "";
    if (anchor && Number.isFinite(anchor.lat) && Number.isFinite(anchor.lng) && !item?.body.completed) {
      const place = U(anchor.id) || anchor;
      ta(place);
      suggest.innerHTML = u("nearbyCourse", "이곳 주변 코스 추천", "date-secondary-action", "sparkle", anchor.id);
    }
  };
  k("#date-budget-items").oninput = ({ target }) => {
    const stop = stops[Number(target.dataset.stopCost)];
    if (!stop) return;
    stop.cost = target.value && target.validity.valid ? target.valueAsNumber : -1;
    updateDateBudget(stops);
  };
  const savedSelect = k("#couple-stop-select");
  const addPlace = (place) => {
    if (!place || !canEditStops()) return false;
    if (stops.some((item) => item.id === place.id)) {
      N("이미 일정에 추가했어요.");
      return false;
    }
    if (stops.length >= 10) {
      N("방문 장소는 최대 10곳까지 추가할 수 있어요.");
      return false;
    }
    removed = null;
    stops.push({ ...dateStopPayload(place), minutes: 45, cost: -1 });
    draw();
    captureEditor();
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
  function announce(text) {k("#date-stop-announcement").textContent = text;}
  function moveStop(i,j) {
    if (!canEditStops() || !Number.isInteger(i) || !Number.isInteger(j) || i===j ||
        i<0 || j<0 || i>=stops.length || j>=stops.length) return;
    removed=null;
    const [place]=stops.splice(i,1);
    stops.splice(j,0,place);
    draw();
    captureEditor();
    announce(place.name + ", " + (j+1) + "번째 장소");
    list.querySelectorAll(".j-grip")[j]?.focus({preventScroll:true});
  }
  list.onclick = ({target}) => {
    const button=target.closest?.("[data-remove]");
    if (!button || !list.contains(button) || !canEditStops()) return;
    const i=Number(button.dataset.remove);
    if (!Number.isInteger(i) || i<0 || i>=stops.length) return;
    const [place]=stops.splice(i,1);
    removed={place,index:i};
    draw();
    syncSearch();
    captureEditor();
    announce(place.name + " 장소를 뺐어요");
    if (!stops.length) k("#date-place-query").focus();
    else list.querySelectorAll("[data-remove]")[Math.min(i,stops.length-1)]?.focus({preventScroll:true});
  };
  k("#date-undo-remove").onclick = () => {
    if (!removed || !canEditStops() || stops.length>=10 || stops.some(place=>place.id===removed.place.id)) return;
    const {place,index}=removed;
    removed=null;
    const i=Math.min(index,stops.length);
    stops.splice(i,0,place);
    draw();syncSearch();captureEditor();
    announce(place.name + " 장소를 다시 담았어요");
    list.querySelectorAll("[data-remove]")[i]?.focus({preventScroll:true});
  };
  draw();
  const id = item?.id || crypto.randomUUID();
  const space = coupleState.space.id;
  const editorKey = dateDraftKey();
  const form = k("#couple-form");
  const editorTab = n.tab;
  const sameEditor = () => dateDraftKey() === editorKey && n.dialogKey === "couplePlan" &&
    form.isConnected && k("#couple-form") === form && n.tab === editorTab;
  const currentEditor = () => F.open && sameEditor();
  const canEditStops = () => currentEditor() && !form.elements.namedItem("savePlan")?.disabled;
  const captureEditor = () => {if (currentEditor()) captureDateDraft();};
  const draftValue = () => ({item: item?.id || '', revision: item?.revision || 0,
    body: {title: form.elements.title.value, date: form.elements.date.value, start: form.elements.start.value,
      note: form.elements.note.value, stops: stops.map(p => ({...p}))}});
  const initialDraft = JSON.stringify(draftValue());
  let keepDraft = Boolean(draft?.resume || draft?.add || (!item && draft?.stops?.length));
  n.captureDateDraft = () => {
    if (dateDraftKey() !== editorKey) return null;
    const value = draftValue();
    if (!keepDraft && JSON.stringify(value) === initialDraft) return null;
    keepDraft = true;
    return value;
  };
  form.addEventListener('input', captureEditor);
  form.addEventListener('change', captureEditor);
  form.addEventListener('click', () => queueMicrotask(captureEditor));
  const reload = k("#plan-reload");
  const showConflict = () => {
    if (reload) reload.hidden = false;
  };
  wireCoupleForm(
    (form) => {
      if (!form.elements.title.value.trim()) {
        form.elements.title.focus();
        throw Error("일정 이름을 입력해 주세요.");
      }
      if (!stops.length) {
        k("#date-place-help").textContent = "방문할 장소를 한 곳 이상 골라 주세요.";
        placePicker.open = true;
        k("#date-place-query").focus();
        throw Error("방문할 장소를 하나 이상 골라 주세요.");
      }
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
      // The save may have finished just as the account/space changed on another device.
      if (dateDraftKey() !== editorKey) return;
      coupleMonth = form.elements.date.value.slice(0, 7);
      selectedCalendarDate = form.elements.date.value;
      openSharedCalendar();
      showCalendarSavedNotice(selectedCalendarDate);
    },
    showConflict,
  );
  if (!item) return;
  if (k("#plan-memory")) k("#plan-memory").onclick = () => openMemory(item);
  const complete = k("#plan-complete");
  if (complete) wirePlanCompletion(complete, item, {
    blocked: () => form.elements.namedItem("savePlan").disabled,
    conflict: () => {
      showConflict();
      N("상대방이 일정을 수정했어요. 최신 내용을 확인해 주세요.");
    },
    render: editCouplePlan,
  });
  reload.onclick = async () => {
    if (!window.confirm("이 화면의 편집 내용을 지우고 최신 일정을 열까요?")) return;
    const status = F.querySelector(".plan-footer [role=status]");
    reload.disabled = true;
    const latest = await coupleRequest();
    reload.disabled = false;
    if (!currentEditor()) return;
    if (latest?.space?.id !== space) {
      status.textContent = "최신 일정을 불러오지 못했어요.";
      return;
    }
    coupleState = latest;
    const updated = sharedItems("plan").find((plan) => plan.id === id);
    if (updated) {
      clearDateDraft();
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
    if (form.elements.namedItem("savePlan")?.disabled) return;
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
    if (!currentEditor()) return;
    const save = form.elements.namedItem("savePlan");
    if (save.disabled) return;
    const status = confirm.querySelector("[role=status]");
    apply.disabled = cancel.disabled = save.disabled = true;
    status.textContent = "일정을 지우고 있어요…";
    const result = await coupleRequest({ action: "deletePlan", space, id, revision: item.revision });
    apply.disabled = cancel.disabled = save.disabled = false;
    if (!currentEditor()) return;
    if (!result?.ok) {
      status.textContent = userFacingError(result?.error, "삭제를 확인하지 못했어요. 다시 시도해 주세요.");
      if (result?.conflict) showConflict();
      return;
    }
    clearDateDraft();
    Se();
    await refreshCouple();
    if (sameEditor() && !F.open) N("일정을 삭제했어요.");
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
        ...dateStopPayload(place),
        minutes: 45,
        cost: -1,
      })),
  });
}
