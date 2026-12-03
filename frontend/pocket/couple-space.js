function roomBack() {
  return u("sharedSpace", "둘만의 공간으로", "textlink");
}
let sharedSpaceMarkup = "";
function openSharedMemories() {
  if (coupleState?.space?.people?.length !== 2) return openSharedSpace();
  const memories = sharedItems("diary").sort((a, b) => b.body.date.localeCompare(a.body.date));
  E(
    "둘의 일기",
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
  if (coupleState?.space?.people?.length === 2) {
    renderSharedSpace();
    if (navigator.onLine) refreshCouple();
    return;
  }
  E("둘만의 공간", '<p role="status">우리 공간을 확인하고 있어요.</p>', "sharedSpace");
  const view = we.firstElementChild;
  await refreshCouple();
  if (!F.open || n.dialogKey !== "sharedSpace" || we.firstElementChild !== view) return;
  const space = coupleState?.space;
  if (coupleError) {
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
  renderSharedSpace();
}
function renderSharedSpace() {
  const space = coupleState?.space;
  if (space?.people?.length !== 2) return;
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
  const markup = staleCoupleNotice() + '<div class="room-profile">' +
      profile +
      "</div>" +
      personalSection(
        "다음 데이트",
        next
          ? personalRow(
              "dateDay",
              next.body.title,
              [next.body.date, next.body.start].filter(Boolean).join(" · "),
              "calendar",
              next.id,
            )
          : '<p class="personal-empty">아직 예정된 데이트가 없어요.</p>',
      ) +
      u("proposeDate", "데이트 제안하기", "primary wide", "calendar") +
      '<div class="room-links">' +
      personalRow("sharedShelf", "함께 갈 곳", "추천한 장소와 공동 지도", "pin") +
      personalRow("sharedPlans", "우리 캘린더", "예정된 데이트와 지난 일정", "calendar") +
      personalRow("sharedMemories", "둘의 일기", "다녀온 날에 남긴 글과 사진", "book") +
      personalRow("sharedPosts", "함께 담은 게시물", "저장한 인스타 게시물", "ig") +
      "</div>" +
      u("couplePartner", "커플 연결 관리", "textlink");
  if (F.open && n.dialogKey === "sharedSpace" && k(".room-profile") && markup === sharedSpaceMarkup) return;
  sharedSpaceMarkup = markup;
  E("둘만의 공간", markup, "sharedSpace");
}
