// Keep application error codes available to callers, but out of visible messages.
function userFacingError(message, fallback) {
  if (message === "unauthorized") return "로그인한 뒤 다시 시도해 주세요.";
  if (message === "편집 버전을 확인해 주세요.") return "최신 내용을 확인한 뒤 다시 시도해 주세요.";
  if (typeof message !== "string" || !/[가-힣]/.test(message) ||
      /JSON|HTTP|서버|요청|[{}<>]|[a-z]+_[a-z]+/i.test(message)) return fallback;
  return message;
}
function waitingRows(label) {
  return '<div class="wait-rows" role="status" aria-label="' + O(label) + '"><i></i><i></i><i></i></div>';
}
function personalPage(title, sections, headingAction = "", hideHeading = false) {
  const heading = (hideHeading ? '<h1 class="visually-hidden">' : "<h1>") + h(title) + "</h1>";
  Ue.innerHTML = '<div class="personal-page' + (hideHeading ? ' title-hidden' : '') + '">' +
    (headingAction ? '<div class="personal-page-head">' + heading + headingAction + '</div>' : heading) +
    sections + "</div>";
}
function personalSection(title, content, headingAction = "") {
  return (
    '<section class="personal-section"><div class="personal-section-head"><h2>' +
    h(title) +
    "</h2>" +
    headingAction +
    "</div>" +
    content +
    "</section>"
  );
}
function personalRow(action, title, description, icon, id = "", place = null) {
  return (
    '<button type="button" class="personal-row' + (place ? ' place-personal-row' : '') + '" data-act="' +
    O(action) +
    '" data-id="' +
    O(id) +
    '">' +
    (place ? placeThumbnail(place) : '<span class="personal-row-icon">' + S(icon,19) + '</span>') +
    '<span class="personal-row-copy"><strong>' +
    h(title) +
    "</strong>" +
    (description ? "<small>" + h(description) + "</small>" : "") +
    "</span>" +
    S("chevron", 15) +
    "</button>"
  );
}
function personalOptions(title, content) {
  return (
    '<details class="personal-options"><summary>' +
    h(title) +
    "</summary><div>" +
    content +
    "</div></details>"
  );
}
function planRow(plan, description = "") {
  return personalRow(
    "plan",
    plan.title,
    description || _(plan.area) + " · " + plan.stops.length + "곳",
    "route",
    plan.id,
  );
}
