function dateDraftKey() {
  const space = coupleState?.space;
  return space?.id && space?.seat ? 'danduri:date-draft:' + space.id + ':' + space.seat : '';
}
function writeDateDraft(value) {
  const key=dateDraftKey();
  if(!key) throw Error("공간을 확인해 주세요.");
  const raw=JSON.stringify(value);
  try { localStorage.setItem(key, raw); }
  catch {
    sessionStorage.setItem(key,raw);
    N("이 탭에서만 임시 저장돼요. 닫기 전에 일정을 저장해 주세요.");
    return;
  }
  try { sessionStorage.removeItem(key); } catch {}
}
function storedDateDraft() {
  const key=dateDraftKey();
  if(!key) return null;
  for(const name of ["sessionStorage","localStorage"]) {
    try {
      const raw=window[name].getItem(key);
      if(!raw) continue;
      const draft=JSON.parse(raw);
      if(!Array.isArray(draft?.body?.stops) || !draft.body.stops.every(p=>p && typeof p==="object")) continue;
      if(name==="sessionStorage") {
        try { localStorage.setItem(key,raw);sessionStorage.removeItem(key); } catch {}
      }
      return draft;
    } catch {}
  }
  return null;
}
function captureDateDraft() {
  if (!F.open || n.dialogKey !== 'couplePlan' || !n.captureDateDraft || !k('#couple-form')) return true;
  try {
    const value = n.captureDateDraft();
    if (value) writeDateDraft(value);
    return true;
  } catch { N("임시 저장에 실패했어요. 저장 공간을 확인해 주세요."); return false; }
}
function clearDateDraft() {
  n.captureDateDraft = null;
  try { localStorage.removeItem(dateDraftKey()); } catch {}
  try { sessionStorage.removeItem(dateDraftKey()); } catch {}
}
function draftResumeButton() {
  return storedDateDraft() ? '<button type="button" class="secondary wide" data-act="resumeDateDraft">작성 중인 일정 이어 쓰기</button>' : '';
}
function resumeDateDraft(calendarOrigin = calendarEditorOrigin()) {
  const saved = storedDateDraft();
  if (!saved || !pairReady()) return;
  const item = saved.item ? sharedItems('plan').find(p => p.id === saved.item) : null;
  if (saved.item && (!item || item.revision !== saved.revision)) {
    E('작성 중인 일정', '<p>원래 일정이 수정되거나 삭제됐어요. 작성한 내용을 새 일정으로 이어 쓸 수 있어요.</p>' +
      '<button id="draft-copy" type="button" class="primary wide">새 일정으로 이어 쓰기</button>', 'draftConflict', calendarOrigin);
    const draftKey = dateDraftKey();
    k('#draft-copy').onclick = () => {
      if (!F.open || n.dialogKey !== "draftConflict" || dateDraftKey() !== draftKey) return;
      editCouplePlan(null, {...saved.body, resume:true}, calendarOrigin);
    };
  } else editCouplePlan(item, {...saved.body, resume:true}, calendarOrigin);
}
window.addEventListener('pagehide', captureDateDraft);
F.addEventListener('cancel', captureDateDraft);
// An explicit close returns to a freshly rendered Date overview. Capture is
// already handled by Se/cancel; a dialog replacement or tab change is ignored.
function refreshClosedDateOverview() {
  if (!F.open && n.tab==="plans" && n.dialogKey==="couplePlan") Qs();
}
F.addEventListener("close",refreshClosedDateOverview);
function openPastDates() {
  E('지난 데이트와 추억', '<label class="field">일정·장소·날짜 검색<input id="past-date-query" type="search" placeholder="예) 성수, 2026-11"></label>' +
    '<div id="past-date-results" aria-live="polite"></div>', 'pastDates');
  const plans = plansByDate().filter(p => p.body.completed || p.body.date < seoulDay()).reverse();
  const draw = () => {
    const query = ye(k('#past-date-query').value);
    const found = plans.filter(p => !query || ye([p.body.title,p.body.date,...(p.body.stops||[]).map(s=>s.name)].join(' ')).includes(query));
    k('#past-date-results').innerHTML = found.length ? found.map(p => '<div class="personal-saved-row">' +
      personalRow('coupleEditPlan',p.body.title,p.body.date,'calendar',p.id) +
      (memoryForPlan(p) ? u('sharedMemory','추억 보기','textlink','',memoryForPlan(p).id) : u('pastDateMemory','추억 남기기','textlink','',p.id)) + '</div>').join('') :
      '<p class="personal-empty">찾은 지난 데이트가 없어요. 이름이나 날짜를 바꿔 보세요.</p>';
  };
  k('#past-date-query').oninput = draw; draw();
}
