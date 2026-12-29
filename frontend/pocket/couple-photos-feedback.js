async function readProfileImage(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function wireProfileCrop(canvas, input, image) {
  const size = canvas.width;
  const ctx = canvas.getContext("2d", { alpha: false });
  const scale = size / Math.min(image.naturalWidth, image.naturalHeight);
  const pointers = new Map();
  let zoom = 1, x = 0, y = 0;
  const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
  function draw() {
    const width = image.naturalWidth * scale * zoom;
    const height = image.naturalHeight * scale * zoom;
    x = clamp(x, (width - size) / 2);
    y = clamp(y, (height - size) / 2);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, (size - width) / 2 + x, (size - height) / 2 + y, width, height);
  }
  function setZoom(value, focus = { x: 0, y: 0 }) {
    const next = Math.min(3, Math.max(1, value));
    x = focus.x + (x - focus.x) * next / zoom;
    y = focus.y + (y - focus.y) * next / zoom;
    zoom = next;
    input.value = String(next);
  }
  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * size / rect.width - size / 2, y: (event.clientY - rect.top) * size / rect.height - size / 2 };
  }
  function gesture() {
    const [a, b] = pointers.values();
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, distance: 0 };
  }
  canvas.onpointerdown = (event) => {
    if (pointers.size >= 2) return;
    pointers.set(event.pointerId, point(event));
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = (event) => {
    if (!pointers.has(event.pointerId)) return;
    const previous = gesture();
    pointers.set(event.pointerId, point(event));
    const current = gesture();
    if (previous.distance && current.distance) setZoom(zoom * current.distance / previous.distance, previous);
    x += current.x - previous.x;
    y += current.y - previous.y;
    draw();
  };
  canvas.onlostpointercapture = (event) => pointers.delete(event.pointerId);
  canvas.onkeydown = (event) => {
    const move = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
    if (!move) return;
    event.preventDefault();
    x += move[0];
    y += move[1];
    draw();
  };
  input.oninput = () => {
    setZoom(input.valueAsNumber);
    draw();
  };
  draw();
  return () => {
    for (const quality of [0.8, 0.66, 0.52, 0.38, 0.25]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= 65559) return photo;
    }
    return "";
  };
}
// Profile reads remain eager for the home/auth decorative wait. Gallery reads
// have their own bounded queue and resolved-only cache, never local storage.
const sharedThumbnails = new Map();
let thumbnailSpace = "";
const galleryRequests = new Map(), galleryCache = new Map(), galleryFailures = new Set();
const galleryLimit = 2, galleryCacheLimit = 8, galleryMargin = 100;
let gallery = null;
function photoSessionScope() {
  const epoch = venueSearchContext();
  const space = coupleState?.space;
  return coupleState?.signed && space?.id && space?.seat ? JSON.stringify([epoch,space.id,space.seat]) : "";
}
function clearPrivateThumbnailSession() {
  sharedThumbnails.clear(); thumbnailSpace = "";
  galleryCache.clear(); galleryFailures.clear(); stopGalleryThumbnails(false);
  // In-flight transport cannot be cancelled (native serial bridge). Keep its
  // slots counted until settlement; their obsolete scope cannot paint/cache.
}
function couplePhotosAvailable() {
  return coupleState?.profilePhotoUpload === true && coupleState.space?.profilePhotos === true;
}
function profilePhotoRecord(seat) {
  return couplePhotosAvailable() ? sharedItems("profile-photo").find((item) => item.body.seat === seat) : null;
}
function validThumbnail(result) {
  return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(result?.image || "");
}
function loadCoupleThumbnails(container) {
  const scope = photoSessionScope(), space = coupleState?.space?.id;
  if (thumbnailSpace !== scope) {
    sharedThumbnails.clear();
    thumbnailSpace = scope;
  }
  if (!scope || !container) return;
  for (const image of container.querySelectorAll("img[data-profile-seat]")) {
    const { profileSeat, photoRevision } = image.dataset;
    const key = "profile:" + profileSeat + ":" + photoRevision;
    if (!sharedThumbnails.has(key)) {
      const request = coupleRequest({action: "readProfilePhoto", space, seat: Number(profileSeat), revision: Number(photoRevision)}).catch(() => null);
      sharedThumbnails.set(key, request);
      if (sharedThumbnails.size > 8) sharedThumbnails.delete(sharedThumbnails.keys().next().value);
    }
    const pending = sharedThumbnails.get(key);
    image.thumbnailReady = pending.then(result => {
      if (validThumbnail(result)) {
        if (image.isConnected && photoSessionScope() === scope &&
            String(profilePhotoRecord(Number(profileSeat))?.revision) === photoRevision) image.src = result.image;
      } else if (sharedThumbnails.get(key) === pending) sharedThumbnails.delete(key);
    });
  }
}
function stopGalleryThumbnails(clearFailures = true) {
  if (gallery) {
    gallery.observer?.disconnect();
    if (gallery.scan) {
      window.removeEventListener("scroll",gallery.scan,true);
      window.removeEventListener("resize",gallery.scan);
    }
    gallery.visible.clear(); gallery = null;
  }
  if (clearFailures) galleryFailures.clear();
}
function galleryImageKey(g, image) {
  if (!image.isConnected || !g.container.contains(image) || g.scope !== photoSessionScope()) return "";
  const {memoryThumb, memoryPart, memoryRevision} = image.dataset;
  const part=sharedItems("part").find(row => row.id===memoryPart);
  if (!part || String(part.revision)!==memoryRevision || (part.body.album?.[0] || part.id)!==memoryThumb) return "";
  return JSON.stringify([g.scope,memoryPart,memoryRevision,memoryThumb]);
}
function rememberGalleryThumbnail(key, image) {
  galleryCache.delete(key); galleryCache.set(key,image);
  if (galleryCache.size>galleryCacheLimit) galleryCache.delete(galleryCache.keys().next().value);
}
function pumpGalleryThumbnails() {
  const g=gallery;
  if (!g || n.tab!=="memories" || F.open || g.scope!==photoSessionScope() || gallery!==g) return;
  for (const image of g.visible) {
    if (g.done.has(image)) continue;
    const key=galleryImageKey(g,image);
    if (!key) { g.visible.delete(image); continue; }
    if (image.hasAttribute("src")) { g.done.add(image); continue; }
    if (galleryCache.has(key)) {
      const src=galleryCache.get(key); rememberGalleryThumbnail(key,src);
      image.src=src; g.done.add(image); continue;
    }
    if (galleryFailures.has(key)) { g.done.add(image); continue; }
    if (galleryRequests.has(key) || galleryRequests.size>=galleryLimit) continue;
    let issued=false;
    const request=Promise.resolve().then(()=> {
      // A queued microtask can outlive the current tab/sheet or identity.
      if (gallery!==g || F.open || n.tab!=="memories" || !g.visible.has(image) || galleryImageKey(g,image)!==key) return null;
      issued=true;
      return coupleRequest({action:"memoryPhoto",space:g.space,part:image.dataset.memoryThumb});
    }).catch(()=>null);
    galleryRequests.set(key,request);
    request.then(result=>{
      if (galleryRequests.get(key)!==request) return;
      galleryRequests.delete(key);
      if (g.scope===photoSessionScope()) {
        if (validThumbnail(result)) rememberGalleryThumbnail(key,result.image);
        else if (issued && gallery?.scope===g.scope) galleryFailures.add(key);
      }
      pumpGalleryThumbnails();
    });
  }
}
function loadGalleryThumbnails(container) {
  stopGalleryThumbnails(false);
  const scope=photoSessionScope();
  if (!scope || n.tab!=="memories" || F.open || !container) return;
  const images=Array.from(container.querySelectorAll(".j-gallery img[data-memory-thumb]"));
  if (!images.length) return;
  const g={scope,space:coupleState.space.id,container,visible:new Set(),done:new WeakSet()};
  gallery=g;
  if (typeof IntersectionObserver==="function") {
    g.observer=new IntersectionObserver(entries=>{
      if (gallery!==g) return;
      for (const entry of entries) {
        if (entry.isIntersecting) g.visible.add(entry.target);
        else g.visible.delete(entry.target);
      }
      pumpGalleryThumbnails();
    },{rootMargin:galleryMargin+"px 0px",threshold:0});
    for (const image of images) g.observer.observe(image);
  } else {
    // Older webviews: scan the same viewport margin on scroll/resize only.
    g.scan=()=>{
      if (gallery!==g) return;
      for (const image of images) {
        const rect=image.getBoundingClientRect();
        if (image.isConnected && rect.bottom>=-galleryMargin && rect.top<=window.innerHeight+galleryMargin) g.visible.add(image);
        else g.visible.delete(image);
      }
      pumpGalleryThumbnails();
    };
    window.addEventListener("scroll",g.scan,true); window.addEventListener("resize",g.scan);
    g.scan();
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
      E(seat === space.seat ? "내 프로필 사진" : person.nickname + "님 프로필 사진", '<canvas class="couple-photo-preview" id="couple-photo-preview" width="384" height="384" role="img" aria-label="선택한 사진" tabindex="0"></canvas><label class="photo-zoom">확대<input type="range" id="couple-photo-zoom" min="1" max="3" step="0.01" value="1"></label><button type="button" id="confirm-couple-photo" class="primary wide">이 사진으로 바꾸기</button><p id="couple-photo-status" role="status"></p>', "profilePhoto");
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
          status.textContent = result?.conflict ? "사진이 먼저 바뀌었어요. 화면을 닫고 새로 골라 주세요." : userFacingError(result?.error, "사진을 저장하지 못했어요. 다시 시도해 주세요.");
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
    N(userFacingError(result?.error, "기본 사진으로 되돌리지 못했어요."));
    return;
  }
  await refreshAfterChange();
  N("기본 프로필 사진으로 돌아왔어요.");
}
const profileAppVersion = () => window.DanduriNative?.appVersion?.() || document.querySelector('meta[name="danduri-version"]')?.content || "";
const profileSelf = () => coupleState?.space?.people?.find((person) => person.seat === coupleState.space.seat);
const profilePartner = () => coupleState?.space?.people?.find((person) => person.seat !== coupleState.space.seat);
const profilePrefs = () => coupleState?.profileSettings?.own || {};
const profilePartnerName = () => profilePrefs().preferenceSpace === coupleState?.space?.id && profilePrefs().partnerNickname || profilePartner()?.nickname || "";
function openProfileFeedback() {
  const email = coupleState?.feedbackEmail || "";
  const canEmail = email && (!window.DanduriNative || window.DanduriNative.feedbackEmail);
  const canSend = coupleState?.feedbackAvailable === true;
  E("오류 및 개선 의견", '<form class="profile-form" id="profile-feedback"><label class="field">어떤 점이 불편했나요?<textarea rows="4" maxlength="1000" name="feedback" required></textarea></label>' + (canSend ? '<button class="primary wide" type="submit" value="app">앱으로 보내기</button>' : "") + (canEmail ? '<button class="secondary wide" type="submit" value="email">이메일로 보내기</button>' : "") + (!canSend && !canEmail ? '<p class="meta">의견 보내기를 사용할 수 없어요. 로그인한 뒤 다시 확인해 주세요.</p>' : "") + '<p role="status"></p></form>', "profileSettings");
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
      else location.href = "mailto:" + email + "?subject=" + encodeURIComponent("단둘이 오류 및 개선 의견") + "&body=" + encodeURIComponent(body);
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
function homePhotoCard(person, own) {
  const name = own ? person.nickname || "나" : profilePartnerName() || person.nickname;
  const photo = profilePhotoRecord(person.seat);
  const image = photo?.body.hasPhoto ? '<img alt="" decoding="async" data-profile-seat="' + person.seat + '" data-photo-revision="' + photo.revision + '">' : person.avatar ? '<img alt="" decoding="async" referrerpolicy="no-referrer" src="' + O(person.avatar) + '">' : "";
  const caption = own ? "내 사진 고르기" : "상대 사진 골라주기";
  const contents = '<span class="home-photo-frame"><span class="home-photo-placeholder">' + S("image", 23) + "<span>" + (couplePhotosAvailable() ? caption : "사진이 아직 없어요") + "</span></span>" + image + "</span><strong>" + h(name) + "</strong>";
  const actionable = image || couplePhotosAvailable();
  return '<div class="home-photo-person">' + (actionable ? '<button type="button" class="home-photo-button home-polaroid" data-act="homePhoto" data-id="' + person.seat + '" aria-label="' + O(image ? name + " 사진 크게 보기" : caption) + '">' + contents + "</button>" : '<div class="home-polaroid">' + contents + "</div>") + "</div>";
}
function openHomePhoto(seat, button) {
  const image = button.querySelector("img");
  if (!image) return chooseCouplePhoto(seat);
  const name = button.querySelector("strong").textContent;
  E(name + "의 사진", '<figure class="home-photo-viewer"></figure>' + (couplePhotosAvailable() ? u("chooseProfilePhoto", "사진 바꾸기", "secondary wide", "image", seat) : ""), "homePhoto");
  const preview = image.cloneNode();
  preview.alt = name + "의 사진";
  F.querySelector(".home-photo-viewer").append(preview);
  loadCoupleThumbnails(F);
}
const homePhotoObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
  for (const entry of entries) entry.target.classList.toggle("home-photo-visible", entry.isIntersecting);
}) : null;
document.addEventListener("visibilitychange", () => {
  document.documentElement.classList.toggle("home-motion-paused", document.hidden);
});
document.documentElement.classList.toggle("home-motion-paused", document.hidden);

function openFeedbackInbox() {
  const messages = coupleState?.feedbackInbox;
  if (!messages?.length) return;
  E("받은 의견", messages.map(item =>
    '<article><p class="meta">' + h(item.sender || "사용자") + " · " +
    h(new Date(item.created).toLocaleDateString("ko-KR")) + '</p><p class="feedback-content">' +
    h(item.message) + '</p></article>').join(""), "feedbackInbox");
}
