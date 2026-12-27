const profileThemes = {sand: "따뜻한 아이보리", rose: "로즈 베이지", sky: "노을빛 하늘", gray: "차분한 밤하늘", sage: "연두", lilac: "라일락"};
const profileDay = 86400_000;
const profileAppVersion = () => window.DanduriNative?.appVersion?.() ||
  document.querySelector('meta[name="danduri-version"]')?.content || "";
const profileSelf = () => coupleState?.space?.people?.find((person) => person.seat === coupleState.space.seat);
const profilePartner = () => coupleState?.space?.people?.find((person) => person.seat !== coupleState.space.seat);
const profilePrefs = () => coupleState?.profileSettings?.own || {};
const profilePartnerName = () => profilePrefs().preferenceSpace === coupleState?.space?.id && profilePrefs().partnerNickname
  || profilePartner()?.nickname || "";
const profileTogether = () => {
  const since = coupleStart()?.body.since;
  return since ? Math.max(0, (dayValue(seoulDay()) - dayValue(since)) / profileDay + 1) : 0;
};
const profileTheme = (value) => Object.prototype.hasOwnProperty.call(profileThemes, value) ? value : "sky";
const profileMilestone = () => sharedItems("anniversaries")[0];
function profileDate(year, month, date) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1, Math.min(date, last))).toISOString().slice(0, 10);
}
function profileNextYear(date, today) {
  const [, month, day] = date.split("-").map(Number);
  const year = Number(today.slice(0, 4));
  const candidate = profileDate(year, month, day);
  return candidate >= today ? candidate : profileDate(year + 1, month, day);
}
function profileCount(style, together, since = coupleStart()?.body.since, today = seoulDay()) {
  if (!together) return "시작일을 추가해 주세요";
  if (style === "plus") return "D+" + together.toLocaleString("ko-KR");
  if (style !== "duration" || !since) return together.toLocaleString("ko-KR") + "일";
  const [year, month, date] = since.split("-").map(Number);
  const [endYear, endMonth] = today.split("-").map(Number);
  let elapsed = (endYear - year) * 12 + endMonth - month;
  const boundary = (offset) => profileDate(year + Math.floor((month - 1 + offset) / 12), (month - 1 + offset) % 12 + 1, date);
  if (boundary(elapsed) > today) elapsed--;
  const days = (dayValue(today) - dayValue(boundary(elapsed))) / profileDay;
  return [elapsed >= 12 ? Math.floor(elapsed / 12) + "년" : "", elapsed % 12 ? elapsed % 12 + "개월" : "",
    days ? days + "일" : ""].filter(Boolean).join(" ") || "오늘";
}
function profileAnniversaryDates(today = seoulDay()) {
  const dates = (profileMilestone()?.body.entries || []).map((entry) =>
    ({...entry, next: entry.annual ? profileNextYear(entry.date, today) : entry.date, custom: true}));
  const since = coupleStart()?.body.since;
  const together = profileTogether();
  if (since && together) {
    const milestone = Math.ceil(together / 100) * 100;
    dates.push({id: "hundred", title: milestone.toLocaleString("ko-KR") + "일 기념일",
      next: new Date(dayValue(today) + (milestone - together) * profileDay).toISOString().slice(0, 10)});
    const [, month, date] = since.split("-").map(Number);
    const candidate = profileNextYear(since, today);
    const year = Number(since.slice(0, 4));
    const next = candidate === since ? profileDate(year + 1, month, date) : candidate;
    dates.push({id: "year", title: (Number(next.slice(0, 4)) - year) + "주년", next});
  }
  for (const [id, title, birth] of [
    ["mine", "내 생일", profilePrefs().birthday],
    ["partner", (profilePartnerName() || "상대") + " 생일", coupleState?.profileSettings?.partner?.birthday],
  ]) {
    if (birth) dates.push({id, title, next: profileNextYear(birth, today)});
  }
  return dates.sort((a, b) => Number(a.next < today) - Number(b.next < today) || a.next.localeCompare(b.next));
}
function profileFeaturedAnniversary(today) {
  const prefs = profilePrefs();
  if (prefs.preferenceSpace !== coupleState?.space?.id || !prefs.featured) return "";
  const selected = profileAnniversaryDates(today).find((entry) => entry.id === prefs.featured && entry.next >= today);
  if (!selected) return "";
  const gap = (dayValue(selected.next) - dayValue(today)) / profileDay;
  return gap ? selected.title + "까지 D-" + gap : "오늘은 " + selected.title;
}
function profileAvatar(person) {
  const fallback = coupleState?.nickname || "";
  const photo = person?.seat ? profilePhotoRecord(person.seat) : null;
  const partner = Boolean(person && person.seat !== coupleState?.space?.seat);
  const media = profileAvatarMedia(partner);
  const image = media?.present ? profileMediaImage(partner ? "partner-avatar" : "avatar") :
    !media && photo?.body.hasPhoto
    ? '<img alt="" data-profile-seat="' + person.seat + '" data-photo-revision="' + photo.revision + '">'
    : person?.avatar
      ? '<img alt="" referrerpolicy="no-referrer" src="' + O(person.avatar) + '">'
      : "";
  return '<span class="profile-avatar" aria-hidden="true"><span>' +
    h(Array.from(person?.nickname || fallback)[0] || "") + '</span>' + image + '</span>';
}
function profileGroup(title, markup) {
  return '<section class="profile-group"><h2>' + h(title) + '</h2>' + markup + '</section>';
}
function renderProfileSettings() {
  const signed = coupleState?.signed;
  const ready = Boolean(coupleState?.profileSettings);
  const partner = profilePartner();
  const together = profileTogether();
  const row = personalRow;
  const own = signed ? '<div class="profile-identity">' + profileAvatar(profileSelf()) +
    '<div><strong>' + h(coupleState.nickname) + '</strong><small id="profile-provider">로그인 계정</small></div>' +
    u("profileIdentity", "편집", "textlink") + '</div>' : coupleGate("프로필");
  const coupleLabel = "커플 연결됨" + (together ? " · 함께한 지 " + together.toLocaleString("ko-KR") + "일" : "");
  const paired = signed ? '<div class="profile-pair">' + (partner
    ? '<button class="personal-row profile-partner-row" type="button" data-act="' + (ready ? "profileCouple" : "couplePartner") + '">' +
      '<span class="profile-partner-content">' + profileAvatar(partner) +
      '<span class="personal-row-copy"><strong>' + h(profilePartnerName()) +
      '</strong><small>' + h(coupleLabel) + '</small></span>' + S("chevron", 15) + '</span></button>'
    : row("couplePartner", "커플 연결", "상대방 초대 또는 초대 받기", "heart")) +
    (partner && !ready && coupleState.space.dateExperience ? u("profileRelationship", "연애 시작일", "textlink") : "") + '</div>' : "";
  const space = ready ? profileGroup("우리의 공간",
    (partner ? row("profileAnniversaries", "기념일 관리", "", "calendar") : "") +
    row("profilePhotos", "커플 사진과 홈 배경", "", "image") +
    row("profileAppearance", "나의 홈 화면 꾸미기", "", "heart")) : "";
  const settings = profileGroup("앱 설정",
    (signed && placeProposalsAvailable() ? row("pushPreferences", "알림 설정", profilePushLabel(pushStatusSnapshot()), "calendar") : "") +
    row("profilePrivacy", "개인정보 및 공유 범위", "", "lock"));
  const services = profileGroup("서비스 관리",
    row("profileData", "데이터 동기화 및 백업", "", "lock") +
    row("profileInfo", "앱 정보 및 업데이트", "", "info") +
    row("profileFeedback", "오류 및 개선 의견", "", "edit") +
    (signed ? row("accountSettings", "계정 관리", "", "lock") : ""));
  Ue.innerHTML = '<div class="personal-page profile-page"><header class="profile-heading"><h1>프로필</h1></header>' +
    own + paired + space + settings + services + '<footer>두 사람을 위한 공간, 단둘이' +
    (profileAppVersion() ? '<small>' + h(profileAppVersion()) + '</small>' : '') + '</footer></div>';
  loadCoupleThumbnails(Ue);
  loadProfileMedia(Ue);
  const avatar = Ue.querySelector(".profile-identity .profile-avatar");
  const provider = k("#profile-provider");
  if (provider) coupleRequest({action: "socialManage"}).then((account) => {
    if (!provider.isConnected) return;
    const names = (account?.providers || []).map((name) => socialNames[name]).filter(Boolean);
    provider.textContent = names.length ? names.join(" · ") + " 계정으로 연결됨" : "단둘이 계정";
    if (avatar && !avatar.querySelector("img") && /^https:\/\//.test(account?.avatar || "")) {
      const image = document.createElement("img");
      image.alt = "";
      image.referrerPolicy = "no-referrer";
      image.src = account.avatar;
      avatar.append(image);
    }
  }).catch(() => {});
}
function profilePushLabel(status) {
  if (status.subscription === "registered" && status.permission === "granted") return "이 기기에 연결됨";
  if (status.permission === "denied") return "기기 권한이 꺼져 있음";
  return "기기 권한과 구독 확인";
}
window.addEventListener("danduri:push-status", ({detail}) => {
  const label = Ue.querySelector('.profile-page [data-act="pushPreferences"] small');
  if (label) label.textContent = profilePushLabel(detail);
});
function profileSaveForm(title, markup, section, payload, dialog = "profileSettings") {
  const revision = coupleState?.profileSettings?.revision || 0;
  const space = coupleState?.space?.id;
  E(title, '<form id="couple-form" class="profile-form">' + markup +
    '<button class="primary wide" type="submit">저장</button><p role="status"></p></form>', dialog);
  wireCoupleForm((form) => ({action: "profileSettings", revision, space, section, ...payload(form)}),
    () => N("저장했어요."), refreshCouple);
}
function editProfileIdentity() {
  const own = profileSelf();
  const avatar = profileAvatarMedia(false);
  const customized = avatar ? avatar.present : profilePhotoRecord(own?.seat)?.body.hasPhoto;
  const photos = coupleState?.profileSettings ? '<div class="profile-editor-avatar">' + profileAvatar(own) + u("profilePhotoPick", "프로필 사진 선택", "secondary", "image", "avatar") + (customized ? u("profilePhotoRemove", "기본 사진으로 되돌리기", "textlink", "", "avatar") : "") + "</div>" : own && couplePhotosAvailable() ? '<div class="profile-editor-avatar">' + coupleProfile(own, { showCredit: false }) + (profilePhotoRecord(own.seat)?.body.hasPhoto ? u("profileResetAvatar", "기본 사진으로 되돌리기", "textlink") : "") + "</div>" : "";
  if (!coupleState?.profileSettings) {
    E("프로필 편집", photos + u("accountSettings", "계정 이름 편집", "secondary wide"), "profileSettings");
  } else {
    profileSaveForm("프로필 편집", photos + '<label class="field">이름 또는 닉네임<input name="nickname" maxlength="20" required value="' + O(coupleState.nickname) + '"></label><label class="field">생일<input name="birthday" type="date" min="1900-01-01" max="' + O(seoulDay()) + '" value="' + O(profilePrefs().birthday || "") + '"></label><label class="field">한마디<input name="status" maxlength="80" value="' + O(profilePrefs().status || "") + '"></label><p class="meta">이름, 생일과 한마디는 연결된 상대에게 보여요.</p>', "identity", ({ elements }) => ({ nickname: elements.nickname.value, birthday: elements.birthday.value, status: elements.status.value }));
  }
  loadCoupleThumbnails(F);
  loadProfileMedia(F);
}
function openProfileCouple() {
  if (!profilePartner()) return openCouplePartner();
  const info = coupleState.profileSettings?.partner || {};
  const together = profileTogether();
  profileSaveForm("우리의 커플", '<div class="profile-identity">' + profileAvatar(profilePartner()) + "<div><strong>" + h(profilePartner().nickname) + "</strong><small>커플 연결됨" + (together ? " · 함께한 지 " + together.toLocaleString("ko-KR") + "일" : "") + "</small>" + (info.status ? "<small>" + h(info.status) + "</small>" : "") + (info.birthday ? "<small>생일 " + h(info.birthday.slice(5).replace("-", ".")) + "</small>" : "") + '</div></div><label class="field">내 화면에 표시할 상대 이름<input name="partnerNickname" maxlength="20" value="' + O(profilePrefs().preferenceSpace === coupleState.space.id ? profilePrefs().partnerNickname || "" : "") + '" placeholder="' + O(profilePartner().nickname) + '"></label>' + personalRow("profileRelationship", "연애 시작일", coupleStart()?.body.since || "설정하기", "calendar") + profileMediaImage("representative", "profile-photo-tile") + personalRow("profilePhotos", "커플 대표 사진", "", "image"), "couple", ({ elements }) => ({ partnerNickname: elements.partnerNickname.value }));
  k("#couple-form").after(Object.assign(document.createElement("button"), { type: "button", className: "textlink profile-disconnect", textContent: "커플 연결 해제", onclick: () => accountConfirmation(false) }));
  loadCoupleThumbnails(F);
  loadProfileMedia(F);
}
function profileAppearanceValues({ elements }) {
  return { theme: elements.theme.value, count: elements.count.value, anniversary: elements.anniversary.checked, today: elements.today.checked, next: elements.next.checked };
}
function openProfileAppearance() {
  const prefs = profilePrefs();
  const choices = Object.entries(profileThemes).map(([value, title]) => '<label data-profile-theme="' + value + '"><input type="radio" name="theme" value="' + value + '"' + (profileTheme(prefs.theme) === value ? " checked" : "") + "><span>" + title + "</span></label>").join("");
  const toggles = [["anniversary", "다가오는 기념일"], ["today", "오늘 데이트"], ["next", "다음 데이트"]].map(([key, title]) => '<label class="profile-toggle">' + title + '<input type="checkbox" name="' + key + '"' + (prefs[key] !== false ? " checked" : "") + "></label>").join("");
  profileSaveForm("나의 홈 화면 꾸미기", '<section class="profile-home-preview" aria-label="홈 화면 미리보기"><small>홈 화면 미리보기</small><div inert id="profile-home-preview"></div></section><fieldset class="profile-themes"><legend>테마 색상</legend>' + choices + '</fieldset><label class="field">함께한 시간 표시<select name="count">' + [["days", "함께한 일수"], ["plus", "D+"], ["duration", "몇 년 몇 개월"]].map(([value, title]) => '<option value="' + value + '"' + ((prefs.count || "days") === value ? " selected" : "") + ">" + title + "</option>").join("") + "</select></label>" + toggles + '<p class="meta">이 설정은 내 계정의 홈 화면에 적용돼요.</p>', "appearance", profileAppearanceValues);
  const form = k("#couple-form");
  const preview = k("#profile-home-preview");
  const update = () => {
    preview.innerHTML = homePersonalized(profileAppearanceValues(form), seoulDay());
    const startButton = preview.querySelector("#edit-home-since");
    if (startButton) startButton.removeAttribute("id");
    loadCoupleThumbnails(preview);
    loadProfileMedia(preview);
  };
  form.oninput = update;
  update();
}
function openProfileAnniversaries() {
  const record = profileMilestone();
  const draft = (record?.body.entries || []).map((entry) => ({...entry}));
  const selected = profilePrefs().preferenceSpace === coupleState.space.id ? profilePrefs().featured : "";
  const today = seoulDay();
  const dates = profileAnniversaryDates(today);
  const space = coupleState.space.id;
  const revision = coupleState.profileSettings?.revision;
  const schedule = '<div class="profile-anniversary-list">' +
    homeAnniversaryDates(today).map((entry) => {
      const gap = (dayValue(entry.next) - dayValue(today)) / profileDay;
      return '<div><strong>' + h(entry.title) + '</strong><small>' + h(entry.next) +
        (gap > 0 ? ' · D-' + gap : gap === 0 ? ' · 오늘' : '') + '</small></div>';
    }).join("") + '</div>';
  if (revision == null) {
    E("기념일 관리", schedule + personalRow("profileRelationship", "연애 시작일", coupleStart()?.body.since || "설정하기", "calendar"), "profileSettings");
    return;
  }
  E("기념일 관리", schedule +
    (dates.length ? '<form id="profile-featured" class="profile-inline"><label class="field">홈에 표시할 기념일<select name="featured">' +
      '<option value="">가장 가까운 기념일</option>' + dates.map((entry) =>
        '<option value="' + O(entry.id) + '"' + (entry.id === selected ? " selected" : "") + '>' + h(entry.title) + '</option>').join("") +
      '</select></label><button class="secondary" type="submit">적용</button><p role="status"></p></form>' : "") +
    '<form id="couple-form" class="profile-form"><h3>직접 추가한 기념일</h3><div id="profile-custom-dates"></div>' +
    '<button class="secondary wide" type="button" id="profile-add-date">기념일 추가</button>' +
    '<button class="primary wide" type="submit">기념일 저장</button><p role="status"></p></form>', "profileSettings");
  const list = k("#profile-custom-dates");
  const render = () => {
    list.innerHTML = draft.map((entry, index) => '<fieldset class="profile-custom-date"><legend>기념일 ' + (index + 1) +
      '</legend><label class="field">이름<input data-key="title" maxlength="40" required value="' + O(entry.title) +
      '"></label><label class="field">날짜<input data-key="date" type="date" min="2000-01-01" max="2099-12-31" required value="' + O(entry.date) +
      '"></label><label class="profile-toggle">매년 반복<input type="checkbox" data-key="annual"' + (entry.annual ? " checked" : "") +
      '></label><button type="button" class="textlink">이 기념일 삭제</button></fieldset>').join("");
    Array.from(list.children).forEach((field, index) => {
      field.oninput = ({target}) => { if (target.dataset.key) draft[index][target.dataset.key] = target.type === "checkbox" ? target.checked : target.value; };
      field.querySelector("button").onclick = () => { draft.splice(index, 1); render(); };
    });
    k("#profile-add-date").disabled = draft.length >= 30;
  };
  render();
  k("#profile-add-date").onclick = () => {
    draft.push({id: crypto.randomUUID(), title: "", date: seoulDay(), annual: false});
    render();
    list.lastElementChild.querySelector("input").focus();
  };
  wireCoupleForm(() => ({action: "anniversaries", space, revision: record?.revision || 0, entries: draft}),
    () => N("기념일을 저장했어요."), refreshCouple);
  const featured = k("#profile-featured");
  if (featured) featured.onsubmit = async (event) => {
    event.preventDefault();
    const button = featured.querySelector("button");
    button.disabled = true;
    try {
      const result = await coupleRequest({action: "profileSettings", section: "featured", revision, space,
        featured: featured.elements.featured.value});
      if (!result?.ok) throw Error(result?.error || "설정하지 못했어요.");
      await refreshAfterChange();
      N("홈에 표시할 기념일을 설정했어요.");
      if (featured.isConnected) openProfileAnniversaries();
    } catch (error) {
      featured.querySelector("[role=status]").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}
function profileAvatarMedia(partner) {
  return partner ? coupleState?.profileSettings?.partner?.avatar : coupleState?.profileSettings?.media?.avatar;
}
function profileMediaRecord(kind) {
  return kind === "partner-avatar" ? profileAvatarMedia(true) : coupleState?.profileSettings?.media?.[kind];
}
function profileMediaImage(kind, className = "") {
  return profileMediaRecord(kind)?.present
    ? '<img class="' + O(className) + '" alt="" data-profile-media="' + kind + '">' : "";
}
function profileHomeBackdrop() {
  return profileMediaImage("background", "profile-home-background") ||
    profileMediaImage("representative", "profile-home-background");
}
function loadProfileMedia(container) {
  const space = coupleState?.space?.id;
  for (const image of container.querySelectorAll("[data-profile-media]")) {
    const kind = image.dataset.profileMedia;
    const revision = profileMediaRecord(kind)?.revision;
    if (!revision) continue;
    const setImage = (result) => {
      if (image.isConnected && space === coupleState?.space?.id && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(result?.image || ""))
        image.src = result.image;
    };
    const partner = kind === "partner-avatar";
    image.thumbnailReady = coupleRequest({action: "readProfileMedia", space, revision, kind: partner ? "avatar" : kind, partner}).then(setImage).catch(() => {});
  }
}
function openProfilePhotos() {
  const card = (kind, title, description) => '<section class="profile-photo-section"><h3>' + title + '</h3><p class="meta">' + description + "</p>" + profileMediaImage(kind, "profile-photo-tile") + u("profilePhotoPick", "사진 선택", "secondary", "image", kind) + (coupleState.profileSettings.media[kind]?.present ? u("profilePhotoRemove", "사진 지우기", "textlink", "", kind) : "") + "</section>";
  E("커플 사진과 홈 배경", (profilePartner() ? card("representative", "커플 대표 사진", "두 사람이 공유해요. 개인 배경을 설정하지 않으면 홈에 표시돼요.") : "") + card("background", "나만의 홈 배경", "내 홈 화면에만 표시돼요.") + u("profileAppearance", "홈 배경 미리보기", "textlink"), "profileSettings");
  loadProfileMedia(F);
}
function profileWriteMedia(kind, photo, revision, space) {
  return coupleRequest({ action: "setProfileMedia", kind, photo, revision, space });
}
async function profileChangeMedia(kind, remove) {
  const space = coupleState?.space?.id;
  const revision = coupleState?.profileSettings?.media?.[kind]?.revision || 0;
  const origin = k(kind === "avatar" ? ".profile-editor-avatar" : ".profile-photo-section");
  const showSave = (image) => {
    E(remove ? "사진 지우기" : "사진 영역 선택", '<div class="profile-form">' + (remove ? "<p>선택한 사진을 지울까요?</p>" : '<canvas class="couple-photo-preview" id="profile-media-crop" width="384" height="384" tabindex="0" aria-label="사진 자르기"></canvas><label class="photo-zoom">확대<input id="profile-media-zoom" type="range" min="1" max="3" step="0.01" value="1"></label>') + '<button type="button" class="primary wide" id="profile-media-save">' + (remove ? "지우기" : "이 사진으로 저장") + '</button><p role="status" id="profile-media-status"></p></div>', "profileSettings");
    const crop = remove ? () => "" : wireProfileCrop(k("#profile-media-crop"), k("#profile-media-zoom"), image);
    k("#profile-media-save").onclick = async ({ currentTarget: button }) => {
      const status = k("#profile-media-status");
      const photo = crop();
      if (!remove && !photo) {
        status.textContent = "사진을 줄일 수 없어요. 다른 사진을 선택해 주세요.";
        return;
      }
      button.disabled = true;
      try {
        const result = await profileWriteMedia(kind, photo, revision, space);
        if (!result?.ok) throw Error(result?.error || "사진을 저장하지 못했어요.");
        await refreshAfterChange();
        if (button.isConnected && coupleState?.profileSettings) {
          if (kind === "avatar") editProfileIdentity();
          else openProfilePhotos();
        }
        N(remove ? "사진을 지웠어요." : "사진을 저장했어요.");
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    };
  };
  if (remove) return showSave(null);
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 25e6) throw Error();
      const image = await readProfileImage(file);
      if (origin?.isConnected && coupleState?.space?.id === space) showSave(image);
    } catch {
      N("25MB 이하의 읽을 수 있는 사진을 선택해 주세요.");
    }
  };
  input.click();
}
function openProfileData() {
  const markup = () => '<p id="profile-sync-status" role="status">' + (coupleState?.signed && coupleLastSuccessfulRefresh ? "마지막 동기화 · " + h(new Date(coupleLastSuccessfulRefresh).toLocaleString("ko-KR")) : "동기화 시간을 확인할 수 없어요.") + "</p>" + (coupleState?.signed ? '<button type="button" class="secondary wide" id="profile-sync">지금 동기화</button>' : "") + (coupleState?.signed ? personalRow("profileExport", "계정의 개인 기록 내보내기", "보관용 JSON", "lock", "personal") : "") + (profilePartner() ? personalRow("profileExport", "공동 기록 내보내기", "보관용 JSON · 사진은 별도", "lock") : "") + personalRow("backupMenu", "이 기기 개인 기록 백업·복구", "", "lock") + personalRow("deviceRecords", "이 기기의 이전 기록", "", "book");
  E("데이터 동기화 및 백업", markup(), "profileSettings");
  const button = k("#profile-sync");
  if (button) button.onclick = async () => {
    button.disabled = true;
    const status = k("#profile-sync-status");
    status.textContent = "동기화하고 있어요.";
    await refreshCouple();
    button.disabled = false;
    status.textContent = coupleError ? "연결이 되면 다시 시도해 주세요." : "마지막 동기화 · " + new Date(coupleLastSuccessfulRefresh).toLocaleString("ko-KR");
  };
}
async function exportProfileRecords(button, personal) {
  const fields = (body, keys) => Object.fromEntries(keys.filter((key) =>
    ["string", "number", "boolean"].includes(typeof body?.[key])).map((key) => [key, body[key]]));
  const place = (body) => fields(body, ["id", "name", "address", "area", "categoryLabel", "lat", "lng", "minutes", "cost"]);
  const record = ({kind, body}) => {
    if (kind === "heart") return {kind, ...fields(body, ["note", "savedAt"]), place: place(body.place)};
    if (kind === "plan" || kind === "diary")
      return {kind, ...fields(body, ["title", "date", "start", "end", "note", "completed", "summary"]),
        stops: (body.stops || []).map(place)};
    if (kind === "relationship") return {kind, ...fields(body, ["since"])};
    if (kind === "anniversaries")
      return {kind, entries: body.entries.map((entry) => fields(entry, ["title", "date", "annual"]))};
    return null;
  };
  button.disabled = true;
  try {
    const records = personal ? (coupleState.personal || []).map((row) =>
      ({...fields(row, ["note", "updated", "savedAt"]), place: place(row.place)})) :
      (coupleState.space?.items || []).map(record).filter(Boolean);
    const kind = personal ? "account" : "shared";
    await Da({format: "danduri-" + kind + "-v1", date: seoulDay(), records}, "Danduri-" + kind + "-" + seoulDay() + ".json");
    N("기록 파일을 저장했어요.");
  } catch {
    N("기록 파일을 저장하지 못했어요.");
  } finally {
    button.disabled = false;
  }
}
function openProfileInfo() {
  const version = profileAppVersion();
  E("앱 정보", '<p class="meta">단둘이 ' + (window.DanduriWeb ? "웹앱 " : "") + h(version) + "</p>" + (window.DanduriWeb && navigator.serviceWorker ? '<button class="secondary wide" type="button" id="profile-check-update">웹앱 업데이트 확인</button><p role="status" id="profile-update-status"></p>' : "") + personalRow("credits", "장소·지도 출처", "", "map") + (window.DanduriWeb ? personalRow("iphoneHelp", "iPhone 설치와 공유", "", "info") : ""), "profileSettings");
  const button = k("#profile-check-update");
  if (button) button.onclick = async () => {
    const status = k("#profile-update-status");
    button.disabled = true;
    status.textContent = "업데이트를 확인하고 있어요.";
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) throw Error();
      await registration.update();
      status.textContent = registration.installing || registration.waiting ? "새 버전을 준비하고 있어요. 잠시 뒤 앱을 다시 열어 주세요." : "웹앱 업데이트 확인을 마쳤어요.";
    } catch {
      status.textContent = "네트워크에 연결한 뒤 다시 시도해 주세요.";
    } finally {
      button.disabled = false;
    }
  };
}
function openProfileFeedback() {
  const email = coupleState?.feedbackEmail || "";
  const canEmail = email && (!window.DanduriNative || window.DanduriNative.feedbackEmail);
  const canSend = coupleState?.feedbackAvailable === true;
  E("오류 및 개선 의견", '<form class="profile-form" id="profile-feedback">' +
    '<label class="field">어떤 점이 불편했나요?<textarea rows="4" maxlength="1000" name="feedback" required></textarea></label>' +
    (canSend ? '<button class="primary wide" type="submit" value="app">앱으로 보내기</button>' : "") +
    (canEmail ? '<button class="secondary wide" type="submit" value="email">이메일로 보내기</button>' : "") +
    (!canSend && !canEmail ? '<p class="meta">의견 보내기를 사용할 수 없어요. 로그인한 뒤 다시 확인해 주세요.</p>' : "") +
    '<p role="status"></p></form>', "profileSettings");
  const form = k("#profile-feedback");
  let previous = "", id = "";
  form.onsubmit = async (event) => {
    event.preventDefault();
    const field = form.elements.feedback;
    const message = field.value.trim();
    const status = form.querySelector("[role=status]");
    const button = event.submitter;
    if (!message || !button || button.disabled) return;
    const version = profileAppVersion();
    if (button.value === "email" && canEmail) {
      const body = ["단둘이 " + version, message].join("\n\n");
      if (window.DanduriNative) window.DanduriNative.feedbackEmail(email, body);
      else location.href = "mailto:" + email + "?subject=" + encodeURIComponent("단둘이 오류 및 개선 의견") +
        "&body=" + encodeURIComponent(body);
      status.textContent = "메일 앱에서 내용을 확인한 뒤 보내 주세요.";
      return;
    }
    if (!canSend) return;
    if (previous !== message) {
      previous = message;
      id = crypto.randomUUID();
    }
    button.disabled = field.readOnly = true;
    status.textContent = "의견을 보내고 있어요.";
    try {
      const result = await coupleRequest({ action: "submitFeedback", id, message, version });
      if (!result?.ok) throw Error();
      field.value = previous = id = "";
      status.textContent = "운영자에게 의견을 보냈어요.";
      refreshAfterChange();
    } catch {
      status.textContent = "의견을 보내지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.";
    } finally {
      button.disabled = field.readOnly = false;
    }
  };
}
function openProfilePrivacy() {
  E("개인정보 및 공유 범위", '<p>프로필 이름과 사진, 생일, 한마디, 커플 사진과 함께 만든 기록은 연결된 상대와 공유해요.</p>' +
    '<p>홈 화면 색상, 개인 배경과 상대 이름 설정은 내 계정에만 적용돼요.</p>', "profileSettings");
}
