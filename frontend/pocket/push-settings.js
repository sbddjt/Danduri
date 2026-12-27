let pushAccount = "", pushInfo = null, pushCheckedAt = 0, pushConfirmedAt = 0, pushCheck = null;
let pushServiceWorker = null, webSubscription = null, webSubscriptionChecked = false;
let pushTokenCallback = null, pushBusy = false;
let pendingPushProposal = "", pushStartupReady = false;

function pushDevice() {
  let id = localStorage.getItem("danduri:push-device");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("danduri:push-device", id);
  }
  return id;
}

function pushPreference(scope = pushAccount) {
  return "danduri:push-opt:" + scope;
}

function pushPlatform() {
  if (window.DanduriNative) return window.DanduriNative.pushAvailable?.() ? "android" : "";
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone && !matchMedia("(display-mode: standalone)").matches) return "install";
  return "PushManager" in window && "Notification" in window ? "web" : "";
}

function pushStatusSnapshot() {
  const platform = pushPlatform();
  const permission = platform === "android" ? (window.DanduriNative?.pushGranted?.() ? "granted" : "ungranted")
    : platform === "web" ? Notification.permission : "unavailable";
  const configured = platform === "android" ? pushInfo?.android : pushInfo?.webKey;
  return Object.freeze({
    platform: platform || "unsupported",
    permission,
    subscription: !pushAccount || !pushInfo || pushCheck || !pushConfirmedAt ||
      (platform === "web" && !webSubscriptionChecked) ? "unknown"
      : pushInfo.registered === true && (platform !== "web" || webSubscription) ? "registered" : "unregistered",
    enabled: pushInfo?.enabled === true,
    configured: Boolean(configured),
    checkedAt: pushConfirmedAt,
  });
}

function publishPushStatus() {
  window.dispatchEvent(new CustomEvent("danduri:push-status", { detail: pushStatusSnapshot() }));
}

// Profile/settings consumers receive only state, never device tokens or endpoints.
window.danduriPushStatus = pushStatusSnapshot;
window.danduriRefreshPushStatus = () => refreshPushStatus(true);

if (window.DanduriWeb && navigator.serviceWorker)
  navigator.serviceWorker.ready.then(async (registration) => {
    pushServiceWorker = registration;
    if (registration.pushManager) {
      webSubscription = await registration.pushManager.getSubscription();
      webSubscriptionChecked = true;
      publishPushStatus();
    }
  }).catch(() => {});

function stopLocalPush() {
  try {
    if (pushAccount) localStorage.removeItem(pushPreference());
  } catch {}
  window.DanduriNative?.pushScope?.("");
  webSubscription = null;
  if (pushServiceWorker) {
    pushServiceWorker.getNotifications().then((items) => items.forEach((item) => item.close())).catch(() => {});
    pushServiceWorker.pushManager.getSubscription().then((item) => item?.unsubscribe()).catch(() => {});
  }
}

window.danduriPushToken = (token) => pushTokenCallback?.(token);
function nativePushToken(prompt) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => done(""), 45_000);
    const done = (token) => {
      clearTimeout(timer);
      pushTokenCallback = null;
      resolve(token || "");
    };
    pushTokenCallback = done;
    window.DanduriNative.pushToken(prompt);
  });
}

function pushKeyBytes(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64 + "=".repeat((4 - base64.length % 4) % 4)), (char) => char.charCodeAt(0));
}

