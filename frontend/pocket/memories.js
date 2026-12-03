async function compressedPhoto(file, { maxSide = 960, maxLength = 420000, square = false } = {}) {
  const url = URL.createObjectURL(file),
    image = new Image();
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    const crop = Math.min(image.width, image.height);
    const width = square ? crop : image.width;
    const height = square ? crop : image.height;
    const scale = Math.min(1, maxSide / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (image.width - width) / 2, (image.height - height) / 2,
      width, height, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.78, 0.62, 0.44, 0.30]) {
      const jpeg = canvas.toDataURL("image/jpeg", quality);
      if (jpeg.length <= maxLength) return jpeg;
    }
    throw Error("더 작은 사진을 선택해 주세요.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
function memoryForPlan(plan) {
  return plan && sharedItems("diary").find((item) => item.body.from === plan.id);
}
function openMemory(plan, selectedDiary, dateDetailsFrom) {
  const space = coupleState.space;
  const diary = selectedDiary || memoryForPlan(plan);
  const body = diary?.body || plan?.body;
  if (!body) return;
  const parts = sharedItems("part").filter((item) => item.body.diary === diary?.id);
  const own = parts.find((item) => item.body.seat === space.seat);
  const other = parts.filter((item) => item !== own);
  const editing = Boolean(own?.body.note || own?.body.album?.length || own?.body.photo);
  E(
    "추억 기록",
    (plan ? '<button type="button" id="memory-view-date" class="textlink date-day-back">일정 보기로</button>'
      : u("sharedMemories", "둘의 일기로", "textlink")) +
      "<h3>" +
      h(body.title) +
      '</h3><p class="meta">' +
      h(body.date) +
      "</p>" +
      Qe(body.stops || []) +
      other
        .map(
          (item) =>
            '<p class="shared-note"><strong>' +
            h(space.people.find((p) => p.seat === item.body.seat)?.nickname || "상대방") +
            "</strong><br>" +
            h(item.body.note || "") +
            "</p>",
        )
        .join("") +
      '<div id="memory-album">' +
      parts
        .flatMap((item) => item.body.album || (item.body.photo ? [item.id] : []))
        .map(
          (id, i) =>
            '<button type="button" class="textlink" data-memory-photo="' +
            O(id) +
            '">사진 ' +
            (i + 1) +
            " 보기</button>",
        )
        .join("") +
      "</div>" +
      (own?.body.note
        ? '<div class="shared-note"><strong>내 기록</strong><p>' + h(own.body.note) + "</p></div>"
        : "") +
      (editing ? '<details class="personal-options"><summary>내 기록 수정</summary>' : "") +
      '<form id="couple-form"><label class="field">오늘의 기록<textarea name="note" maxlength="1500" rows="3">' +
      h(own?.body.note || "") +
      "</textarea></label>" +
      '<label class="field">사진 한 장 추가<input name="photo" type="file" accept="image/*"></label>' +
      '<button type="submit" class="primary wide">추억 저장</button><p role="status"></p></form>' +
      (editing ? "</details>" : ""),
    "memory",
  );
  if (plan) k("#memory-view-date").onclick = () => openDateDay(plan.id, false, dateDetailsFrom);
  const photos = we.querySelectorAll("[data-memory-photo]");
  photos.forEach(
    (button) =>
      (button.onclick = async () => {
        button.disabled = true;
        const result = await coupleRequest({
          action: "memoryPhoto",
          space: space.id,
          part: button.dataset.memoryPhoto,
        }).catch(() => null);
        if (!button.isConnected || coupleState?.space?.id !== space.id) return;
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
  wireCoupleForm(
    async (form) => {
      const note = form.elements.note.value.trim(),
        file = form.elements.photo.files[0];
      if (!note && !file && !own?.body.photo) throw Error("짧은 기록이나 사진을 남겨 주세요.");
      if (file && own?.body.album?.length >= 3) throw Error("사진은 한 사람당 3장까지 보관할 수 있어요.");
      const photo = file ? await compressedPhoto(file) : undefined;
      let id = diary?.id;
      if (!id) {
        const response = await coupleRequest({
          action: "planMemory",
          space: space.id,
          id: plan.id,
          revision: plan.revision,
        });
        if (!response?.ok) throw Error(response?.error || "일정을 확인하고 다시 시도해 주세요.");
        id = response.diary;
      }
      return {
        action: "contribute",
        diary: id,
        space: space.id,
        revision: own?.revision || 0,
        note,
        next: own?.body.next || "",
        mood: own?.body.mood || "",
        album: photo ? [...(own?.body.album || []), photo] : undefined,
      };
    },
    () => {
      N("추억을 저장했어요.");
      const saved = diary ? sharedItems("diary").find((item) => item.id === diary.id) : memoryForPlan(plan);
      if (saved) openMemory(plan, saved, dateDetailsFrom);
      else openSharedMemories();
    },
  );
}
