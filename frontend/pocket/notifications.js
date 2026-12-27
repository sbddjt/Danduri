function noticesForAccount() {
  const space = coupleState?.space,
    notices = (coupleState?.feedbackInbox || []).map((entry) => ({
      id: "feedback:" + entry.id, title: "새 오류 및 개선 의견", act: "readFeedback",
      detail: entry.sender ? entry.sender + "님이 보낸 의견" : "", key: entry.id, time: entry.created,
    }));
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
    if (kind === "profile-photo" && couplePhotosAvailable() && body.by !== space.seat && body.hasPhoto && updated >= cutoff) {
      notices.push({ id: "profile:" + id + ":" + revision, time: updated, act: "ourHome",
        title: body.seat === space.seat ? "상대가 내 프로필 사진을 골라 줬어요" : "상대가 프로필 사진을 바꿨어요" });
    }
    if (kind === "connection" && body.seat !== space.seat && updated >= cutoff)
      notices.push({
        id: "connected",
        title: "상대가 커플 초대를 수락했어요",
        act: "couplePartner",
        time: updated,
      });
    if (kind === "proposal" && space.placeProposals && updated >= cutoff) {
      const incoming = body.status === "pending" && body.to === space.seat;
      const response = body.from === space.seat && ["accepted", "later"].includes(body.status);
      if (incoming || response) notices.push({
        id: "proposal:" + id + ":" + revision,
        title: incoming ? "함께 가고 싶은 곳이 생겼어요"
          : body.status === "accepted" ? "우리 둘 다 가고 싶은 곳이 생겼어요!" : "다음에 가기로 했어요",
        detail: body.place.name, act: "proposalDetail", key: id, time: updated,
      });
    }
    if (kind === "heart" && !body.proposal && body.seat !== space.seat && body.savedAt >= cutoff)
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
        act: "dateDay",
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
      act: "dateDay",
      key: next.id,
      time: Date.now(),
    });
  return notices.sort((a, b) => b.time - a.time).slice(0, 20);
}
function noticeKey() {
  const space = coupleState?.space;
  return space?.id && space?.seat ? "danduri:read:" + space.id + ":" + space.seat : "";
}
function updateNotifications() {
  const button = k("#notification-toggle");
  let read = [];
  try {
    read = JSON.parse(localStorage.getItem(noticeKey()) || "[]");
  } catch {}
  if (!Array.isArray(read)) read = [];
  button.hidden = !coupleState?.signed;
  button.querySelector(".notice-dot").hidden = !noticesForAccount().some((item) => !read.includes(item.id));
}
async function openNotifications() {
  if (Date.now() - coupleLastRefresh > 10_000) await refreshCouple();
  if (!coupleState?.signed) return;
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
      (placeProposalsAvailable() ? u("pushPreferences", "백그라운드 알림 설정", "textlink") : "") +
      (items.length
        ? items
            .map((item) => personalRow(item.act, item.title, item.detail || "", "calendar", item.key))
            .join("")
        : '<p class="personal-empty">새로운 소식이 없어요.</p>'),
    "notifications",
  );
}
k("#notification-toggle").onclick = openNotifications;
function readFeedback(id) {
  const entry = coupleState?.feedbackInbox?.find((item) => item.id === id);
  if (entry) E("오류 및 개선 의견", '<p class="meta">' +
    (entry.sender ? h(entry.sender) + " · " : "") + h(new Date(entry.created).toLocaleString("ko-KR")) + (entry.version ? " · 단둘이 " + h(entry.version) : "") +
    '</p><p class="shared-note">' + h(entry.message).replace(/\n/g, "<br>") + '</p>', "feedbackNotice");
}
