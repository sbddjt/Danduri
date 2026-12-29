let selectedCalendarDate = "";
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
    date: calendarSelectedDay(), scroll: we.scrollTop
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
  openSharedCalendar();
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
  // A selection changes only the calendar controls, never the scroll position.
  F.querySelectorAll('[data-act="calendarDay"]').forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.id === date)));
  const status = k(".calendar-selection");
  status.classList.remove("calendar-saved");
  status.textContent = calendarSelectionLabel(date);
  k('#sheet [data-act="coupleNewPlan"]').disabled = false;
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
  openSharedCalendar();
  F.querySelector('[data-act="coupleMonth"][data-id="' + step + '"]')?.focus({preventScroll:true});
}
function openSharedCalendar() {
  if (coupleState?.space?.people?.length !== 2) return openSharedSpace();
  captureDateDraft();
  E("우리 캘린더", roomBack() + draftResumeButton() + sharedPlansPage() + u('pastDates','지난 데이트와 추억 찾기','textlink wide','book'), "sharedCalendar");
}
function sharedPlansPage() {
  const gate = coupleGate("공동 일정");
  if (gate) return gate;
  const month = coupleMonth || fe().slice(0, 7);
  const start = new Date(month + "-01T00:00:00Z");
  const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const plans = sharedItems("plan")
    .filter((item) => item.body.date.startsWith(month))
    .sort((a, b) => a.body.date.localeCompare(b.body.date));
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
  const upcoming = plans.filter((item) => item.body.date >= today && !item.body.completed);
  const past = plans.filter((item) => item.body.date < today || item.body.completed).reverse();
  const planRows = (items) =>
    items
      .map((item) => {
        const row = personalRow(
          "coupleEditPlan",
          item.body.title,
          item.body.date +
            (item.body.start ? " · " + item.body.start : "") +
            (item.body.completed ? " · 다녀옴" : ""),
          "route",
          item.id,
        );
        const memory = memoryForPlan(item);
        return memory
          ? '<div class="personal-saved-row">' +
              row +
              u("sharedMemory", "추억 보기", "textlink", "", memory.id) +
              "</div>"
          : row;
      })
      .join("");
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
    (upcoming.length || !past.length
      ? personalSection(
          "예정된 일정",
          planRows(upcoming) || '<p class="personal-empty">이달에 예정된 일정이 없어요.</p>',
        )
      : "") +
    (past.length ? personalSection("지난 일정", planRows(past)) : "") +
    '<div class="calendar-footer"><p class="calendar-selection" role="status">' +
    h(calendarSelectionLabel(selected)) + '</p>' +
    '<button type="button" class="primary wide personal-primary" data-act="coupleNewPlan"' +
      (selected ? '' : ' disabled') + '>데이트 일정 만들기</button></div>'
  );
}
