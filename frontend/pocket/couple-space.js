function openSharedMemories() {
  const memories = sharedItems("diary").sort((a, b) => b.body.date.localeCompare(a.body.date));
  E(
    "지난 데이트와 추억",
    coupleGate("우리의 추억") ||
      personalSection("함께한 날",
        memories.map((item) => personalRow("sharedMemory", item.body.title, item.body.date, "book", item.id)).join("") ||
        '<p class="personal-empty">지난 일정에서 사진이나 글을 남길 수 있어요.</p>') +
      u("sharedPlans", "우리 캘린더 열기", "secondary wide", "calendar"),
    "sharedMemories",
  );
}
