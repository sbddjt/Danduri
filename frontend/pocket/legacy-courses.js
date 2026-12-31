let aiCourseRequest = 0;
async function openNearbyCourse(id) {
  const anchor = U(id);
  if (!anchor || !Number.isFinite(anchor.lat) || !Number.isFinite(anchor.lng)) {
    N("위치를 확인한 장소에서 코스를 짜 주세요.");
    return;
  }
  const view = "nearby:" + id;
  E("주변 데이트 코스", waitingRows("주변 장소 검색 중"), view);
  const content = k(".sheet-content");
  try {
    const permissions = coupleRequest({action: "courseOptions"}).catch(() => null);
    const directory = await ke();
    if (!F.open || !content.isConnected) return;
    const options = { food: [], cafe: [], activities: [] };
    for (const place of directory) {
      const group = ["food", "cafe"].includes(place.group)
        ? place.group
        : ["exhibition", "experience", "culture", "walk", "popup"].includes(place.group)
          ? "activities"
          : "";
      if (!group || place.id === id) continue;
      const distance = Q(anchor, place);
      if (distance > 1500 || !Number.isFinite(distance)) continue;
      if (place.address === anchor.address && he(place) === he(anchor)) continue;
      options[group].push({ place, distance });
    }
    let sections = "";
    let hasOptions = false;
    for (const [group, label] of [
      ["food", "식당"],
      ["cafe", "카페"],
    ]) {
      const nearest = options[group].sort((a, b) => a.distance - b.distance).slice(0, 3);
      hasOptions ||= nearest.length > 0;
      sections +=
        '<section class="section"><label class="field">' +
        label +
        '<select id="nearby-' +
        group +
        '"><option value="">이 코스에서 건너뛰기</option>' +
        nearest
          .map(({ place, distance }, index) => {
            ta(place);
            return (
              '<option value="' +
              O(place.id) +
              '"' +
              (index === 0 ? " selected" : "") +
              ">" +
              h(he(place) + " · " + Vt(distance)) +
              "</option>"
            );
          })
          .join("") +
        '</select></label><p class="meta" id="nearby-' +
        group +
        '-address"></p>' +
        (nearest.length ? "" : '<p class="meta">이 범위에서 찾은 ' + label + "이 없어요.</p>") +
        "</section>";
    }
    const aiCandidates = Object.values(options).flatMap((group) =>
      group
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 6)
        .map(({ place }) => {
          ta(place);
          return place;
        }),
    );
    content.innerHTML =
      "<p><strong>" +
      h(he(anchor)) +
      '</strong></p><p class="meta">' +
      h(anchor.address || "직접 선택한 위치") +
      '</p><p class="helperbox">선택한 장소에서 직선 1.5km 이내예요. 실제 이동 경로와 영업 여부는 방문 전에 확인해 주세요.</p>' +
      (hasOptions
        ? '<section class="nearby-direct-options" aria-label="직접 고르기">' +
          sections +
          Me + u("previewNearby", "코스 미리보기", "secondary wide", "route", id) +
          "</section>" +
          '<p class="meta">' +
          T("https://www.openstreetmap.org/copyright", "© OpenStreetMap contributors") +
          "</p>"
        : '<p class="helperbox">가까운 식당이나 카페가 없어요. 다른 동네에서 찾아보세요.</p>' + u("search", "서울 장소 검색", "secondary wide", "search"));
    const remembered = n.nearbyDrafts?.[id] || {};
    let form;
    for (const group of ['food','cafe']) {
      const select = content.querySelector('#nearby-' + group);
      if (select && remembered[group] !== undefined && [...select.options].some(o => o.value === remembered[group])) select.value = remembered[group];
    }
    const remember = () => {
      n.nearbyDrafts ||= {};
      n.nearbyDrafts[id] = {fields: form ? Object.fromEntries(new FormData(form)) : remembered.fields,
        food: content.querySelector('#nearby-food')?.value || '', cafe: content.querySelector('#nearby-cafe')?.value || ''};
    };
    content.addEventListener('input',remember);
    content.addEventListener('change',remember);
    for (const group of ["food", "cafe"]) {
      const select = content.querySelector("#nearby-" + group);
      if (!select) continue;
      const address = content.querySelector("#nearby-" + group + "-address");
      const showAddress = () => {
        address.textContent = select.value ? U(select.value)?.address || "" : "";
      };
      select.addEventListener("change", showAddress);
      showAddress();
    }
    // A late recommendation response must not reset the user's manual choices.
    const capability = await permissions;
    if (!F.open || !content.isConnected) return;
    const recommendation =
      (capability?.allowed && typeof analysisBridge()?.recommendCourse === "function" &&
      (/^osm-[nwr]\d+$/.test(id) || isPublicPlace(id))
        ? '<form id="ai-course"><div class="date-grid"><label class="field">날짜<input name="day" type="date" required value="' +
          O(fe()) +
          '"></label>' +
          '<label class="field">출발<input name="start" type="time" required value="14:00"></label>' +
          '<label class="field">시간(분)<input name="minutes" type="number" required min="45" max="720" value="180"></label>' +
          '<label class="field">2인 예산(원)<input name="budget" type="number" required min="0" max="10000000" value="50000"></label></div>' +
          '<button type="submit" class="primary wide">코스 추천받기</button><p role="status"></p></form>'
        : "") +
      (capability?.allowed === false ? '<p class="meta">이 계정에서는 자동 추천을 사용할 수 없어요. 장소를 직접 고를 수 있어요.</p>' :
        !capability?.allowed ? '<p class="meta">지금은 자동 추천을 쓸 수 없어요. 직접 골라 주세요.</p>' : '');
    content.insertAdjacentHTML("beforeend", recommendation);
    form = content.querySelector("#ai-course");
    const draft = storedDateDraft()?.body;
    const fromDate = draft?.stops.length === 1 && draft.stops[0].id === id;
    if (form && remembered.fields) for (const [key,value] of Object.entries(remembered.fields))
      if (form.elements[key]) form.elements[key].value = value;
    if (form && fromDate) {
      if (draft.date) form.elements.day.value = draft.date;
      if (draft.start) form.elements.start.value = draft.start;
    }
    if (form) wireCourseAI(form, anchor, aiCandidates);
  } catch {
    if (F.open && content.isConnected) {
      content.innerHTML =
        '<p class="helperbox">서울 장소 목록을 불러오지 못했어요.</p>' +
        u("nearbyCourse", "다시 시도", "secondary wide", "", id);
    }
  }
}
function showAIPlan(anchor, places, fields, result) {
  const choices = result.ids
    .slice(1)
    .map(
      (id) =>
        '<article class="ai-stop-card"><label class="field">방문 장소<select class="ai-stop"><option value="">제외</option>' +
        eventOptions(
          places.map((place) => [place.id, he(place)]),
          id,
        ) +
        '</select></label><small class="ai-stop-reason meta"></small></article>',
    )
    .join("");
  E(
    "코스 미리보기",
    "<p><strong>" +
      h(he(anchor)) +
      '</strong>에서 출발</p><section class="course-reason"><div>'+S("danduriAI",26)+
      "<strong>이렇게 묶어봤어.</strong></div><p>"+h(result.reason)+
      '</p><div class="course-reason-chips"><span>'+h(fields.minutes)+"분 요청</span><span>"+
      h(Number(fields.budget).toLocaleString("ko-KR"))+"원 예산 요청</span></div>"+
      '<p class="meta">예산은 요청 조건이며 실제 가격은 확인이 필요해요.</p></section>' +
      choices +
      '<p class="meta" id="course-estimate" role="status"></p><p class="meta">거리와 시간은 직선거리 기준이에요. 영업시간과 요금은 방문 전에 확인해 주세요.</p>' +
      '<button type="button" id="ai-save" class="primary wide">' + (storedDateDraft() ? "작성 중인 일정에 장소 추가" : "공동 일정에 추가") + '</button>',
    "aiPreview",
  );
  const selectedStops = () => [
    anchor,
    ...[...F.querySelectorAll(".ai-stop")].map((field) => U(field.value)).filter(Boolean),
  ];
  const refreshEstimate = () => {
    const stops = selectedStops();
    const metres = stops.slice(1).reduce((sum, place, index) => sum + Q(stops[index], place), 0);
    const minutes = Math.ceil(metres / 65) + 30 * stops.length;
    k("#course-estimate").textContent =
      fields.day + " · " + fields.start + " 출발 · 직선 " + Vt(metres) + " · 체류 포함 추정 " + minutes + "분";
    let previous=anchor;
    F.querySelectorAll(".ai-stop").forEach(field=>{
      const place=U(field.value),hint=field.closest(".ai-stop-card").querySelector(".ai-stop-reason");
      const distance=place?Q(previous,place):null;
      hint.textContent=place?(Number.isFinite(distance)?"앞 장소에서 직선 "+Vt(distance):"이동 거리 확인 필요"):"";
      if(place)previous=place;
    });
    k("#ai-save").disabled =
      stops.length < 2 || new Set(stops.map((place) => place.id)).size !== stops.length;
  };
  F.querySelectorAll(".ai-stop").forEach((field) => field.addEventListener("change", refreshEstimate));
  refreshEstimate();
  k("#ai-save").onclick = async () => {
    if (!coupleState) await refreshCouple();
    if (!coupleState?.signed) {
      openCoupleLogin();
      return;
    }
    if (coupleState.space?.people?.length !== 2) {
      openCouplePartner();
      return;
    }
    const selected = selectedStops();
    if (selected.length < 2 || new Set(selected.map((place) => place.id)).size !== selected.length) {
      N("서로 다른 방문 장소를 골라 주세요.");
      return;
    }
    if (storedDateDraft()) return appendToDate(selected, 30);
    editCouplePlan(null, {
      title: (he(anchor) + "에서 시작하는 데이트").slice(0, 72),
      date: fields.day,
      start: fields.start,
      stops: selected.map((place) => ({ ...dateStopPayload(place), minutes: 30, cost: -1 })),
    });
  };
}
function previewNearbyCourse(id) {
  const stops = [id, k("#nearby-food").value, k("#nearby-cafe").value].filter(Boolean).map(U);
  if (stops.length < 2 || stops.some((place) => !place)) {
    z("함께 갈 식당이나 카페를 한 곳 이상 골라 주세요.");
    return;
  }
  n.pick = {
    title: (he(stops[0]) + "에서 시작하는 데이트").slice(0, 72),
    area: stops[0].area,
    stops: stops.map((place) => place.id),
  };
  E(
    "데이트 코스 미리보기",
    Qe(stops) +
      '<p class="meta">장소 간 직선거리 합 ' +
      h(Vt(Ke(stops))) +
      "</p>" +
      '<div class="actions grow">' +
      u("nearbyCourse", "다시 고르기", "secondary", "", id) +
      u("keepCourse", "우리 코스에 담기", "primary", "route") +
      "</div>",
    "nearbyPreview",
  );
}

