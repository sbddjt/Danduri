function personalPage(title, sections) {
  Ue.innerHTML = '<div class="personal-page"><h1>' + h(title) + "</h1>" + sections + "</div>";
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
function personalRow(action, title, description, icon, id = "") {
  return (
    '<button type="button" class="personal-row" data-act="' +
    O(action) +
    '" data-id="' +
    O(id) +
    '">' +
    '<span class="personal-row-icon">' +
    S(icon, 19) +
    '</span><span class="personal-row-copy"><strong>' +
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
