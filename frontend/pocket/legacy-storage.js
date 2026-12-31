var Rt = "danduri-pocket-v1",
  Ds = () => ({ pins: [], directory: [], saved: [], imports: [], plans: [], diaries: [] }),
  nt = null,
  Gt = !1;
function _t() {
  let e = Ds();
  try {
    nt = localStorage.getItem(Rt);
    let t = JSON.parse(nt || "{}");
    if (!t || typeof t != "object" || Array.isArray(t)) throw Error("invalid pocket");
    Gt = !1;
    for (let a of Object.keys(e))
      if (Array.isArray(t[a])) e[a] = t[a];
      else if (a in t) throw Error("invalid collection");
  } catch (t) {
    Gt = !0;
  }
  return e;
}
function lt(e) {
  if (Gt)
    throw Error(
      "\uAE30\uC874 \uAE30\uB85D\uC744 \uC77D\uC9C0 \uBABB\uD574 \uB36E\uC5B4\uC4F0\uC9C0 \uC54A\uC558\uC5B4\uC694. \uBE0C\uB77C\uC6B0\uC800 \uC800\uC7A5 \uACF5\uAC04\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
    );
  if (localStorage.getItem(Rt) !== nt)
    throw Error(
      "\uB2E4\uB978 \uD654\uBA74\uC5D0\uC11C \uAE30\uB85D\uC774 \uBC14\uB00C\uC5C8\uC5B4\uC694. \uCD5C\uC2E0 \uB0B4\uC6A9\uC744 \uBCF4\uACE0 \uB2E4\uC2DC \uC800\uC7A5\uD574 \uC8FC\uC138\uC694.",
    );
  let t = JSON.stringify(e);
  (localStorage.setItem(Rt, t), (nt = t));
}
var Ns = "danduri-pocket-photos";
function Bs() {
  return new Promise((e, t) => {
    let a = indexedDB.open(Ns, 1);
    ((a.onupgradeneeded = () => a.result.createObjectStore("photos")),
      (a.onsuccess = () => e(a.result)),
      (a.onerror = () => t(a.error)));
  });
}
async function ve(e, t, a) {
  let s = await Bs();
  return new Promise((o, i) => {
    let r = s.transaction("photos", e === "get" ? "readonly" : "readwrite"),
      l = r.objectStore("photos"),
      c = e === "put" ? l.put(a, t) : l[e](t);
    ((r.oncomplete = () => {
      (s.close(), o(c.result));
    }),
      (r.onabort = r.onerror =
        () => {
          (s.close(), i(r.error || Error("photo")));
        }));
  });
}
async function Na(e) {
  if (!e.type.startsWith("image/") || e.size > 30 * 1024 * 1024)
    throw Error("30MB \uC774\uD558\uC758 \uC0AC\uC9C4\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");
  let t = URL.createObjectURL(e);
  try {
    let a = new Image();
    ((a.src = t),
      await new Promise((r, l) => {
        ((a.onload = r), (a.onerror = l));
      }));
    let s = Math.min(1, 1440 / Math.max(a.naturalWidth, a.naturalHeight)),
      o = document.createElement("canvas");
    ((o.width = Math.max(1, Math.round(a.naturalWidth * s))),
      (o.height = Math.max(1, Math.round(a.naturalHeight * s))));
    let i = o.getContext("2d");
    return (
      (i.fillStyle = "white"),
      i.fillRect(0, 0, o.width, o.height),
      i.drawImage(a, 0, 0, o.width, o.height),
      await new Promise((r, l) =>
        o.toBlob(
          (c) => (c ? r(c) : l(Error("\uC0AC\uC9C4\uC744 \uC77D\uC744 \uC218 \uC5C6\uC5B4\uC694."))),
          "image/jpeg",
          0.82,
        ),
      )
    );
  } finally {
    URL.revokeObjectURL(t);
  }
}
var Ta = "danduri-private-pocket-1",
  Ka = ["pins", "directory", "saved", "imports", "plans", "diaries"],
  Ie = (e) => typeof e == "string" && /^[a-zA-Z0-9:_~-]{1,120}$/.test(e),
  ae = (e, t) => typeof e == "string" && e.length <= t,
  Ts = (e) => Array.isArray(e) && e.length <= 100 && e.every(Ie),
  ct = (e) => e && typeof e == "object" && !Array.isArray(e),
  Ks = (e) => ["shop", "cafe", "popup", "culture", "walk", "food", "other", "experience"].includes(e),
  Ba = (e, t) => e == null || (Array.isArray(e) && e.length < 80 && e.every((a) => ae(a, t))),
  Rs = (e) => typeof e == "string" && /^\d{4}-\d{2}-\d{2}$/.test(e);