function bt(e = "", t = {}) {
  var c;
  let a = U(e);
  a && a.area !== n.area && Ee(a.area);
  let s = t.area || n.area,
    o = t.anchor || (a == null ? void 0 : a.id) || "",
    i = t.text || "",
    r = t.count || 3;
  t.keepSkip || (n.skip = []);
  let l = Le([...(a ? [a] : []), ...Xt(s, o)]).filter((p) => p.area === s || p.id === o);
  E(
    "\uB9DE\uCDA4 \uCF54\uC2A4 \uC9DC\uAE30",
    '<div class="date-grid"><label class="field">\uB3D9\uB124<select id="rec-area">' +
      Object.entries(G)
        .map(
          ([p, d]) =>
            '<option value="' + p + '" ' + (p === s ? "selected" : "") + ">" + h(d.name) + "</option>",
        )
        .join("") +
      '</select></label><label class="field">\uC7A5\uC18C \uC218<select id="rec-count">' +
      [2, 3, 4]
        .map((p) => '<option value="' + p + '" ' + (p === r ? "selected" : "") + ">" + p + "\uACF3</option>")
        .join("") +
      '</select></label></div><label class="field">\uCD9C\uBC1C\uD560 \uC7A5\uC18C<select id="rec-anchor"><option value="">\uC800\uC7A5\uD55C \uACF3 \uC6B0\uC120 \uCD94\uCC9C</option>' +
      l
        .map(
          (p) =>
            '<option value="' +
            O(p.id) +
            '" ' +
            (p.id === o ? "selected" : "") +
            ">" +
            h(p.name) +
            "</option>",
        )
        .join("") +
      '</select></label><label class="field">\uC624\uB298\uC740 \uBB50 \uD558\uACE0 \uC2F6\uC5B4\uC694?<input id="rec-text" value="' +
      O(i) +
      '" maxlength="120" placeholder="\uC608) \uC18C\uD488\uC0F5 \uB4E4\uB800\uB2E4\uAC00 \uCEE4\uD53C \uB9C8\uC2DC\uACE0 \uC2F6\uC5B4"></label><div class="inline-tabs">' +
      [
        "\uC18C\uD488\uC0F5\uACFC \uCE74\uD398",
        "\uBE44 \uC624\uB294 \uB0A0 \uC2E4\uB0B4",
        "\uD31D\uC5C5 \uAD6C\uACBD",
      ]
        .map((p) => u("pref", p, "chip", "", p))
        .join("") +
      '</div><details><summary>\uB0A0\uC9DC \xB7 \uC2DC\uAC04 \xB7 \uC608\uC0B0 \uC120\uD0DD</summary><label class="field gap">\uBC29\uBB38\uD560 \uB0A0<input id="rec-day" type="date" value="' +
      O(t.day || fe()) +
      '"></label><div class="date-grid"><label class="field">\uC804\uCCB4 \uC2DC\uAC04 \uC0C1\uD55C(\uBD84)<input id="rec-min" type="number" min="1" placeholder="\uC608) 120" value="' +
      O(t.min || "") +
      '"></label><label class="field">2\uC778 \uC608\uC0B0 \uC0C1\uD55C(\uC6D0)<input id="rec-won" type="number" min="0" placeholder="\uC608) 50000" value="' +
      O((c = t.won) != null ? c : "") +
      '"></label></div></details>' +
      Me +
      u("generate", "\uCF54\uC2A4 \uCD94\uCC9C\uBC1B\uAE30", "primary wide", "sparkle"),
    "rec",
  );
}
function courseReasonSummary(area,places,result) {
  const reasons=String(result.reason||"").split(" · ").filter(Boolean).slice(0,5);
  return '<section class="course-reason"><div>'+S("danduriAI",26)+'<strong>'+
    h(_(area))+"에서 "+places.length+"곳을 골라봤어."+'</strong></div>'+
    (reasons.length?'<div class="course-reason-chips" aria-label="추천 기준">'+reasons.map(reason=>'<span>'+h(reason)+'</span>').join("")+'</div>':"")+
    '<p class="meta">실제 위치와 선택 조건을 기준으로 묶었어요. 영업시간과 가격은 확인이 필요해요.</p></section>';
}
// Only exact bundled public rows may supply factual recommendation details.
function courseCardPublicPlace(place) {
  if (!place || place.custom || place.source==="manual" || place.source==="KAKAO" || !/^osm-[nwr]\d{1,16}$/.test(place.id||"")) return null;
  const known=ga(place.id);
  return known && known.id===place.id && known.name===place.name && known.group===place.group &&
    known.lat===place.lat && known.lng===place.lng ? known : null;
}
function courseRecommendationCards(places,options={}) {
  const knownRows=places.map(courseCardPublicPlace);
  return '<ol class="course-recommendation-list">'+places.map((place,index)=>{
    const known=knownRows[index], type=known?.categoryLabel||(place.group==="food"?"음식점":le[place.group])||"장소";
    const area=known?.neighborhood||known?.district||"";
    const address=known?.address||"";
    const distance=index?Q(places[index-1],place):null;
    const reasons=[];
    if(known && options.groups?.includes(known.group)) reasons.push("요청 업종: "+(known.group==="food"?"음식점":le[known.group]||type));
    if(!index) reasons.push(known&&options.area&&Dt(known,options.area)?"요청 지역에서 첫 방문":"첫 번째 장소");
    else if(Number.isFinite(distance)&&distance>=0){
      const previous=knownRows[index-1];
      reasons.push(distance<5?(address&&previous?.address===address?"공개 주소 동일 · 직선 5m 미만":"앞 장소에서 직선 5m 미만"):
        "앞 장소에서 직선 "+Vt(distance));
    }else reasons.push("이동 거리 확인 필요");
    const date=options.date;
    const estimate=known&&typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date)?Et(known,date):null;
    // Zero in Et is a planning assumption for some categories (e.g. shops),
    // not proof of free entry. Only positive assumptions are shown as prices.
    const estimateLabel=estimate?["체류 약 "+estimate.minutes+"분",
      estimate.cost>0?"두 사람 약 "+estimate.cost.toLocaleString("ko-KR")+"원":"비용 확인 필요"].join(" · ")+" (계획용)":"";
    return '<li><span class="course-stop-index">'+(index+1)+'</span>'+placeThumbnail(place)+
      '<div class="course-stop-copy"><strong>'+h(he(place))+'</strong><small>'+h([type,area].filter(Boolean).join(" · "))+'</small>'+
      (address?'<small class="course-stop-address">'+h(address)+'</small>':known?'<small>상세 주소 정보 없음</small>':"")+
      '<small class="course-stop-reason">'+h(reasons.join(" · "))+'</small>'+
      (estimateLabel?'<small class="course-stop-estimate">'+h(estimateLabel)+'</small>':"")+'</div></li>';
  }).join("")+'</ol><p class="meta course-review-note">별점·방문 후기 데이터는 없어요. '+(knownRows.every(Boolean)?"공개 지도 정보":"위치 정보")+'와 업종, 요청 조건으로 골랐어요.</p>';
}
async function Qa() {
  var r, l, c, p;
  let e = k("#rec-text").value.trim(),
    t = rt(e) || Object.keys(B).find((d) => e.includes(B[d].name)) || k("#rec-area").value;
  if (B[t] && !$().length) {
    try {
      await ke();
    } catch (d) {
      z(
        "\uC11C\uC6B8 \uC7A5\uC18C\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC5F0\uACB0\uC744 \uD655\uC778\uD558\uACE0 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.",
      );
      return;
    }
    if (!F.open || n.dialogKey !== "rec") return;
  }
  let a = k("#rec-anchor").value,
    s = Number(k("#rec-count").value),
    o = Sa(Xt(t, a), t, a, f.saved, e, s, {
      date: ((r = k("#rec-day")) == null ? void 0 : r.value) || fe(),
      time: (l = k("#rec-min")) != null && l.value ? Number(k("#rec-min").value) : null,
      cost: (c = k("#rec-won")) != null && c.value ? Number(k("#rec-won").value) : null,
      skip: n.skip || [],
      visited: f.diaries.slice(0, 3).flatMap((d) => d.stops || []),
    });
  if (!o.list.length) {
    z(
      o.reason ||
        "\uC774 \uC870\uAC74\uC73C\uB85C \uBB36\uC744 \uC218 \uC788\uB294 \uC7A5\uC18C\uAC00 \uC5C6\uC5B4\uC694.",
    );
    return;
  }
  let i = o.list;
  (i.forEach(ta),
    (n.pick = {
      area: t,
      stops: i.map((d) => d.id),
      title: _(t) + "\uC5D0\uC11C \uB458\uC774",
      reason: o.reason,
      opts: {
        area: t,
        anchor: a,
        text: e,
        count: s,
        day: k("#rec-day").value,
        min: k("#rec-min").value,
        won: k("#rec-won").value,
      },
    }),
    E(
      "\uCD94\uCC9C \uCF54\uC2A4",
      courseReasonSummary(t,i,o) +
        courseRecommendationCards(i,{date:k("#rec-day").value,area:t}) +
        '<div class="meta">\uC7A5\uC18C \uAC04 \uC9C1\uC120\uAC70\uB9AC \uD569 ' +
        Vt(Ke(i)) +
        ' \xB7 \uC774\uB3D9\uBD84\uC740 \uC9C1\uC120\uAC70\uB9AC \xD7 1.25, \uBD84\uB2F9 65m \uAC00\uC815\uC774\uC5D0\uC694. \uC2E4\uC81C \uAE38\uC740 \uAE38\uCC3E\uAE30\uC5D0\uC11C \uD655\uC778\uD574\uC694.</div><p class="helperbox">\uC608\uC0C1 \uCD1D ' +
        o.minutes +
        "\uBD84 (\uCCB4\uB958 " +
        o.stayMinutes +
        "\uBD84 \xB7 \uC774\uB3D9 \uCD94\uC815 " +
        o.walkMinutes +
        "\uBD84) \xB7 2\uC778 \uACC4\uD68D \uC608\uC0B0 " +
        (o.cost == null ? "\uBBF8\uC815" : o.cost.toLocaleString("ko-KR") + "\uC6D0") +
        "<br>\uD3B8\uC9D1\uC2E4 \uACC4\uD68D\uAC12\uC774\uBA70 \uAD50\uD1B5\xB7\uC1FC\uD551\uBE44\uB294 \uBCC4\uB3C4\uC608\uC694. \uC601\uC5C5\uACFC \uC608\uC57D\uC740 \uC7A5\uC18C\uBCC4 \uC548\uB0B4\uC5D0\uC11C \uD655\uC778\uD574 \uC8FC\uC138\uC694.</p>" +
        u("alternate", "마지막 장소 바꿔보기", "secondary wide", "route") +
        ((p = o.unmatched) != null && p.length
          ? '<p class="muted">\uC774 \uB3D9\uC120\uC5D0 \uB2F4\uC9C0 \uBABB\uD55C \uCDE8\uD5A5 \xB7 ' +
            h(o.unmatched.join(", ")) +
            "</p>"
          : "") +
        (i.length < s
          ? '<p class="muted">\uAC00\uAE4C\uC6B4 \uBC94\uC704\uC5D0\uC11C \uCC3E\uC740 ' +
            i.length +
            "\uACF3\uC744 \uB2F4\uC558\uC5B4\uC694.</p>"
          : "") +
        '<div class="actions grow">' +
        u("adjust", "\uC870\uAC74 \uBC14\uAFB8\uAE30", "secondary") +
        u("keepCourse", pairReady()?"코스만 저장":"우리 코스에 담기", pairReady()?"secondary":"primary", "route") +
        "</div>"+(pairReady()?'<button type="button" id="rec-draft-add" class="primary wide">데이트에 담기</button>':""),
      "recResult",
    ));
  const add=k("#rec-draft-add"),scope=pairReady()?dateDraftKey():null;
  if(add)add.onclick=()=>{
    if(!F.open||n.dialogKey!=="recResult"||!pairReady()||dateDraftKey()!==scope)return;
    appendToDate(i,45,true);
  };
}
function ft(e) {
  var s;
  if (!((s = e == null ? void 0 : e.stops) != null && s.length)) return null;
  e.stops.map(U).filter(Boolean).forEach(vt);
  let t = f.plans.find((o) => o.title === e.title && o.stops.join("|") === e.stops.join("|"));
  if (t) return e.publicNote && !t.publicNote && ((t.publicNote = e.publicNote), !Oe()) ? null : t;
  let a = {
    id: De(),
    area: e.area,
    title: e.title,
    stops: [...e.stops],
    created: fe(),
    publicNote: e.publicNote || "",
  };
  return (f.plans.unshift(a), Oe() ? (X("plan_created"), a) : null);
}
function Pe(e) {
  let t = e.stops.map(U).filter(Boolean);
  E(
    e.title,
    '<div class="kicker">' +
      h(_(e.area)) +
      " \xB7 " +
      t.length +
      "\uACF3</div>" +
      (e.publicNote
        ? '<p class="helperbox">\uACF5\uC720\uBC1B\uC740 \uBC29\uBB38 \uBA54\uBAA8 \xB7 ' +
          h(e.publicNote) +
          "</p>"
        : "") +
      Qe(t) +
      '<div class="meta">\uC7A5\uC18C \uAC04 \uC9C1\uC120\uAC70\uB9AC \uD569 ' +
      Vt(Ke(t)) +
      '</div><div class="actions grow">' +
      u("routeMap", "\uC9C0\uB3C4\uC5D0\uC11C \uBCF4\uAE30", "secondary", "map", e.id) +
      u("sharePlan", "\uCF54\uC2A4 \uB9C1\uD06C \uACF5\uC720", "secondary", "share", e.id) +
      "</div>" +
      u("write", "\uB2E4\uB140\uC628 \uB0A0 \uC77C\uAE30 \uC4F0\uAE30", "primary wide", "pen", e.id) +
      u(
        "couplePlan",
        "\uC5F0\uC778\uACFC \uD568\uAED8 \uC77C\uC815 \uD3B8\uC9D1",
        "secondary wide",
        "heart",
        e.id,
      ) +
      '<div class="rowactions">' +
      u("editPlan", "\uC774\uB984 \xB7 \uC21C\uC11C \uC218\uC815", "textlink", "pen", e.id) +
      u("dropPlan", "\uCF54\uC2A4 \uC0AD\uC81C", "textlink", "trash", e.id) +
      "</div>",
    "plan:" + e.id,
  );
}
function Xa(e, t) {
  let a = t || Y(f.plans, e);
  ((n.editPlan = { ...a, stops: [...a.stops] }),
    E(
      "\uCF54\uC2A4 \uD3B8\uC9D1",
      '<label class="field">\uCF54\uC2A4 \uC774\uB984<input id="plan-title" maxlength="72" value="' +
        O(a.title) +
        '"></label><div class="choice-list">' +
        a.stops
          .map((s, o) => {
            let i = U(s);
            return (
              '<div class="choice"><strong>' +
              h(i == null ? void 0 : i.name) +
              "</strong>" +
              (o ? kt("moveUp", "\uC55E\uC73C\uB85C", "up", s) : "") +
              (a.stops.length > 1 ? kt("popStop", "\uCF54\uC2A4\uC5D0\uC11C \uBE7C\uAE30", "x", s) : "") +
              "</div>"
            );
          })
          .join("") +
        "</div>" +
        Me +
        u("applyPlan", "\uC218\uC815 \uC800\uC7A5", "primary"),
      "editPlan",
    ));
}
var oo = (e, t) =>
  se +
  "/together/index.html#course=" +
  encodeURIComponent(
    JSON.stringify({
      title: e.title,
      stops: e.stops.map(U).filter(Boolean).map(Nt),
      ...(t !== void 0 ? { origin: "visit", note: t } : {}),
    }),
  );
