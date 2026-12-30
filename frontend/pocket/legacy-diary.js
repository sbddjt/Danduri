function es(e = "", t = null) {
  var s;
  let a = t || {
    id: De(),
    date: fe(),
    plan: e,
    mood: "",
    title: "",
    note: "",
    photo: null,
    stops: ((s = Y(f.plans, e)) == null ? void 0 : s.stops) || [],
  };
  ((n.draft = { ...a, stops: [...a.stops] }),
    (n.upload = null),
    (n.clearPhoto = !1),
    E(
      t ? "\uC77C\uAE30 \uC218\uC815" : "\uB2E4\uB140\uC628 \uB0A0\uC758 \uC77C\uAE30",
      '<div class="kicker">' +
        S("lock", 13) +
        ' \uB098\uB9CC \uBCF4\uB294 \uC77C\uAE30</div><div class="date-grid"><label class="field">\uB2E4\uB140\uC628 \uB0A0<input type="date" id="d-date" value="' +
        O(a.date) +
        '" max="' +
        fe() +
        '"></label><label class="field">\uC624\uB298 \uAE30\uBD84<select id="d-mood"><option value="">\uC120\uD0DD \uC548 \uD568</option>' +
        [
          "\uC124\uB818",
          "\uD3B8\uC548\uD568",
          "\uC990\uAC70\uC6C0",
          "\uC544\uC26C\uC6C0",
          "\uBFCC\uB4EF\uD568",
        ]
          .map((o) => "<option " + (o === a.mood ? "selected" : "") + ">" + h(o) + "</option>")
          .join("") +
        '</select></label></div><label class="field">\uB2E4\uB140\uC628 \uCF54\uC2A4<select id="d-plan"><option value="">\uCF54\uC2A4 \uC5C6\uC774 \uAE30\uB85D</option>' +
        f.plans
          .map(
            (o) =>
              '<option value="' +
              O(o.id) +
              '" ' +
              (o.id === a.plan ? "selected" : "") +
              ">" +
              h(o.title) +
              "</option>",
          )
          .join("") +
        '</select></label><div id="d-stops"></div><label class="field">\uC81C\uBAA9<input maxlength="72" id="d-title" value="' +
        O(a.title) +
        '" placeholder="\uC608) \uC131\uC218\uC5D0\uC11C \uBCF4\uB0B8 \uD1A0\uC694\uC77C"></label><label class="field">\uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uC21C\uAC04<textarea id="d-note" rows="3" maxlength="1800" placeholder="\uC624\uB298 \uB458\uC774 \uAC00\uC7A5 \uC624\uB798 \uBA38\uBB38 \uACF3\uC740 \uC5B4\uB514\uC600\uC5B4\uC694?">' +
        h(a.note) +
        "</textarea></label>" +
        u(
          "diaryDraft",
          "\uC120\uD0DD\uD55C \uC7A5\uC18C\uB85C \uCD08\uC548 \uB9CC\uB4E4\uAE30",
          "smallbtn",
          "sparkle",
        ) +
        '<label class="field">\uC0AC\uC9C4 \uD55C \uC7A5 <span class="photo-in">' +
        S("camera", 19) +
        '<input id="d-photo" type="file" accept="image/*"></span></label><div id="d-preview"></div>' +
        Me +
        u("saveDiary", "\uBE44\uACF5\uAC1C\uB85C \uC800\uC7A5", "primary wide", "book"),
      "writing",
    ),
    ms(a.plan, a.stops),
    a.photo &&
      ((k("#d-preview").innerHTML =
        '<img class="record-image photo-load" data-key="' +
        O(a.photo) +
        '" alt="\uCCA8\uBD80\uD55C \uC0AC\uC9C4">' +
        u("removePhoto", "\uC0AC\uC9C4 \uBE7C\uAE30", "textlink", "x")),
      oa(k("#d-preview"))));
}
function ms(e, t) {
  let a = Y(f.plans, e),
    s = (a == null ? void 0 : a.stops) || n.draft.stops;
  k("#d-stops").innerHTML = s.length
    ? '<p class="kicker">\uC2E4\uC81C\uB85C \uB4E4\uB978 \uC7A5\uC18C</p><div class="inline-tabs">' +
      s
        .map((o) => {
          var i;
          return (
            '<label class="chip"><input type="checkbox" name="visited" value="' +
            O(o) +
            '" ' +
            (t.includes(o) ? "checked" : "") +
            ">" +
            h(((i = U(o)) == null ? void 0 : i.name) || "\uC7A5\uC18C") +
            "</label>"
          );
        })
        .join("") +
      "</div>"
    : "";
}
function gs() {
  return [...we.querySelectorAll('[name="visited"]:checked')].map((e) => e.value);
}
function io() {
  let e = gs().map(U).filter(Boolean),
    t = k("#d-mood").value,
    a = k("#d-date").value;
  if (!e.length && !t) {
    z(
      "\uBC29\uBB38\uD55C \uC7A5\uC18C\uB098 \uAE30\uBD84\uC744 \uBA3C\uC800 \uACE8\uB77C \uC8FC\uC138\uC694.",
    );
    return;
  }
  let s = [
    e.length
      ? "\uC624\uB298\uC740 " +
        e.map((i) => i.name).join(" \u2192 ") +
        " \uC21C\uC11C\uB85C \uB2E4\uB140\uC654\uB2E4."
      : "",
    t ? "\uC624\uB298 \uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uAE30\uBD84\uC740 " + t + "." : "",
  ]
    .filter(Boolean)
    .join(" ");
  k("#d-title").value ||
    (k("#d-title").value = e.length
      ? _(e[0].area) + "\uC5D0\uC11C \uBCF4\uB0B8 \uD558\uB8E8"
      : a + "\uC758 \uC6B0\uB9AC");
  let o = k("#d-note");
  (o.value.includes(s) ||
    (o.value =
      (o.value.trim()
        ? o.value.trim() +
          `
`
        : "") + s),
    (o.value = o.value.slice(0, 1800)),
    z(
      "\uCD08\uC548\uC744 \uB123\uC5C8\uC5B4\uC694. \uB0B4 \uB9D0\uD22C\uB85C \uACE0\uCE5C \uB4A4 \uC800\uC7A5\uD574\uC694.",
    ));
}
async function no() {
  let e = n.draft;
  if (!e) return;
  let t = k("#d-title").value.trim(),
    a = k("#d-note").value.trim(),
    s = k("#d-date").value;
  if (!s || s > fe()) {
    z("\uC624\uB298\uC774\uB098 \uC9C0\uB09C \uB0A0\uC9DC\uB97C \uACE8\uB77C \uC8FC\uC138\uC694.");
    return;
  }
  if (!t && !a && !n.upload && !e.photo) {
    z(
      "\uAE30\uC5B5\uD558\uACE0 \uC2F6\uC740 \uD55C \uC904\uC774\uB098 \uC0AC\uC9C4\uC744 \uB0A8\uACA8 \uC8FC\uC138\uC694.",
    );
    return;
  }
  let o = we.querySelector('[data-act="saveDiary"]');
  o.disabled = !0;
  let i = null,
    r = {
      ...e,
      date: s,
      title: t || s + "\uC758 \uC6B0\uB9AC",
      note: a,
      plan: k("#d-plan").value,
      mood: k("#d-mood").value,
      stops: gs(),
      photo: n.clearPhoto ? null : e.photo,
    };
  try {
    if (n.upload) {
      i = De();
      let l = await Na(n.upload);
      (await ve("put", i, l), (r.photo = i));
    }
    if (((f.diaries = [r, ...f.diaries.filter((l) => l.id !== r.id)]), !Oe()))
      throw Error("\uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
    (e.photo && e.photo !== r.photo && ve("delete", e.photo).catch(() => {}),
      H("diary"),
      X("journal_written"),
      N("\uC774 \uAE30\uAE30\uC5D0 \uC77C\uAE30\uB97C \uC800\uC7A5\uD588\uC5B4\uC694."));
  } catch (l) {
    (i && ve("delete", i).catch(() => {}),
      z(l.message || "\uC0AC\uC9C4\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC5B4\uC694."),
      (o.disabled = !1));
  }
}
function lo(e) {
  (E(
    e.title,
    '<div class="actions"><span class="tag">' +
      h(e.date) +
      "</span>" +
      (e.mood ? '<span class="tag">' + h(e.mood) + "</span>" : "") +
      '<span class="meta">' +
      S("lock", 14) +
      " \uBE44\uACF5\uAC1C</span></div>" +
      (e.photo
        ? '<img class="record-image photo-load" data-key="' +
          O(e.photo) +
          '" alt="\uC774 \uB0A0\uC758 \uC0AC\uC9C4">'
        : "") +
      '<p class="entry-text">' +
      h(e.note) +
      "</p>" +
      Qe(e.stops.map(U).filter(Boolean)) +
      (e.stops.length
        ? u(
            "repeatDiary",
            "\uC774 \uC7A5\uC18C\uB4E4\uB85C \uB2E4\uC2DC \uB370\uC774\uD2B8",
            "primary wide",
            "route",
            e.id,
          )
        : "") +
      (e.stops.length
        ? u(
            "diaryShare",
            "\uB2E4\uB140\uC628 \uCF54\uC2A4 \uB098\uB204\uAE30",
            "secondary wide",
            "share",
            e.id,
          )
        : "") +
      '<div class="actions grow">' +
      u("editDiary", "\uC77C\uAE30 \uC218\uC815", "secondary", "pen", e.id) +
      u("deleteDiary", "\uC77C\uAE30 \uC0AD\uC81C", "secondary", "trash", e.id) +
      "</div>",
    "entry",
  ),
    oa(we));
}
function ts() {
  var e, t;
  E(
    "\uC9C0\uB3C4 \xB7 \uC0AC\uC9C4 \uCD9C\uCC98",
    '<div class="credit-list"><p>\uC11C\uC6B8 \uAC80\uC0C9 \uC7A5\uC18C \xB7 \xA9 OpenStreetMap contributors. ' +
      T(
        se + "/together/search/LICENSE-search.txt",
        "\uAC80\uC0C9 \uB370\uC774\uD130 \uCD9C\uCC98\uC640 ODbL \uB77C\uC774\uC120\uC2A4",
      ) +
      " \xB7 " +
      T(se + "/together/search/index.json", "\uC804\uCCB4 OSM \uAC80\uC0C9 \uB370\uC774\uD130") +
      "</p><p>\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC81C\uACF5 \xB7 " +
      T(
        "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        "\uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4 (\uACF5\uACF5\uB204\uB9AC \uC81C1\uC720\uD615)",
      ) +
      " \xB7 " +
      T(
        "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        "\uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
      ) +
      ". \uAC80\uC0C9\xB7\uC9C0\uB3C4 \uBD84\uB958\uC640 \uC7A5\uC18C \uC5F0\uACB0\uC744 \uC704\uD574 \uAC00\uACF5\uD588\uC5B4\uC694.</p><p>\uC9C0\uB3C4 \uB370\uC774\uD130 \xA9 OpenStreetMap contributors \xB7 ODbL 1.0<br>" +
      T("https://www.openstreetmap.org/copyright", "\uC800\uC791\uAD8C\uACFC \uC774\uC6A9 \uC870\uAC74") +
      " \xB7 " +
      T(se + "/together/maps.js", "\uC774 \uC571\uC758 \uC9C0\uB3C4 \uB370\uC774\uD130") +
      " \xB7 " +
      T(se + "/together/maps-LICENSE.txt", "\uC9C0\uB3C4 \uB77C\uC774\uC120\uC2A4") +
      "</p>" +
      Ge.map(
        (a) =>
          "<p><b>" +
          h(a.place) +
          "</b><br>" +
          h(a.credit) + " · " + h(a.dateTaken) +
          " \xB7 " +
          T(a.sourceUrl, "\uC6D0\uBCF8 \uC0AC\uC9C4") +
          "<br>" +
          T(a.licenseUrl, a.license) +
          " \xB7 " +
          h(a.changes) +
          "</p>",
      ).join("") +
      "</div>" +
      (!window.DanduriNative &&
      !((t = (e = window.webkit) == null ? void 0 : e.messageHandlers) != null && t.danduri)
        ? u(
            "metrics",
            dt()
              ? "\uC774\uC6A9 \uD1B5\uACC4 \uCC38\uC5EC \uD574\uC81C"
              : "\uC775\uBA85 \uC774\uC6A9 \uD1B5\uACC4 \uCC38\uC5EC (\uC120\uD0DD)",
            "textlink",
          )
        : ""),
    "credits",
  );
}
function Je(e) {
  var a, s;
  let t = ut(e);
  t &&
    (window.DanduriNative
      ? window.DanduriNative.open(t)
      : (s = (a = window.webkit) == null ? void 0 : a.messageHandlers) != null && s.danduri
        ? window.webkit.messageHandlers.danduri.postMessage({ action: "open", url: t })
        : window.open(t, "_blank", "noopener,noreferrer"));
}
function co(e) {
  var t, a;
  window.DanduriNative
    ? window.DanduriNative.legacy(e)
    : (a = (t = window.webkit) == null ? void 0 : t.messageHandlers) != null && a.danduri
      ? window.webkit.messageHandlers.danduri.postMessage({ action: "legacy", tab: e })
      : Je(se + "/#" + e);
}
function $t(e, t = !1, a = !1) {
  let s = U(e);
  E(
    a
      ? "\uC6D0\uBCF8 \uB9C1\uD06C\uB97C \uB2F4\uC558\uC5B4\uC694"
      : t
        ? "\uC800\uC7A5\uD55C \uC7A5\uC18C\uB97C \uD655\uC778\uD588\uC5B4\uC694"
        : "\uB0B4 \uC7A5\uC18C\uC5D0 \uB2F4\uC558\uC5B4\uC694",
    '<p class="helperbox">' +
      h(
        a
          ? "\uC800\uC7A5\uD568\uC5D0\uC11C \uAC00\uAC8C \uC774\uB984\uC744 \uC5F0\uACB0\uD558\uBA74 \uC9C0\uB3C4\uB85C \uBCFC \uC218 \uC788\uC5B4\uC694."
          : (s ? he(s) + " \xB7 " : "") + "\uC544\uC9C1 \uB098\uB9CC \uBCFC \uC218 \uC788\uC5B4\uC694.",
      ) +
      "</p>" +
      (s
        ? u("coupleSavePlace", "둘만의 공간에 올리기", "primary wide", "bookmark", s.id) +
          u("nearbyCourse", "주변 코스 만들기", "secondary wide", "route", s.id) +
          u(
            "movePrivate",
            "\uB85C\uADF8\uC778\uD558\uACE0 \uB0B4 \uACC4\uC815\uC5D0 \uBCF4\uAD00",
            "textlink",
            "lock",
            s.id,
          )
        : "") +
      u("close", "\uACC4\uC18D \uB458\uB7EC\uBCF4\uAE30", "secondary wide"),
    "saved-receipt",
  );
}
function uo(e) {
  if (coupleState?.signed && navigator.onLine) return saveAccountPlace(e);
  return saveDevicePlace(e);
}
function saveDevicePlace(e) {
  const candidate = U(e);
  if (candidate?.custom && candidate.id.startsWith('pin-') && !f.pins.some(p => p.id === e)) f.pins.push(candidate);
  vt(U(e));
  let t = f.saved.indexOf(e);
  if ((t < 0 ? (f.saved.unshift(e), X("place_saved")) : f.saved.splice(t, 1), !Oe())) return;
  let a = F.open && n.dialogKey === "place:" + e;
  (q(),
    a && ze(U(e)),
    t < 0
      ? sessionStorage.getItem("danduri-first-save")
        ? N("\uB0B4 \uC7A5\uC18C\uC5D0 \uC800\uC7A5\uD588\uC5B4\uC694.")
        : (sessionStorage.setItem("danduri-first-save", "1"), $t(e))
      : N("\uBCF4\uAD00\uD568\uC5D0\uC11C \uBE90\uC5B4\uC694."));
}
async function po() {
  var a, s;
  let e = k("#share-url"),
    t = e.value;
  if (window.DanduriNative) {
    window.DanduriNative.share(t);
    return;
  }
  if ((s = (a = window.webkit) == null ? void 0 : a.messageHandlers) != null && s.danduri) {
    window.webkit.messageHandlers.danduri.postMessage({ action: "share", url: t });
    return;
  }
  if (navigator.share)
    try {
      await navigator.share({ title: "\uB2E8\uB458\uC774 \uB370\uC774\uD2B8 \uCF54\uC2A4", url: t });
      return;
    } catch (o) {
      if (o.name === "AbortError") return;
    }
  await fs();
}
async function fs() {
  let e = k("#share-url");
  try {
    await navigator.clipboard.writeText(e.value);
  } catch (t) {
    (e.focus(), e.select());
    try {
      if (!document.execCommand("copy")) throw Error();
    } catch (a) {
      N("\uC120\uD0DD\uD55C \uB9C1\uD06C\uB97C \uBCF5\uC0AC\uD574 \uC8FC\uC138\uC694.");
      return;
    }
  }
  N("\uCF54\uC2A4 \uB9C1\uD06C\uB97C \uBCF5\uC0AC\uD588\uC5B4\uC694.");
}
function ho(e, t) {
  let a = {
    dropPlan: [
      "\uCF54\uC2A4\uB97C \uC0AD\uC81C\uD560\uAE4C\uC694?",
      "\uC774\uBBF8 \uC4F4 \uC77C\uAE30\uB294 \uBCF4\uAD00\uB3FC\uC694.",
      "plans",
    ],
    deleteDiary: [
      "\uC774 \uC77C\uAE30\uB97C \uC0AD\uC81C\uD560\uAE4C\uC694?",
      "\uC774 \uAE30\uAE30\uC5D0 \uC800\uC7A5\uD55C \uC77C\uAE30\uC640 \uC0AC\uC9C4\uC774 \uC0AD\uC81C\uB3FC\uC694.",
      "diaries",
    ],
    removeLink: [
      "\uC778\uC2A4\uD0C0 \uB9C1\uD06C\uB97C \uC0AD\uC81C\uD560\uAE4C\uC694?",
      "\uC9C0\uB3C4\uC5D0 \uC800\uC7A5\uD55C \uC7A5\uC18C\uB294 \uBCF4\uAD00\uB3FC\uC694.",
      "imports",
    ],
  }[e];
  E(
    a[0],
    '<p class="meta">' +
      a[1] +
      '</p><div class="actions grow">' +
      u(e === "removeLink" && n.dialogKey === "devicePosts" ? "devicePosts" : "close", "\uCDE8\uC18C", "secondary") +
      u("confirmDelete", "\uC0AD\uC81C", "primary", "", a[2] + "|" + t) +
      "</div>",
    "delete",
  );
}
