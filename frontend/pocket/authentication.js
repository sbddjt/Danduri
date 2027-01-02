let coupleInvite = "";
const socialNames = { kakao: "카카오", google: "Google", naver: "네이버" };

let savedLoginDraft;
let coupleInviteSync;
const coupleInvitePath = "/v1/social/couple-invitation";
async function inviteRequest(options = {}) {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 3000);
  try {
    const response = await fetch(coupleInvitePath, { ...options, cache: "no-store", signal: abort.signal });
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  } finally {
    clearTimeout(timeout);
  }
}
function persistCoupleInvite(code) {
  coupleInvite = code;
  try {
    if (code) sessionStorage.setItem("danduri:couple-invite", code);
    else sessionStorage.removeItem("danduri:couple-invite");
  } catch {}
  if (!window.DanduriWeb) return;
  const previous = coupleInviteSync || Promise.resolve();
  coupleInviteSync = previous.then(() =>
    inviteRequest(
      code
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ invite: code }),
          }
        : { method: "DELETE" },
    ),
  );
}
async function restoreCoupleInvite() {
  if (coupleInvite || !window.DanduriWeb) return;
  if (coupleInviteSync) await coupleInviteSync;
  const saved = await inviteRequest();
  if (!coupleInvite && /^[a-f0-9]{48}$/.test(saved.invite || "")) coupleInvite = saved.invite;
}
// Cold startup may take longer on the free host. Keep the existing verified
// session gate; the delayed message is only feedback, never a retry or login state.
let welcomeWait = null;
function clearWelcomeWait(token = welcomeWait) {
  if (token !== welcomeWait) return;
  if (token) clearTimeout(token.timer);
  welcomeWait = null;
  const status = k("#welcome-status");
  if (status) status.textContent = "";
}
function beginWelcomeWait() {
  clearWelcomeWait();
  if (k("#welcome").hidden) return null;
  const status = k("#welcome-status");
  if (!status) return null;
  const token = {};
  welcomeWait = token;
  token.timer = setTimeout(() => {
    if (welcomeWait !== token || k("#welcome").hidden || !k(".phone").inert) return;
    status.textContent = "연결을 확인하고 있어요.\n오랜만에 열면 조금 더 걸릴 수 있어요.";
  }, 5000);
  return token;
}
function showWelcome(visible) {
  clearWelcomeWait();
  k(".welcome-actions").inert = true;
  k("#welcome").hidden = !visible;
  k(".phone").inert = visible;
  k('meta[name="theme-color"]').content = "#fcfafb";
  window.DanduriNative?.setWelcomeChrome?.(false);
  if (visible) {
    document.body.classList.remove("auth-gate");
    loadWelcomeProviders().finally(() => { k(".welcome-actions").inert = k("#welcome").hidden; });
  }
}
function saveLoginDraft() {
  if (n.dialogKey === "import") {
    savedLoginDraft = Ye();
    try {
      sessionStorage.setItem("danduri:auth-import", JSON.stringify(savedLoginDraft));
    } catch {}
  }
}
function resumeLoginDraft() {
  let draft = savedLoginDraft;
  try {
    draft ||= JSON.parse(sessionStorage.getItem("danduri:auth-import"));
    sessionStorage.removeItem("danduri:auth-import");
  } catch {}
  savedLoginDraft = null;
  if (draft) me("", draft);
}
function socialButtons(providers) {
  return Array.isArray(providers) && providers.includes("kakao")
    ? '<button type="button" class="social-button kakao" aria-label="카카오 로그인" data-social="kakao">' +
      '<img alt="" src="./auth-kakao.svg"></button>'
    : "";
}
async function loadKakaoLogin(list) {
  if (list.dataset.loading || list.querySelector("[data-social]")) return;
  list.dataset.loading = "true";
  list.innerHTML = '<p class="meta" role="status">카카오 로그인을 준비하고 있어요.</p>';
  const options = await coupleRequest({ action: "socialOptions" }).catch(() => null);
  delete list.dataset.loading;
  if (!list.isConnected) return;
  const button = socialButtons(options?.providers);
  list.innerHTML = button ||
    '<p class="meta" role="status">카카오 로그인에 연결하지 못했어요.</p>' +
    '<button type="button" class="secondary wide">다시 시도</button>';
  list.querySelector("button").onclick = () => button ? startProvider("kakao", false) : loadKakaoLogin(list);
}
function loadWelcomeProviders() {
  return loadKakaoLogin(k("#welcome-providers"));
}
async function startProvider(provider, link) {
  if(typeof setDiscoverPreferenceSocialPending==="function")setDiscoverPreferenceSocialPending(true);
  invalidateVenueSearch();
  if (coupleInviteSync) await coupleInviteSync;
  if (window.DanduriNative) {
    if (link) {
      Je("https://danduri-analysis-beta.onrender.com/together/");
      return;
    }
    window.DanduriNative.startSocial?.(provider);
  } else location.assign("/v1/social/" + provider + "/start" + (link ? "?mode=link" : ""));
}
// Guests who came from search return to it on cancel instead of the welcome gate.
async function openCoupleLogin(note = "", fromSearch = false) {
  if (!coupleState?.signed && !fromSearch) document.body.classList.add("auth-gate");
  showWelcome(false);
  saveLoginDraft();
  E(
    "단둘이 시작하기",
    (note ? '<p role="status">' + h(note) + "</p>" : "") +
      '<div class="social-list" id="social-list" aria-live="polite"></div>',
    "socialLogin",
  );
  await loadKakaoLogin(k("#social-list"));
}
function openPasswordLogin(afterLogin) {
  if (!coupleState?.signed) document.body.classList.add("auth-gate");
  showWelcome(false);
  E(
    "단둘이 로그인",
    '<form id="couple-form"><label class="field">아이디<input name="username" required autocomplete="username" maxlength="32" autocapitalize="none"></label>' +
      '<label class="field">비밀번호<input name="password" type="password" required autocomplete="current-password" maxlength="128"></label>' +
      '<button type="submit" class="primary wide">로그인</button><p role="status"></p></form>' +
      '<button type="button" class="textlink wide" id="social-entry">다른 로그인 방법</button>' +
      T(se + "/together/us.html", "기존 계정 복구"),
    "coupleLogin",
  );
  k("#social-entry").onclick = () => openCoupleLogin();
  wireCoupleForm(
    (form) => ({
      action: "passwordLogin",
      username: form.elements.username.value.trim(),
      password: form.elements.password.value,
    }),
    () => {
      if (afterLogin) afterLogin();
      else if (coupleInvite) openCouplePartner(true);
      else resumeLoginDraft();
    },
  );
}
async function finishSocial() {
  if (!coupleState?.signed) document.body.classList.add("auth-gate");
  showWelcome(false);
  const profile = await fetch("/v1/social/profile", { cache: "no-store" })
    .then((r) => r.json())
    .catch(() => ({}));
  if (!socialNames[profile.provider]) return openCoupleLogin("로그인 시간이 지났어요. 다시 시도해 주세요.");
  const linking = Boolean(profile.existing);
  const photo = profile.avatar
    ? '<label class="choice"><input type="checkbox" name="avatar"> ' +
      h(socialNames[profile.provider]) +
      " 프로필 사진 사용</label>"
    : "";
  E(
    linking ? "로그인 방법 연결" : "내 프로필 만들기",
    '<form id="social-finish">' +
      (linking
        ? "<p>현재 단둘이 계정에 " + h(socialNames[profile.provider]) + " 로그인을 추가해요.</p>"
        : '<label class="field">닉네임<input name="nickname" required maxlength="20" autocomplete="nickname" value="' +
          O(profile.nickname) +
          '"></label>' +
          (profile.avatar
            ? '<img class="social-avatar" alt="가져올 프로필 사진" src="' +
              O(profile.avatar) +
              '" referrerpolicy="no-referrer">'
            : "") +
          photo) +
      '<p><a class="textlink" href="./social-policy.html#terms" target="_blank" rel="noopener">이용약관</a> · ' +
      '<a class="textlink" href="./social-policy.html#privacy" target="_blank" rel="noopener">개인정보 처리방침</a></p>' +
      '<label class="choice"><input name="consent" required type="checkbox"> 이용약관과 개인정보 처리에 동의해요</label>' +
      '<button class="primary wide" type="submit">' +
      (linking ? "연결하기" : "가입하기") +
      '</button><p role="status"></p></form>' +
      (linking
        ? ""
        : '<button class="textlink wide" type="button" id="use-existing">기존 계정 사용하기</button>'),
    "socialProfile",
  );
  if (!linking) k("#use-existing").onclick = () => openPasswordLogin(openAccountManagement);
  const form = k("#social-finish");
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector("button"),
      status = form.querySelector("[role=status]");
    button.disabled = true;
    status.textContent = "";
    const progress = setTimeout(() => { status.textContent = "계정을 확인하고 있어요."; }, 300);
    try {
      const response = await fetch("/v1/social/finish", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consent: "2026-12-social-v1",
          nickname: form.elements.nickname?.value.trim(),
          useAvatar: Boolean(form.elements.avatar?.checked),
        }),
      });
      const value = await response.json();
      if (response.status === 401) {
        await openCoupleLogin("로그인 시간이 지났어요. 다시 시도해 주세요.");
        return;
      }
      if (!value.ok)
        throw Error(
          value.error === "already_linked"
            ? "이미 가입한 계정이에요. 카카오 로그인을 다시 눌러 주세요."
            : "연결을 완료하지 못했어요. 다시 시도해 주세요.",
        );
      if (value.grant && /^[0-9a-f]{48}$/.test(value.grant)) {
        E(
          "가입했어요",
          '<a class="primary wide" href="danduri-auth://return/session?code=' +
            value.grant +
            '">단둘이 앱으로 돌아가기</a>',
          "socialReturn",
        );
        return;
      }
      await afterSocialLogin(linking);
    } catch (error) {
      status.textContent = userFacingError(error?.message, "로그인을 마치지 못했어요. 다시 시도해 주세요.");
    } finally {
      clearTimeout(progress);
      button.disabled = false;
    }
  };
}
async function afterSocialLogin(linking = false) {
  if(typeof setDiscoverPreferenceSocialPending==="function")setDiscoverPreferenceSocialPending(false);
  invalidateVenueSearch();
  await refreshAfterChange();
  if (!coupleState?.signed || coupleError)
    return openCoupleLogin("로그인 연결을 확인하지 못했어요. 다시 시도해 주세요.");
  document.body.classList.remove("auth-gate");
  showWelcome(false);
  Se();
  if (linking) {
    openAccountManagement();
    return;
  }
  await restoreCoupleInvite();
  if (coupleState?.signed && coupleInvite) openCouplePartner(true);
  else {
    H("home");
    resumeLoginDraft();
  }
}
window.danduriSocialReturn = () => afterSocialLogin();
const welcomeStartedAt = performance.now();
async function waitForFirstScreen() {
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  await frame();
  const images = Array.from(document.querySelectorAll("#page img")).filter(image => {
    const rect = image.getBoundingClientRect();
    return rect.top < innerHeight && rect.bottom > 0;
  });
  const ready = images.map(async image => {
    await image.thumbnailReady;
    if (image.src) await image.decode?.();
  });
  await Promise.all([
    delay(Math.max(0, 650 - (performance.now() - welcomeStartedAt))),
    Promise.race([Promise.allSettled([document.fonts?.ready, ...ready]), delay(1200)]),
  ]);
  await frame();
}
async function openInitialScreen() {
  k("#connection-banner")?.remove();
  if (!navigator.onLine) {
    coupleError = true;
    showWelcome(false);
    return;
  }
  const wait = beginWelcomeWait();
  try {
    await refreshCouple();
  } finally {
    // This specific attempt owns its timer; a superseded one may not clear
    // the message belonging to another attempt.
    if (wait) clearWelcomeWait(wait);
  }
  if (coupleState?.signed) {
    if (!k("#welcome").hidden) await waitForFirstScreen();
    showWelcome(false);
    if (coupleState.space?.people?.length !== 2) await restoreCoupleInvite();
    if (coupleInvite && !F.open) openCouplePartner(true);
  } else if (coupleError && navigator.onLine && (window.DanduriWeb || window.DanduriNative)) {
    showWelcome(false);
    const note = document.createElement("div");
    note.id = "connection-banner";
    note.className = "netnote";
    note.setAttribute("role", "status");
    k(".top").after(note);
    note.textContent = "지금은 함께 저장한 내용을 볼 수 없어요. ";
    const again = document.createElement("button");
    again.type = "button";
    again.className = "textlink";
    again.textContent = "연결 다시 시도";
    again.onclick = () => openInitialScreen();
    note.append(again);
  } else showWelcome(!F.open && n.tab === "home" && navigator.onLine);
}
async function initWelcome() {
  const query = new URL(location.href).searchParams;
  if (/^#enroll=[A-Za-z0-9_-]{32,128}$/.test(location.hash))
    history.replaceState(null, "", location.pathname + location.search);
  try {
    const saved = sessionStorage.getItem("danduri:couple-invite");
    if (!coupleInvite && /^[a-f0-9]{48}$/.test(saved || "")) coupleInvite = saved;
  } catch {}
  if (query.has("social")) {
    const state = query.get("social");
    history.replaceState(null, "", location.pathname + location.hash);
    showWelcome(false);
    if (state === "continue") {
      await finishSocial();
      return;
    }
    if (state === "done") {
      await afterSocialLogin();
      return;
    }
    openCoupleLogin(
      state === "canceled" ? "로그인이 취소됐어요." : "로그인을 완료하지 못했어요. 다시 시도해 주세요.",
    );
    return;
  }
  if (F.open) {
    showWelcome(false);
    return;
  }
  await openInitialScreen();
}
F.addEventListener("close", () => {
  if (F.open || !document.body.classList.contains("auth-gate")) return;
  document.body.classList.remove("auth-gate");
  if (!coupleState?.signed) showWelcome(true);
});
async function openAccountManagement() {
  E("계정과 로그인", waitingRows("계정 확인 중"), "accountManagement");
  const [account, options] = await Promise.all([
    coupleRequest({ action: "socialManage" }),
    coupleRequest({ action: "socialOptions" }),
  ]);
  if (n.dialogKey !== "accountManagement" || !F.open) return;
  const methods = account?.providers || [];
  const controls = methods
    .map(
      (p) =>
        '<button type="button" class="textlink" data-unlink="' +
        O(p) +
        '">' +
        h(socialNames[p]) +
        " 연결 해제</button>",
    )
    .join("");
  E(
    "계정과 로그인",
    (account?.avatar
      ? '<img class="social-avatar" alt="" src="' + O(account.avatar) + '" referrerpolicy="no-referrer">'
      : "") +
      '<form id="couple-form"><label class="field">닉네임<input name="nickname" required maxlength="20" value="' +
      O(coupleState?.nickname || "") +
      '"></label>' +
      '<button type="submit" class="secondary wide">닉네임 저장</button><p role="status"></p></form>' +
      (account?.ok && window.DanduriWeb
        ? '<div class="social-list">' +
          socialButtons(options?.providers?.filter((p) => !methods.includes(p))) +
          "</div>"
        : "") +
      controls +
      '<button type="button" id="account-logout" class="textlink wide">로그아웃</button>' +
      '<button type="button" id="account-close" class="textlink wide">계정 삭제</button>',
    "accountManagement",
  );
  wireCoupleForm(
    (form) => ({ action: "nickname", nickname: form.elements.nickname.value.trim() }),
    openAccountManagement,
  );
  we.querySelectorAll("[data-social]").forEach(
    (button) => (button.onclick = () => startProvider(button.dataset.social, true)),
  );
  we.querySelectorAll("[data-unlink]").forEach(
    (button) =>
      (button.onclick = async () => {
        if (!confirm(socialNames[button.dataset.unlink] + " 로그인 연결을 해제할까요?")) return;
        const reply = await coupleRequest({ action: "socialUnlink", provider: button.dataset.unlink });
        if (reply?.ok) openAccountManagement();
        else N("로그인 방법을 한 가지 이상 남겨 주세요.");
      }),
  );
  k("#account-logout").onclick = logOutCouple;
  k("#account-close").onclick = () => accountConfirmation(true);
}
async function logOutCouple() {
  const reply = await coupleRequest({ action: "logout" });
  if (!reply?.ok) {
    N("로그아웃하지 못했어요.");
    return;
  }
  coupleState = null;
  sharedPosts = null;
  sharedPostsSpace = "";
  eventsData = null;
  persistCoupleInvite("");
  Se();
  showWelcome(true);
  await refreshAfterChange();
}
function accountConfirmation(remove) {
  const label = remove ? "계정 삭제" : "연결 해제";
  E(
    label,
    "<p>" +
      h(
        remove
          ? "커플 연결을 먼저 해제해 주세요. 삭제한 계정은 복구할 수 없어요."
          : "지금 공간의 기록은 연결을 해제하면 보관함으로 이동해요.",
      ) +
      "</p>" +
      '<form id="couple-form"><label class="field">' +
      label +
      ' 입력<input name="confirmation" required autocomplete="off"></label>' +
      '<button type="submit" class="secondary wide">' +
      label +
      '</button><p role="status"></p></form>',
    "accountConfirmation",
  );
  wireCoupleForm(
    (form) => ({
      action: remove ? "deleteAccount" : "leave",
      confirm: form.elements.confirmation.value.trim(),
      space: coupleState?.space?.id,
    }),
    () => {
      if (remove) {
        coupleState = null;
        sharedPosts = null;
        sharedPostsSpace = "";
        showWelcome(true);
      } else openCouplePartner();
    },
  );
}
function wireCoupleForm(payload, after, onConflict, contextValid = null) {
  const form = k("#couple-form");
  const editorKey = n.dialogKey === "couplePlan" ? dateDraftKey() : null;
  const editorTab = n.tab;
  // A space key identifies the draft, not a particular edit session. An old
  // response must never close or clear a newly opened editor in the same space.
  const sameEditor = () => contextValid ? contextValid() : editorKey === null || (editorKey === dateDraftKey() &&
    n.dialogKey === "couplePlan" && form.isConnected && k("#couple-form") === form && n.tab === editorTab);
  const currentEditor = () => sameEditor() && ((editorKey === null && !contextValid) || F.open);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentEditor()) return;
    const button = form.elements.namedItem("savePlan") || form.querySelector("button[type=submit]"),
      status = F.querySelector(".plan-footer [role=status]") || form.querySelector("[role=status]");
    if ((editorKey !== null || contextValid) && button.disabled) return;
    button.disabled = true;
    status.textContent = "";
    const progress = setTimeout(() => button.setAttribute("aria-busy", "true"), 300);
    try {
      const request = await payload(form);
      if (!currentEditor()) return;
      const result = await coupleRequest(request);
      if (!currentEditor()) return;
      if (request.action === "join" && inviteNeedsLogin(result)) {
        resumeInviteLogin();
        return;
      }
      if (result?.conflict) onConflict?.();
      if (result?.error || result?.status === "unavailable" || !result?.ok)
        throw Error(result?.error || "연결을 확인해 주세요.");
      if (request.action === "passwordLogin") eventsData = null;
      if (request.action === "plan") clearDateDraft();
      if (request.action !== "passwordLogin") Se();
      await refreshAfterChange();
      if (request.action === "passwordLogin") {
        if (!coupleState?.signed || coupleError) throw Error("로그인 연결을 확인하지 못했어요.");
        document.body.classList.remove("auth-gate");
        showWelcome(false);
        Se();
      }
      if (["events","movies"].includes(n.tab) && !eventsData) loadEvents();
      // We closed the successful editor ourselves; only navigate if its view
      // is still the last one and no new dialog/tab appeared during refresh.
      if ((editorKey === null && !contextValid) || (sameEditor() && !F.open)) after?.();
    } catch (error) {
      if (!currentEditor()) return;
      status.textContent = userFacingError(error?.message, form.elements.username
        ? "로그인하지 못했어요. 다시 시도해 주세요."
        : "완료하지 못했어요. 다시 시도해 주세요.");
    } finally {
      clearTimeout(progress);
      button.removeAttribute("aria-busy");
      button.disabled = false;
    }
  });
}
