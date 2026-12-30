let updateNoticeRead=false;
const updateNoticeId="web-update-ready";
function appUpdateNotice() {
  return window.DanduriUpdateReady===true ? {id:updateNoticeId,title:"새 버전이 준비됐어요",
    detail:"업데이트 안내 보기",act:"appUpdateNotice",time:Date.now()} : null;
}
function showAppUpdateNotice() {
  E("새 버전 안내",
    window.DanduriUpdateReady===true ?
      '<p class="helperbox">작성 중인 내용을 저장한 뒤 단둘이 앱과 브라우저의 단둘이 탭을 모두 닫고 다시 열면 새 버전이 적용돼요.</p>'+
      '<p class="meta">지금 업데이트하지 않아도 계속 사용할 수 있어요.</p>'+
      '<button class="primary wide" type="button" data-act="close">확인</button>' :
      '<p class="personal-empty">현재 대기 중인 업데이트가 없어요.</p><button class="secondary wide" type="button" data-act="close">닫기</button>',
    "appUpdateNotice");
}
function noticesForAccount() {
  const space = coupleState?.space,
    notices = [];
  const update=appUpdateNotice();
  if(update)notices.push(update);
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
  // A waiting app update is always available in the notification inbox.
  const others=notices.filter(item=>item.id!==updateNoticeId).sort((a,b)=>b.time-a.time).slice(0,update?19:20);
  return update?[update,...others]:others;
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
  button.hidden = !coupleState?.signed && !appUpdateNotice();
  button.querySelector(".notice-dot").hidden = !noticesForAccount().some(item=>
    item.id===updateNoticeId?!updateNoticeRead:!read.includes(item.id));
}
async function openNotifications() {
  if (coupleState?.signed && Date.now() - coupleLastRefresh > 10_000) await refreshCouple();
  if (!coupleState?.signed && !appUpdateNotice()) return;
  const homePlace = k(".partner-detail");
  const readBefore = readNoticeIds();
  if (homePlace) delete homePlace.closest(".partner-news").readBeforeJump;
  const items = noticesForAccount(),
    key = noticeKey();
  if (key)
    try {
      localStorage.setItem(key, JSON.stringify(items.filter(item=>item.id!==updateNoticeId).map(item=>item.id)));
    } catch {}
  if(items.some(item=>item.id===updateNoticeId))updateNoticeRead=true;
  updateNotifications();
  E(
    "알림",
    staleCoupleNotice() +
      (items.length
        ? items
            .map((item) => personalRow(item.act, item.title, item.detail || "", item.id===updateNoticeId?"up":"calendar", item.key))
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

window.addEventListener("danduri-update-ready",()=>{updateNoticeRead=false;updateNotifications();});