async function registerPush(mode) {
  if (pushBusy || !pushAccount) return false;
  const account = pushAccount, space = coupleState.space.id;
  const platform = pushPlatform();
  pushBusy = true;
  try {
    let subscription;
    if (platform === "android" && pushInfo?.android) {
      const address = await nativePushToken(mode === "enable");
      if (address) subscription = { address };
    } else if (platform === "web" && pushInfo?.webKey && pushServiceWorker) {
      // Keep the subscription prompt attached to the enable button's user activation.
      if (!webSubscription && mode === "enable" && Notification.permission !== "denied")
        webSubscription = await pushServiceWorker.pushManager.subscribe({
          userVisibleOnly: true, applicationServerKey: pushKeyBytes(pushInfo.webKey),
        });
      webSubscriptionChecked = true;
      if (webSubscription && Notification.permission === "granted")
        subscription = { address: webSubscription.endpoint, ...webSubscription.toJSON().keys };
    }
    if (!subscription || account !== pushAccount) return false;
    const result = await coupleRequest({ action: "pushRegister", device: pushDevice(), platform, mode, ...subscription });
    if (!result?.ok || account !== pushAccount) return false;
    pushInfo = { ...pushInfo, enabled: true, registered: true };
    pushConfirmedAt = Date.now();
    localStorage.setItem(pushPreference(), "on");
    window.DanduriNative?.pushScope?.(space);
    return true;
  } catch {
    return false;
  } finally {
    pushBusy = false;
  }
}

function refreshPushStatus(force = false) {
  const account = placeProposalsAvailable() ? coupleState.space.id + ":" + coupleState.space.seat : "";
  if (account !== pushAccount) {
    if (pushAccount) stopLocalPush();
    pushAccount = account;
    pushInfo = null;
    pushCheckedAt = 0;
    pushConfirmedAt = 0;
    pushCheck = null;
    publishPushStatus();
  }
  if (!account || !pushPlatform() || pushCheck || (!force && Date.now() - pushCheckedAt < 300_000)) return pushCheck;
  pushCheckedAt = Date.now();
  const lookup = Promise.resolve().then(() => coupleRequest({ action: "pushStatus", device: pushDevice() }))
    .then(async (result) => {
      if (account !== pushAccount) return;
      if (!result?.ok) { pushConfirmedAt = 0; return; }
      pushInfo = result;
      pushConfirmedAt = Date.now();
      if (!result.enabled) window.DanduriNative?.pushScope?.("");
      const platform = pushPlatform();
      const revoked = (platform === "android" && window.DanduriNative?.pushGranted?.() === false) ||
        (platform === "web" && (Notification.permission !== "granted" ||
          (webSubscriptionChecked && !webSubscription)));
      if (result.registered && revoked) {
        await coupleRequest({ action: "pushRemoveDevice", device: pushDevice() });
        if (account !== pushAccount) return;
        stopLocalPush();
        pushInfo = { ...pushInfo, registered: false };
      } else if (result.enabled && localStorage.getItem(pushPreference()) === "on") {
        await registerPush("refresh");
      }
      if (n.tab === "home" && !F.open) us();
    }).catch(() => { if (account === pushAccount) pushConfirmedAt = 0; }).finally(() => {
      if (pushCheck !== lookup) return;
      pushCheck = null;
      publishPushStatus();
      if (n.dialogKey === "pushPreferences" && F.open && !pushBusy) openPushPreferences();
    });
  pushCheck = lookup;
  return lookup;
}

function pushOffer() {
  try {
    if (!pushInfo || pushInfo.registered || localStorage.getItem(pushPreference()) === "dismiss") return "";
  } catch { return ""; }
  const platform = pushPlatform();
  if (platform === "android" ? !pushInfo.android : !pushInfo.webKey) return "";
  return '<div class="home-push"><p>서로 가고 싶은 곳을 놓치지 않도록 알림을 켜 볼까요?</p>' +
    u("pushPreferences", "알림 설정", "textlink") + u("dismissPushOffer", "나중에", "textlink") + "</div>";
}

