const sharedThumbnails = new Map();
let thumbnailSpace = "";

function couplePhotosAvailable() {
  return coupleState?.profilePhotoUpload === true && coupleState.space?.profilePhotos === true;
}

function profilePhotoRecord(seat) {
  return couplePhotosAvailable() ? sharedItems("profile-photo").find((item) => item.body.seat === seat) : null;
}

function coupleProfile(person, { showCredit = true } = {}) {
  const space = coupleState.space;
  const photo = profilePhotoRecord(person.seat);
  const migrated = Boolean(coupleState.profileSettings);
  const own = person.seat === space.seat;
  if (migrated) return '<div class="couple-profile">' + (own
    ? '<button type="button" class="couple-avatar-button" data-act="profileIdentity" aria-label="내 프로필 편집">' +
      profileAvatar(person) + '</button>' : profileAvatar(person)) + '<strong>' + h(person.nickname) + '</strong></div>';
  const avatar = '<span class="couple-avatar" aria-hidden="true">' +
    '<span>' + h(Array.from(person.nickname || "")[0] || "") + '</span>' +
    (person.avatar || photo?.body.hasPhoto ? '<img alt="" referrerpolicy="no-referrer"' +
      (person.avatar ? ' src="' + O(person.avatar) + '"' : '') +
      (photo?.body.hasPhoto ? ' data-profile-seat="' + person.seat + '" data-photo-revision="' + photo.revision + '"' : '') + '>' : '') + '</span>';
  const change = person.nickname + " 프로필 사진 바꾸기";
  const chosenBy = showCredit && photo?.body.hasPhoto && photo.body.by !== person.seat
    ? space.people.find((record) => record.seat === photo.body.by)?.nickname : "";
  return '<div class="couple-profile">' + (couplePhotosAvailable() ?
    '<button type="button" class="couple-avatar-button" data-act="chooseProfilePhoto" data-id="' + person.seat +
    '" aria-label="' + O(change) + '">' + avatar + '</button>' : avatar) +
    '<strong>' + h(person.nickname) + '</strong>' +
    (chosenBy ? '<small>' + h(chosenBy) + '님이 고른 사진</small>' : '') + '</div>';
}

function loadCoupleThumbnails(container) {
  const space = coupleState?.space?.id;
  if (thumbnailSpace !== space) {
    sharedThumbnails.clear();
    thumbnailSpace = space;
  }
  if (!space || !container) return;
  for (const image of container.querySelectorAll('img[data-profile-seat], img[data-memory-thumb]')) {
    const { profileSeat, photoRevision, memoryThumb } = image.dataset;
    const key = profileSeat ? "profile:" + profileSeat + ":" + photoRevision : "memory:" + memoryThumb;
    if (!sharedThumbnails.has(key)) {
      const payload = profileSeat ? { action: "readProfilePhoto", space, seat: Number(profileSeat), revision: Number(photoRevision) }
        : { action: "memoryPhoto", space, part: memoryThumb };
      const request = coupleRequest(payload).catch(() => null);
      sharedThumbnails.set(key, request);
      if (sharedThumbnails.size > 8) sharedThumbnails.delete(sharedThumbnails.keys().next().value);
    }
    const pending = sharedThumbnails.get(key);
    image.thumbnailReady = pending.then((result) => {
      if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(result?.image || "")) {
        if (image.isConnected && coupleState?.space?.id === space) image.src = result.image;
      } else if (sharedThumbnails.get(key) === pending) sharedThumbnails.delete(key);
    });
  }
}

function chooseCouplePhoto(seat) {
  const space = coupleState?.space;
  const person = space?.people.find((member) => member.seat === seat);
  if (!couplePhotosAvailable() || !person) return;
  const revision = profilePhotoRecord(seat)?.revision || 0;
  k("#couple-photo-file")?.remove();
  const input = document.createElement("input");
  input.id = "couple-photo-file";
  input.type = "file";
  input.hidden = true;
  input.accept = "image/*";
  document.body.append(input);
  input.oncancel = () => input.remove();
  input.onchange = async () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    try {
      const image = await readProfileImage(file);
      if (coupleState?.space?.id !== space.id) return;
      E(seat === space.seat ? "내 프로필 사진" : person.nickname + "님 프로필 사진",
        '<canvas class="couple-photo-preview" id="couple-photo-preview" width="384" height="384" role="img" aria-label="선택한 사진" tabindex="0"></canvas>' +
        '<label class="photo-zoom">확대<input type="range" id="couple-photo-zoom" min="1" max="3" step="0.01" value="1"></label>' +
        '<button type="button" id="confirm-couple-photo" class="primary wide">이 사진으로 바꾸기</button>' +
        '<p id="couple-photo-status" role="status"></p>', "profilePhoto");
      const cropped = wireProfileCrop(k("#couple-photo-preview"), k("#couple-photo-zoom"), image);
      k("#confirm-couple-photo").onclick = async ({ currentTarget: button }) => {
        const status = k("#couple-photo-status");
        const photo = cropped();
        if (!photo) {
          status.textContent = "사진을 저장할 수 있는 크기로 줄이지 못했어요. 다른 사진을 골라 주세요.";
          return;
        }
        button.disabled = true;
        status.textContent = "사진을 저장하고 있어요.";
        const result = await coupleRequest({ action: "setProfilePhoto", space: space.id, seat, revision, photo }).catch(() => null);
        if (!button.isConnected) return;
        if (!result?.ok) {
          status.textContent = result?.conflict ? "사진이 먼저 바뀌었어요. 화면을 닫고 새로 골라 주세요."
            : result?.error || "사진을 저장하지 못했어요. 다시 시도해 주세요.";
          button.disabled = Boolean(result?.conflict);
          if (result?.conflict) refreshCouple();
          return;
        }
        Se();
        await refreshAfterChange();
        N("프로필 사진을 바꿨어요.");
      };
    } catch {
      N("사진을 읽지 못했어요. 다른 사진을 골라 주세요.");
    }
  };
  input.click();
}

async function resetMyCouplePhoto(button) {
  const { id: space, seat } = coupleState.space;
  const record = profilePhotoRecord(seat);
  if (!record?.body.hasPhoto) return;
  button.disabled = true;
  const result = await coupleRequest({ action: "resetProfilePhoto", space, seat, revision: record.revision }).catch(() => null);
  if (button.isConnected) button.disabled = false;
  if (!result?.ok) {
    if (result?.conflict) refreshCouple();
    N(result?.error || "기본 사진으로 되돌리지 못했어요.");
    return;
  }
  await refreshAfterChange();
  if (button.isConnected && n.dialogKey === "profileSettings") editProfileIdentity();
  N("기본 프로필 사진으로 돌아왔어요.");
}