function qt(e, t) {
  let a = oo(e, t);
  ((n.cardData = { title: e.title, stops: e.stops.map(U).filter(Boolean) }),
    X("link_created"),
    E(
      "\uCF54\uC2A4 \uB9C1\uD06C \uACF5\uC720",
      '<p class="helperbox">\uB9C1\uD06C\uB97C \uBC1B\uC740 \uC0AC\uB78C\uC740 \uB85C\uADF8\uC778 \uC5C6\uC774 \uCF54\uC2A4\uB97C \uBCF4\uACE0 \uB2F4\uC744 \uC218 \uC788\uC5B4\uC694. \uC0AC\uC9C4\uACFC \uAC1C\uC778 \uC77C\uAE30\uB294 \uAE30\uAE30\uC5D0 \uB0A8\uC544\uC694.</p><label class="field">\uACF5\uC720 \uB9C1\uD06C<input id="share-url" readonly value="' +
        O(a) +
        '"></label><div class="actions grow">' +
        u("copyShare", "\uB9C1\uD06C \uBCF5\uC0AC", "secondary", "link") +
        u("systemShare", "\uACF5\uC720\uD558\uAE30", "primary", "share") +
        "</div>" +
        u("imageCard", "\uC2A4\uD1A0\uB9AC\uC6A9 \uC774\uBBF8\uC9C0 \uCE74\uB4DC", "secondary wide", "image"),
      "share",
    ));
}
async function ro() {
  var a, s, o;
  let { title: e, stops: t } = n.cardData || {};
  if (t != null && t.length)
    try {
      let i = await Ha(e, t),
        r = URL.createObjectURL(i);
      if (
        (We.push(r),
        (n.cardBlob = i),
        E(
          "\uCF54\uC2A4 \uC774\uBBF8\uC9C0 \uCE74\uB4DC",
          '<img class="record-image" style="object-fit:contain;max-height:48vh" alt="\uC120\uD0DD\uD55C \uC7A5\uC18C\uB85C \uB9CC\uB4E0 \uB2E8\uB458\uC774 \uCF54\uC2A4 \uCE74\uB4DC" src="' +
            O(r) +
            '"><p class="meta">\uC6D0\uBCF8 \uB9C1\uD06C\uB294 \uB530\uB85C \uBCF5\uC0AC\uD574 \uD568\uAED8 \uBCF4\uB0B4\uC138\uC694. \uC0AC\uC9C4 \uC6D0\uBCF8\uACFC \uB77C\uC774\uC120\uC2A4\uB294 \uC571\uC758 \uCD9C\uCC98 \uBA54\uB274\uC5D0\uC11C \uD655\uC778\uD560 \uC218 \uC788\uC5B4\uC694.</p><a class="primary" download="Danduri-course.png" href="' +
            O(r) +
            '">\uC774\uBBF8\uC9C0 \uC800\uC7A5</a>',
        ),
        window.DanduriNative ||
          ((s = (a = window.webkit) == null ? void 0 : a.messageHandlers) != null && s.danduri))
      ) {
        let l = k('a[download="Danduri-course.png"]');
        l &&
          (l.outerHTML = u(
            "nativeCard",
            "\uC774\uBBF8\uC9C0 \uC800\uC7A5 \xB7 \uB0B4\uBCF4\uB0B4\uAE30",
            "primary",
            "image",
          ));
      }
      (o = navigator.canShare) != null &&
        o.call(navigator, { files: [new File([i], "Danduri-course.png", { type: "image/png" })] }) &&
        k(".sheet-content").insertAdjacentHTML(
          "beforeend",
          u("sendCard", "\uC774\uBBF8\uC9C0 \uACF5\uC720", "secondary", "share"),
        );
    } catch (i) {
      N("\uC774\uBBF8\uC9C0 \uCE74\uB4DC\uB97C \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC5B4\uC694.");
    }
}
function et(e) {
  if (e.includes("osm-") && !$().length) {
    ke()
      .then(() => et(e))
      .catch(() =>
        N(
          "\uACF5\uC720 \uC7A5\uC18C\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC5F0\uACB0\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
        ),
      );
    return;
  }
  let t = it(e, [...pe, ...$()]);
  if (!t) {
    E(
      "\uCF54\uC2A4\uB97C \uC5F4 \uC218 \uC5C6\uC5B4\uC694",
      "<p>\uB9C1\uD06C \uC804\uCCB4\uB97C \uB2E4\uC2DC \uBCF5\uC0AC\uD574 \uC8FC\uC138\uC694.</p>" +
        u("close", "\uB2EB\uAE30", "primary"),
      "invalid",
    );
    return;
  }
  ((n.shared = t),
    X("link_opened"),
    E(
      t.title,
      '<span class="kicker">' +
        (t.origin === "visit"
          ? "\uB2E4\uB140\uC628 \uC0AC\uB78C\uC774 \uB098\uB208 \uCF54\uC2A4"
          : "\uACF5\uC720\uBC1B\uC740 \uCF54\uC2A4") +
        " \xB7 " +
        t.stops.length +
        "\uACF3</span>" +
        (t.publicNote
          ? '<p class="helperbox">\uBC29\uBB38 \uBA54\uBAA8 \xB7 ' + h(t.publicNote) + "</p>"
          : "") +
        Qe(t.stops) +
        u("copyShared", "\uB0B4 \uCF54\uC2A4\uC5D0 \uB2F4\uAE30", "primary", "route"),
      "shared",
    ));
}
function yt(e, t = null) {
  var d, y;
  if (!e) return;
  let a = t || (e.stops || []).map(U).filter(Boolean);
  if (!a.length) return;
  let s = G[e.area] ? e.area : G[a[0].area] ? a[0].area : "seongsu",
    o = !!B[s],
    i = o ? "seoul" : s;
  if (!((d = window.DanduriMaps) != null && d[i])) {
    let b = ++zt;
    (E(
      "\uB370\uC774\uD2B8 \uC9C0\uB3C4",
      waitingRows("데이트 지도 준비 중"),
      "loadingMap",
    ),
      ls(o)
        .then(() => {
          b === zt && F.open && n.dialogKey === "loadingMap" && yt(e, t);
        })
        .catch(() => {
          if (b === zt && F.open && n.dialogKey === "loadingMap") {
            k(".sheet-content").innerHTML = '<p role="status">지도를 열 수 없어요.</p><button type="button" class="secondary wide">다시 시도</button>';
            k(".sheet-content button").onclick = () => yt(e, t);
          }
        }));
    return;
  }
  let r = G[s],
    l = 314,
    c = a.reduce(
      (b, m) => [Math.min(b[0], m.lng), Math.min(b[1], m.lat), Math.max(b[2], m.lng), Math.max(b[3], m.lat)],
      [1 / 0, 1 / 0, -1 / 0, -1 / 0],
    ),
    p = {
      lng: (c[0] + c[2]) / 2,
      lat: (c[1] + c[3]) / 2,
      scale: Math.max(1.6, ((c[2] - c[0]) * 88200) / (l - 68), ((c[3] - c[1]) * 111200) / 180),
    };
  (E(
    e.title,
    '<p class="meta">\uBC88\uD638\uB294 \uBC29\uBB38 \uC21C\uC11C\uC608\uC694. \uC810\uC120\uC740 \uC7A5\uC18C \uC0AC\uC774\uC758 \uC9C1\uC120\uC774\uC5D0\uC694.</p><div class="mapwrap" style="margin:0"><div class="mapbox" id="route-view"><canvas></canvas><div class="markers"></div><div class="map-controls">' +
      u("rplus", "+", "") +
      u("rminus", "\u2212", "") +
      '</div><div class="map-info"><a data-ext href="https://www.openstreetmap.org/copyright" class="credit">\xA9 OpenStreetMap contributors</a></div></div></div>' +
      Qe(a) +
      (t
        ? u("close", "\uC9C0\uB3C4 \uB2EB\uAE30", "secondary")
        : u("plan", "\uCF54\uC2A4\uB85C \uB3CC\uC544\uAC00\uAE30", "secondary", "back", e.id)),
    "rmap:" + e.id,
  ),
    (y = n.routeMap) == null || y.destroy(),
    (n.routeMap = new _e(k("#route-view"), {
      area: s,
      start: r.center,
      places: a,
      active: "",
      pose: p,
      route: a,
    })));
}

