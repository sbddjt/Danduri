let selectedCalendarDate = "";
let calendarAgendaView = "day";
function calendarMonthLabel(month) {
  const [year, value] = month.split("-");
  return year + "년 " + Number(value) + "월";
}
function calendarSelectionLabel(date) {
  if (!date) return "일정을 만들 날짜를 선택해 주세요.";
  const count = sharedItems("plan").filter(plan => plan.body.date === date).length;
  return shortDay(date) + " · 일정 " + count + "개";
}
// A date editor opened from the calendar has one explicit return destination.
function calendarEditorOrigin() {
  if (!F.open || !dateDraftKey()) return null;
  if (n.dialogKey === "sharedCalendar") return {
    key: dateDraftKey(), month: coupleMonth || fe().slice(0, 7),
    date: calendarSelectedDay(), scroll: we.scrollTop, view: calendarAgendaView
  };
  if (["couplePlan", "draftPending", "draftConflict"].includes(n.dialogKey) &&
      n.dateCalendarReturn?.key === dateDraftKey()) return n.dateCalendarReturn;
  return null;
}
function returnToDateCalendar() {
  const origin = n.dateCalendarReturn;
  if (!F.open || !origin || origin.key !== dateDraftKey() ||
      !["couplePlan", "draftPending", "draftConflict"].includes(n.dialogKey)) return false;
  if (n.dialogKey === "couplePlan" && k("#couple-form")?.elements.namedItem("savePlan")?.disabled) {
    N("일정을 처리하고 있어요. 잠시만 기다려 주세요.");
    return true;
  }
  captureDateDraft();
  coupleMonth = origin.month;
  selectedCalendarDate = origin.date;
  openSharedCalendar(origin.view);
  we.scrollTop = origin.scroll;
  if (!origin.scroll && origin.date)
    F.querySelector('[data-act="calendarDay"][data-id="' + origin.date + '"]')?.focus({preventScroll:true});
  return true;
}
function calendarSelectedDay() {
  const month = coupleMonth || fe().slice(0, 7);
  if (selectedCalendarDate.startsWith(month + "-")) return selectedCalendarDate;
  const today = seoulDay();
  return today.startsWith(month + "-") ? today : "";
}
function selectCalendarDay(date) {
  selectedCalendarDate = date;
  // Keep the calendar grid and its focus/scroll in place; update only the selected agenda.
  F.querySelectorAll('[data-act="calendarDay"]').forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.id === date)));
  const status = k(".calendar-selection");
  status.classList.remove("calendar-saved");
  status.textContent = calendarSelectionLabel(date);
  k('#sheet [data-act="coupleNewPlan"]').disabled = false;
  setCalendarAgendaView("day");
}
function showCalendarSavedNotice(date) {
  if (!F.open || n.dialogKey !== "sharedCalendar") return;
  const status = k(".calendar-selection");
  if (!status) return;
  status.classList.add("calendar-saved");
  status.textContent = "✓ " + shortDay(date) + " 일정 저장했어요 · 둘이 함께 봐요";
}
function changeSharedMonth(step) {
  const month = new Date((coupleMonth || fe().slice(0, 7)) + "-01T00:00:00Z");
  month.setUTCMonth(month.getUTCMonth() + step);
  coupleMonth = month.toISOString().slice(0, 7);
  selectedCalendarDate = "";
  openSharedCalendar(calendarAgendaView);
  F.querySelector('[data-act="coupleMonth"][data-id="' + step + '"]')?.focus({preventScroll:true});
}
function openSharedCalendar(view = "day") {
  if (coupleState?.space?.people?.length !== 2) return openSharedSpace();
  captureDateDraft();
  calendarAgendaView = view === "month" ? "month" : "day";
  E("우리 캘린더", roomBack() + draftResumeButton() + sharedPlansPage() + u('pastDates','지난 데이트와 추억 찾기','textlink wide','book'), "sharedCalendar");
  const day = k("#calendar-view-day"), month = k("#calendar-view-month");
  if (day) day.onclick = () => setCalendarAgendaView("day");
  if (month) month.onclick = () => setCalendarAgendaView("month");
}
function refreshSharedCalendar() {
  const scroll = we.scrollTop;
  const active = F.querySelector(':focus');
  const action = active?.dataset?.act, id = active?.dataset?.id;
  const viewFocused = active?.matches?.("#calendar-view-day, #calendar-view-month") ? active.id : "";
  openSharedCalendar(calendarAgendaView);
  if (viewFocused) k("#" + viewFocused)?.focus({preventScroll:true});
  else if (action) Array.from(F.querySelectorAll('[data-act]')).find(button =>
    button.dataset.act === action && button.dataset.id === id)?.focus({preventScroll:true});
  we.scrollTop = scroll;
}
function setCalendarAgendaView(view) {
  calendarAgendaView = view === "month" ? "month" : "day";
  k("#calendar-view-day")?.setAttribute("aria-pressed", String(calendarAgendaView === "day"));
  k("#calendar-view-month")?.setAttribute("aria-pressed", String(calendarAgendaView === "month"));
  const agenda = k("#calendar-day-agenda");
  if (agenda) agenda.innerHTML = calendarAgendaContent(calendarSelectedDay());
}
function calendarMonthPlans() {
  const month = coupleMonth || fe().slice(0, 7);
  return sharedItems("plan").filter(item => item.body.date.startsWith(month))
    .sort((a,b) => a.body.date.localeCompare(b.body.date) || (a.body.start || "").localeCompare(b.body.start || ""));
}
function calendarPlanRows(items) {
  return items.map(item => {
    const row = personalRow("coupleEditPlan", item.body.title,
      item.body.date + (item.body.start ? " · " + item.body.start : "") +
      (item.body.completed ? " · 다녀옴" : ""), "route", item.id);
    const memory = memoryForPlan(item);
    return memory ? '<div class="personal-saved-row">' + row +
      u("sharedMemory", "추억 보기", "textlink", "", memory.id) + "</div>" : row;
  }).join("");
}
function calendarDayAgenda(date) {
  if (!date) return '<p class="personal-empty">날짜를 선택하면 그날의 일정이 보여요.</p>';
  const plans = calendarMonthPlans().filter(item => item.body.date === date);
  return personalSection(shortDay(date) + " 일정", calendarPlanRows(plans) ||
    '<p class="personal-empty">이날은 아직 일정이 없어요.</p>');
}
function calendarAgendaContent(selected) {
  if (calendarAgendaView === "day") return calendarDayAgenda(selected);
  return personalSection("이달 전체 일정", calendarPlanRows(calendarMonthPlans()) ||
    '<p class="personal-empty">이달에는 아직 일정이 없어요.</p>');
}
function sharedPlansPage() {
  const gate = coupleGate("공동 일정");
  if (gate) return gate;
  const month = coupleMonth || fe().slice(0, 7);
  const start = new Date(month + "-01T00:00:00Z");
  const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const plans = calendarMonthPlans();
  const selected = calendarSelectedDay();
  const today = seoulDay();
  const days = Array.from({ length: last }, (_, index) => {
    const day = index + 1,
      date = month + "-" + String(day).padStart(2, "0");
    const count = plans.filter(plan => plan.body.date === date).length;
    return '<button type="button" data-act="calendarDay" data-id="' + date + '"' +
      (count ? ' class="has-plan"' : '') + ' aria-pressed="' + (selected === date) + '"' +
      (date === today ? ' aria-current="date"' : '') +
      ' aria-label="' + date + (count ? " 일정 " + count + "개" : "") + '">' + day + '</button>';
  }).join("");
  return (
    staleCoupleNotice() +
    '<section class="shared-calendar"><div class="calendar-month-head">' +
    kt("coupleMonth", "이전 달", "back", -1) +
    "<h2>" +
    h(calendarMonthLabel(month)) +
    "</h2>" +
    kt("coupleMonth", "다음 달", "chevron", 1) +
    '</div><div class="calendar-grid">' +
    ["일", "월", "화", "수", "목", "금", "토"].map((day) => "<b>" + day + "</b>").join("") +
    "<span></span>".repeat(start.getUTCDay()) +
    days +
    "</div></section>" +
    '<div class="calendar-view-switch" role="group" aria-label="일정 표시 범위">' +
    '<button type="button" id="calendar-view-day" aria-controls="calendar-day-agenda" aria-pressed="' +
    (calendarAgendaView === "day") + '">선택한 날짜</button>' +
    '<button type="button" id="calendar-view-month" aria-controls="calendar-day-agenda" aria-pressed="' +
    (calendarAgendaView === "month") + '">이달 전체 · ' + plans.length + '개</button></div>' +
    '<div id="calendar-day-agenda" aria-live="polite">' + calendarAgendaContent(selected) + '</div>' +
    '<div class="calendar-footer"><p class="calendar-selection" role="status">' +
    h(calendarSelectionLabel(selected)) + '</p>' +
    '<button type="button" class="primary wide personal-primary" data-act="coupleNewPlan"' +
      (selected ? '' : ' disabled') + '>데이트 일정 만들기</button></div>'
  );
}
