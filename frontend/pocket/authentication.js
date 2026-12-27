let coupleInvite = "";
const socialNames = { kakao: "카카오", google: "Google", naver: "네이버" };
const socialOrder = Object.keys(socialNames);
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
function showWelcome(visible, providersLoaded = false) {
  k("#session-startup").hidden = true;
  k(".welcome-actions").hidden = !visible;
  k("#welcome").hidden = !visible;
  k(".phone").inert = visible;
  k('meta[name="theme-color"]').content = "#f8edee";
  window.DanduriNative?.setWelcomeChrome?.(false);
  if (visible) {
    document.body.classList.remove("auth-gate");
    if (!providersLoaded) loadWelcomeProviders();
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
  return socialOrder
    .filter((p) => providers?.includes(p))
    .map((p) => {
      const label = { google: "Google로 계속하기", kakao: "카카오 로그인", naver: "네이버 로그인" }[p];
      const content =
        p === "google"
          ? '<img alt="" width="18" height="18" src="./auth-google.png"> ' + label
          : '<img alt="" src="./auth-' + p + (p === "kakao" ? ".svg" : ".png") + '">';
      return (
        '<button type="button" class="social-button ' +
        p +
        '" aria-label="' +
        label +
        '" data-social="' +
        p +
        '">' +
        content +
        "</button>"
      );
    })
    .join("");
}
let welcomeProviders;
async function loadWelcomeProviders() {
  const list = k("#welcome-providers");
  if (welcomeProviders) return;
  list.innerHTML = '<p class="meta" role="status">로그인 방법을 불러오고 있어요.</p>';
  welcomeProviders = coupleRequest({ action: "socialOptions" });
  const result = await welcomeProviders.catch(() => null);
  const ready = Array.isArray(result?.providers) && result.providers.length > 0;
  list.innerHTML = ready
    ? socialButtons(result.providers)
    : '<button type="button" class="secondary wide">로그인 방법 다시 불러오기</button>';
  if (!ready) {
    welcomeProviders = null;
    list.querySelector("button").onclick = loadWelcomeProviders;
  } else
    list
      .querySelectorAll("[data-social]")
      .forEach((button) => (button.onclick = () => startProvider(button.dataset.social, false)));
}
async function startProvider(provider, link) {
  if (coupleInviteSync) await coupleInviteSync;
  if (window.DanduriNative) {
    if (link) {
      Je("https://danduri-analysis-beta.onrender.com/together/");
      return;
    }
    window.DanduriNative.startSocial?.(provider);
  } else location.assign("/v1/social/" + provider + "/start" + (link ? "?mode=link" : ""));
}
async function openCoupleLogin(note = "") {
  if (!coupleState?.signed) document.body.classList.add("auth-gate");
  showWelcome(false);
  saveLoginDraft();
  E(
    "단둘이 시작하기",
    '<div class="social-list" id="social-list"><p role="status">로그인 방법을 불러오고 있어요.</p></div>' +
      (note ? '<p role="status">' + h(note) + "</p>" : "") +
      '<button type="button" class="textlink wide social-login-alt" id="password-entry">아이디로 로그인</button>',
    "socialLogin",
  );
  k("#password-entry").onclick = () => openPasswordLogin();
  const options = await coupleRequest({ action: "socialOptions" });
  if (n.dialogKey !== "socialLogin" || !F.open) return;
  const list = k("#social-list");
  if (options?.error || options?.status === "unavailable") {
    list.innerHTML =
      '<p role="status">로그인 방법을 불러오지 못했어요.</p><button type="button" class="secondary wide">다시 시도</button>';
    list.querySelector("button").onclick = () => openCoupleLogin(note);
    return;
  }
  list.innerHTML =
    socialButtons(options?.providers) || '<p role="status">이전에 만든 아이디로 로그인할 수 있어요.</p>';
  list
    .querySelectorAll("[data-social]")
    .forEach((button) => (button.onclick = () => startProvider(button.dataset.social, false)));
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
    status.textContent = "확인하고 있어요…";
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
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}
async function afterSocialLogin(linking = false) {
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
  const startup = k("#session-startup"),
    retry = k("#session-retry");
  const status = startup.querySelector("[role=status]");
  if (!navigator.onLine) {
    coupleError = true;
    showWelcome(false);
    return;
  }
  startup.hidden = false;
  retry.hidden = true;
  k(".phone").inert = true;
  status.textContent = "";
  retry.onclick = () => openInitialScreen();
  await refreshCouple();
  if (!coupleError && !coupleState?.signed && navigator.onLine) {
    await loadWelcomeProviders();
  }
  if (coupleState?.signed && !coupleError) await waitForFirstScreen();
  if (startup.hidden) return;
  if (coupleState?.signed) {
    showWelcome(false);
    if (coupleState.space?.people?.length !== 2) await restoreCoupleInvite();
    if (coupleInvite && !F.open) openCouplePartner(true);
  } else if (coupleError && navigator.onLine && (window.DanduriWeb || window.DanduriNative)) {
    status.textContent = "연결을 확인해 주세요.";
    retry.hidden = false;
  } else {
    showWelcome(navigator.onLine, true);
  }
}
async function initWelcome() {
  const query = new URL(location.href).searchParams;
  if (/^#enroll=[A-Za-z0-9_-]{32,128}$/.test(location.hash))
    history.replaceState(null, "", location.pathname + location.search);
  try {
    const saved = sessionStorage.getItem("danduri:couple-invite");
    if (!coupleInvite && /^[a-f0-9]{48}$/.test(saved || "")) coupleInvite = saved;
  } catch {}
  k("#welcome-login").onclick = () => openPasswordLogin();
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
  E("계정과 로그인", '<p id="account-status" role="status">계정을 확인하고 있어요.</p>', "accountManagement");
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
    (methods.length ? '<p class="meta">' + h(methods.map((provider) => socialNames[provider]).filter(Boolean).join(" · ")) +
      ' 계정으로 연결됨</p>' : "") +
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
  k("#account-logout").onclick = () => {
    E("로그아웃", '<p>이 기기에서 로그아웃할까요? 저장된 기록은 다음에 로그인하면 다시 볼 수 있어요.</p>' +
      '<button class="secondary wide" type="button" id="confirm-account-logout">로그아웃</button>', "profileSettings");
    k("#confirm-account-logout").onclick = async ({currentTarget: button}) => {
      button.disabled = true;
      try { await logOutCouple(); }
      finally { button.disabled = false; }
    };
  };
  k("#account-close").onclick = () => accountConfirmation(true);
}
async function logOutCouple() {
  const reply = await coupleRequest({ action: "logout" });
  if (!reply?.ok) {
    N("로그아웃하지 못했어요.");
    return;
  }
  stopLocalPush();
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
function wireCoupleForm(payload, after, onConflict) {
  const form = k("#couple-form");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.elements.namedItem("savePlan") || form.querySelector("button[type=submit]"),
      status = F.querySelector(".plan-footer [role=status]") || form.querySelector("[role=status]");
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = "처리 중이에요…";
    try {
      const request = await payload(form);
      const result = await coupleRequest(request);
      if (request.action === "join" && inviteNeedsLogin(result)) {
        resumeInviteLogin();
        return;
      }
      if (result?.conflict) onConflict?.();
      if (result?.error || result?.status === "unavailable" || !result?.ok)
        throw Error(result?.error || "연결을 확인해 주세요.");
      if (request.action === "passwordLogin") eventsData = null;
      if (request.action !== "passwordLogin") Se();
      await refreshAfterChange();
      if (request.action === "passwordLogin") {
        if (!coupleState?.signed || coupleError) throw Error("로그인 연결을 확인하지 못했어요.");
        document.body.classList.remove("auth-gate");
        showWelcome(false);
        Se();
      }
      if (n.tab === "events" && !eventsData) loadEvents();
      after?.();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}
