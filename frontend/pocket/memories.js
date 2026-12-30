async function memoryPhoto(file) {
  const url = URL.createObjectURL(file),
    image = new Image();
  try {
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw Error('사진을 읽을 수 없어요. 다른 사진을 선택한 뒤 다시 저장해 주세요.');
    }
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 960 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.78, 0.62, 0.44]) {
      const jpeg = canvas.toDataURL("image/jpeg", quality);
      if (jpeg.length <= 420000) return jpeg;
    }
    throw Error("더 작은 사진을 선택해 주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
function memoryForPlan(plan) {
  return plan && sharedItems("diary").find((item) => item.body.from === plan.id);
}
let memoryEditReturn = null;
function returnToMemoryView() {
  if (n.dialogKey !== "memoryEdit" || !memoryEditReturn) return false;
  const back = memoryEditReturn;
  memoryEditReturn = null;
  if (coupleState?.space?.id !== back.space || coupleState?.space?.seat !== back.seat) return false;
  const diary = sharedItems("diary").find(item => item.id === back.diary);
  if (!diary) return false;
  openMemory(null, diary);
  return true;
}
function openMemory(plan, selectedDiary, editOwn = false) {
  const space = coupleState?.space;
  if (!space) return;
  const spaceId = space.id, seat = space.seat;
  memoryEditReturn = null;
  const diary = selectedDiary || memoryForPlan(plan);
  const body = diary?.body || plan?.body;
  if (!body) return;
  const parts = sharedItems("part").filter((item) => item.body.diary === diary?.id);
  const own = parts.find((item) => item.body.seat === seat);
  const other = parts.filter((item) => item !== own);
  const priorAlbum = Array.isArray(own?.body.album) ? [...own.body.album] : own?.body.photo ? [own.id] : [];
  const editing = Boolean(own?.body.note || priorAlbum.length);
  const editView = editing && editOwn;
  const formMarkup =
    '<form id="couple-form"><label class="field">오늘의 기록<textarea name="note" maxlength="1500" rows="3">' +
    h(own?.body.note || "") + '</textarea></label>' +
    '<label class="field">사진 한 장 추가<input name="photo" type="file" accept="image/*"></label>' +
    '<button type="submit" class="primary wide">추억 저장</button><p role="status"></p></form>';
  const context = "<h3>" + h(body.title) + '</h3><p class="meta">' + h(body.date) + "</p>";
  if (editView) {
    memoryEditReturn = {space: spaceId, seat, diary: diary.id};
    E("내 기록 수정",
      context + '<p class="meta">기존 사진은 그대로 보관돼요.</p>' + formMarkup +
      u("memoryEditBack", "취소", "secondary wide", "back"), "memoryEdit");
  } else {
    E("추억 기록",
      u("sharedMemories", "둘의 일기로", "textlink") + context +
      Qe(body.stops || []) +
      other.map(item =>
        '<p class="shared-note"><strong>' +
        h(space.people.find(p => p.seat === item.body.seat)?.nickname || "상대방") +
        "</strong><br>" + h(item.body.note || "") + "</p>").join("") +
      '<div id="memory-album">' +
      parts.flatMap(item => item.body.album || (item.body.photo ? [item.id] : []))
        .map((id, i) => '<button type="button" class="secondary" data-memory-photo="' +
          O(id) + '">사진 ' + (i + 1) + " 보기</button>").join("") + "</div>" +
      (own?.body.note ? '<div class="shared-note"><strong>내 기록</strong><p>' + h(own.body.note) + "</p></div>" : "") +
      (editing ? '<button type="button" id="memory-edit-own" class="secondary wide">' +
        S("pen", 18) + "내 기록 수정</button>" : formMarkup), "memory");
  }
  const editButton = k("#memory-edit-own");
  if (editButton) editButton.onclick = () => {
    if (!editButton.isConnected || n.dialogKey !== "memory" ||
        coupleState?.space?.id !== spaceId || coupleState?.space?.seat !== seat) return;
    const latest = sharedItems("diary").find(item => item.id === diary.id);
    if (latest) openMemory(null, latest, true);
  };
  const photos = we.querySelectorAll("[data-memory-photo]");
  photos.forEach(
    (button) =>
      (button.onclick = async () => {
        button.disabled = true;
        const result = await coupleRequest({
          action: "memoryPhoto",
          space: spaceId,
          part: button.dataset.memoryPhoto,
        });
        if (!button.isConnected || coupleState?.space?.id !== spaceId || coupleState?.space?.seat !== seat) return;
        if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(result?.image || "")) {
          button.disabled = false;
          N("사진을 불러오지 못했어요.");
          return;
        }
        const photo = document.createElement("img");
        photo.src = result.image;
        photo.alt = "공동 추억 사진";
        photo.className = "record-image";
        button.replaceWith(photo);
      }),
  );
  photos[0]?.click();
  if (editing && !editView) return;
  const view = editView ? "memoryEdit" : "memory";
  const form = k("#couple-form");
  const sameScope = () => coupleState?.space?.id === spaceId && coupleState?.space?.seat === seat &&
    n.dialogKey === view && form.isConnected && k("#couple-form") === form;
  wireCoupleForm(
    async (form) => {
      const note = form.elements.note.value.trim(),
        file = form.elements.photo.files[0];
      if (!note && !file && !priorAlbum.length) throw Error("짧은 기록이나 사진을 남겨 주세요.");
      if (file && priorAlbum.length >= 3) throw Error("사진은 한 사람당 3장까지 보관할 수 있어요.");
      const photo = file ? await memoryPhoto(file) : undefined;
      if (!F.open || !sameScope()) throw Error("기록 화면이 바뀌었어요. 다시 열어 주세요.");
      let id = diary?.id;
      if (!id) {
        const response = await coupleRequest({
          action: "planMemory",
          space: spaceId,
          id: plan.id,
          revision: plan.revision,
        });
        if (!response?.ok) throw Error(response?.error || "일정을 확인하고 다시 시도해 주세요.");
        id = response.diary;
      }
      return {
        action: "contribute",
        diary: id,
        space: spaceId,
        revision: own?.revision || 0,
        note,
        next: own?.body.next || "",
        mood: own?.body.mood || "",
        album: photo ? [...priorAlbum, photo] : undefined,
      };
    },
    () => openSharedMemories({ saved: true }),
    undefined, sameScope,
  );
}