function openPushPreferences() {
  const state = pushStatusSnapshot();
  const platform = state.platform, config = pushInfo;
  let markup = pushCheck ? '<p role="status">알림 설정을 확인하는 중이에요.</p>'
    : '<p class="personal-empty">이 환경에서 백그라운드 알림을 설정할 수 없어요.</p>';
  if (platform === "install" && config?.webKey) {
    markup = '<p>홈 화면에 단둘이를 추가하고, 추가된 아이콘으로 앱을 연 뒤 알림을 켜 주세요.</p>';
  } else if ((platform === "android" && config?.android) || (platform === "web" && config?.webKey)) {
    markup = '<p>서로 가고 싶은 곳을 놓치지 않도록 알림을 켜 볼까요?</p>' +
      '<p class="meta">기기 권한 · ' + (state.permission === "granted" ? "허용" :
        state.permission === "denied" ? "거부됨" : "미허용") + '</p>' +
      '<p class="meta">알림 구독 · ' + (state.subscription === "registered" ? "연결됨" :
        state.subscription === "unknown" ? "확인 중" : "연결되지 않음") + '</p>' +
      (config.registered && state.permission === "granted" ? "" :
        u("enablePush", "이 기기에서 알림 켜기", "primary wide")) +
      (config.enabled ? u("disablePush", "내 모든 기기에서 알림 끄기", "secondary wide") : "") +
      '<p id="push-settings-status" role="status"></p>' +
      (coupleState?.profileSettings ? '<form id="couple-form" class="profile-form"><h3>받을 알림</h3>' +
        [["pushNew", "장소 제안"], ["pushAccepted", "장소 제안 수락"]].map(([name, title]) =>
          '<label class="profile-toggle">' + title + '<input type="checkbox" name="' + name + '"' +
          (profilePrefs()[name] !== false ? " checked" : "") + '></label>').join("") +
        '<button type="submit" class="secondary wide">받을 알림 저장</button><p role="status"></p></form>' : "");
  }
  E("백그라운드 알림", markup, "pushPreferences");
  if (k("#couple-form")) {
    const revision = coupleState.profileSettings.revision;
    wireCoupleForm(({elements}) => ({action: "profileSettings", section: "push", revision,
      pushNew: elements.pushNew.checked, pushAccepted: elements.pushAccepted.checked}), () => N("알림 설정을 저장했어요."));
  }
}

async function updatePushPreference(enable, button) {
  if (pushBusy || !pushAccount) return;
  const account = pushAccount;
  button.disabled = true;
  const status = k("#push-settings-status");
  if (status) status.textContent = "설정을 확인하는 중이에요.";
  try {
    if (enable) {
      if (!await registerPush("enable")) {
        if (status?.isConnected) status.textContent = "알림을 켜지 못했어요. 기기에서 단둘이의 알림 권한을 확인한 뒤 다시 시도해 주세요.";
        return;
      }
      N("이 기기에 알림을 켰어요.");
    } else {
      pushBusy = true;
      const result = await coupleRequest({ action: "pushDisable" });
      if (!result?.ok || account !== pushAccount) throw Error();
      stopLocalPush();
      localStorage.setItem(pushPreference(), "dismiss");
      pushInfo = { ...pushInfo, enabled: false, registered: false };
      pushConfirmedAt = Date.now();
      N("모든 기기에서 알림을 껐어요.");
    }
    if (account === pushAccount && n.dialogKey === "pushPreferences") openPushPreferences();
    publishPushStatus();
    if (n.tab === "home") us();
  } catch {
    if (status?.isConnected) status.textContent = "설정을 저장하지 못했어요. 다시 시도해 주세요.";
  } finally {
    pushBusy = false;
    if (button.isConnected) button.disabled = false;
  }
}

async function openPushTarget() {
  if (!pushStartupReady || !pendingPushProposal || !coupleState?.signed) return;
  const value = pendingPushProposal;
  pendingPushProposal = "";
  await refreshAfterChange();
  if (coupleError) return N("연결을 확인한 뒤 앱 내 알림을 열어 주세요.");
  if (value === "feedback") {
    if (Array.isArray(coupleState?.feedbackInbox)) await openNotifications();
    return;
  }
  const [space, proposal] = value.split(":");
  if (!placeProposalsAvailable() || coupleState.space.id !== space) return;
  H("home");
  const item = sharedItems("proposal").find((entry) => entry.id === proposal);
  if (item) openPlaceProposal(item.id);
  else N("이 제안은 현재 확인할 수 없어요.");
}

window.danduriNotification = (target) => {
  if (target !== "feedback" && !/^[a-zA-Z0-9-]{2,80}:[a-f0-9]{64}$/.test(target)) return false;
  pendingPushProposal = target;
  openPushTarget().catch(() => {});
  return true;
};
