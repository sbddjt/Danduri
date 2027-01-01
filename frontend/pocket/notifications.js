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
      '<p class="meta">AI 대화는 다시 열면 이어지지 않을 수 있으니 필요한 내용은 먼저 복사해 주세요. 지금 업데이트하지 않아도 계속 사용할 수 있어요.</p>'+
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
const updateStatusText=Object.freeze({
  idle:"새 버전이 있는지 직접 확인할 수 있어요.",
  checking:"새 버전을 확인하고 있어요.",
  installing:"새 버전을 준비하고 있어요.",
  ready:"아래 안내에서 적용 방법을 확인해 주세요.",
  offline:"인터넷 연결 후 다시 확인해 주세요.",
  error:"확인하지 못했어요. 잠시 후 다시 시도해 주세요.",
  unavailable:"확인 기능에 연결하지 못했어요. 작성 중인 내용을 저장한 뒤 앱을 다시 열어 주세요.",
  none:"현재 확인된 업데이트가 없어요."
});
function updateInboxControls(){
  if(typeof window.DanduriCheckUpdate!=="function")return "";
  const status=window.DanduriUpdateStatus;
  return '<section class="app-update-check" aria-label="앱 업데이트">'+
    '<button type="button" id="app-update-check" class="secondary wide" aria-describedby="app-update-status">새 버전 확인</button>'+
    '<p id="app-update-status" class="meta" role="status" aria-live="polite" aria-atomic="true">'+h(updateStatusText[status]||updateStatusText.idle)+'</p>'+
    '<div id="app-update-ready-row"'+(appUpdateNotice()?"":" hidden")+'>'+
      personalRow("appUpdateNotice","새 버전이 준비됐어요","업데이트 안내 보기","up")+'</div></section>';
}
function syncUpdateInbox(){
  const button=k("#app-update-check"),status=k("#app-update-status"),ready=k("#app-update-ready-row");
  if(!button||!status||!ready||!F.open||n.dialogKey!=="notifications")return;
  const value=window.DanduriUpdateStatus;
  const text=updateStatusText[value]||updateStatusText.idle;
  if(status.textContent!==text)status.textContent=text;
  const busy=value==="checking"||value==="installing";
  // Keep focus on the button while the status changes; ignore repeated taps.
  button.setAttribute("aria-disabled",String(busy));
  ready.hidden=!appUpdateNotice();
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
  const controls=updateInboxControls();
  const visibleItems=controls?items.filter(item=>item.id!==updateNoticeId):items;
  E(
    "알림",
    staleCoupleNotice() + controls +
      (visibleItems.length
        ? visibleItems
            .map((item) => personalRow(item.act, item.title, item.detail || "", item.id===updateNoticeId?"up":"calendar", item.key))
            .join("")
        : items.length?"":'<p class="personal-empty">'+(controls?"새로운 커플 소식이 없어요.":"새로운 소식이 없어요.")+'</p>'),
    "notifications",
  );
  const checkButton=k("#app-update-check");
  if(checkButton){
    checkButton.onclick=()=>{
      if(checkButton.getAttribute("aria-disabled")==="true")return;
      void window.DanduriCheckUpdate();
    };
    syncUpdateInbox();
  }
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

window.addEventListener("danduri-update-ready",()=>{updateNoticeRead=false;updateNotifications();syncUpdateInbox();});
window.addEventListener("danduri-update-status",syncUpdateInbox);
