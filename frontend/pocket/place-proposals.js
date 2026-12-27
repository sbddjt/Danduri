const proposalWrites = new Set();
const proposalStatuses = { pending: "응답 기다리는 중", accepted: "같이 가기로 했어요", later: "다음에 가기로 했어요", cancelled: "취소했어요" };

function placeProposalsAvailable() {
  return pairReady() && coupleState.space.placeProposals === true;
}

function proposalButton(place) {
  if (!placeProposalsAvailable()) return "";
  const existing = sharedItems("proposal").find(({ body }) => body.place.id === place.id);
  if (existing) return u("proposalDetail", proposalStatuses[existing.body.status], "secondary", "", existing.id);
  return u("sendProposal", "여기 갈래?", "primary", "", place.id) +
    '<details class="personal-options"><summary>메시지와 함께 제안하기</summary>' +
    '<label class="field">메시지 (선택)<input id="proposal-message" maxlength="180"></label>' +
    u("sendProposalMessage", "제안 보내기", "secondary", "", place.id) + "</details>";
}

async function writeProposal(key, payload, button) {
  if (!placeProposalsAvailable() || proposalWrites.has(key)) return null;
  proposalWrites.add(key);
  if (button) button.disabled = true;
  try {
    const result = await coupleRequest({ ...payload, space: coupleState.space.id });
    if (!result?.ok) {
      N(result?.error || "제안을 확인하지 못했어요. 다시 시도해 주세요.");
      if (result?.conflict) await refreshAfterChange();
      return null;
    }
    await refreshAfterChange();
    return result;
  } catch {
    N("연결을 확인하고 다시 시도해 주세요.");
    return null;
  } finally {
    proposalWrites.delete(key);
    if (button?.isConnected) button.disabled = false;
  }
}

async function sendPlaceProposal(id, message, button) {
  const place = U(id) || sharedPlaces().find((entry) => entry.id === id);
  if (!place) return;
  const result = await writeProposal(id, { action: "sendProposal", place: couplePlacePayload(place), message }, button);
  if (!result) return;
  N(result.duplicate ? "이 장소의 제안이 이미 있어요." : "제안 보냈어요");
  if (button?.isConnected) {
    button.textContent = "제안 보기";
    button.dataset.act = "proposalDetail";
    button.dataset.id = result.id;
    const extra = k("#proposal-message")?.closest("details");
    if (extra && !extra.contains(button)) extra.remove();
    else if (extra) openPlaceProposal(result.id);
  }
}

async function sendEventProposal(id, message, button) {
  const result = await writeProposal(id, { action: "sendProposal", eventId: id, message }, button);
  if (!result) return;
  N(result.duplicate ? "이 행사의 제안이 이미 있어요." : "제안 보냈어요");
  if (button?.isConnected) {
    button.textContent = "제안 보기";
    button.dataset.act = "proposalDetail";
    button.dataset.id = result.id;
  }
}

function proposalPlace(item) {
  const known = U(item.body.place.id);
  return known || { ...item.body.place, custom: item.body.place.id.startsWith("pin-") };
}

function proposalActions(item) {
  const { body, id } = item;
  const received = body.to === coupleState.space.seat;
  if (received && (body.status === "pending" || body.status === "later")) {
    return '<div class="actions">' + u("acceptProposal", "좋아, 가자!", "primary", "", id) +
      (body.status === "pending" ? u("laterProposal", "다음에 가자", "secondary", "", id) : "") + "</div>";
  }
  if (!received && body.status === "pending") return u("cancelProposal", "제안 취소", "textlink", "", id);
  if (body.status === "accepted") return u("planProposal", "데이트 일정 잡기", "primary", "calendar", id);
  return "";
}

function proposalCard(item) {
  const { body, id } = item;
  const place = proposalPlace(item);
  const photo = ea(place);
  const sender = coupleState.space.people.find((person) => person.seat === body.from);
  return '<article class="proposal-card">' +
    '<button type="button" class="proposal-place" data-act="proposalPlace" data-id="' + O(id) + '">' +
    (body.event?.image ? '<img src="' + O(body.event.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
      : photo ? '<img src="./photos/' + O(photo.file) + '" alt="" loading="lazy">' : "") +
    '<span><small>' + h(sender?.nickname || "상대방") + '</small><strong>' + h(body.event?.title || place.name) + '</strong><small>' +
    h([_(place.area), body.event?.kind || le[place.group]].filter(Boolean).join(" · ")) + '</small></span></button>' +
    (body.message ? '<p>' + h(body.message) + '</p>' : "") + proposalActions(item) + '</article>';
}

function incomingProposals() {
  if (!placeProposalsAvailable()) return "";
  const items = sharedItems("proposal").filter(({ body }) => body.status === "pending" && body.to === coupleState.space.seat)
    .sort((a, b) => b.body.created - a.body.created);
  return items.length ? personalSection("여기 같이 갈래?", proposalCard(items[0]),
    items.length > 1 ? u("proposalHistory", "전체 보기", "textlink", "", "") : "") : "";
}

function openProposalHistory() {
  if (!placeProposalsAvailable()) return;
  const items = sharedItems("proposal");
  const rows = (key) => items.filter(({ body }) => body[key] === coupleState.space.seat)
    .map((item) => personalRow("proposalDetail", item.body.event?.title || item.body.place.name, proposalStatuses[item.body.status], "pin", item.id))
    .join("") || '<p class="personal-empty">아직 제안이 없어요.</p>';
  E("장소 제안 내역", personalSection("받은 제안", rows("to")) +
    personalSection("보낸 제안", rows("from")), "proposalHistory");
}

function openPlaceProposal(id) {
  const item = placeProposalsAvailable() && sharedItems("proposal").find((entry) => entry.id === id);
  if (!item) return;
  E("여기 같이 갈래?", u("proposalHistory", "제안 내역 보기", "textlink") +
    '<p class="meta">' + h(proposalStatuses[item.body.status]) + '</p>' + proposalCard(item), "proposalDetail");
}

async function respondToProposal(id, status, button) {
  const item = sharedItems("proposal").find((entry) => entry.id === id);
  if (!item) return;
  const result = await writeProposal(id, { action: "respondProposal", id, revision: item.revision, status }, button);
  if (!result) return;
  N(proposalStatuses[status]);
  if (status === "accepted" || (F.open && n.dialogKey === "proposalDetail")) openPlaceProposal(id);
}

function openProposalPlace(id, plan = false) {
  const item = placeProposalsAvailable() && sharedItems("proposal").find((entry) => entry.id === id);
  if (!item) return;
  const place = proposalPlace(item);
  if (plan) {
    if (item.body.status !== "accepted") return;
    if (item.body.event?.end < seoulDay()) return N("종료된 행사예요.");
    pickPlanForPlace(place, item.body.event);
  } else {
    if (item.body.event && eventsData?.events?.some((event) => event.id === item.body.event.id && event.end >= fe()))
      return openEvent(item.body.event.id);
    if (!U(place.id)) ta(place);
    ze(place);
  }
}
