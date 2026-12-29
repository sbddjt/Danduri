function savedPlaces() {
  return f.saved.map(U).filter(Boolean);
}
function accountPlaces() {
  return (coupleState?.personal || []).map((row) => row.place).filter((place) => place?.id && place.name);
}
function personalSaved(id) {
  return coupleState?.signed
    ? (coupleState.personal || []).some((row) => row.id === id) || f.saved.includes(id)
    : f.saved.includes(id);
}
const personalWrites = new Set();
async function saveAccountPlace(id, copyFromDevice = false, mapLink = "") {
  if (personalWrites.has(id)) return;
  const place = U(id);
  if (!place) return;
  if (!coupleState?.signed) return openCoupleLogin();
  const alreadySaved = (coupleState.personal || []).some((row) => row.id === id);
  const remove = alreadySaved && !mapLink;
  if (copyFromDevice && alreadySaved) {
    N("이미 내 보관함에 있어요.");
    return;
  }
  if (!mapLink && !copyFromDevice && !remove && f.saved.includes(id)) {
    saveDevicePlace(id);
    return;
  }
  personalWrites.add(id);
  try {
    const url = mapLink || (copyFromDevice ? privateMapLink(id) : "");
    const result = await coupleRequest({ action: "personal", place: couplePlacePayload(place), remove,
      ...(url ? { url } : {}) });
    if (!result?.ok) {
      N(userFacingError(result?.error, "내 보관함에 저장하지 못했어요. 연결을 확인해 주세요."));
      return;
    }
    N(remove ? "내 보관함에서 뺐어요." : "내 보관함에 담았어요.");
    await refreshCouple();
    if (F.open && n.dialogKey === "place:" + id) ze(place);
  } finally {
    personalWrites.delete(id);
  }
}
function placeActions(place, saveLink = false) {
  const shared = placeInterests(place.id).mine;
  return (
    '<div class="place-actions">' +
    (saveLink ? '<button id="save-map-place" class="secondary" type="button">' +
      (personalSaved(place.id) ? "원본 지도 링크 저장" : "내 장소에 저장") + "</button>" : u(
      "save",
      personalSaved(place.id) ? "내 장소에서 빼기" : "내 장소에 저장",
      "secondary",
      "bookmark",
      place.id,
    )) +
    (pairReady()
      ? (shared
          ? '<span class="shared-interest">함께 갈 곳에 담음</span>'
          : u("sharePersonal", "함께 갈 곳에 담기", "secondary", "heart", place.id)) +
        u("planFromPlace", "일정에 추가", "primary wide", "calendar", place.id)
      : "") +
    "</div>"
  );
}
function savedPlaceRow(place, sharing = false) {
  const note = placeNote(place.id);
  const row = personalRow("detail", he(place), [note.visited ? '다녀옴' : '', note.collection, place.address || _(place.area)].filter(Boolean).join(' · '), place.group, place.id, place);
  if (!sharing || coupleState?.space?.people?.length !== 2) return row;
  const sent = placeInterests(place.id).mine;
  return (
    '<div class="personal-saved-row">' +
    row +
    (sent
      ? '<small class="meta">함께 담음</small>'
      : u("sharePersonal", "함께 담기", "secondary", "heart", place.id)) +
    "</div>"
  );
}
const seoulDay = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format();
const dayValue = (day) => Date.parse(day + "T00:00:00Z");
function plansByDate() {
  return sharedItems("plan").sort((a, b) =>
    (a.body.date + (a.body.start || "")).localeCompare(b.body.date + (b.body.start || "")),
  );
}
function coupleStart() {
  return sharedItems("relationship").find((item) => item.id === "settings");
}
function editRelationship() {
  const space = coupleState?.space;
  if (space?.people?.length !== 2) return openCouplePartner();
  E(
    "연애 시작일",
    '<form id="couple-form"><label class="field">함께하기 시작한 날<input type="date" name="since" max="' +
      O(seoulDay()) +
      '" value="' +
      O(coupleStart()?.body.since || "") +
      '"></label>' +
      '<button type="submit" class="primary wide">시작일 저장</button><p role="status"></p></form>',
    "relationship",
  );
  const revision = coupleStart()?.revision || 0;
  wireCoupleForm(
    (form) => ({ action: "relationship", space: space.id, revision, since: form.elements.since.value }),
    () => N("시작일을 저장했어요."),
  );
}
function upcomingPlan() {
  return plansByDate().find((item) => !item.body.completed && item.body.date >= seoulDay());
}
