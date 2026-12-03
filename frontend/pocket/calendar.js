function changeSharedMonth(step) {
  const month = new Date((coupleMonth || seoulDay().slice(0, 7)) + "-01T00:00:00Z");
  month.setUTCMonth(month.getUTCMonth() + step);
  coupleMonth = month.toISOString().slice(0, 7);
  coupleDay = "";
  openSharedCalendar();
}
function openSharedCalendar() {
  if (coupleState?.space?.people?.length !== 2) return openSharedSpace();
  E("우리 캘린더", roomBack() + sharedPlansPage(), "sharedCalendar");
}
function sharedPlansPage() {
  const gate = coupleGate("공동 일정");
  if (gate) return gate;
  const today = seoulDay();
  const month = coupleMonth || today.slice(0, 7);
  const start = new Date(month + "-01T00:00:00Z");
  const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const plans = sharedItems("plan")
    .filter((item) => item.body.date.startsWith(month))
    .sort((a, b) => (a.body.date + (a.body.start || "")).localeCompare(b.body.date + (b.body.start || "")));
  const selectedDay = coupleDay.startsWith(month + "-") ? coupleDay : "";
  const days = Array.from({ length: last }, (_, index) => {
    const day = index + 1,
      date = month + "-" + String(day).padStart(2, "0");
    const count = plans.filter((plan) => plan.body.date === date).length;
    return '<button type="button" data-act="coupleCalendarDay" data-id="' + O(date) + '"' +
      (count ? ' class="has-plan"' : "") + (date === today ? ' aria-current="date"' : "") +
      ' aria-pressed="' + (date === selectedDay) + '" aria-label="' +
      O((start.getUTCMonth() + 1) + "월 " + day + "일" + (count ? " · 일정 " + count + "개" : "")) +
      '">' + day + '</button>';
  }).join("");
  const upcoming = plans.filter((item) => item.body.date >= today && !item.body.completed);
  const past = plans.filter((item) => item.body.date < today || item.body.completed).reverse();
  const planRows = (items) =>
    items
      .map((item) => {
        const row = personalRow(
          "dateDay",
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
    h(start.getUTCFullYear() + "년 " + (start.getUTCMonth() + 1) + "월") +
    "</h2>" +
    u("coupleMonth", "다음 달", "textlink", "", 1) +
    '</div><div class="calendar-grid">' +
    ["일", "월", "화", "수", "목", "금", "토"].map((day) => "<b>" + day + "</b>").join("") +
    "<span></span>".repeat(start.getUTCDay()) +
    days +
    "</div></section>" +
    u("coupleNewPlan", selectedDay ? "이날 일정 만들기" : "공동 일정 만들기", "primary wide personal-primary", "calendar", selectedDay) +
    (selectedDay ? personalSection(
      (start.getUTCMonth() + 1) + "월 " + Number(selectedDay.slice(-2)) + "일 일정",
      planRows(plans.filter((item) => item.body.date === selectedDay)) || '<p class="personal-empty">이날 일정이 없어요.</p>',
    ) : (upcoming.length || !past.length
      ? personalSection(
          "예정된 일정",
          planRows(upcoming) || '<p class="personal-empty">이달에 예정된 일정이 없어요.</p>',
        )
      : "") +
    (past.length ? personalSection("지난 일정", planRows(past)) : ""))
  );
}
