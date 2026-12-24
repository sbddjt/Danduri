function noticesForAccount() {
  const space = coupleState?.space,
    notices = [];
  if (coupleState?.signed && coupleInvite && space?.people?.length !== 2)
    notices.push({
      id: "pending-invite",
      title: "받은 커플 초대가 있어요",
      act: "couplePartner",
      time: Date.now(),
    });
  if (space?.people?.length !== 2) return notices;
  const cutoff = Date.now() - 30 * 86400_000;
  for (const { kind, id, body, updated, revision } of space.items || []) {
    if (kind === "connection" && body.seat !== space.seat && updated >= cutoff)
      notices.push({
        id: "connected",
        title: "상대가 커플 초대를 수락했어요",
        act: "couplePartner",
        time: updated,
      });
    if (kind === "heart" && body.seat !== space.seat && body.savedAt >= cutoff)
      notices.push({
        id: "place:" + id + ":" + body.savedAt,
        title: "상대가 장소를 저장했어요",
        detail: body.place.name,
        act: "couplePlace",
        key: body.place.id,
        time: body.savedAt,
      });
    if (kind === "plan" && body.editedBy && body.editedBy !== space.seat && updated >= cutoff)
      notices.push({
        id: "plan:" + id + ":" + revision,
        title: body.completed
          ? "상대가 방문 완료로 표시했어요"
          : revision === 1
            ? "상대가 데이트 일정을 만들었어요"
            : "상대가 데이트 일정을 바꿨어요",
        detail: body.title,
        act: "coupleEditPlan",
        key: id,
        time: updated,
      });
  }
  const next = upcomingPlan(),
    today = seoulDay();
  if (next && dayValue(next.body.date) - dayValue(today) <= 86400_000)
    notices.push({
      id: "soon:" + next.id + ":" + next.body.date,
      title: next.body.date === today ? "오늘 데이트가 있어요" : "내일 데이트가 있어요",
      detail: next.body.title,
      act: "coupleEditPlan",
      key: next.id,
      time: Date.now(),
    });
  return notices.sort((a, b) => b.time - a.time).slice(0, 20);
}
function noticeKey() {
  const space = coupleState?.space;
  return space?.id && space?.seat ? "danduri:read:" + space.id + ":" + space.seat : "";
}
function readNoticeIds() {
  let read = [];
  try {
    read = JSON.parse(localStorage.getItem(noticeKey()) || "[]");
  } catch {}
  return Array.isArray(read) ? read : [];
}
function updateNotifications() {
  const button = k("#notification-toggle");
  const read = readNoticeIds();
  button.hidden = !coupleState?.signed;
  button.querySelector(".notice-dot").hidden = !noticesForAccount().some((item) => !read.includes(item.id));
}
async function openNotifications() {
  if (Date.now() - coupleLastRefresh > 10_000) await refreshCouple();
  if (!coupleState?.signed) return;
  const homePlace = k(".partner-detail");
  const readBefore = readNoticeIds();
  if (homePlace) delete homePlace.closest(".partner-news").readBeforeJump;
  const items = noticesForAccount(),
    key = noticeKey();
  if (key)
    try {
      localStorage.setItem(key, JSON.stringify(items.map((item) => item.id)));
    } catch {}
  updateNotifications();
  E(
    "알림",
    staleCoupleNotice() +
      (items.length
        ? items
            .map((item) => personalRow(item.act, item.title, item.detail || "", "calendar", item.key))
            .join("")
        : '<p class="personal-empty">새로운 소식이 없어요.</p>'),
    "notifications",
  );
  // Only the current home preview can be focused. Older alerts still open their own place.
  if (homePlace) {
    const row = [...we.querySelectorAll('[data-act="couplePlace"]')].find(button =>
      button.dataset.id === homePlace.dataset.id);
    if (row) {
      row.querySelector("small").append(" · 홈에서 보기");
      row.onclick = event => {
        if (!homePlace.isConnected) return;
        event.stopPropagation();
        homePlace.closest(".partner-news").readBeforeJump = readBefore;
        Se();
      };
    }
  }
}
k("#notification-toggle").onclick = openNotifications;