function Ft(e) {
  if (!ct(e) || e.format !== Ta || !ct(e.records) || !ct(e.photos))
    throw Error(
      "\uB2E8\uB458\uC774\uC758 \uAC1C\uC778 \uAE30\uB85D \uBC31\uC5C5 \uD30C\uC77C\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.",
    );
  for (let t of Ka) {
    let a = e.records[t];
    if (!Array.isArray(a) || a.length > 2e4)
      throw Error(
        "\uBC31\uC5C5\uC758 \uBAA9\uB85D \uD615\uC2DD\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
      );
    for (let s of a) {
      let o = t === "saved" ? Ie(s) : ct(s) && Ie(s.id);
      if (
        (o &&
          (t === "pins" || t === "directory") &&
          (o =
            ae(s.name, 180) &&
            ae(s.group, 30) &&
            ae(s.area, 45) &&
            Number.isFinite(s.lat) &&
            Number.isFinite(s.lng) &&
            Math.abs(s.lat) <= 90 &&
            Math.abs(s.lng) <= 180 &&
            (s.aliases == null || (Array.isArray(s.aliases) && s.aliases.every((i) => ae(i, 200)))) &&
            (s.secondaryGroups == null ||
              (Array.isArray(s.secondaryGroups) && s.secondaryGroups.every((i) => ae(i, 30))))),
        o &&
          (t === "pins" || t === "directory") &&
          (o =
            (t === "pins" ? s.id.startsWith("pin-") : be(s.id) || isPublicPlace(s.id)) &&
            Ks(s.group) &&
            ["address", "branch", "district", "neighborhood", "categoryLabel", "sourceLabel"].every(
              (i) => s[i] == null || ae(s[i], 420),
            ) &&
            Ba(s.tags, 120) &&
            Ba(s.facets, 30) &&
            ["sourceUrl", "officialUrl", "visitorInfoUrl"].every(
              (i) => s[i] == null || (ae(s[i], 1800) && /^https?:\/\//.test(s[i])),
            )),
        o &&
          t === "diaries" &&
          (s.stops == null || s.title == null) &&
          (s.stops == null && (s.stops = []),
          s.title == null && (s.title = "\uC9C0\uB09C \uB370\uC774\uD2B8")),
        o &&
          t === "imports" &&
          (o = !!ce(s.url) && (!s.note || ae(s.note, 500)) && (!s.place || Ie(s.place))),
        o && (t === "plans" || t === "diaries") && (o = ae(s.title, 200) && Ts(s.stops)),
        o &&
          t === "diaries" &&
          (o =
            Rs(s.date) &&
            (!s.note || ae(s.note, 3e3)) &&
            (!s.photo || (Ie(s.photo) && typeof e.photos[s.photo] == "string"))),
        !o)
      )
        throw Error(
          "\uC77D\uC744 \uC218 \uC5C6\uB294 \uD56D\uBAA9\uC774 \uC788\uC5B4 \uAE30\uC874 \uAE30\uB85D\uC744 \uADF8\uB300\uB85C \uB450\uC5C8\uC5B4\uC694.",
        );
    }
  }
  for (let [t, a] of Object.entries(e.photos)) {
    if (!Ie(t) || !ae(a, 8 * 1024 * 1024) || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(a))
      throw Error(
        "\uBC31\uC5C5\uC758 \uC0AC\uC9C4 \uD615\uC2DD\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
      );
    let s = atob(a.split(",")[1]);
    if (s.charCodeAt(s.length - 2) !== 255 || s.charCodeAt(s.length - 1) !== 217)
      throw Error("\uBC31\uC5C5\uC758 \uC0AC\uC9C4\uC774 \uC190\uC0C1\uB410\uC5B4\uC694.");
  }
  return e;
}
async function Ra(e) {
  let t = JSON.parse(JSON.stringify(e)),
    a = {},
    s = 0;
  for (let o of new Set(t.diaries.map((i) => i.photo).filter(Boolean))) {
    let i = await ve("get", o);
    if (!i)
      throw Error(
        "\uC6D0\uBCF8\uC774 \uC5C6\uB294 \uC0AC\uC9C4\uC774 \uC788\uC5B4 \uBC31\uC5C5\uC744 \uB9CC\uB4E4\uC9C0 \uBABB\uD588\uC5B4\uC694.",
      );
    if (((s += i.size), s > 23 * 1024 * 1024))
      throw Error(
        "\uD604\uC7AC \uC0AC\uC9C4 \uBC31\uC5C5 \uD55C\uB3C4\uB294 23MB\uC608\uC694. \uC0AC\uC9C4 \uC6D0\uBCF8\uC744 \uB530\uB85C \uBCF4\uAD00\uD574 \uC8FC\uC138\uC694.",
      );
    a[o] = await Kt(i);
  }
  await Da(
    { format: Ta, created: new Date().toISOString(), records: t, photos: a },
    "Danduri-personal-" + new Date().toISOString().slice(0, 10) + ".json",
  );
}
async function Ga(e, t, a = ve, s = lt, o = () => crypto.randomUUID()) {
  Ft(t);
  let i = {},
    r = [],
    l = new Map();
  try {
    for (let c of Ka) {
      let p = (b) => (c === "saved" ? b : b.id),
        d = new Set(e[c].map(p)),
        y = [];
      for (let b of t.records[c]) {
        if (d.has(p(b))) continue;
        d.add(p(b));
        let m = b;
        if (c === "diaries" && b.photo) {
          if (!l.has(b.photo)) {
            let x = o(),
              C = atob(t.photos[b.photo].split(",")[1]),
              j = new Blob([Uint8Array.from(C, (v) => v.charCodeAt(0))], { type: "image/jpeg" });
            (await a("put", x, j), r.push(x), l.set(b.photo, x));
          }
          m = { ...b, photo: l.get(b.photo) };
        }
        y.push(m);
      }
      i[c] = [...e[c], ...y];
    }
    s(i);
  } catch (c) {
    throw (await Promise.allSettled(r.map((p) => a("delete", p))), c);
  }
  Object.assign(e, i);
}
var _a = "danduri-analytics-choice",
  Ht = "danduri-analytics-device";
function dt() {
  try {
    return localStorage.getItem(_a) === "on";
  } catch (e) {
    return !1;
  }
}
function Fa(e) {
  try {
    (localStorage.setItem(_a, e ? "on" : "off"), e ? X("visit") : localStorage.removeItem(Ht));
  } catch (t) {}
}
function X(e) {
  var t, a;
  if (
    !(
      !dt() ||
      window.DanduriNative ||
      ((a = (t = window.webkit) == null ? void 0 : t.messageHandlers) != null && a.danduri) ||
      !/^https?:$/.test(location.protocol)
    )
  )
    try {
      let s = JSON.parse(localStorage.getItem(Ht) || "null");
      if (!s || Date.now() - s.created > 40 * 864e5) {
        let o = crypto.getRandomValues(new Uint8Array(16));
        ((o[6] = (o[6] & 15) | 64), (o[8] = (o[8] & 63) | 128));
        let i = Array.from(o, (r) => r.toString(16).padStart(2, "0")).join("");
        ((s = {
          id: [i.slice(0, 8), i.slice(8, 12), i.slice(12, 16), i.slice(16, 20), i.slice(20)].join("-"),
          created: Date.now(),
        }),
          localStorage.setItem(Ht, JSON.stringify(s)),
          e !== "first_visit" && X("first_visit"));
      }
      fetch("/api/metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        keepalive: !0,
        body: JSON.stringify({ event: e, device: s.id }),
      }).catch(() => {});
    } catch (s) {}
}
async function Ha(e, t) {
  let a = document.createElement("canvas");
  ((a.width = 864), (a.height = 1136));
  let s = a.getContext("2d");
  ((s.fillStyle = "#fff7e7"),
    s.fillRect(0, 0, 864, 1136),
    (s.fillStyle = "#442843"),
    s.fillRect(34, 34, 796, 1068),
    (s.fillStyle = "#f5c6d4"),
    s.fillRect(34, 34, 796, 380),
    s.save(),
    s.beginPath(),
    s.rect(34, 34, 796, 380),
    s.clip(),
    (s.strokeStyle = "#fff1dc"),
    (s.lineWidth = 13));
  for (let m = -60; m < 1e3; m += 106) (s.beginPath(), s.moveTo(m, 20), s.lineTo(m + 135, 430), s.stroke());
  for (let m = 80; m < 550; m += 90) (s.beginPath(), s.moveTo(0, m), s.lineTo(864, m - 95), s.stroke());
  let o = t.slice(0, 5),
    i = o.map((m) => Number(m.lat)),
    r = o.map((m) => Number(m.lng)),
    l = i.every(Number.isFinite) && r.every(Number.isFinite);
  function c(m, x) {
    let C = Math.min(...x),
      j = Math.max(...x) - C;
    return j > 0 ? (m - C) / j : 0.5;
  }
  let p = o.map((m, x) =>
    l
      ? [158 + 557 * c(Number(m.lng), r), 346 - 186 * c(Number(m.lat), i)]
      : [158 + x * (557 / Math.max(1, o.length - 1)), 250 + 50 * Math.cos(x)],
  );
  (s.beginPath(),
    p.forEach(([m, x], C) => (C ? s.lineTo(m, x) : s.moveTo(m, x))),
    (s.lineWidth = 8),
    (s.lineJoin = "round"),
    (s.strokeStyle = "#63384d"),
    s.stroke(),
    p.forEach(([m, x], C) => {
      (s.beginPath(),
        s.arc(m, x, 21, 0, Math.PI * 2),
        (s.fillStyle = "#a52e61"),
        s.fill(),
        (s.lineWidth = 4),
        (s.strokeStyle = "#fff7e7"),
        s.stroke(),
        (s.fillStyle = "#fff7e7"),
        (s.textAlign = "center"),
        (s.textBaseline = "middle"),
        (s.font = "bold 22px sans-serif"),
        s.fillText(String(C + 1), m, x + 1));
    }),
    s.restore());
  let d = new Image();
  d.src = "./brand.svg";
  try {
    (await d.decode(),
      (s.fillStyle = "#fff7e7"),
      s.fillRect(54, 54, 162, 55),
      s.drawImage(d, 60, 61, 150, 45));
  } catch (m) {}
  let y = (m, x, C, j, v, I) => {
    let M = "",
      P = 0;
    for (let g of m)
      if (s.measureText(M + g).width > j && M) {
        if ((s.fillText(M, x, C + P * I), ++P >= v - 1)) {
          let A = m.slice(m.indexOf(M) + M.length),
            L = "";
          for (let V of A) {
            if (s.measureText(L + V + "\u2026").width > j) break;
            L += V;
          }
          L && s.fillText(L + (L.length < A.length ? "\u2026" : ""), x, C + P * I);
          return;
        }
        M = g;
      } else M += g;
    M && s.fillText(M, x, C + P * I);
  };
  ((s.fillStyle = "#f2bcd2"),
    (s.font = "600 27px sans-serif"),
    s.fillText("\uD568\uAED8 \uAC08 \uB370\uC774\uD2B8 \uCF54\uC2A4", 72, 476),
    (s.fillStyle = "#fff7e7"),
    (s.font = "bold 48px sans-serif"),
    y(e, 72, 548, 700, 2, 57),
    (s.font = "600 31px sans-serif"),
    t.slice(0, 5).forEach((m, x) => s.fillText(x + 1 + ".  " + m.name, 76, 682 + x * 61, 700)),
    (s.font = "500 20px sans-serif"),
    (s.fillStyle = "#f0d6df"),
    s.fillText(
      t.length +
        "\uACF3 \xB7 \uB2E8\uB458\uC774\uC5D0\uC11C \uCF54\uC2A4 \uB9C1\uD06C\uB85C \uC5F4\uC5B4\uC694",
      74,
      1008,
    ),
    (s.font = "20px sans-serif"),
    s.fillText(
      "\uD568\uAED8 \uAC08 \uACF3\uC744 \uCC3E\uACE0, \uD568\uAED8\uD55C \uD558\uB8E8\uB97C \uB0A8\uAE30\uB2E4.",
      74,
      1061,
    ));
  let b = await new Promise((m) => a.toBlob(m, "image/png"));
  if (!b) throw Error("\uCE74\uB4DC\uB97C \uB9CC\uB4E4 \uC218 \uC5C6\uC5B4\uC694.");
  return b;
}
var za = [
  {
    id: "gangseo-greenhouse-art",
    activity: "\uC2DD\uBB3C\uC6D0\xB7\uC804\uC2DC",
    area: "gangseo",
    title:
      "\uC628\uC2E4 \uC704\uB97C \uAC77\uACE0, \uACB8\uC7AC\uC758 \uC0B0\uC218\uD654\uB97C \uB9CC\uB098\uB294 \uC624\uD6C4",
    photo: "gangseo-botanic-skywalk.webp",
    subject: "\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC628\uC2E4 \uC2A4\uCE74\uC774\uC6CC\uD06C",
    stops: ["seoul-park-5e402eac1739", "osm-w343346373"],
    summary:
      "\uC2DD\uBB3C\uC6D0 \uC628\uC2E4\uC758 \uC2A4\uCE74\uC774\uC6CC\uD06C\uB97C \uAC78\uC740 \uB4A4 \uC591\uCC9C\uD5A5\uAD50\uC5ED \uCABD \uACB8\uC7AC\uC815\uC120\uBBF8\uC220\uAD00\uC73C\uB85C \uAC00\uC694. \uC6D4\uC694\uC77C\uC5D0\uB294 \uC628\uC2E4\uACFC \uBBF8\uC220\uAD00\uC774 \uBAA8\uB450 \uC26C\uC5B4\uC694.",
    time: 150,
    cost: 12e3,
    costNote:
      "\uB450 \uC131\uC778 \uC77C\uBC18 \uC785\uC7A5\uB8CC \uAE30\uC900. \uAD50\uD1B5\uBE44\uC640 \uC2DD\uC74C\uB8CC\uB294 \uBCC4\uB3C4\uC608\uC694.",
    closedWeekdays: [1],
    checkedOn: "2026-11-19",
  },
  {
    id: "anguk-craft-table",
    activity: "\uACF5\uC608\xB7\uCCB4\uD5D8",
    area: "anguk",
    title:
      "\uBD81\uCD0C\uC5D0\uC11C \uACF5\uC608\uB97C \uBCF4\uACE0, \uB458\uC774 \uC9C1\uC811 \uB9CC\uB4E4\uAE30",
    photo: "anguk-craft-museum.webp",
    subject: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC678\uAD00\uACFC \uC55E\uB9C8\uB2F9",
    stops: ["seoul-museum-of-craft-art", "seoul-culture-5371232b12f2"],
    summary:
      "\uACF5\uC608\uBC15\uBB3C\uAD00\uC744 \uB458\uB7EC\uBCF8 \uB4A4 \uBD81\uCD0C\uB85C \uC5B8\uB355\uC758 \uD55C\uC625 \uCCB4\uD5D8\uAD00\uC73C\uB85C \uAC78\uC5B4\uC694. \uC694\uC77C\uB9C8\uB2E4 \uCCB4\uD5D8\uC774 \uB2EC\uB77C\uC694. \uC6D0\uD558\uB294 \uC2DC\uAC04\uC740 \uC608\uC57D\uD560 \uC218 \uC788\uACE0 \uD604\uC7A5 \uC811\uC218\uB3C4 \uBC1B\uC544\uC694.",
    time: 110,
    cost: 3e4,
    costNote:
      "\uB450 \uC0AC\uB78C\uC758 \uCCB4\uD5D8 \uC7AC\uB8CC\uBE44 \uC608\uC0B0\uC774\uC5D0\uC694. \uC2E4\uC81C \uAE08\uC561\uC740 \uC120\uD0DD\uD55C \uCCB4\uD5D8\uC5D0 \uB530\uB77C \uB2EC\uB77C\uC694.",
    checkedOn: "2026-11-19",
  },
  {
    id: "seongsu-forest-waterworks",
    activity: "\uC0B0\uCC45\xB7\uC804\uC2DC",
    area: "seongsu",
    title:
      "\uC11C\uC6B8\uC232\uC5D0\uC11C \uB69D\uC12C\uC758 \uC624\uB798\uB41C \uC815\uC218\uC7A5\uAE4C\uC9C0",
    photo: "seongsu-forest-deer.webp",
    subject: "2026\uB144 6\uC6D4 \uC11C\uC6B8\uC232\uC5D0\uC11C \uCD2C\uC601\uD55C \uAF43\uC0AC\uC2B4",
    stops: ["seoul-forest", "seoul-culture-053e2b1777db"],
    summary:
      "\uC11C\uC6B8\uC232\uC744 \uC0B0\uCC45\uD558\uACE0 \uC218\uB3C4\uBC15\uBB3C\uAD00\uC5D0\uC11C \uC61B \uC815\uC218\uC7A5\uC744 \uB9CC\uB098\uC694. \uB458\uC774 \uC804\uC2DC\uB9CC \uBCFC \uB54C\uB294 \uC608\uC57D \uC5C6\uC774 \uBB34\uB8CC\uB85C \uAD00\uB78C\uD560 \uC218 \uC788\uC5B4\uC694. \uBC15\uBB3C\uAD00\uC740 \uC6D4\uC694\uC77C\uC5D0 \uC26C\uC5B4\uC694.",
    time: 95,
    cost: 0,
    costNote:
      "\uC0B0\uCC45\uACFC \uC790\uC720\uAD00\uB78C \uC785\uC7A5\uB8CC \uAE30\uC900. \uAD50\uD1B5\uBE44\uC640 \uC2DD\uC74C\uB8CC\uB294 \uBCC4\uB3C4\uC608\uC694.",
    closedWeekdays: [1],
    checkedOn: "2026-11-19",
  },
  {
    id: "hongdae-rail-archive",
    activity: "\uC0B0\uCC45\xB7\uC804\uC2DC",
    area: "hongdae",
    title:
      "\uD3C9\uC77C \uC5F0\uB0A8 \uC232\uAE38 \uC0B0\uCC45\uACFC \uB3D9\uAD50\uB3D9 \uAE30\uB85D \uC804\uC2DC",
    photo: "yeonnam-rail-garden.webp",
    subject: "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04\uC758 \uBB3C\uAC00",
    stops: ["gyeongui-line-forest-yeonnam", "seoul-culture-57a0f0a68c98"],
    summary:
      "\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38\uC744 \uAC78\uC5B4 \uAE40\uB300\uC911\uB3C4\uC11C\uAD00 \uC804\uC2DC\uAD00\uC73C\uB85C \uAC00\uC694. \uC804\uC2DC\uAD00\uC740 \uD3C9\uC77C \uC608\uC57D\uC81C\uB85C \uC6B4\uC601\uD558\uACE0 \uACF5\uD734\uC77C\uC5D0\uB294 \uC26C\uC5B4\uC694. \uAD00\uB78C\uC77C 1\uC8FC \uC804\uAE4C\uC9C0 \uC2E0\uCCAD\uD558\uC138\uC694.",
    time: 100,
    cost: 0,
    costNote:
      "\uC0B0\uCC45\uACFC \uC608\uC57D\uD55C \uC804\uC2DC \uAD00\uB78C\uC740 \uBB34\uB8CC\uC608\uC694. \uAD50\uD1B5\uBE44\uC640 \uC2DD\uC74C\uB8CC\uB294 \uBCC4\uB3C4\uC608\uC694.",
    closedWeekdays: [0, 6],
    scheduleNote:
      "\uD3C9\uC77C \xB7 \uACF5\uD734\uC77C \uD734\uAD00 \xB7 \uBC29\uBB38 1\uC8FC \uC804\uAE4C\uC9C0 \uC608\uC57D",
    checkedOn: "2026-11-19",
  },
];
var je = [
  ...za,
  {
    id: "seongsu-stationery",
    activity: "\uC18C\uD488\xB7\uCE74\uD398",
    area: "seongsu",
    title: "\uC131\uC218\uC5D0\uC11C \uACE0\uB978 \uC791\uC740 \uC120\uBB3C",
    photo: "seongsu-seoul-forest.webp",
    subject: "\uC11C\uC6B8\uC232",
    stops: ["seoul-forest", "point-of-view-seoul", "onion-seongsu"],
    summary:
      "\uC11C\uC6B8\uC232\uC5D0\uC11C \uD55C \uBC14\uD034 \uAC77\uACE0, \uC5F0\uBB34\uC7A5\uAE38\uC5D0\uC11C \uC11C\uB85C\uC5D0\uAC8C \uC5B4\uC6B8\uB9AC\uB294 \uBB38\uAD6C\uB97C \uACE0\uB974\uB294 \uC624\uD6C4.",
    time: 150,
    cost: 3e4,
  },
  {
    id: "hongdae-notebook",
    activity: "\uC0B0\uCC45\xB7\uC18C\uD488",
    area: "hongdae",
    title: "\uC5F0\uB0A8 \uC232\uAE38\uC5D0\uC11C \uC11C\uAD50 \uBB38\uAD6C\uC810\uAE4C\uC9C0",
    photo: "yeonnam-gyeongui-forest.webp",
    subject: "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",
    stops: ["gyeongui-line-forest-yeonnam", "object-seogyo", "sangsangmadang-design-square"],
    summary:
      "\uC5F0\uB0A8\uB3D9 \uBB3C\uAE38\uC5D0\uC11C \uCD9C\uBC1C\uD574 \uBB38\uAD6C\uC640 \uB3C5\uB9BD \uB514\uC790\uC778 \uC18C\uD488\uC744 \uAD6C\uACBD\uD558\uB294 \uC0B0\uCC45 \uCF54\uC2A4.",
    time: 135,
    cost: 2e4,
  },
  {
    id: "anguk-design",
    activity: "\uACF5\uC608\xB7\uCE74\uD398",
    area: "anguk",
    title: "\uC548\uAD6D\uC5D0\uC11C \uB9CC\uB098\uB294 \uC190\uC758 \uCDE8\uD5A5",
    photo: "anguk-craft-museum.webp",
    subject: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",
    stops: ["seoul-museum-of-craft-art", "parsnips-bukchon", "onion-anguk"],
    summary:
      "\uACF5\uC608 \uC804\uC2DC\uC640 \uC0DD\uD65C \uC18C\uD488\uC744 \uB458\uB7EC\uBCF4\uACE0 \uD55C\uC625 \uCE74\uD398\uC5D0\uC11C \uC26C\uB294 \uBD81\uCD0C\uC758 \uD558\uB8E8.",
    time: 155,
    cost: 35e3,
  },
  {
    id: "seongsu-yeonmujang-lunch",
    area: "seongsu",
    title: "\uAC10\uC790\uD0D5 \uD55C \uB0C4\uBE44, \uC5F0\uBB34\uC7A5\uAE38 \uD55C \uBC14\uD034",
    activity: "\uB9DB\uC9D1\xB7\uC18C\uD488",
    photo: "seongsu-yeonmujang.webp",
    subject: "\uC131\uC218\uC5F0\uBC29 \uC778\uADFC \uC5F0\uBB34\uC7A5\uAE38",
    stops: ["somunnan-seongsu-gamjatang", "seongsu-yeonbang", "nagano-market-seoul"],
    summary:
      "\uCC2C\uBC14\uB78C \uBD80\uB294 \uB0A0 \uAC10\uC790\uD0D5\uC73C\uB85C \uB2A6\uC740 \uC810\uC2EC\uC744 \uBA39\uACE0 \uC131\uC218\uC5F0\uBC29 \uB9C8\uB2F9\uC744 \uC9C0\uB098 \uCE90\uB9AD\uD130 \uC18C\uD488\uC744 \uAD6C\uACBD\uD574\uC694. \uC2DD\uB2F9 \uB300\uAE30\uC640 \uC1FC\uD551 \uC2DC\uAC04\uC740 \uC5EC\uC720\uB97C \uB450\uC138\uC694.",
    time: 125,
    cost: 55e3,
    season: "\uB2A6\uAC00\uC744\xB7\uACA8\uC6B8",
  },
  {
    id: "hongdae-yeonnam-table",
    area: "hongdae",
    title: "\uC5F0\uB0A8 \uC232\uAE38 \uB530\uB77C \uD0DC\uAD6D \uC74C\uC2DD \uBA39\uC73C\uB7EC",
    activity: "\uC0B0\uCC45\xB7\uB9DB\uC9D1",
    photo: "yeonnam-rail-garden.webp",
    subject: "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",
    stops: ["gyeongui-line-forest-yeonnam", "tuktuk-noodle-thai", "cafe-layered-yeonnam"],
    summary:
      "\uD64D\uB300\uC785\uAD6C\uC5ED\uC5D0\uC11C \uC5F0\uB0A8\uB3D9 \uC232\uAE38\uC744 \uAC77\uACE0 \uD22D\uD22D\uB204\uB4E4\uD0C0\uC774\uC5D0\uC11C \uD568\uAED8 \uC2DD\uC0AC\uD574\uC694. \uAC19\uC740 \uACE8\uBAA9 \uB808\uC774\uC5B4\uB4DC\uC5D0\uC11C \uB514\uC800\uD2B8\uB85C \uB9C8\uBB34\uB9AC\uD574\uC694.",
    time: 150,
    cost: 65e3,
  },
  {
    id: "anguk-hanok-modern",
    area: "anguk",
    title: "\uD55C\uC625\uC5D0\uC11C \uB9CC\uB098 \uC0BC\uCCAD\uB85C \uBBF8\uC220\uAD00\uAE4C\uC9C0",
    activity: "\uC804\uC2DC\xB7\uCE74\uD398",
    photo: "anguk-mmca-exterior.webp",
    subject: "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8 \uC678\uAD00",
    stops: ["onion-anguk", "bukchon-culture-center", "mmca-seoul"],
    summary:
      "\uC5B4\uB2C8\uC5B8 \uC548\uAD6D\uC5D0\uC11C \uB9CC\uB098 \uACC4\uB3D9\uAE38\uC758 \uBD81\uCD0C\uBB38\uD654\uC13C\uD130\uB97C \uB458\uB7EC\uBCF4\uACE0, \uC0BC\uCCAD\uB85C\uC758 \uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8\uB85C \uAC78\uC5B4\uC694. \uC13C\uD130\uC758 \uC815\uAE30 \uD734\uBB34\uC640 \uBBF8\uC220\uAD00 \uC804\uC2DC \uC77C\uC815\uC740 \uBC29\uBB38 \uC804\uC5D0 \uD655\uC778\uD574\uC694.",
    time: 160,
    cost: 35e3,
  },
];
var Ge = [
  {
    file: "yeonnam-gyeongui-forest.webp",
    region: "\uC5F0\uB0A8",
    place: "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",
    caption:
      "\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38\uC758 \uBB3C\uAE38\uACFC \uC591\uC606 \uC0B0\uCC45\uB85C",
    title: "Yeonnam-dong Gyeongui Line Forest Park (1).jpg",
    author: "Korea Tourism Organization, Lee Bumsu",
    credit: "\uC0AC\uC9C4 \uC81C\uACF5 \uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC Lee Bumsu",
    dateTaken: "2018-05",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Yeonnam-dong_Gyeongui_Line_Forest_Park_(1).jpg",
    originalUrl:
      "https://upload.wikimedia.org/wikipedia/commons/9/93/Yeonnam-dong_Gyeongui_Line_Forest_Park_%281%29.jpg",
    license: "\uACF5\uACF5\uB204\uB9AC \uC81C1\uC720\uD615 (KOGL Type 1)",
    licenseUrl: "https://www.kogl.or.kr/info/licenseType1.do",
    changes: "\uC6D0\uBCF8\uC744 \uAC00\uB85C 640px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",
    width: 640,
    height: 427,
  },
  {
    file: "seongsu-seoul-forest.webp",
    region: "\uC131\uC218",
    place: "\uC11C\uC6B8\uC232",
    caption:
      "\uC5EC\uB984 \uC11C\uC6B8\uC232\uC5D0\uC11C \uB098\uBB34 \uC0AC\uC774\uB85C \uC774\uC5B4\uC9C0\uB294 \uD3EC\uC7A5 \uC0B0\uCC45\uAE38",
    title: "Seoul Forest Walk Path.jpg",
    author: "Qhairy",
    credit: "Qhairy / Wikimedia Commons",
    dateTaken: "2026-06-21",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Seoul_Forest_Walk_Path.jpg",
    originalUrl: "https://upload.wikimedia.org/wikipedia/commons/e/e8/Seoul_Forest_Walk_Path.jpg",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes:
      "\uC138\uB85C \uC6D0\uBCF8\uC744 \uAC00\uB85C \uAD6C\uB3C4\uB85C \uC798\uB77C \uAC00\uB85C 640px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",
    width: 640,
    height: 400,
  },
  {
    file: "anguk-craft-museum.webp",
    region: "\uC548\uAD6D",
    place: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",
    caption: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC678\uAD00\uACFC \uC55E\uB9C8\uB2F9",
    title: "Seoul Museum of Craft Art.jpg",
    author: "*Youngjin",
    credit: "*Youngjin / Wikimedia Commons",
    dateTaken: "2024-11-22",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Seoul_Museum_of_Craft_Art.jpg",
    originalUrl: "https://upload.wikimedia.org/wikipedia/commons/b/b3/Seoul_Museum_of_Craft_Art.jpg",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    changes:
      "\uC6D0\uBCF8\uC744 \uAC00\uB85C 640px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658. \uC774 \uC0AC\uC9C4\uC758 \uD30C\uC0DD \uD30C\uC77C\uC5D0\uB3C4 CC BY-SA 4.0 \uC801\uC6A9",
    width: 640,
    height: 480,
  },
  {
    file: "seongsu-yeonmujang.webp",
    region: "\uC131\uC218",
    place: "\uC131\uC218\uC5F0\uBC29 \uC778\uADFC \uC5F0\uBB34\uC7A5\uAE38",
    caption:
      "\uC5F0\uBB34\uC7A5\uAE38\uC744 \uB530\uB77C \uC774\uC5B4\uC9C4 \uC131\uC218\uC758 \uC0C1\uC810\uACFC \uB3C4\uB85C",
    title: "\uC131\uC218 \uC5F0\uBB34\uC7A5\uAE38 \uAC70\uB9AC1.jpg",
    author: "Tjwlgns",
    credit: "Tjwlgns / Wikimedia Commons",
    dateTaken: "2026-05-23",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:%EC%84%B1%EC%88%98_%EC%97%B0%EB%AC%B4%EC%9E%A5%EA%B8%B8_%EA%B1%B0%EB%A6%AC1.jpg",
    originalUrl:
      "https://upload.wikimedia.org/wikipedia/commons/f/f8/%EC%84%B1%EC%88%98_%EC%97%B0%EB%AC%B4%EC%9E%A5%EA%B8%B8_%EA%B1%B0%EB%A6%AC1.jpg",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes:
      "\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 720px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",
    width: 720,
    height: 540,
  },
  {
    file: "yeonnam-rail-garden.webp",
    region: "\uC5F0\uB0A8",
    place: "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",
    caption: "\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38\uC758 \uBB3C\uAC00\uC640 \uC0B0\uCC45\uB85C",
    title: "Yeonnam-dong Gyeongui Line Forest Park (2).jpg",
    author: "Korea Tourism Organization, Lee Bumsu",
    credit: "\uC0AC\uC9C4 \uC81C\uACF5 \uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC Lee Bumsu",
    dateTaken: "2018-05",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Yeonnam-dong_Gyeongui_Line_Forest_Park_(2).jpg",
    originalUrl:
      "https://upload.wikimedia.org/wikipedia/commons/4/45/Yeonnam-dong_Gyeongui_Line_Forest_Park_%282%29.jpg",
    license: "\uACF5\uACF5\uB204\uB9AC \uC81C1\uC720\uD615 (KOGL Type 1)",
    licenseUrl: "https://www.kogl.or.kr/info/licenseType1.do",
    changes:
      "\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 768px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",
    width: 768,
    height: 512,
  },
  {
    file: "anguk-mmca-exterior.webp",
    region: "\uC548\uAD6D",
    place: "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",
    caption:
      "\uC0BC\uCCAD\uB85C \uCABD\uC5D0\uC11C \uBCF8 \uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8 \uC678\uAD00",
    title: "MMCA Seoul.jpg",
    author: "\uC11C\uC6B8\uC5F0\uAD6C\uC6D0",
    credit: "\uC11C\uC6B8\uC5F0\uAD6C\uC6D0 / \uC0AC\uC9C4\uC73C\uB85C \uBCF8 \uC11C\uC6B8",
    dateTaken: "2020-02-18",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:MMCA_Seoul.jpg",
    originalUrl: "https://upload.wikimedia.org/wikipedia/commons/a/a9/MMCA_Seoul.jpg",
    license: "CC BY 2.0 KR (\uC6D0\uBCF8 \uC0AC\uC9C4 \uD45C\uAE30)",
    licenseUrl: "https://creativecommons.org/licenses/by/2.0/kr/",
    changes:
      "\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 768px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",
    width: 768,
    height: 512,
    creatorSourceUrl: "https://data.si.re.kr/node/63220",
    filePageLicenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },
  {
    file: "seongsu-forest-deer.webp",
    region: "\uC131\uC218",
    place: "\uC11C\uC6B8\uC232",
    caption: "2026\uB144 6\uC6D4 \uC11C\uC6B8\uC232\uC5D0\uC11C \uCC0D\uC740 \uAF43\uC0AC\uC2B4",
    title: "Sika Deer - Seoul Forest (1).jpg",
    author: "Drcbrothephotographer",
    credit: "Drcbrothephotographer / Wikimedia Commons",
    dateTaken: "2026-06-06",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sika_Deer_-_Seoul_Forest_(1).jpg",
    originalUrl: "https://upload.wikimedia.org/wikipedia/commons/9/91/Sika_Deer_-_Seoul_Forest_%281%29.jpg",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes:
      "\uC0AC\uC9C4 \uBE44\uC728\uC744 \uC720\uC9C0\uD574 \uAC00\uB85C 768px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",
    width: 768,
    height: 576,
  },
  {
    file: "gangseo-botanic-skywalk.webp",
    region: "\uAC15\uC11C",
    place: "\uC11C\uC6B8\uC2DD\uBB3C\uC6D0",
    caption: "\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC628\uC2E4\uC758 \uC2A4\uCE74\uC774\uC6CC\uD06C",
    title: "\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC2A4\uCE74\uC774\uC6CC\uD06C.jpg",
    author: "Tjwlgns",
    credit: "\uC0AC\uC9C4 Tjwlgns",
    dateTaken: "2026-05-23",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:%EC%84%9C%EC%9A%B8%EC%8B%9D%EB%AC%BC%EC%9B%90_%EC%8A%A4%EC%B9%B4%EC%9D%B4%EC%9B%8C%ED%81%AC.jpg",
    originalUrl:
      "https://upload.wikimedia.org/wikipedia/commons/0/04/%EC%84%9C%EC%9A%B8%EC%8B%9D%EB%AC%BC%EC%9B%90_%EC%8A%A4%EC%B9%B4%EC%9D%B4%EC%9B%8C%ED%81%AC.jpg",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes: "\uC6D0\uBCF8\uC744 \uAC00\uB85C 1200px\uB85C \uCD95\uC18C\uD558\uACE0 WebP\uB85C \uBCC0\uD658",
    width: 1200,
    height: 900,
  },
  {"file": "hakrim-dabang.webp", "region": "종로", "place": "학림다방", "caption": "2025년 촬영한 대학로 학림다방 입구", "title": "Hakrim Dabang 01.jpg", "author": "Seefooddiet", "credit": "Seefooddiet / Wikimedia Commons", "dateTaken": "2025-01-10", "sourceUrl": "https://commons.wikimedia.org/wiki/File:Hakrim_Dabang_01.jpg", "originalUrl": "https://upload.wikimedia.org/wikipedia/commons/4/46/Hakrim_Dabang_01.jpg", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "changes": "공식 가로 500px 썸네일을 WebP로 변환. 파생 파일에도 CC BY-SA 4.0 적용", "width": 500, "height": 667},
  {"file": "imun-seolnongtang.webp", "region": "종로", "place": "이문설농탕", "caption": "2024년 이문설농탕에서 촬영한 설농탕과 반찬", "title": "Imun Seolnongtang 02.jpg", "author": "Seefooddiet", "credit": "Seefooddiet / Wikimedia Commons", "dateTaken": "2024-07-16", "sourceUrl": "https://commons.wikimedia.org/wiki/File:Imun_Seolnongtang_02.jpg", "originalUrl": "https://upload.wikimedia.org/wikipedia/commons/7/7e/Imun_Seolnongtang_02.jpg", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "changes": "공식 가로 500px 썸네일을 WebP로 변환. 파생 파일에도 CC BY-SA 4.0 적용", "width": 500, "height": 667},
];
var Wa = {
    home: '<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
    ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.8" r=".85" fill="currentColor" stroke="none"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    shop: '<path d="M4 10h16l-1 10H5L4 10Zm4 0V8a4 4 0 0 1 8 0v2"/>',
    popup:
      '<path d="M3 8l2-4h14l2 4-1 4c-1 .8-2 .8-3 0-1.4 1-2.6 1-4 0-1.4 1-2.6 1-4 0-1.4 1-2.6 1-4 0l-2-4Zm2 5v7h14v-7"/>',
    cafe: '<path d="M4 9h13v5c0 4-3 6-6 6s-7-2-7-6V9Zm13 1h2a2.5 2.5 0 0 1 0 5h-2M8 4v2m4-3v3"/>',
    culture: '<path d="m3 8 9-5 9 5H3Zm2 11h14M7 10v6m5-6v6m5-6v6M3 21h18"/>',
    walk: '<path d="M12 2 6 10h3l-5 6h7v5h2v-5h7l-5-6h3L12 2Z"/>',
    food: '<path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18m12 0V3c-4 2-5 9 0 9"/>',
    other: '<circle cx="12" cy="12" r="7"/>',
    all: '<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
    heart:
      '<path d="M20.8 5.9c-2.5-2.8-6.2-2.3-8.8.7-2.6-3-6.3-3.5-8.8-.7-2.3 3 .1 6.3 1.7 8L12 21l7.1-7.1c1.6-1.7 4-5 1.7-8Z"/>',
    bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
    book: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m3-12h5m-5 4h4"/>',
    route:
      '<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M8 6h7a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h7"/>',
    danduriAI: '<g transform="scale(.375)" stroke="none"><path d="M28 7C14.9 7 5 15.4 5 27c0 6.7 3.5 12.3 9 16.1L12 51l10.5-5.2c1.8.4 3.6.6 5.5.6 12.9 0 23-8 23-19.4C51 15.4 41.1 7 28 7Z" fill="#442843"/> <path d="M37.7 18.2c-12.6 0-22.8 8.4-22.8 19.1 0 10.8 10.2 19.1 22.8 19.1 2.6 0 5.1-.4 7.4-1.1L55 60l-1.4-8.2c4.3-3.5 6.9-8.6 6.9-14.5 0-10.7-10.2-19.1-22.8-19.1z" fill="#AE3A66" stroke="#FFFCFA" stroke-width="2.7" stroke-linejoin="round"/> <path d="M37.5 30.1c-3.7-5.2-11.1-2.1-10.9 3.2.2 4.8 6.2 9 10.9 12.2 4.7-3.2 10.7-7.4 10.9-12.2.2-5.3-7.2-8.4-10.9-3.2z" fill="#FFFCFA"/></g>',
    sparkle:
      '<path d="m13 3 2.1 5.9L21 11l-5.9 2.1L13 19l-2.1-5.9L5 11l5.9-2.1L13 3ZM4.5 15.5v5m-2.5-2.5h5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    aim: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    link: '<path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 1 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 1 0 6 6l2-2"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18m-6 4h6v4h-6a2 2 0 0 1 0-4Z"/>',
    experience: '<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
    pen: '<path d="m4 16-1 5 5-1L20 8l-4-4L4 16Zm9-9 4 4"/>',
    share: '<path d="M12 15V3m-4 4 4-4 4 4M5 12v8h14v-8"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
    external: '<path d="M13 3h8v8m0-8L10 14m-2-9H4v15h15v-4"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    grip: '<path d="M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1" stroke-width="3"/>',
    trash: '<path d="M3 6h18M9 6V4h6v2M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
    back: '<path d="m14 5-7 7 7 7"/>',
    image:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8" r="1.3"/>',
  },
  S = (e, t = 20) =>
    '<svg aria-hidden="true" width="' +
    t +
    '" height="' +
    t +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
    (Wa[e] || Wa.pin) +
    "</svg>",
  h = (e) =>
    String(e != null ? e : "").replace(
      /[&<>"']/g,
      (t) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[t],
    ),
  O = h,
  ut = (e) => {
    try {
      let t = new URL(e);
      return t.protocol === "https:" && !t.username && !t.password ? t.href : "";
    } catch (t) {
      return "";
    }
  },
  T = (e, t) =>
    ut(e) ? '<a class="textlink" data-ext href="' + O(ut(e)) + '">' + h(t) + S("external", 14) + "</a>" : "";
var Fs = {
    shop: "#ab4367",
    cafe: "#a25d36",
    popup: "#6e5292",
    culture: "#5c6395",
    walk: "#467560",
    food: "#a64b42",
    other: "#615462",
  },
  pt = 111200,
  _e = class {
    constructor(t, a) {
      var o, i, r;
      ((this.el = t),
        Object.assign(this, a),
        (this.data =
          ((o = window.DanduriMaps) == null ? void 0 : o[this.area]) ||
          ((i = window.DanduriMaps) == null ? void 0 : i.seoul)));
      let s = this.start || ((r = this.data) == null ? void 0 : r.center);
      ((this.pose = this.pose || { lng: s[0], lat: s[1], scale: 3.5 }),
        (this.canvas = t.querySelector("canvas")),
        (this.markers = t.querySelector(".markers")),
        (this.pointers = new Map()),
        (this.listeners = new AbortController()));
      for (let l of ["pointerdown", "pointermove", "pointerup", "pointercancel"])
        t.addEventListener(l, (c) => this.pointer(c), { signal: this.listeners.signal });
      (t.addEventListener(
        "wheel",
        (l) => {
          l.ctrlKey && (l.preventDefault(), this.zoom(l.deltaY > 0 ? 1.2 : 0.83));
        },
        { passive: !1, signal: this.listeners.signal },
      ),
        (this.resized = new ResizeObserver(() => this.paint())),
        this.resized.observe(t),
        this.paint());
    }
    destroy() {
      (this.resized.disconnect(), this.listeners.abort());
    }
    zoom(t) {
      var a;
      ((this.pose.scale = Math.min(
        this.data === ((a = window.DanduriMaps) == null ? void 0 : a.seoul) ? 90 : 12,
        Math.max(0.65, this.pose.scale * t),
      )),
        this.paint());
    }
    recenter(t) {
      ((this.pose.lng = t.lng), (this.pose.lat = t.lat), this.bound(), this.paint());
    }
    bound() {
      var a;
      if (this.el.id === "j-map") {
        this.area = journeyArea(this.el,this.pose);
        this.data = window.DanduriMaps[this.area];
      }
      let t = (a = this.data) == null ? void 0 : a.bbox;
      t &&
        ((this.pose.lng = Math.min(t[2], Math.max(t[0], this.pose.lng))),
        (this.pose.lat = Math.min(t[3], Math.max(t[1], this.pose.lat))));
    }
    local(t) {
      let a = this.el.getBoundingClientRect();
      return [t.clientX - a.left, t.clientY - a.top];
    }
    pointer(t) {
      if (t.type === "pointerdown") {
        if (t.target.closest("button,a")) return;
        (this.el.setPointerCapture(t.pointerId),
          this.pointers.set(t.pointerId, this.local(t)),
          (this.moved = !1),
          (this.pinch = 0));
        return;
      }
      let a = this.pointers.get(t.pointerId);
      if (!a) return;
      let s = this.local(t);
      if (t.type === "pointermove") {
        if (this.pointers.size >= 2) {
          let o = [...this.pointers.entries()].find(([r]) => r !== t.pointerId)[1],
            i = Math.hypot(o[0] - s[0], o[1] - s[1]);
          (this.pinch > 0 && i > 10 && this.zoom(this.pinch / i), (this.pinch = i), (this.moved = !0));
        } else {
          let o = s[0] - a[0],
            i = s[1] - a[1];
          (o || i) &&
            ((this.pose.lng -= (o * this.pose.scale) / this.lon),
            (this.pose.lat += (i * this.pose.scale) / pt),
            (this.moved = !0),
            this.bound(),
            this.paint());
        }
        this.pointers.set(t.pointerId, s);
      } else
        (this.pointers.delete(t.pointerId),
          (this.pinch = 0),
          t.type === "pointerup" &&
            !this.moved &&
            this.onMapPoint &&
            this.onMapPoint({
              lng: this.pose.lng + ((s[0] - this.w / 2) * this.pose.scale) / this.lon,
              lat: this.pose.lat - ((s[1] - this.h / 2) * this.pose.scale) / pt,
            }));
    }
    paint() {
      var j, v, I, M, P;
      let t = this.el.clientWidth,
        a = this.el.clientHeight;
      if (t < 5 || a < 5) return;
      ((this.w = t), (this.h = a), (this.lon = pt * Math.cos((this.pose.lat * Math.PI) / 180)));
      let s = Math.min(devicePixelRatio || 1, 2),
        o = this.canvas;
      (o.width !== Math.round(t * s) || o.height !== Math.round(a * s)) &&
        ((o.width = Math.round(t * s)), (o.height = Math.round(a * s)));
      let i = o.getContext("2d");
      (i.setTransform(s, 0, 0, s, 0, 0), (i.fillStyle = "#f1ebe2"), i.fillRect(0, 0, t, a));
      let { lng: r, lat: l, scale: c } = this.pose,
        p = this.lon,
        d = (g) => ((g - r) * p) / c + t / 2,
        y = (g) => ((l - g) * pt) / c + a / 2;
      if (this.data) {
        if (!this.data.geomBounds) {
          this.data.geomBounds = {};
          for (let [A, L] of Object.entries(this.data.layers))
            this.data.geomBounds[A] = L.map((V) => {
              let ee = 1 / 0,
                D = 1 / 0,
                oe = -1 / 0,
                W = -1 / 0;
              for (let te of V)
                ((ee = Math.min(ee, te[0])),
                  (oe = Math.max(oe, te[0])),
                  (D = Math.min(D, te[1])),
                  (W = Math.max(W, te[1])));
              return [ee, D, oe, W];
            });
        }
        let g = (A, L, V, ee) => {
          let D = this.data.layers[A] || [],
            oe = this.data.geomBounds[A] || [];
          (i.beginPath(),
            D.forEach((W, te) => {
              let re = oe[te];
              if (
                !(!W.length || d(re[0]) > t + 10 || d(re[2]) < -10 || y(re[3]) > a + 10 || y(re[1]) < -10)
              ) {
                i.moveTo(d(W[0][0]), y(W[0][1]));
                for (let ie = 1; ie < W.length; ie++) i.lineTo(d(W[ie][0]), y(W[ie][1]));
                L && i.closePath();
              }
            }),
            L && ((i.fillStyle = L), i.fill("evenodd")),
            V && ((i.strokeStyle = V), (i.lineWidth = ee), i.stroke()));
        };
        ((i.lineCap = "round"),
          (i.lineJoin = "round"),
          g("park", "#cbdac3"),
          g("water", "#b2d6d5"),
          g("river", null, "#abd0cc", 2),
          g("building", "#e4dbcf"),
          g("path", null, "#fdfaf3", 1.65),
          g("road", null, "#dcd1c5", 4.5),
          g("road", null, "#fffaf1", 3.2),
          g("major", null, "#ddc5a8", 7.1),
          g("major", null, "#fff0d0", 5.1),
          i.setLineDash([4, 3]),
          g("rail", null, "#b8abb0", 1.35),
          i.setLineDash([]));
      }
      ((j = this.route) == null ? void 0 : j.length) > 1 &&
        (i.beginPath(),
        this.route.forEach((g, A) => (A ? i.lineTo(d(g.lng), y(g.lat)) : i.moveTo(d(g.lng), y(g.lat)))),
        (i.lineWidth = 2.4),
        (i.strokeStyle = "#a13763"),
        i.setLineDash([5, 5]),
        i.stroke(),
        i.setLineDash([]));
      let b = this.places
          .map((g, A) => ({ p: g, i: A, px: d(g.lng), py: y(g.lat) }))
          .filter((g) => g.px >= -9 && g.px <= t + 9 && g.py >= 8 && g.py <= a - 12),
        m = [],
        x = (g) => m.some((A) => g[0] < A[2] && g[2] > A[0] && g[1] < A[3] && g[3] > A[1]),
        C = [];
      if(this.coursePins){
        const groups=[];
        for(const item of b){
          const hits=groups.filter(group=>group.some(old=>Math.abs(old.px-item.px)<88&&Math.abs(old.py-item.py)<48));
          const merged=[item,...hits.flat()].sort((a,b)=>a.i-b.i);
          for(const hit of hits)groups.splice(groups.indexOf(hit),1);
          groups.push(merged);
        }
        for(const group of groups){
          const first=group[0],active=group.findIndex(item=>item.p.id===this.active),
            next=group[(active+1)%group.length],label=group.map(item=>item.i+1).join("·");
          C.push('<button type="button" class="course-map-group'+(active>=0?' chosen':'')+'" aria-pressed="'+(active>=0)+'" aria-label="'+label+'번 장소 지도 핀'+(group.length>1?'. 다음 장소 선택':'')+'" data-place="'+h(next.p.id)+'" style="left:'+first.px+'px;top:'+first.py+'px">'+label+'</button>');
          m.push([first.px-44,first.py-24,first.px+44,first.py+24]);
        }
        b=[];
      }
      b.sort((g, A) => +(A.p.id === this.active) - +(g.p.id === this.active));
      const occupied = [];
      for (let { p: g, i: A, px: L, py: V } of b) {
        if (this.el.id === "j-map") {
          if (occupied.some(([x,y]) => Math.abs(x-L) < 44 && Math.abs(y-V) < 44)) continue;
          occupied.push([L,V]);
        }
        let ee = g.id === this.active,
          D = g.short || g.name,
          oe = t - L >= L ? "right" : "left",
          W = Math.min(112, D.length * 10 + 12),
          te = oe === "right" ? [L - 14, V - 23, L + 16 + W, V + 10] : [L - 16 - W, V - 23, L + 14, V + 10],
          re = ee || (!x(te) && m.length < 4);
        m.push(re ? te : [L - 13, V - 20, L + 13, V + 8]);
        let ie =
          (I = (v = this.route) == null ? void 0 : v.findIndex((tt) => tt.id === g.id)) != null ? I : -1;
        C.push(
          '<button type="button" aria-label="' +
            h(g.name) +
            ' \uC9C0\uB3C4 \uD540" data-place="' +
            h(g.id) +
            '" class="marker ' +
            (ee ? "chosen " : "") +
            (re ? "with-label " : "") +
            oe +
            '" style="left:' +
            L +
            "px;top:" +
            V +
            "px;--pin:" +
            Fs[g.group] +
            '"><i>' +
            (ie >= 0 ? ie + 1 : S(g.group, 15)) +
            "</i>" +
            (re ? "<span>" + h(D) + "</span>" : "") +
            "</button>",
        );
      }
      ((i.textAlign = "center"), (i.strokeStyle = "rgba(249,245,235,.94)"), (i.lineWidth = 3));
      for (let g of ((M = this.data) == null ? void 0 : M.labels) || []) {
        let A = d(g.lng),
          L = y(g.lat);
        if (A < 26 || A > t - 26 || L < 16 || L > a - 32 || !g.name || g.name.length > 19) continue;
        let V = [A - g.name.length * 4.8, L - 9, A + g.name.length * 4.8, L + 5];
        if (
          !x(V) &&
          (m.push(V),
          (i.font = "500 10px sans-serif"),
          (i.fillStyle = "#756d65"),
          i.strokeText(g.name, A, L),
          i.fillText(g.name, A, L),
          m.length > 28)
        )
          break;
      }
      ((this.markers.innerHTML = C.reverse().join("")), (P = this.onPose) == null || P.call(this, this.pose));
    }
  };