function wireCourseAI(form, anchor, aiCandidates, current = () => form.isConnected) {
  form.onsubmit = (event) => {
        event.preventDefault();
        if (!current()) return;
        const submit = form.querySelector("button[type=submit]"),
          status = form.querySelector("[role=status]");
        if (submit.disabled) return;
        const id = ++aiCourseRequest;
        const fields = Object.fromEntries(new FormData(form));
        const preferred = [
          ...new Set([
            ...f.saved,
            ...accountPlaces().map((place) => place.id),
            ...sharedPlaces().map((place) => place.id),
          ]),
        ]
          .map(U)
          .filter((place) => place && place.id !== anchor.id && Ke([anchor, place]) <= 1500)
          .slice(0, 18);
        submit.disabled = true;
        status.textContent = "가까운 장소를 조합하고 있어요…";
        window.danduriCourseResult = (responseId, raw) => {
          if (responseId !== id || !form.isConnected || !current()) return;
          submit.disabled = false;
          let result;
          try {
            result = JSON.parse(raw);
          } catch {
            result = {};
          }
          const ids = result.ids || [];
          const publicOptions = Array.isArray(result.places)
            ? result.places.filter((place) => place.source === "SEMAS" && isPublicPlace(place.id))
            : [];
          const choices = [
            ...new Map(
              [...aiCandidates, ...preferred, ...publicOptions].map((place) => [place.id, place]),
            ).values(),
          ];
          if (
            result.status !== "ok" ||
            ids[0] !== anchor.id ||
            ids.length < 2 ||
            ids.slice(1).some((key) => !choices.some((place) => place.id === key))
          ) {
            status.textContent = "추천할 주변 장소를 찾지 못했어요.";
            return;
          }
          publicOptions.forEach(ta);
          showAIPlan(anchor, choices, fields, result);
        };
        analysisBridge().recommendCourse(
          id,
          JSON.stringify({
            ...fields,
            minutes: Number(fields.minutes),
            budget: Number(fields.budget),
            anchor: anchor.id,
            include_public: true,
            preferred: preferred.map((place) => place.id),
            candidates: aiCandidates.map((place) => place.id),
          }),
        );
      };
}
