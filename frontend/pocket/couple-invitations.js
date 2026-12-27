function partnerCard(profile) {
  if (!profile?.nickname) return "";
  return (
    '<div class="partner-card">' +
    (profile.avatar
      ? '<img class="social-avatar" src="' + O(profile.avatar) + '" referrerpolicy="no-referrer" alt="">'
      : '<span class="partner-icon" aria-hidden="true">' + S("heart", 22) + "</span>") +
    "<strong>" +
    h(profile.nickname) +
    "</strong></div>"
  );
}
function renderPartner(target, fallback) {
  target.innerHTML = partnerCard(fallback);
  coupleRequest({ action: "socialManage" }).then((value) => {
    if (target.isConnected && value?.partner) target.innerHTML = partnerCard(value.partner);
  });
}
function inviteCode(value) {
  const text = value
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();
  const plain = text.replace(/^(?:#?invite\s*=|=)\s*/i, "").replace(/[\s-]+/g, "");
  if (/^[a-f0-9]{48}$/i.test(plain)) return plain.toLowerCase();
  const matches = [...text.matchAll(/(?:초대\s*코드\s*:|#invite\s*=)\s*([a-f0-9]{48})(?![a-f0-9])/gi)];
  const codes = new Set(matches.map((match) => match[1].toLowerCase()));
  return codes.size === 1 ? [...codes][0] : "";
}
function inviteMessage(link, code) {
  return (
    "단둘이 커플 초대\n" +
    link +
    "\n\n초대 코드: " +
    code +
    "\n링크에서 로그인이 다시 나오면, 홈 화면 단둘이의 프로필 → 커플 연결에 코드를 붙여넣어 주세요."
  );
}
async function copyInviteCode(input, code) {
  if (window.DanduriNative?.copyCoupleInvite) {
    window.DanduriNative.copyCoupleInvite(code);
    N("초대 코드를 복사했어요.");
    return;
  }
  try {
    await navigator.clipboard.writeText(code);
    N("초대 코드를 복사했어요.");
  } catch {
    input.focus();
    input.select();
    N("선택한 코드를 복사해 주세요.");
  }
}
function openIncomingInvite() {
  document.body.classList.add("auth-gate");
  showWelcome(false);
  E(
    "단둘이 커플 초대",
    "<p>이미 로그인했다면 초대 코드를 복사해 홈 화면의 단둘이를 열어 주세요.</p>" +
      '<label class="field">초대 코드<input id="incoming-couple-code" readonly></label>' +
      '<button type="button" class="primary wide" id="incoming-copy-code">초대 코드 복사</button>' +
      '<button type="button" class="textlink wide" id="incoming-login">이 창에서 로그인하고 연결</button>',
    "incomingInvite",
  );
  const input = k("#incoming-couple-code");
  input.value = coupleInvite;
  k("#incoming-copy-code").onclick = () => copyInviteCode(input, input.value);
  k("#incoming-login").onclick = () => openCoupleLogin();
}
function openCouplePartner(autoPreview = false) {
  if (!coupleState?.signed) return openCoupleLogin();
  const people = coupleState.space?.people || [];
  const connected = people.length === 2;
  const partner = people.find((user) => user.seat !== coupleState.space?.seat);
  E(
    connected ? "우리 두 사람" : "커플 연결",
    (connected
      ? '<div id="couple-card"></div>'
      : '<button type="button" id="couple-invite" class="primary wide">상대방 초대</button>' +
        '<div id="couple-share-options"></div><p id="couple-invite-status" role="status"></p>' +
        "<details" +
        (autoPreview && coupleInvite ? " open" : "") +
        "><summary>받은 초대 코드가 있어요</summary>" +
        '<form id="couple-form"><label class="field">초대 코드 또는 링크<textarea name="invite" rows="2" required maxlength="1000" autocapitalize="none" spellcheck="false" placeholder="받은 메시지를 붙여넣어 주세요"></textarea></label>' +
        '<button type="button" id="paste-couple-invite" class="textlink wide">복사한 초대 붙여넣기</button>' +
        '<button type="submit" class="secondary wide">초대 확인</button><p role="status"></p></form></details>') +
      (connected ? '<button type="button" class="textlink" id="couple-leave">연결 해제</button>' : "") +
      '<button type="button" id="couple-logout" class="textlink">로그아웃</button>',
    "couplePartner",
  );
  if (connected) {
    renderPartner(k("#couple-card"), partner);
    if (coupleInvite) persistCoupleInvite("");
  } else {
    const form = k("#couple-form");
    k("#paste-couple-invite").onclick = async () => {
      const field = form.elements.invite;
      try {
        const text = await navigator.clipboard.readText();
        if (text && form.isConnected) {
          field.value = text.slice(0, 1000);
          form.requestSubmit();
          return;
        }
      } catch {}
      field.focus();
      form.querySelector("[role=status]").textContent = "입력칸을 길게 눌러 붙여넣어 주세요.";
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      const code = inviteCode(form.elements.invite.value);
      const status = form.querySelector("[role=status]");
      if (!code) {
        status.textContent = /^https?:\/\/danduri-analysis-beta\.onrender\.com(?:\/together)?\/?$/i.test(
          form.elements.invite.value.trim(),
        )
          ? "이 주소에는 초대 코드가 없어요. 받은 메시지의 초대 코드를 복사해 붙여넣어 주세요."
          : "초대 코드 48자리 또는 초대 메시지 전체를 붙여넣어 주세요.";
        return;
      }
      if (coupleInvite !== code) persistCoupleInvite(code);
      const submit = form.querySelector("[type=submit]");
      submit.disabled = true;
      try {
        await previewCoupleInvite(code, status);
      } finally {
        submit.disabled = false;
      }
    };
    if (autoPreview && coupleInvite) previewCoupleInvite(coupleInvite, k("#couple-invite-status"));
  }
  if (connected) k("#couple-leave").onclick = () => accountConfirmation(false);
  const inviteButton = k("#couple-invite");
  if (inviteButton)
    inviteButton.onclick = async () => {
      inviteButton.disabled = true;
      const result = await coupleRequest({ action: "invite", space: coupleState.space?.id }).catch(
        () => null,
      );
      inviteButton.disabled = false;
      const options = k("#couple-share-options");
      if (!options || !inviteButton.isConnected) return;
      const token = result?.token || result?.invite;
      if (!/^[a-f0-9]{48}$/.test(token || "")) {
        N(userFacingError(result?.error, "초대를 만들 수 없어요."));
        return;
      }
      const link = "https://danduri-analysis-beta.onrender.com/together/#invite=" + token;
      const message = inviteMessage(link, token);
      const deadline = Number.isFinite(result.deadline)
        ? new Intl.DateTimeFormat("ko-KR", {
            timeZone: "Asia/Seoul",
            month: "long",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }).format(result.deadline)
        : "";
      options.innerHTML =
        '<label class="field">초대 코드<input id="couple-code" readonly></label>' +
        '<p class="meta">' +
        (deadline ? h(deadline) + "까지 · 한국 시간" : "48시간 동안 유효") +
        "<br>상대가 한 번 수락하면 연결이 완료돼요.</p>" +
        '<button type="button" class="primary wide" id="send-couple-invite">링크와 코드 보내기</button>' +
        '<button type="button" class="secondary wide" id="copy-couple-code">초대 코드만 복사</button>' +
        '<button type="button" class="textlink" id="check-couple-connection">연결 상태 확인</button>';
      const input = k("#couple-code");
      input.value = token;
      inviteButton.hidden = true;
      k("#copy-couple-code").onclick = () => copyInviteCode(input, token);
      k("#check-couple-connection").onclick = async ({ currentTarget }) => {
        currentTarget.disabled = true;
        const status = k("#couple-invite-status");
        status.textContent = "연결 상태를 확인하고 있어요.";
        await refreshCouple();
        if (!status.isConnected) return;
        currentTarget.disabled = false;
        status.textContent = coupleError
          ? "연결 상태를 확인하지 못했어요. 다시 시도해 주세요."
          : "상대방의 수락을 기다리고 있어요.";
      };
      k("#send-couple-invite").onclick = async () => {
        if (window.DanduriNative?.share) {
          window.DanduriNative.share(link);
          return;
        }
        try {
          if (navigator.share && (!navigator.canShare || navigator.canShare({ text: message }))) {
            await navigator.share({ text: message });
            return;
          }
        } catch (error) {
          if (error.name === "AbortError") return;
        }
        try {
          await navigator.clipboard.writeText(message);
          N("링크와 코드를 복사했어요.");
        } catch {
          input.focus();
          input.select();
          N("선택한 코드를 복사해 주세요.");
        }
      };
    };
  const logout = k("#couple-logout");
  logout.onclick = logOutCouple;
}
function inviteNeedsLogin(reply) {
  return ["unauthorized", "먼저 로그인해 주세요.", "로그인이 필요해요."].includes(reply?.error);
}
function resumeInviteLogin() {
  coupleState = null;
  sharedPosts = null;
  sharedPostsSpace = "";
  return openCoupleLogin("같은 계정으로 로그인하면 이 초대로 돌아와요.");
}
async function previewCoupleInvite(code, status) {
  status.textContent = "초대를 확인하고 있어요…";
  const preview = await coupleRequest({ action: "socialInvitePreview", code });
  if (!status.isConnected) return;
  if (inviteNeedsLogin(preview)) {
    resumeInviteLogin();
    return;
  }
  if (preview?.error === "invalid_invitation") {
    persistCoupleInvite("");
    status.textContent =
      {
        own_invite: "내 초대는 내가 수락할 수 없어요. 상대방에게 이 링크를 보내 주세요.",
        expired: "48시간이 지나 초대가 만료됐어요. 상대방에게 새 초대를 받아 주세요.",
        already_connected: "이미 연결된 공간이나 기록이 있는 공간이 있어요. 프로필에서 확인해 주세요.",
        wrong_account: "이 초대를 수락할 수 있는 로그인 계정을 확인해 주세요.",
        unavailable: "이미 사용했거나 더 이상 사용할 수 없는 초대예요.",
      }[preview.reason] || "이 초대를 사용할 수 없어요. 상대방에게 받은 가장 최근 링크를 확인해 주세요.";
    return;
  }
  if (!preview?.ok) {
    status.textContent = "초대를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.";
    return;
  }
  E(
    "커플 연결 확인",
    partnerCard(preview) +
      "<p>" +
      (preview?.nickname ? h(preview.nickname) + "님이 초대했어요." : "받은 초대로 커플 공간에 연결할까요?") +
      "</p>" +
      (preview.draft
        ? '<p class="meta">내가 만든 빈 초대 공간을 닫고 이 초대로 연결해요. 개인 저장은 그대로예요.</p>'
        : "") +
      '<form id="couple-form"><button type="submit" class="primary wide">' +
      (preview.draft ? "빈 초대를 닫고 연결하기" : "연결하기") +
      '</button><p role="status"></p></form>',
    "coupleJoinConfirm",
  );
  wireCoupleForm(
    () => ({ action: "join", token: code, replaceDraft: preview.draft === true }),
    () => {
      persistCoupleInvite("");
      E(
        "둘의 공간이 열렸어요",
        '<div id="couple-card"></div>' +
          '<button type="button" class="primary wide" id="couple-home">홈으로 가기</button>',
        "coupleJoined",
      );
      renderPartner(k("#couple-card"), preview);
      k("#couple-home").onclick = () => {
        Se();
        H("home");
        resumeLoginDraft();
      };
    },
  );
}
