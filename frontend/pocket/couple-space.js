function roomBack() {
  return u("sharedSpace", "둘만의 공간으로", "textlink");
}
function openSharedMemories({ saved = false } = {}) {
  if (coupleState?.space?.people?.length !== 2) return openSharedSpace();
  const memories = sharedItems("diary").sort((a, b) => b.body.date.localeCompare(a.body.date));
  E(
    "둘의 일기",
    (saved ? '<p role="status" class="memory-saved">추억을 저장했어요.</p>' : "") +
    roomBack() +
      personalSection(
        "함께한 날",
        memories
          .map((item) => personalRow("sharedMemory", item.body.title, item.body.date, "book", item.id))
          .join("") ||
          '<p class="personal-empty">캘린더에서 다녀온 데이트에 사진이나 짧은 일기를 남겨 보세요.</p>',
      ) +
      u("sharedPlans", "우리 캘린더 열기", "secondary wide", "calendar"),
    "sharedMemories",
  );
}
async function openSharedSpace() {
  const cached = coupleState?.signed && coupleState.space?.people?.length === 2;
  const initial = cached ? sharedSpaceContent(coupleState.space) : waitingRows("둘만의 공간 확인 중");
  E("둘만의 공간", initial, "sharedSpace");
  const view = we.firstElementChild;
  await refreshCouple();
  if (!F.open || n.dialogKey !== "sharedSpace" || we.firstElementChild !== view) return;
  const space = coupleState?.space;
  if (coupleError) {
    if (cached) {
      k(".sheet-content").insertAdjacentHTML("afterbegin",
        '<p class="meta" role="status">마지막으로 확인한 내용이에요.</p>' +
        u("sharedSpace", "다시 시도", "textlink"));
      return;
    }
    E(
      "둘만의 공간",
      '<p role="status">공간을 불러오지 못했어요. 연결을 확인해 주세요.</p>' +
        u("sharedSpace", "다시 시도", "secondary wide"),
      "sharedSpace",
    );
    return;
  }
  if (!coupleState?.signed) return openCoupleLogin();
  if (space?.people?.length !== 2) return openCouplePartner();
  const updated = sharedSpaceContent(space);
  if (updated !== initial) k(".sheet-content").innerHTML = updated;
}
function sharedSpaceContent(space) {
  const profile = space.people
    .map(
      (person) =>
        '<div class="partner-line">' +
        (person.avatar
          ? '<img src="' + O(person.avatar) + '" alt="" referrerpolicy="no-referrer">'
          : '<span class="room-initial" aria-hidden="true">' +
            h(Array.from(person.nickname || "")[0] || "") +
            "</span>") +
        "<strong>" +
        h(person.nickname) +
        "</strong></div>",
    )
    .join("");
  const next = upcomingPlan();
  return '<div class="room-profile">' +
      profile +
      "</div>" +
      (todayDateSection() || nextDateCard(next)) +
      (space.dateExperience ? recentUnrecordedDate() : "") +
      u("proposeDate", "데이트 일정 만들기", "primary wide", "calendar") +
      '<div class="room-links">' +
      personalRow("sharedShelf", "함께 갈 곳", "추천한 장소와 공동 지도", "pin") +
      personalRow("sharedPlans", "우리 캘린더", "예정된 데이트와 지난 일정", "calendar") +
      personalRow("sharedMemories", "둘의 일기", "다녀온 날에 남긴 글과 사진", "book") +
      personalRow("sharedPosts", "함께 담은 게시물", "저장한 인스타 게시물", "ig") +
      "</div>" +
      u("couplePartner", "커플 연결 관리", "textlink");
}

function recentUnrecordedDate() {
  const today = seoulDay();
  const plan = plansByDate().reverse().find(item =>
    item.body.completed && item.body.date < today && !memoryForPlan(item));
  return plan ? personalSection("지난 데이트",
    personalRow("pastDateMemory", plan.body.title, plan.body.date + " · 추억 남기기", "book", plan.id)) : "";
}
