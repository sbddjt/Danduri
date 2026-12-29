let selectedCalendarDate = "";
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
  k(".calendar-selection").textContent = shortDay(date) + " 선택";
  k('#sheet [data-act="coupleNewPlan"]').disabled = false;
}
function changeSharedMonth(step) {
  const month = new Date((coupleMonth || fe().slice(0, 7)) + "-01T00:00:00Z");
  month.setUTCMonth(month.getUTCMonth() + step);
  coupleMonth = month.toISOString().slice(0, 7);
  selectedCalendarDate = "";
  openSharedCalendar();
}
function openSharedCalendar() {
  if (coupleState?.space?.people?.length !== 2) return openSharedSpace();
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
    '<section class="shared-calendar"><div class="personal-section-head">' +
    u("coupleMonth", "이전 달", "textlink", "", -1) +
    "<h2>" +
    h(month) +
    "</h2>" +
    u("coupleMonth", "다음 달", "textlink", "", 1) +
    '</div><div class="calendar-grid">' +
    ["일", "월", "화", "수", "목", "금", "토"].map((day) => "<b>" + day + "</b>").join("") +
    "<span></span>".repeat(start.getUTCDay()) +
    days +
    "</div></section>" +
    '<p class="calendar-selection" role="status">' + (selected ? h(shortDay(selected)) + " 선택" :
      "일정을 만들 날짜를 선택해 주세요.") + '</p>' +
    '<button type="button" class="primary wide personal-primary" data-act="coupleNewPlan"' +
      (selected ? '' : ' disabled') + '>데이트 일정 만들기</button>' +
    (upcoming.length || !past.length
      ? personalSection(
          "예정된 일정",
          planRows(upcoming) || '<p class="personal-empty">이달에 예정된 일정이 없어요.</p>',
        )
      : "") +
    (past.length ? personalSection("지난 일정", planRows(past)) : "")
  );
}
