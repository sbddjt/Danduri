var ma = [
  {
    id: "osm-w237615585",
    canonicalId: "seoul-museum-of-craft-art",
    name: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",
    addressKey: "\uC885\uB85C\uAD6C\uC728\uACE1\uB85C3\uAE384",
    distanceMetres: 71,
  },
  {
    id: "osm-n13673804401",
    canonicalId: "point-of-view-seoul",
    name: "Point Of View",
    addressKey: "\uC131\uB3D9\uAD6C\uC5F0\uBB34\uC7A5\uAE3818",
    distanceMetres: 1,
  },
];
var ys = new Map(ma.map((e) => [e.id, e.canonicalId])),
  K = (e) => ys.get(e) || e,
  xt = (e) =>
    String(e || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s·(),._-]/g, ""),
  Os = (e) => {
    let t = String(e || "").match(/([가-힣A-Za-z0-9·.-]+(?:대로|로|길))\s*(\d+(?:-\d+)?)(?!\d)/);
    return t ? xt(t[1]) + " " + t[2] : "";
  };
function At(e) {
  let t = xt(e.name),
    a = xt(e.branch);
  a && !t.includes(a) && (t += a);
  let s = Os(e.address);
  return t && s ? t + "|" + s : "";
}
function Ls(e, t) {
  let a = At(e);
  if (!a || a !== At(t)) return !1;
  const floor = place => String(place.address || "").match(/(?:지하|지상|지|B)?\s*\d{1,2}\s*층/i)?.[0]
    .replace(/\s|지상/g, "").replace(/^(지하|지|B)/i, "-");
  const first = floor(e), second = floor(t);
  if (first && second && first !== second) return false;
  let s = (e.lat - t.lat) * 111200,
    o = (e.lng - t.lng) * 88500;
  return s * s + o * o <= 2500;
}
function Le(e) {
  let t = new Set(),
    a = new Map(),
    s = [];
  for (let o of e) {
    let i = K(o.id);
    if (t.has(i)) continue;
    t.add(i);
    let r = At(o),
      l = r && a.get(r);
    (l && l.some((c) => Ls(c, o))) || (r && (l ? l.push(o) : a.set(r, [o])), s.push(o));
  }
  return s;
}
var B = {
  gangnam: {
    name: "\uAC15\uB0A8\uAD6C",
    district: "\uAC15\uB0A8\uAD6C",
    center: [127.03778, 37.51209],
    cover: "gallery",
  },
  gangdong: {
    name: "\uAC15\uB3D9\uAD6C",
    district: "\uAC15\uB3D9\uAD6C",
    center: [127.13816, 37.54166],
    cover: "gallery",
  },
  gangbuk: {
    name: "\uAC15\uBD81\uAD6C",
    district: "\uAC15\uBD81\uAD6C",
    center: [127.02414, 37.63175],
    cover: "gallery",
  },
  gangseo: {
    name: "\uAC15\uC11C\uAD6C",
    district: "\uAC15\uC11C\uAD6C",
    center: [126.85146, 37.55262],
    cover: "gallery",
  },
  gwanak: {
    name: "\uAD00\uC545\uAD6C",
    district: "\uAD00\uC545\uAD6C",
    center: [126.93931, 37.48079],
    cover: "gallery",
  },
  gwangjin: {
    name: "\uAD11\uC9C4\uAD6C",
    district: "\uAD11\uC9C4\uAD6C",
    center: [127.07752, 37.54974],
    cover: "gallery",
  },
  guro: {
    name: "\uAD6C\uB85C\uAD6C",
    district: "\uAD6C\uB85C\uAD6C",
    center: [126.86044, 37.49122],
    cover: "gallery",
  },
  geumcheon: {
    name: "\uAE08\uCC9C\uAD6C",
    district: "\uAE08\uCC9C\uAD6C",
    center: [126.89897, 37.46259],
    cover: "gallery",
  },
  nowon: {
    name: "\uB178\uC6D0\uAD6C",
    district: "\uB178\uC6D0\uAD6C",
    center: [127.07007, 37.62346],
    cover: "gallery",
  },
  dobong: {
    name: "\uB3C4\uBD09\uAD6C",
    district: "\uB3C4\uBD09\uAD6C",
    center: [127.03407, 37.64697],
    cover: "gallery",
  },
  dongdaemun: {
    name: "\uB3D9\uB300\uBB38\uAD6C",
    district: "\uB3D9\uB300\uBB38\uAD6C",
    center: [127.05373, 37.58116],
    cover: "gallery",
  },
  dongjak: {
    name: "\uB3D9\uC791\uAD6C",
    district: "\uB3D9\uC791\uAD6C",
    center: [126.95014, 37.50121],
    cover: "gallery",
  },
  mapo: {
    name: "\uB9C8\uD3EC\uAD6C",
    district: "\uB9C8\uD3EC\uAD6C",
    center: [126.92464, 37.5544],
    cover: "gallery",
  },
  seodaemun: {
    name: "\uC11C\uB300\uBB38\uAD6C",
    district: "\uC11C\uB300\uBB38\uAD6C",
    center: [126.93776, 37.57181],
    cover: "gallery",
  },
  seocho: {
    name: "\uC11C\uCD08\uAD6C",
    district: "\uC11C\uCD08\uAD6C",
    center: [127.01729, 37.4897],
    cover: "gallery",
  },
  seongdong: {
    name: "\uC131\uB3D9\uAD6C",
    district: "\uC131\uB3D9\uAD6C",
    center: [127.04409, 37.55183],
    cover: "gallery",
  },
  seongbuk: {
    name: "\uC131\uBD81\uAD6C",
    district: "\uC131\uBD81\uAD6C",
    center: [127.03065, 37.60106],
    cover: "gallery",
  },
  songpa: {
    name: "\uC1A1\uD30C\uAD6C",
    district: "\uC1A1\uD30C\uAD6C",
    center: [127.11798, 37.5027],
    cover: "gallery",
  },
  yangcheon: {
    name: "\uC591\uCC9C\uAD6C",
    district: "\uC591\uCC9C\uAD6C",
    center: [126.87636, 37.53935],
    cover: "gallery",
  },
  yeongdeungpo: {
    name: "\uC601\uB4F1\uD3EC\uAD6C",
    district: "\uC601\uB4F1\uD3EC\uAD6C",
    center: [126.90837, 37.52135],
    cover: "gallery",
  },
  yongsan: {
    name: "\uC6A9\uC0B0\uAD6C",
    district: "\uC6A9\uC0B0\uAD6C",
    center: [126.98446, 37.53663],
    cover: "gallery",
  },
  eunpyeong: {
    name: "\uC740\uD3C9\uAD6C",
    district: "\uC740\uD3C9\uAD6C",
    center: [126.92031, 37.61685],
    cover: "gallery",
  },
  jongno: {
    name: "\uC885\uB85C\uAD6C",
    district: "\uC885\uB85C\uAD6C",
    center: [126.98753, 37.57758],
    cover: "gallery",
  },
  jung: { name: "\uC911\uAD6C", district: "\uC911\uAD6C", center: [126.99081, 37.56315], cover: "gallery" },
  jungnang: {
    name: "\uC911\uB791\uAD6C",
    district: "\uC911\uB791\uAD6C",
    center: [127.08737, 37.59009],
    cover: "gallery",
  },
};
var ye = (e) =>
    String(e || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\s.,·()_-]/g, ""),
  be = (e) => /^osm-[nwr]\d{1,16}$/.test(e);
function As(e) {
  return be(e)
    ? "https://www.openstreetmap.org/" + { n: "node", w: "way", r: "relation" }[e[4]] + "/" + e.slice(5)
    : "";
}
function Ss([e, t, a, s, o, i, r, l, c, p, d]) {
  return {
    id: e,
    name: t,
    area: a,
    group: s,
    lat: o,
    lng: i,
    address: r,
    branch: l,
    neighborhood: c,
    categoryLabel: p,
    aliases: d,
    district: B[a].name,
    sourceLabel: "OpenStreetMap",
    sourceUrl: As(e),
  };
}
var he = (e) => (e.branch && !ye(e.name).includes(ye(e.branch)) ? e.name + " " + e.branch : e.name),
  St = {
    카페: "cafe",
    커피: "cafe",
    맛집: "food",
    음식점: "food",
    식당: "food",
    전시: "exhibition",
    체험: "experience",
    공방: "experience",
    박물관: "culture",
    소품: "shop",
    소품샵: "shop",
    쇼핑: "shop",
    문구: "shop",
    팝업: "popup",
    산책: "walk",
  },
  Ut = {
    food: "\uB9DB\uC9D1",
    cafe: "\uCE74\uD398",
    exhibition: "\uC804\uC2DC",
    shop: "\uC18C\uD488\uC0F5",
    popup: "\uD31D\uC5C5",
    experience: "\uCCB4\uD5D8",
    walk: "\uC0B0\uCC45",
    culture: "\uBB38\uD654\uC2DC\uC124",
  };
function st(e, t, a = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" })) {
  var o, i, r, l;
  if (!t || t === "all" || ((o = e.facets) != null && o.includes(t))) return !0;
  let s = [e.categoryLabel, ...(e.tags || [])].join(" ");
  return t === "popup"
    ? (((i = e.event) == null ? void 0 : i.kind) === "popup" && e.event.start <= a && a <= e.event.end) ||
        e.popupKind === "venue" ||
        e.group === "popup"
    : t === "exhibition"
      ? (((r = e.event) == null ? void 0 : r.kind) === "exhibition" &&
          e.event.start <= a &&
          a <= e.event.end) ||
        /전시|갤러리|미술관/.test(s)
      : t === "experience"
        ? e.group === "experience" || /체험|공방|워크숍|만들기/.test(s)
        : e.group === t || ((l = e.secondaryGroups) == null ? void 0 : l.includes(t));
}
const venueRadiusMeters = 5000;
function venueDistance(center, place) {
  if (!Number.isFinite(place?.lat) || !Number.isFinite(place?.lng) ||
      Math.abs(place.lat) > 90 || Math.abs(place.lng) > 180) return Infinity;
  const distance = Q(center, place);
  return Number.isFinite(distance) ? distance : Infinity;
}
// Filter before merging so a duplicate outside the selected area cannot hide an in-area result.
function venueRadiusResults(rows, center, sort = "distance", deduplicate = true) {
  if (!center) return deduplicate ? Le(rows) : rows;
  const distances = new Map();
  const scoped = rows.filter(place => {
    const meters = venueDistance(center, place);
    if (meters > venueRadiusMeters) return false;
    distances.set(place, meters);
    return true;
  });
  const unique = deduplicate ? Le(scoped) : scoped;
  if (sort === "distance") unique.sort((a,b) => distances.get(a) - distances.get(b));
  return unique.map(place => ({...place, distance_m: Math.round(distances.get(place))}));
}
// Text evidence only, matching backend/venue_search.py. Never infer a map center.
function venueAreaText(place, area) {
  const district = B[place.area]?.district;
  if (!district || (place.district && place.district !== district)) return false;
  if (area === district) return true;
  if (be(place.id) && place.neighborhood === area) return true;
  // Keep previously verified address/branch fallbacks scoped to their original districts.
  if (!["홍대","연남동","망원동","서교동","성수동2가"].includes(area)) return false;
  if (place.area !== (area === "성수동2가" ? "seongdong" : "mapo")) return false;
  if (area === "홍대") return (place.branch || "").startsWith("홍대") || /홍대[가-힣0-9]*점$/.test(ye(place.name));
  return [place.neighborhood,place.locality,place.address].join(" ").split(/[\s,()]+/).includes(area);
}
function Mt(e, t = "", a = "", s = "", o = 32, {center = null, sort = "relevance"} = {}) {
  var d, y;
  const parts = String(t).trim().toLowerCase().split(/\s+/);
  const literal = parts.length > 1 && parts.some(word=>["근처","주변","인근"].includes(word)) ? ye(t) : "";
  const relation = literal && /^(홍대|[가-힣0-9]+[동가구]) (근처|주변|인근) (카페|맛집|식당|음식점)$/.exec(parts.join(" "));
  if (relation && s && s !== "all" && s !== St[relation[3]]) return [];
  const named = relation && Object.keys(B).find(key=>B[key].district===relation[1]);
  if (named && a && a !== named && a !== B[named].district) return [];
  let i = (relation ? [relation[1],relation[3]] : parts)
      .filter(
        (b) => b && !["\uC11C\uC6B8", "\uC11C\uC6B8\uC2DC", "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC"].includes(b),
      ),
    r = i.map(ye),
    l = [],
    c = ((d = B[a]) == null ? void 0 : d.name) || a,
    p = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  for (let b of e) {
    if (relation && ((named && b.area !== named) || (a && B[b.area]?.district !== c))) continue;
    if ((a && b.district !== c && b.area !== a && !String(b.address || "").includes(c)) || !st(b, s, p))
      continue;
    const meters = center ? venueDistance(center, b) : 0;
    if (center && meters > venueRadiusMeters) continue;
    // With no search terms, skip string normalization entirely.
    if (!i.length) {
      l.push({p: b, score: be(b.id) ? 0 : 6, meters});
      continue;
    }
    const exact = literal && (ye(b.name) === literal || ye(he(b)) === literal);
    if (relation && !st(b, St[relation[3]], p)) continue;
    if (literal && !exact && !(relation && venueAreaText(b,relation[1]))) continue;
    let m = ye(he(b)),
      x = b.aliases || [],
      C = ye(b.address),
      j = ye((b.neighborhood || "") + (b.locality || "") + (b.district || (named && B[named].district) || "")),
      v = ye([b.categoryLabel, ...(b.tags || [])].join(" ")),
      I = exact ? 200 : 0,
      M = !0;
    for (let P = 0; P < i.length; P++) {
      let g = r[P],
        A = 0;
      if (
        (m === g
          ? (A = 90)
          : m.startsWith(g)
            ? (A = 65)
            : m.includes(g)
              ? (A = 52)
              : x.some((L) => ye(L).includes(g))
                ? (A = 42)
                : j.includes(g) || C.includes(g)
                  ? (A = 20)
                  : (v.includes(g) ||
                      (St[g] && st(b, St[g], p)) ||
                      ((y = b.secondaryGroups) != null && y.includes(St[g]))) &&
                    (A = 16),
        !A)
      ) {
        M = !1;
        break;
      }
      I += A;
    }
    M && l.push({ p: b, score: I + (be(b.id) ? 0 : 6), meters });
  }
  return Le(
    l.sort((b, m) => (center && sort === "distance" ? b.meters - m.meters : 0) ||
      m.score - b.score || b.p.name.localeCompare(m.p.name, "ko")).map((b) => b.p),
  ).slice(0, o);
}
var at,
  ot = [];
function ke() {
  return (
    at ||
      (at = fetch("./search/index.json")
        .then((e) => {
          if (!e.ok)
            throw Error(
              "\uC11C\uC6B8 \uC7A5\uC18C \uBAA9\uB85D\uC744 \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694.",
            );
          return e.json();
        })
        .then((e) => ((ot = e.map(Ss)), ot))
        .catch((e) => {
          throw ((at = null), e);
        })),
    at
  );
}
function $() {
  return ot;
}
function ga(e) {
  return be(e) ? ot.find((t) => t.id === e) : void 0;
}
var fa = [
  {
    id: "field-bukchon-books",
    title:
      "\uB3C5\uB9BD\uC6B4\uB3D9 \uC5ED\uC0AC\uB3C4, \uB178\uBCA8\uBB38\uD559\uC0C1\uC758 \uAC10\uB3D9\uB3C4! \uB73B\uAE4A\uC740 \uBD81\uCD0C \uCF54\uC2A4 \uC81C\uC548",
    area: "\uC885\uB85C \xB7 \uBD81\uCD0C",
    category: "\uC804\uC2DC\xB7\uBB38\uD654",
    cover: "bukchon",
    stops: [
      "\uC548\uAD6D\uC5ED 1\uBC88 \uCD9C\uAD6C",
      "\uAC10\uACE0\uB2F9\uAE38",
      "\uC815\uB3C5\uB3C4\uC11C\uAD00",
      "\uD654\uAC1C\uAE38 \uB3C5\uB9BD\uC6B4\uB3D9\uAC00\uC758 \uAE38",
    ],
    author: "\uAE40\uC9C0\uC5F0",
    publication: "\uB0B4 \uC190\uC548\uC5D0 \uC11C\uC6B8 \xB7 \uC2DC\uBBFC\uAE30\uC790",
    date: "2026-11-12",
    url: "https://mediahub.seoul.go.kr/archives/2019982",
    description:
      "\uC548\uAD6D\uC5ED\uC5D0\uC11C \uACE8\uBAA9\uC744 \uB530\uB77C \uC815\uB3C5\uB3C4\uC11C\uAD00\uC758 \uB178\uBCA8\uBB38\uD559\uB77C\uC6B4\uC9C0\uB97C \uB4E4\uC5EC\uB2E4\uBCF4\uACE0, \uD654\uAC1C\uAE38\uC758 \uB3C5\uB9BD\uC6B4\uB3D9\uAC00 \uBCBD\uD654\uAE4C\uC9C0 \uC774\uC5B4 \uAC78\uC740 \uAE30\uB85D\uC774\uC5D0\uC694.",
  },
  {
    id: "field-mangwon-bridge",
    title:
      "\uC120\uC720\uB3C4\uACF5\uC6D0\uC5D0\uC11C \uB9DD\uC6D0\uC2DC\uC7A5\uAE4C\uC9C0\u2026\uC11C\uC6B8\uC758 \uB9E4\uB825 \uB2F4\uC740 2km \uCF54\uC2A4!",
    area: "\uB9C8\uD3EC \xB7 \uB9DD\uC6D0",
    category: "\uB3D9\uB124 \uC0B0\uCC45",
    cover: "mangwon",
    stops: [
      "\uC120\uC720\uB3C4\uACF5\uC6D0",
      "\uC591\uD654\uB300\uAD50",
      "\uB9DD\uC6D0\uD55C\uAC15\uACF5\uC6D0",
      "\uB9DD\uC6D0\uC2DC\uC7A5",
    ],
    author: "\uC774\uBD09\uB355",
    publication: "\uB0B4 \uC190\uC548\uC5D0 \uC11C\uC6B8 \xB7 \uC2DC\uBBFC\uAE30\uC790",
    date: "2026-06-02",
    url: "https://mediahub.seoul.go.kr/archives/2018289",
    description:
      "\uC120\uC720\uB3C4\uACF5\uC6D0\uC758 \uC61B \uC815\uC218\uC7A5 \uD48D\uACBD\uC5D0\uC11C \uCD9C\uBC1C\uD574 \uAC15\uC744 \uAC74\uB108\uACE0, \uB9DD\uC6D0\uC2DC\uC7A5 \uBA39\uAC70\uB9AC \uACE8\uBAA9\uAE4C\uC9C0 \uC0AC\uC9C4\uC73C\uB85C \uB0A8\uAE34 \uBD04 \uC0B0\uCC45\uC774\uC5D0\uC694.",
  },
  {
    id: "field-seochon-alleys",
    title:
      "\uBD04 \uC0B0\uCC45 \uCF54\uC2A4 \uCD94\uCC9C! \uC608\uC220\uACFC \uC774\uC57C\uAE30\uAC00 \uC788\uB294 \uC11C\uCD0C \uACE8\uBAA9 \uC5EC\uD589",
    area: "\uC885\uB85C \xB7 \uC11C\uCD0C",
    category: "\uB3D9\uB124 \uC0B0\uCC45",
    cover: "books",
    stops: [
      "\uC11C\uCD0C \uC138\uC885\uB9C8\uC744",
      "\uD1B5\uC778\uC2DC\uC7A5",
      "\uC0C1\uCD0C\uC7AC",
      "\uC218\uC131\uB3D9\uACC4\uACE1",
      "\uC774\uC0C1\uC758 \uC9D1",
    ],
    author: "\uAE40\uC5F0\uD76C",
    publication: "\uB0B4 \uC190\uC548\uC5D0 \uC11C\uC6B8 \xB7 \uC2DC\uBBFC\uAE30\uC790",
    date: "2026-03-30",
    url: "https://mediahub.seoul.go.kr/archives/2017570",
    description:
      "\uBB38\uD654\uD574\uC124\uC0AC\uC640 \uD568\uAED8 \uD1B5\uC778\uC2DC\uC7A5\uC5D0\uC11C \uC778\uC655\uC0B0 \uC790\uB77D\uAE4C\uC9C0 \uC62C\uB77C\uAC04 \uB4A4, \uC608\uC220\uAC00\uB4E4\uC774 \uC0B4\uC558\uB358 \uACE8\uBAA9\uC73C\uB85C \uB0B4\uB824\uC628 \uD558\uB8E8\uC608\uC694.",
  },
];
var R = (e, t, a, s, o) => ({ name: e, minutes: t, cost: a, indoor: s, note: o }),
  xe = (e, t, a, s, o, i, r, l) => ({
    id: e,
    title: t,
    area: a,
    category: s,
    cover: o,
    summary: i,
    tip: r,
    stops: l,
    editorial: !0,
    parent: "",
  }),
  xo = [
    xe(
      "bukchon",
      "\uBD81\uCD0C \uACE8\uBAA9\uC744 \uAC77\uB294 \uB290\uAE0B\uD55C \uC624\uD6C4",
      "\uC885\uB85C \xB7 \uBD81\uCD0C",
      "\uB3D9\uB124 \uC0B0\uCC45",
      "bukchon",
      "\uD55C\uC625 \uCC98\uB9C8 \uC544\uB798 \uACE8\uBAA9\uBD80\uD130 \uC791\uC740 \uC804\uC2DC\uAE4C\uC9C0, \uCC9C\uCC9C\uD788 \uAC78\uC73C\uBA70 \uC218\uC9D1\uD558\uB294 \uBD81\uCD0C\uC758 \uC7A5\uBA74\uB4E4.",
      "\uB450 \uC2DC\uAC04\uB9CC \uC788\uB2E4\uBA74 \uC804\uC2DC\uC640 \uACE8\uBAA9 \uC0B0\uCC45\uC744 \uB0A8\uACA8\uBCF4\uC138\uC694. \uD55C\uC625 \uC8FC\uAC70\uC9C0\uB294 \uAD00\uB78C \uAC00\uB2A5 \uC2DC\uAC04\uACFC \uD604\uC7A5 \uC548\uB0B4\uB97C \uBA3C\uC800 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
      [
        R(
          "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",
          60,
          0,
          !0,
          "\uC11C\uB85C \uAC00\uC7A5 \uB9C8\uC74C\uC5D0 \uB4E0 \uACF5\uC608\uD488\uC744 \uD558\uB098\uC529 \uACE8\uB77C\uBCF4\uC138\uC694.",
        ),
        R(
          "\uBD81\uCD0C\uBB38\uD654\uC13C\uD130",
          40,
          0,
          !1,
          "\uD55C\uC625\uC758 \uB9C8\uB2F9\uACFC \uCC98\uB9C8\uB97C \uC0B4\uD3B4\uBD10\uC694.",
        ),
        R(
          "\uC815\uB3C5\uB3C4\uC11C\uAD00",
          35,
          0,
          !1,
          "\uBCA4\uCE58\uC5D0\uC11C \uC7A0\uC2DC \uC26C\uBA74\uC11C \uC624\uB298 \uCC0D\uC740 \uC0AC\uC9C4\uC744 \uACE8\uB77C\uC694.",
        ),
        R(
          "\uC548\uAD6D\uC5ED \uCE74\uD398 \uAC70\uB9AC",
          45,
          18e3,
          !0,
          "\uB9C8\uC74C\uC5D0 \uB4DC\uB294 \uCC3B\uC9D1\uC744 \uACE8\uB77C \uB9C8\uBB34\uB9AC\uD574\uC694.",
        ),
      ],
    ),
    xe(
      "yeonnam",
      "\uC5F0\uB0A8\uC5D0\uC11C \uCEE4\uD53C \uD55C \uC794, \uC0B0\uCC45 \uD55C \uBC14\uD034",
      "\uB9C8\uD3EC \xB7 \uC5F0\uB0A8",
      "\uB9DB\uC9D1\xB7\uCE74\uD398",
      "yeonnam",
      "\uB098\uBB34 \uADF8\uB298\uC744 \uB530\uB77C \uAC77\uB2E4\uAC00 \uC791\uC740 \uCE74\uD398\uC5D0 \uBA38\uBB34\uB294 \uC5F0\uB0A8\uC758 \uBC18\uB098\uC808.",
      "\uACBD\uC758\uC120\uC232\uAE38\uC774 \uBD90\uBE44\uBA74 \uC5F0\uB0A8\uB3D9 \uC548\uCABD \uACE8\uBAA9\uC744 \uBA3C\uC800 \uAC77\uACE0, \uB3CC\uC544\uC624\uB294 \uAE38\uC5D0 \uC9E7\uAC8C \uB4E4\uB7EC\uBCF4\uC138\uC694.",
      [
        R(
          "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9",
          45,
          0,
          !1,
          "\uACF5\uC6D0\uC5D0\uC11C \uC624\uB298 \uAC78\uC744 \uBC29\uD5A5\uC744 \uACE8\uB77C\uC694.",
        ),
        R(
          "\uC5F0\uB0A8\uB3D9 \uCE74\uD398\uAC70\uB9AC",
          60,
          18e3,
          !0,
          "\uCC3D\uAC00\uC5D0 \uC549\uC544 \uC7A0\uAE50 \uC26C\uC5B4\uAC00\uC694.",
        ),
        R(
          "\uB3D9\uC9C4\uC2DC\uC7A5",
          45,
          12e3,
          !0,
          "\uACE8\uBAA9\uC744 \uB458\uB7EC\uBCF4\uBA70 \uD568\uAED8 \uB098\uB20C \uAC04\uC2DD\uC744 \uACE8\uB77C\uC694.",
        ),
      ],
    ),
    xe(
      "seongsu",
      "\uC624\uB798\uB41C \uBCBD\uB3CC\uAE38\uC5D0\uC11C \uB9CC\uB09C \uC131\uC218",
      "\uC131\uB3D9 \xB7 \uC131\uC218",
      "\uC804\uC2DC\xB7\uBB38\uD654",
      "seongsu",
      "\uBD89\uC740 \uBCBD\uB3CC \uC0AC\uC774\uB97C \uAC77\uACE0 \uCDE8\uD5A5\uC774 \uB2F4\uAE34 \uBB3C\uAC74\uACFC \uC804\uC2DC\uB97C \uBC1C\uACAC\uD574\uC694.",
      "\uD31D\uC5C5\uC740 \uD68C\uCC28\uB9C8\uB2E4 \uC6B4\uC601\uC77C\uC774 \uB2EC\uB77C\uC694. \uCD9C\uBC1C \uC804 \uAC00\uACE0 \uC2F6\uC740 \uACF5\uAC04\uC758 \uACF5\uC9C0\uB97C \uD655\uC778\uD574 \uBCF4\uC138\uC694.",
      [
        R(
          "\uC131\uC218\uC5F0\uBC29",
          50,
          0,
          !0,
          "\uC624\uB798\uB41C \uAC74\uBB3C \uC548\uC758 \uC791\uC740 \uAC00\uAC8C\uB4E4\uC744 \uB458\uB7EC\uBD10\uC694.",
        ),
        R(
          "\uC5F0\uBB34\uC7A5\uAE38",
          40,
          0,
          !1,
          "\uBD89\uC740 \uBCBD\uB3CC\uAE38\uC744 \uCC9C\uCC9C\uD788 \uAC78\uC5B4\uC694.",
        ),
        R(
          "\uC131\uC218\uB3D9 \uCE74\uD398\uAC70\uB9AC",
          60,
          22e3,
          !0,
          "\uAC01\uC790\uC758 \uCDE8\uD5A5\uC744 \uB2EE\uC740 \uB514\uC800\uD2B8\uB97C \uACE8\uB77C\uC694.",
        ),
      ],
    ),
    xe(
      "mangwon",
      "\uB9DD\uC6D0\uC5D0\uC11C \uB178\uC744\uC744 \uAE30\uB2E4\uB9AC\uB294 \uC2DC\uAC04",
      "\uB9C8\uD3EC \xB7 \uB9DD\uC6D0",
      "\uB3D9\uB124 \uC0B0\uCC45",
      "mangwon",
      "\uC2DC\uC7A5\uC5D0\uC11C \uAC04\uC2DD\uC744 \uCC59\uACA8 \uD55C\uAC15\uC5D0 \uC549\uC544 \uB178\uC744\uC744 \uAE30\uB2E4\uB9AC\uB294 \uC0B0\uCC45 \uCF54\uC2A4.",
      "\uB3D7\uC790\uB9AC\uAC00 \uC5C6\uC5B4\uB3C4 \uAC15\uBCC0 \uBCA4\uCE58\uC5D0\uC11C \uC7A0\uC2DC \uBA38\uBB3C \uC218 \uC788\uC5B4\uC694. \uD574 \uC9C0\uB294 \uC2DC\uAC01\uC5D0 \uB9DE\uCDB0 \uC2DC\uC7A5\uBD80\uD130 \uB4E4\uB7EC\uBCF4\uC138\uC694.",
      [
        R(
          "\uB9DD\uC6D0\uC2DC\uC7A5",
          45,
          16e3,
          !0,
          "\uC2DC\uC7A5 \uC548\uC5D0\uC11C \uAC04\uC2DD\uC744 \uB098\uB220 \uACE8\uB77C\uC694.",
        ),
        R(
          "\uB9DD\uB9AC\uB2E8\uAE38",
          35,
          8e3,
          !1,
          "\uC791\uC740 \uAC00\uAC8C\uB97C \uB458\uB7EC\uBCF4\uBA70 \uAC15\uBCC0\uC73C\uB85C \uD5A5\uD574\uC694.",
        ),
        R(
          "\uB9DD\uC6D0\uD55C\uAC15\uACF5\uC6D0",
          70,
          0,
          !1,
          "\uAC15\uBCC0\uC5D0\uC11C \uC624\uB298 \uBCF8 \uC0C9\uC744 \uC0AC\uC9C4\uC73C\uB85C \uB0A8\uACA8\uC694.",
        ),
      ],
    ),
    xe(
      "books",
      "\uC11C\uCD0C\uC758 \uC624\uB798\uB41C \uC11C\uC810\uACFC \uC2DC\uC7A5 \uACE8\uBAA9",
      "\uC885\uB85C \xB7 \uC11C\uCD0C",
      "\uCDE8\uBBF8\xB7\uCCB4\uD5D8",
      "books",
      "\uB300\uC624\uC11C\uC810\uACFC \uD1B5\uC778\uC2DC\uC7A5\uC744 \uC9C0\uB098 \uACE8\uBAA9 \uD48D\uACBD\uC744 \uB458\uB7EC\uBCF4\uB294 \uC11C\uCD0C \uB098\uB4E4\uC774.",
      "\uC624\uB798\uB41C \uC11C\uC810 \uAC74\uBB3C\uC744 \uBA3C\uC800 \uB458\uB7EC\uBCF4\uACE0 \uD1B5\uC778\uC2DC\uC7A5\uC5D0\uC11C\uB294 \uD568\uAED8 \uB098\uB20C \uBA39\uAC70\uB9AC\uB97C \uACE8\uB77C\uBCF4\uC138\uC694.",
      [
        R(
          "\uB300\uC624\uC11C\uC810",
          35,
          12e3,
          !0,
          "\uC601\uC5C5 \uC548\uB0B4\uB97C \uD655\uC778\uD558\uACE0 \uC624\uB798\uB41C \uC11C\uC810\uC744 \uB9CC\uB098\uBD10\uC694.",
        ),
        R(
          "\uD1B5\uC778\uC2DC\uC7A5",
          45,
          14e3,
          !0,
          "\uB458\uC774 \uB098\uB220 \uBA39\uC744 \uC810\uC2EC\uC744 \uACE8\uB77C\uC694.",
        ),
        R(
          "\uC11C\uCD0C \uC138\uC885\uB9C8\uC744",
          40,
          0,
          !1,
          "\uC870\uC6A9\uD55C \uACE8\uBAA9\uC744 \uCC9C\uCC9C\uD788 \uAC78\uC5B4\uBD10\uC694.",
        ),
      ],
    ),
    xe(
      "gallery",
      "\uBE44 \uC624\uB294 \uB0A0, \uC804\uC2DC \uD55C \uD3B8\uACFC \uAE34 \uB300\uD654",
      "\uC885\uB85C \xB7 \uC0BC\uCCAD",
      "\uC804\uC2DC\xB7\uBB38\uD654",
      "gallery",
      "\uC804\uC2DC\uC7A5 \uC548\uC5D0\uC11C \uCDE8\uD5A5\uC744 \uB098\uB204\uACE0 \uB530\uB73B\uD55C \uCC28\uC640 \uD568\uAED8 \uC5EC\uC6B4\uC744 \uB0A8\uACA8\uC694.",
      "\uD2B9\uBCC4\uC804\uC740 \uC608\uB9E4\uC640 \uC785\uC7A5\uB8CC\uAC00 \uB2E4\uB97C \uC218 \uC788\uC5B4\uC694. \uAC00\uAE30 \uC804\uC5D0 \uC6D0\uD558\uB294 \uC804\uC2DC\uC758 \uACF5\uC2DD \uC548\uB0B4\uB97C \uD655\uC778\uD558\uC138\uC694.",
      [
        R(
          "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",
          80,
          12e3,
          !0,
          "\uC791\uD488 \uC55E\uC5D0 \uC7A0\uAE50 \uBA48\uCDB0 \uC11C\uB85C\uC758 \uAC10\uC0C1\uC744 \uB098\uB220\uC694.",
        ),
        R(
          "\uC0BC\uCCAD\uB3D9 \uCE74\uD398\uAC70\uB9AC",
          55,
          18e3,
          !0,
          "\uC624\uB298 \uAC00\uC7A5 \uC624\uB798 \uBC14\uB77C\uBCF8 \uC791\uD488\uC744 \uC774\uC57C\uAE30\uD574\uC694.",
        ),
      ],
    ),
    xe(
      "seongsu-art",
      "\uC131\uC218\uC5D0\uC11C \uC804\uC2DC \uD55C \uD3B8, \uCEE4\uD53C \uD55C \uC794",
      "\uC131\uB3D9 \xB7 \uC131\uC218",
      "\uC804\uC2DC\xB7\uBB38\uD654",
      "gallery",
      "\uC11C\uC6B8\uC232\uC5ED \uADFC\uCC98 \uB514\uBBA4\uC9C0\uC5C4\uC5D0\uC11C \uC804\uC2DC\uB97C \uBCF4\uACE0 \uC131\uC218\uB3D9 \uCE74\uD398\uC5D0\uC11C \uC774\uC57C\uAE30\uD558\uB294 \uC624\uD6C4\uC608\uC694.",
      "\uB514\uBBA4\uC9C0\uC5C4 \uACF5\uC2DD \uC77C\uC815\uC5D0\uC11C \uC804\uC2DC \uAE30\uAC04\uACFC \uC694\uAE08\uC744 \uD655\uC778\uD55C \uB4A4 \uCE74\uD398\uC5D0 \uAC08 \uC2DC\uAC04\uC744 \uB9DE\uCDB0\uBCF4\uC138\uC694.",
      [
        R(
          "\uB514\uBBA4\uC9C0\uC5C4",
          80,
          -1,
          !0,
          "\uACF5\uC2DD \uC608\uB9E4 \uC77C\uC815\uC5D0\uC11C \uB514\uBBA4\uC9C0\uC5C4 \uC804\uC2DC\uB97C \uACE8\uB77C\uC694.",
        ),
        R(
          "\uC131\uC218\uB3D9 \uCE74\uD398\uAC70\uB9AC",
          50,
          22e3,
          !0,
          "\uBC29\uAE08 \uBCF8 \uC804\uC2DC\uC5D0\uC11C \uAE30\uC5B5\uC5D0 \uB0A8\uB294 \uC7A5\uBA74\uC744 \uC774\uC57C\uAE30\uD574\uC694.",
        ),
      ],
    ),
  ],
  Ao = fa.map((e) => ({
    id: e.id,
    title: e.title,
    area: e.area,
    category: e.category,
    cover: e.cover,
    editorial: !0,
    summary: e.description,
    tip: "",
    parent: "",
    stops: e.stops.map((t) => ({
      name: t,
      minutes: 0,
      cost: -1,
      indoor: /상촌재|이상의 집|도서관/.test(t),
      note: "",
    })),
  }));
var ba = {
  indoors: [
    "\uBE44 \uC624\uB294 \uB0A0 \uC2E4\uB0B4\uC5D0\uC11C \uC26C\uACE0 \uC2F6\uC5B4",
    "\uCDA5\uACE0 \uBC14\uB78C \uB9CE\uC774 \uBD88 \uB54C \uB530\uB73B\uD55C \uC2E4\uB0B4",
    "\uD587\uBE5B \uD53C\uD574\uC11C \uAC74\uBB3C \uC548\uC5D0\uC11C \uB180\uACE0 \uC2F6\uC5B4",
    "\uC548 \uAC77\uACE0 \uC549\uC544\uC11C \uAE34 \uB300\uD654",
    "\uBE44\uC640\uB3C4 \uC88B\uC740 \uC2E4\uB0B4 \uB370\uC774\uD2B8",
    "\uB0A0\uC528 \uC0C1\uAD00\uC5C6\uC774 \uC2E4\uB0B4 \uC704\uC8FC",
  ],
  walk: [
    "\uD55C\uAC15 \uD53C\uD06C\uB2C9 \uC0B0\uCC45\uD558\uAE30",
    "\uACE8\uBAA9\uAE38 \uCC9C\uCC9C\uD788 \uAC77\uACE0 \uC2F6\uC5B4",
    "\uC57C\uC678 \uACF5\uC6D0\uC5D0\uC11C \uAC77\uAE30",
    "\uB178\uC744 \uBCF4\uBA70 \uBC14\uB78C \uC42C\uAE30",
    "\uD478\uB987\uD55C \uAE38 \uB530\uB77C \uC0AC\uC9C4 \uC0B0\uCC45",
    "\uAC15\uBCC0\uC5D0\uC11C \uB3D7\uC790\uB9AC \uD3B4\uACE0 \uC57C\uC678 \uB098\uB4E4\uC774",
  ],
  cafe: [
    "\uB9DB\uC788\uB294 \uCEE4\uD53C \uB514\uC800\uD2B8 \uBA39\uACE0 \uC2F6\uC5B4",
    "\uB2EC\uB2EC\uD55C \uCE74\uD398 \uD22C\uC5B4",
    "\uC870\uC6A9\uD55C \uCC3B\uC9D1\uC5D0\uC11C \uD55C \uC794",
    "\uBA39\uAC70\uB9AC \uC2DC\uC7A5 \uB9DB\uC9D1 \uBA39\uBC29",
    "\uBE0C\uB7F0\uCE58 \uBE75 \uCF00\uC774\uD06C\uC640 \uCEE4\uD53C",
    "\uC608\uC05C \uCE74\uD398\uC5D0\uC11C \uC218\uB2E4 \uB5A8\uAE30",
  ],
  art: [
    "\uC804\uC2DC \uBCF4\uACE0 \uBB38\uD654\uC0DD\uD65C",
    "\uBBF8\uC220\uAD00\uC774\uB098 \uBC15\uBB3C\uAD00 \uAD00\uB78C",
    "\uC791\uD488\uACFC \uB514\uC790\uC778 \uAC10\uC0C1",
    "\uAC24\uB7EC\uB9AC\uC5D0\uC11C \uC608\uC220 \uC804\uC2DC\uD68C",
    "\uACF5\uC608 \uC804\uC2DC \uBCF4\uB7EC \uAC00\uACE0 \uC2F6\uC5B4",
    "\uADFC\uB300 \uAC74\uCD95\uACFC \uBB38\uD654\uACF5\uAC04",
  ],
  hobby: [
    "\uC791\uC740 \uB3C5\uB9BD\uC11C\uC810\uC5D0\uC11C \uCC45 \uAD6C\uACBD",
    "\uCC45\uBC29 \uC18C\uD488\uC20D \uCDE8\uD5A5 \uD0D0\uC0C9",
    "\uACF5\uBC29\uC5D0\uC11C \uCCB4\uD5D8\uD558\uACE0 \uC2F6\uC5B4",
    "\uAC19\uC774 \uCDE8\uBBF8 \uB9CC\uB4E4\uAE30",
    "\uCC45 \uACE8\uB77C\uC8FC\uAE30 \uB3C5\uC11C",
    "\uD5A5\uC218 \uB9CC\uB4E4\uAE30 \uCCB4\uD5D8",
  ],
};
function ka(e) {
  let t = [];
  for (let a of e
    .toLowerCase()
    .split(/[^가-힣a-z0-9]+/)
    .filter(Boolean)) {
    t.push(a);
    for (let s = 0; s < a.length - 1; s++) t.push(a.slice(s, s + 2));
  }
  return t;
}
var Pt = Object.keys(ba),
  It = Object.fromEntries(Pt.map((e) => [e, new Map()])),
  jt = new Set(),
  Ct = {};
for (let e of Pt) {
  Ct[e] = 0;
  for (let t of ka(ba[e].join(" "))) (jt.add(t), It[e].set(t, (It[e].get(t) || 0) + 1), Ct[e]++);
}
function va(e) {
  let t = ka(e).filter((s) => jt.has(s));
  if (!t.length) return "";
  let a = Pt.map((s) => [
    s,
    t.reduce((o, i) => o + Math.log(((It[s].get(i) || 0) + 1) / (Ct[s] + jt.size)), 0),
  ]).sort((s, o) => o[1] - s[1]);
  return a[0][1] - a[1][1] >= 0.35 ? a[0][0] : "";
}
function wa(e) {
  let t = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 },
    a = e
      .replace(/,/g, "")
      .replace(/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?=시간)/g, (l, c) => String(t[c])),
    s = a.match(/(\d+(?:\.\d+)?)\s*시간(?:\s*(\d+)\s*분)?/),
    o = a.match(/(\d+)\s*분/),
    i = a.match(/(\d+(?:\.\d+)?)\s*(만|천)\s*원?/),
    r = a.match(/(\d+)\s*원/);
  return {
    time: s ? Number(s[1]) * 60 + Number(s[2] || 0) : o ? Number(o[1]) : null,
    cost: i ? Number(i[1]) * (i[2] === "\uB9CC" ? 1e4 : 1e3) : r ? Number(r[1]) : null,
  };
}
var le = {
    shop: "\uC18C\uD488\uC0F5",
    cafe: "\uCE74\uD398",
    popup: "\uD31D\uC5C5 \uACF5\uAC04",
    culture: "\uC804\uC2DC\xB7\uBB38\uD654",
    experience: "\uCCB4\uD5D8",
    walk: "\uC0B0\uCC45",
    food: "\uB9DB\uC9D1",
    other: "\uAE30\uD0C0",
  },
  G = {
    ...B,
    seongsu: {
      name: "\uC131\uC218",
      district: "\uC131\uB3D9\uAD6C",
      center: [127.0538, 37.5448],
      cover: "seongsu",
    },
    hongdae: {
      name: "\uD64D\uB300\xB7\uC5F0\uB0A8",
      district: "\uB9C8\uD3EC\uAD6C",
      center: [126.9248, 37.5556],
      cover: "yeonnam",
    },
    anguk: {
      name: "\uC548\uAD6D\xB7\uBD81\uCD0C",
      district: "\uC885\uB85C\uAD6C",
      center: [126.9843, 37.578],
      cover: "bukchon",
    },
  },
  ya = {
    popup: /팝업|팝업스토어|한정 행사|popup/i,
    shop: /문구|소품|편집숍|편집샵|쇼핑|선물|스티커|서점|책방/,
    cafe: /커피|카페|디저트|케이크|차 한잔|브런치/,
    experience: /체험|공방|워크숍|만들기/,
    culture: /전시|공예|미술|문화|박물관/,
    walk: /산책|공원|걷|걷기|야외|숲길/,
    food: /식사|밥집|저녁밥|점심밥|맛집/,
  },
  xa = (e) =>
    String(e || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^a-z0-9가-힣]/g, "");
function rt(e) {
  return /성수|서울숲|뚝섬/.test(e)
    ? "seongsu"
    : /홍대|연남|서교|홍익/.test(e)
      ? "hongdae"
      : /안국|북촌|삼청|인사동/.test(e)
        ? "anguk"
        : "";
}
function Us(e) {
  let t = String(e || "").match(/https?:\/\/[^\s<>"'\u3000]+/gi) || [];
  for (let a of t)
    try {
      let s = new URL(a.replace(/[.,)\]】]+$/g, ""));
      if (
        s.protocol !== "https:" ||
        s.username ||
        s.password ||
        s.port ||
        !/^(www\.|m\.)?instagram\.com$/i.test(s.hostname)
      )
        continue;
      let o = s.pathname.match(/^\/(p|reel|reels|tv|share\/(?:p|reel|r))\/([A-Za-z0-9_-]{2,85})\/?$/);
      if (o) return "https://www.instagram.com/" + o[1] + "/" + o[2] + "/";
    } catch (s) {}
  return "";
}
function ce(value) {
  const instagram = Us(value);
  if (instagram) return instagram;
  return [...String(value).matchAll(mapShareUrls)].map((match) => mapSavedUrl(match[0])).find(Boolean) || "";
}
var Oa = (e) => {
  let t = [e.name, ...(e.aliases || [])],
    a = e.name.replace(/(?:\s+(?:서교본점|성수점|안국점|연남점|본점|서울|성수|안국|연남|북촌))$/, "");
  return (
    a.length >= 2 && t.push(a),
    e.instagram &&
      t.push(
        String(e.instagram)
          .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
          .replace(/\/.*$/, ""),
      ),
    [...new Set(t.map(xa).filter((s) => s.length >= 2))]
  );
};
function Aa(e, t) {
  let a = xa(String(e).replace(/https?:\/\/\S+/gi, " "));
  return a.length < 2
    ? []
    : t
        .map((s) => {
          let o = Oa(s).filter((c) => a.includes(c) || (c.includes(a) && a.length >= 2));
          if (o.length)
            return {
              p: s,
              score:
                10 + Math.max(...o.map((c) => Math.min(c.length, a.length))) + (rt(e) === s.area ? 2 : 0),
            };
          let i = (c) => new Set([...c].slice(1).map((p, d) => c.slice(d, d + 2))),
            r = i(a),
            l = 0;
          for (let c of Oa(s)) {
            let p = i(c),
              d = [...p].filter((y) => r.has(y)).length;
            d >= 2 && (l = Math.max(l, (d / p.size) * 0.68 + (d / Math.max(r.size, 1)) * 0.32));
          }
          return { p: s, score: l >= 0.65 ? l : 0 };
        })
        .filter((s) => s.score > 0)
        .sort((s, o) => o.score - s.score)
        .slice(0, 5)
        .map((s) => s.p);
}
var Q = (e, t) => {
    let a = Math.PI / 180,
      s = (t.lat - e.lat) * a,
      o = (t.lng - e.lng) * a,
      i = Math.sin(s / 2) ** 2 + Math.cos(e.lat * a) * Math.cos(t.lat * a) * Math.sin(o / 2) ** 2;
    return 12742e3 * Math.asin(Math.min(1, Math.sqrt(i)));
  },
  Ke = (e) => e.slice(1).reduce((t, a, s) => t + Q(e[s], a), 0),
  Vt = (e) => (e >= 1e3 ? (e / 1e3).toFixed(1) + " km" : Math.max(0, Math.round(e / 10) * 10) + " m"),
  La = { hobby: "shop", cafe: "cafe", art: "culture", walk: "walk" };
function Et(e, t = new Date().toISOString().slice(0, 10)) {
  var i;
  let a = {
      walk: [35, 0],
      shop: [35, 0],
      cafe: [45, 18e3],
      culture: [55, 12e3],
      food: [55, 32e3],
      popup: [40, null],
      experience: [60, null],
      other: [40, null],
    },
    [s, o] = a[e.group] || a.other;
  return {
    minutes: s,
    cost:
      (((i = e.event) == null ? void 0 : i.admission) === "\uBB34\uB8CC" &&
        e.event.start <= t &&
        t <= e.event.end) ||
      e.id === "seoul-museum-of-craft-art"
        ? 0
        : o,
  };
}
function Dt(e, t) {
  var o;
  if (e.area === t) return !0;
  let a = G[t];
  return !a || (e.district || ((o = G[e.area]) == null ? void 0 : o.district)) !== a.district
    ? !1
    : !!B[t] || Q(e, { lng: a.center[0], lat: a.center[1] }) < 2100;
}
function Sa(e, t, a, s, o, i = 3, r = {}) {
  var na, la;
  let l = wa(o),
    c = { time: (na = r.time) != null ? na : l.time, cost: (la = r.cost) != null ? la : l.cost },
    p = r.date || "",
    d = Object.keys(ya).filter((w) => ya[w].test(o)),
    y = va(o),
    b = d.length ? d : La[y] ? [La[y]] : [],
    m = /실내|비 오는|비가|우천|추운/.test(o) || y === "indoors",
    x = (w) => new Set((w || []).map(K)),
    C = x(r.skip),
    j = Le(
      e.filter((w) => {
        var ne;
        return (
          Dt(w, t) &&
          !C.has(K(w.id)) &&
          (!m || w.group !== "walk" || K(w.id) === K(a)) &&
          (!p ||
            !((ne = w.closedWeekdays) != null && ne.includes(new Date(p + "T12:00:00+09:00").getUTCDay())))
        );
      }),
    ).map((w) => {
      var Ne;
      return ((Ne = w.event) == null ? void 0 : Ne.kind) === "popup" &&
        (!p || (w.event.start <= p && p <= w.event.end)) &&
        b.includes("popup")
        ? { ...w, group: "popup" }
        : w;
    }),
    v = x(r.common),
    I = x(r.mine),
    M = x(r.partner),
    P = x(r.visited),
    g = x(s),
    A = (w) => g.has(K(w.id)),
    L = (w) =>
      (b.includes(w.group) ? 6 : 0) +
      (A(w) ? 3 : 0) +
      (v.has(K(w.id)) ? 24 : 0) +
      (I.has(K(w.id)) || M.has(K(w.id)) ? 3 : 0) -
      (P.has(K(w.id)) && !v.has(K(w.id)) ? 4 : 0),
    V = a ? j.find((w) => K(w.id) === K(a)) : null;
  if (a && !V)
    return {
      list: [],
      reason:
        "\uC120\uD0DD\uD55C \uB0A0\uC774\uB098 \uB3D9\uB124\uC5D0 \uC774 \uCD9C\uBC1C\uC9C0\uB97C \uCD94\uCC9C\uD560 \uC218 \uC5C6\uC5B4\uC694.",
    };
  let ee = V ? [V] : [...j].sort((w, ne) => L(ne) - L(w)).slice(0, 14),
    D = [],
    oe = -1 / 0;
  for (let w of ee) {
    let ne = j
        .filter((J) => J.id !== w.id && Q(w, J) <= 2400)
        .sort((J, Be) => L(Be) - L(J) || Q(w, J) - Q(w, Be))
        .slice(0, 10),
      Ne = (J, Be, Lt, ca, da, ua) => {
        if (
          (c.time != null && ca + Math.ceil((Lt * 1.25) / 65) > c.time) ||
          (c.cost != null && (ua || da > c.cost))
        )
          return;
        let pa = new Set(J.map((Z) => Z.group)),
          ks = b.filter((Z) => pa.has(Z)).length,
          ha =
            J.length * 25 +
            ks * 16 +
            J.reduce((Z, Te) => Z + L(Te), 0) +
            (J.some((Z) => I.has(K(Z.id))) && J.some((Z) => M.has(K(Z.id))) ? 6 : 0) +
            pa.size * 2.5 -
            Lt / 360 +
            (A(w) ? 1 : 0);
        if ((ha > oe && ((oe = ha), (D = J)), !(J.length >= i)))
          for (let Z of Be) {
            let Te = Et(Z, p || void 0);
            Ne(
              [...J, Z],
              Be.filter((vs) => vs !== Z),
              Lt + Q(J.at(-1), Z),
              ca + Te.minutes,
              da + (Te.cost || 0),
              ua || Te.cost == null,
            );
          }
      },
      Ot = Et(w, p || void 0);
    Ne([w], ne, 0, Ot.minutes, Ot.cost || 0, Ot.cost == null);
  }
  let W = new Set(D.map((w) => w.group)),
    te = b.filter((w) => W.has(w)).map((w) => le[w]),
    re = D.find((w) => v.has(K(w.id))),
    ie = D.map((w) => Et(w, p || void 0)),
    tt = ie.reduce((w, ne) => w + ne.minutes, 0),
    bs = ie.some((w) => w.cost == null) ? null : ie.reduce((w, ne) => w + ne.cost, 0);
  return {
    list: D,
    explanation: re
      ? "\uB458 \uB2E4 \uAC00\uACE0 \uC2F6\uC5B4 \uD55C " +
        re.name +
        " \uC8FC\uBCC0\uC5D0\uC11C \uCF54\uC2A4\uB97C \uACE8\uB790\uC5B4\uC694."
      : D.some((w) => I.has(K(w.id))) && D.some((w) => M.has(K(w.id)))
        ? "\uAC01\uC790\uAC00 \uD568\uAED8 \uB2F4\uC740 \uC7A5\uC18C\uB97C \uD55C \uCF54\uC2A4\uC5D0 \uB2F4\uC558\uC5B4\uC694."
        : "",
    minutes: tt + Math.ceil((Ke(D) * 1.25) / 65),
    stayMinutes: tt,
    walkMinutes: Math.ceil((Ke(D) * 1.25) / 65),
    cost: bs,
    reason: D.length
      ? [
          te.length ? te.join("\xB7") + " \uCDE8\uD5A5" : "\uC120\uD0DD\uD55C \uB3D9\uB124",
          m ? "\uC2E4\uB0B4 \uC6B0\uC120" : "",
          D.some(A) ? "\uC800\uC7A5\uD55C \uC7A5\uC18C \uBC18\uC601" : "",
          D.some((w) => v.has(K(w.id))) ? "\uB458 \uB2E4 \uD558\uD2B8\uD55C \uC7A5\uC18C" : "",
          "\uC9E7\uC740 \uC9C1\uC120 \uB3D9\uC120",
        ]
          .filter(Boolean)
          .join(" \xB7 ")
      : "\uC870\uAC74\uC5D0 \uB9DE\uB294 \uC7A5\uC18C\uAC00 \uC5C6\uC5B4\uC694. \uC2DC\uAC04\xB7\uC608\uC0B0 \uB610\uB294 \uCD9C\uBC1C\uC9C0\uB97C \uC870\uC815\uD574 \uC8FC\uC138\uC694.",
    unmatched: b.filter((w) => !W.has(w)).map((w) => le[w]),
  };
}
function Nt(e) {
  return e.custom
    ? {
        id: e.id,
        name: e.name.slice(0, 45),
        area: e.area,
        group: e.group,
        lat: +e.lat.toFixed(5),
        lng: +e.lng.toFixed(5),
      }
    : e.id;
}
function it(e, t) {
  if (!e.startsWith("#course=") || e.length > 11e3) return null;
  try {
    let a = JSON.parse(decodeURIComponent(e.slice(8)));
    if (!Array.isArray(a.stops) || !a.stops.length || a.stops.length > 10) return null;
    let s = [];
    for (let o of a.stops) {
      let i = typeof o == "string" ? t.find((r) => r.id === o) : null;
      if (
        (!i &&
          o &&
          typeof o == "object" &&
          /^pin-[a-z0-9-]{5,72}$/i.test(o.id) &&
          typeof o.name == "string" &&
          o.name.trim() &&
          Object.hasOwn(G, o.area) &&
          Object.hasOwn(le, o.group) &&
          Number.isFinite(o.lat) &&
          Number.isFinite(o.lng) &&
          Q({ lat: G[o.area].center[1], lng: G[o.area].center[0] }, o) < (B[o.area] ? 12e3 : 7e3) &&
          (i = {
            id: o.id,
            name: o.name.trim().slice(0, 45),
            group: o.group,
            area: o.area,
            lat: o.lat,
            lng: o.lng,
            custom: !0,
          }),
        !i)
      )
        return null;
      s.some((r) => r.id === i.id) || s.push(i);
    }
    return {
      title: String(a.title || "\uB458\uC774 \uAC08 \uCF54\uC2A4").slice(0, 72),
      stops: s,
      publicNote: a.origin === "visit" && typeof a.note == "string" ? a.note.slice(0, 240) : "",
      origin: a.origin === "visit" ? "visit" : "plan",
    };
  } catch (a) {
    return null;
  }
}
var Ua = [
  {
    url: "https://www.instagram.com/reel/DVxIlHRiZeH/",
    placeId: "seoul-park-467517a65e56",
    venue: "\uBB38\uD654\uBE44\uCD95\uAE30\uC9C0",
    sourceUrl: "https://parks.seoul.go.kr/story/news/detailView.do?bIdx=3698&key=2604070028",
    sourceLabel: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC815\uC6D0\uB3C4\uC2DC \uC11C\uC6B8",
    verifiedAt: "2026-11-20",
    note: "\uC11C\uC6B8\uC2DC \uACF5\uC6D0 \uACF5\uC9C0\uAC00 \uD2B9\uBCC4\uC804 \uC7A5\uC18C\uB97C \uBB38\uD654\uBE44\uCD95\uAE30\uC9C0 T4\xB7T5\uB85C \uBA85\uC2DC\uD558\uACE0 \uC774 \uB9B4\uC2A4\uB97C \uC9C1\uC811 \uC5F0\uACB0\uD55C\uB2E4. \uC9C0\uB09C \uC804\uC2DC\uC758 \uAC1C\uCD5C \uC7A5\uC18C\uB9CC \uD655\uC778.",
  },
  {
    url: "https://www.instagram.com/p/C5YDhc6rIoH/",
    placeId: "osm-w299797614",
    venue: "KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 (\uC2DC\uB124\uB9C8)",
    sourceUrl: "https://www.sangsangmadang.com/promotion/detail/698",
    sourceLabel: "KT&G \uC0C1\uC0C1\uB9C8\uB2F9",
    verifiedAt: "2026-11-20",
    note: "\uD64D\uB300 \uC2DC\uB124\uB9C8\uC758 \uBC30\uC6B0\uC804 \uC548\uB0B4\uAC00 \uC774 \uAC8C\uC2DC\uBB3C\uC744 \uC9C1\uC811 \uC5F0\uACB0\uD55C\uB2E4. \uC9C0\uBC88 \uC9C0\uC810 \uD63C\uB3D9\uC744 \uD53C\uD558\uAE30 \uC704\uD574 \uB9C8\uD3EC\uAD6C \uC5B4\uC6B8\uB9C8\uB2F9\uB85C 65\uC758 \uC0C1\uC0C1\uB9C8\uB2F9 \uAC74\uBB3C\uC5D0 \uC5F0\uACB0\uD55C\uB2E4. \uC9C0\uB09C \uC0C1\uC601\uC758 \uAC1C\uCD5C \uC7A5\uC18C\uB9CC \uD655\uC778.",
  },
];
var Re = (e) =>
    String(e || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^a-z0-9가-힣]/g, ""),
  Bt = new WeakMap(),
  Is = new Set([
    "\uC2A4\uD0C0\uBC85\uC2A4",
    "\uD22C\uC378\uD50C\uB808\uC774\uC2A4",
    "\uB370\uC774\uD2B8",
    "\uB9DB\uC9D1\uCD94\uCC9C",
    "\uCE74\uD398\uCD94\uCC9C",
    "\uCE74\uD398",
    "\uC74C\uC2DD\uC810",
    "\uC18C\uD488\uC0F5",
  ]);
function js(e) {
  if (Bt.has(e)) return Bt.get(e);
  let t = new Map();
  for (let a of e)
    for (let s of new Set([a.name, ...(a.aliases || [])].map(Re))) {
      if (s.length < 2 || s.length > 54) continue;
      let o = t.get(s) || [];
      (o.push(a), t.set(s, o));
    }
  return (Bt.set(e, t), t);
}
var Ma = (e) => ce(e).replace("/reels/", "/reel/");
function Ia(e, t, a, s, o) {
  let i = Ma(e);
  if (i) {
    let v = a.find((g) => g.place && Ma(g.url) === i),
      I = Ua.find((g) => g.url === i),
      M = v && s(v.place);
    if (M)
      return {
        choices: [M],
        selected: M,
        reason: "\uC804\uC5D0 \uC774 \uB9C1\uD06C\uC640 \uD568\uAED8 \uB2F4\uC740 \uC7A5\uC18C\uC608\uC694.",
      };
    let P = I && s(I.placeId);
    if (P)
      return {
        choices: [P],
        selected: P,
        reason:
          "\uC6B4\uC601\uCC98\uAC00 \uC774 \uAC8C\uC2DC\uBB3C\uC5D0 \uC548\uB0B4\uD55C \uC7A5\uC18C\uC608\uC694.",
        source: I.sourceUrl,
      };
  }
  let r = Re(t).slice(0, 500);
  if (!r) return { choices: [] };
  let l = new Set(
      String(t)
        .toLowerCase()
        .split(/[^가-힣a-z0-9]+/i)
        .map(Re),
    ),
    c = new Map();
  for (let v of o) {
    let I = js(v);
    for (let M = 0; M < r.length; M++)
      for (let P = 2; P <= Math.min(54, r.length - M); P++) {
        let g = r.slice(M, M + P);
        if (Is.has(g) || (P <= 3 && !l.has(g))) continue;
        let A = I.get(g);
        if (A)
          for (let L of A) {
            let V = [L.address, L.branch, L.neighborhood, L.district].filter(
                (D) => Re(D).length >= 2 && r.includes(Re(D)),
              ).length,
              ee = c.get(L.id);
            (!ee || g.length > ee.length) && c.set(L.id, { p: L, name: g, length: P, relevance: V });
          }
      }
  }
  let p = [...c.values()],
    d = [...new Set(p.map((v) => v.name))],
    y = p.filter((v) => !d.some((I) => I !== v.name && I.includes(v.name)));
  y.sort((v, I) => I.relevance - v.relevance || I.length - v.length);
  let b = Le(y.map((v) => v.p)),
    m = y[0],
    x = m && y.every((v) => v.name === m.name),
    C = m && Le(y.filter((v) => v.relevance === m.relevance).map((v) => v.p)),
    j = b.length === 1 || (x && m.relevance > 0 && C.length === 1) ? b[0] : null;
  return {
    choices: b.slice(0, 5),
    selected: j,
    reason: "\uACF5\uC720\uD55C \uAE00\uC5D0\uC11C \uCC3E\uC740 \uC7A5\uC18C\uC608\uC694.",
  };
}
var ja = [
  {
    id: "seoul-park-a5f98e6194f6",
    name: "\uAD81\uC0B0\uADFC\uB9B0\uACF5\uC6D0",
    area: "gangseo",
    district: "\uAC15\uC11C\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uC11C\uAD6C \uAC00\uC591\uB3D9 \uC0B04-7",
    lat: 37.5735645,
    lng: 126.838952,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/park/detailView.do?pIdx=54&tabTarget=1&key=2604070019",
    sources: [
      {
        providerId: "seoul-park-a5f98e6194f6",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-195d17eb803a",
    name: "\uAE38\uB3D9\uC0DD\uD0DC\uACF5\uC6D0",
    area: "gangdong",
    district: "\uAC15\uB3D9\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB3D9\uAD6C \uCC9C\uD638\uB300\uB85C 1291(\uAE38\uB3D9\uC0DD\uD0DC\uACF5\uC6D0)",
    lat: 37.5403935,
    lng: 127.1547791,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300010",
    sources: [
      {
        providerId: "seoul-park-195d17eb803a",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-2894711befd8",
    name: "\uB099\uC0B0\uADFC\uB9B0\uACF5\uC6D0",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: ["\uB099\uC0B0\uACF5\uC6D0"],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uB099\uC0B0\uAE38 41 (\uC6B0) 03085",
    lat: 37.580477,
    lng: 127.007587,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300011",
    sources: [
      {
        providerId: "seoul-park-2894711befd8",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-81a2d8fe38e2",
    name: "\uB3C5\uB9BD\uADFC\uB9B0\uACF5\uC6D0",
    area: "seodaemun",
    district: "\uC11C\uB300\uBB38\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uB300\uBB38\uAD6C \uD1B5\uC77C\uB85C251(\uB3C5\uB9BD\uACF5\uC6D0)",
    lat: 37.5738289,
    lng: 126.956771,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/park/detailView.do?pIdx=30&tabTarget=1&key=2604070019",
    sources: [
      {
        providerId: "seoul-park-81a2d8fe38e2",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-80ecbf763810",
    name: "\uB9E4\uD5CC\uC2DC\uBBFC\uC758\uC232",
    area: "seocho",
    district: "\uC11C\uCD08\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: ["\uC591\uC7AC\uC2DC\uBBFC\uC758\uC232"],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uCD08\uAD6C \uB9E4\uD5CC\uB85C 99 (\uC591\uC7AC\uB3D9)",
    lat: 37.471225,
    lng: 127.035042,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300013",
    sources: [
      {
        providerId: "seoul-park-80ecbf763810",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-467517a65e56",
    name: "\uBB38\uD654\uBE44\uCD95\uAE30\uC9C0",
    area: "mapo",
    district: "\uB9C8\uD3EC\uAD6C",
    group: "culture",
    facets: ["culture", "walk", "exhibition"],
    secondaryGroups: ["walk", "exhibition"],
    categoryLabel: "\uACF5\uC6D0\xB7\uBB38\uD654\uACF5\uAC04",
    tags: ["\uACF5\uC6D0", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC", "\uC0B0\uCC45"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uC99D\uC0B0\uB85C 87",
    lat: 37.5717185,
    lng: 126.8932455,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300014",
    sources: [
      {
        providerId: "seoul-park-467517a65e56",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
      {
        providerId: "seoul-culture-467517a65e56",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-park-d1e7a9189009",
    name: "\uBCF4\uB77C\uB9E4\uACF5\uC6D0",
    area: "dongjak",
    district: "\uB3D9\uC791\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3D9\uC791\uAD6C \uC5EC\uC758\uB300\uBC29\uB85C20\uAE38 33(\uBCF4\uB77C\uB9E4\uACF5\uC6D0)",
    lat: 37.492333,
    lng: 126.918289,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300015",
    sources: [
      {
        providerId: "seoul-park-d1e7a9189009",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-a0cb5f9050f7",
    name: "\uBD81\uC11C\uC6B8\uAFC8\uC758\uC232",
    area: "gangbuk",
    district: "\uAC15\uBD81\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: ["\uBD81\uC11C\uC6B8 \uAFC8\uC758 \uC232"],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uBD81\uAD6C \uC6D4\uACC4\uB85C 173",
    lat: 37.6233355,
    lng: 127.0407344,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300016",
    sources: [
      {
        providerId: "seoul-park-a0cb5f9050f7",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-c8f67ddf47f3",
    name: "\uC11C\uC11C\uC6B8\uD638\uC218\uACF5\uC6D0",
    area: "yangcheon",
    district: "\uC591\uCC9C\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC591\uCC9C\uAD6C \uB0A8\uBD80\uC21C\uD658\uB85C64\uAE38 20 (\uC2E0\uC6D4\uB3D9)",
    lat: 37.5278392,
    lng: 126.8304789,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300017",
    sources: [
      {
        providerId: "seoul-park-c8f67ddf47f3",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-5e402eac1739",
    name: "\uC11C\uC6B8\uC2DD\uBB3C\uC6D0",
    area: "gangseo",
    district: "\uAC15\uC11C\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uC2DD\uBB3C\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0", "\uC2DD\uBB3C\uC6D0", "\uC628\uC2E4"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uC11C\uAD6C \uB9C8\uACE1\uB3D9\uB85C 161 \uC11C\uC6B8\uC2DD\uBB3C\uC6D0",
    lat: 37.569781,
    lng: 126.83483,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://botanicpark.seoul.go.kr/front/main.do",
    visitorInfoUrl: "https://mediahub.seoul.go.kr/archives/2019755",
    photoFile: "gangseo-botanic-skywalk.webp",
    photoAlt: "\uC11C\uC6B8\uC2DD\uBB3C\uC6D0 \uC628\uC2E4 \uC2A4\uCE74\uC774\uC6CC\uD06C",
    admissionNote:
      "\uC628\uC2E4\xB7\uC8FC\uC81C\uC815\uC6D0\uC740 \uC6D4\uC694\uC77C\uC5D0 \uC26C\uC5B4\uC694. \uC5F4\uB9B0\uC232\uACFC \uD638\uC218\uC6D0\uC740 \uB530\uB85C \uC774\uC6A9\uD560 \uC218 \uC788\uC5B4\uC694.",
    checkedOn: "2026-11-19",
    sources: [
      {
        providerId: "seoul-park-5e402eac1739",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-ba50d9d2586d",
    name: "\uC11C\uC6B8\uCC3D\uD3EC\uC6D0",
    area: "dobong",
    district: "\uB3C4\uBD09\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uC2DD\uBB3C\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3C4\uBD09\uAD6C \uB9C8\uB4E4\uB85C 916(\uC11C\uC6B8\uCC3D\uD3EC\uC6D0)",
    lat: 37.689585,
    lng: 127.047938,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300018",
    sources: [
      {
        providerId: "seoul-park-ba50d9d2586d",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-cacb216cf4dc",
    name: "\uC120\uC720\uB3C4\uADFC\uB9B0\uACF5\uC6D0",
    area: "yeongdeungpo",
    district: "\uC601\uB4F1\uD3EC\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: ["\uC120\uC720\uB3C4\uACF5\uC6D0"],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC601\uB4F1\uD3EC\uAD6C \uC120\uC720\uB85C 343 (\uB2F9\uC0B0\uB3D9 1) \uC120\uC720\uB3C4\uACF5\uC6D0\uAD00\uB9AC\uC0AC\uBB34\uC18C",
    lat: 37.543418,
    lng: 126.90014,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300018",
    sources: [
      {
        providerId: "seoul-park-cacb216cf4dc",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-ca1ee65b250e",
    name: "\uC5B4\uB9B0\uC774\uB300\uACF5\uC6D0",
    area: "gwangjin",
    district: "\uAD11\uC9C4\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: ["\uC11C\uC6B8\uC5B4\uB9B0\uC774\uB300\uACF5\uC6D0"],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAD11\uC9C4\uAD6C \uB2A5\uB3D9\uB85C 216(\uC11C\uC6B8\uC5B4\uB9B0\uC774\uB300\uACF5\uC6D0)",
    lat: 37.5498987,
    lng: 127.0809212,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://www.sisul.or.kr/open_content/childrenpark/",
    sources: [
      {
        providerId: "seoul-park-ca1ee65b250e",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-370d66f5f602",
    name: "\uC5EC\uC758\uB3C4\uADFC\uB9B0\uACF5\uC6D0",
    area: "yeongdeungpo",
    district: "\uC601\uB4F1\uD3EC\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: ["\uC5EC\uC758\uB3C4\uACF5\uC6D0"],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC601\uB4F1\uD3EC\uAD6C \uC5EC\uC758\uACF5\uC6D0\uB85C 68 (\uC5EC\uC758\uB3C4\uB3D9)",
    lat: 37.526129,
    lng: 126.922377,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300020",
    sources: [
      {
        providerId: "seoul-park-370d66f5f602",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-fefc892948ec",
    name: "\uC640\uC6B0\uADFC\uB9B0\uACF5\uC6D0",
    area: "mapo",
    district: "\uB9C8\uD3EC\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uCC3D\uC804\uB3D9 3-193\uBC88\uC9C0 \uC77C\uB300(\uD64D\uC775\uB300 \uB4B7\uC0B0)",
    lat: 37.5517298,
    lng: 126.9289936,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/park/detailView.do?pIdx=1009&tabTarget=1&key=2604070019",
    sources: [
      {
        providerId: "seoul-park-fefc892948ec",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-71f7029e2587",
    name: "\uC6A9\uC0B0\uAC00\uC871\uACF5\uC6D0",
    area: "yongsan",
    district: "\uC6A9\uC0B0\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC6A9\uC0B0\uAD6C \uC11C\uBE59\uACE0\uB85C 185",
    lat: 37.522226,
    lng: 126.983335,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300021",
    sources: [
      {
        providerId: "seoul-park-71f7029e2587",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-8cc74765090e",
    name: "\uC6D4\uB4DC\uCEF5\uACF5\uC6D0",
    area: "mapo",
    district: "\uB9C8\uD3EC\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uD558\uB298\uACF5\uC6D0\uB85C 84(\uC6D4\uB4DC\uCEF5\uACF5\uC6D0)",
    lat: 37.571805,
    lng: 126.878907,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300022",
    sources: [
      {
        providerId: "seoul-park-8cc74765090e",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-b13968e8b4af",
    name: "\uCC9C\uD638\uACF5\uC6D0",
    area: "gangdong",
    district: "\uAC15\uB3D9\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uB3D9\uAD6C \uC62C\uB9BC\uD53D\uB85C 702(\uCC9C\uD638\uACF5\uC6D0)",
    lat: 37.5444741,
    lng: 127.1263451,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/content.do?key=2604300024",
    sources: [
      {
        providerId: "seoul-park-b13968e8b4af",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-park-aec04580ca56",
    name: "\uD478\uB978\uC218\uBAA9\uC6D0",
    area: "guro",
    district: "\uAD6C\uB85C\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uC2DD\uBB3C\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAD6C\uB85C\uAD6C \uC11C\uD574\uC548\uB85C 2117(\uD56D\uB3D981-1) \uD478\uB978\uC218\uBAA9\uC6D0\uAD00\uB9AC\uC0AC\uBB34\uC18C",
    lat: 37.483029,
    lng: 126.82407,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://botanicpark.seoul.go.kr/front/arboretum/arboretum.do",
    sources: [
      {
        providerId: "seoul-park-aec04580ca56",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "seoul-culture-a31c72edbc6a",
    name: "KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uAC24\uB7EC\uB9AC",
    area: "mapo",
    district: "\uB9C8\uD3EC\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: ["\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uAC24\uB7EC\uB9AC"],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uC5B4\uC6B8\uB9C8\uB2F9\uB85C 65",
    lat: 37.5509577,
    lng: 126.921063,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.sangsangmadang.com/main/HD",
    sources: [
      {
        providerId: "seoul-culture-a31c72edbc6a",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-b3f88e83d1bb",
    name: "\uACF5\uD3C9\uB3C4\uC2DC\uC720\uC801\uC804\uC2DC\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC6B0\uC815\uAD6D\uB85C 26",
    lat: 37.5718908,
    lng: 126.9833882,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl:
      "https://museum.seoul.go.kr/www/intro/annexIntro/annex_gongpyeong/annex_gongpyeong_01.jsp?sso=ok",
    sources: [
      {
        providerId: "seoul-culture-b3f88e83d1bb",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-42420ae1af2d",
    name: "\uAD6C\uB9BD\uC740\uD3C9\uB274\uD0C0\uC6B4\uB3C4\uC11C\uAD00",
    area: "eunpyeong",
    district: "\uC740\uD3C9\uAD6C",
    group: "culture",
    facets: ["culture"],
    secondaryGroups: [],
    categoryLabel: "\uB3C4\uC11C\uAD00",
    tags: ["\uB3C4\uC11C\uAD00", "\uBB38\uD654\uC2DC\uC124"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC740\uD3C9\uAD6C \uC9C4\uAD002\uB85C 111-51",
    lat: 37.6372304,
    lng: 126.9331183,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.eplib.or.kr/enlib/",
    sources: [
      {
        providerId: "seoul-culture-42420ae1af2d",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-9d8f26bb217a",
    name: "\uAD6D\uB9BD\uAD6D\uC545\uBC15\uBB3C\uAD00",
    area: "seocho",
    district: "\uC11C\uCD08\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uCD08\uAD6C \uB0A8\uBD80\uC21C\uD658\uB85C 2364",
    lat: 37.477408,
    lng: 127.0095786,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.gugak.go.kr/site/homepage/menu/viewMenu?menuid=001004001001&lang=ko",
    sources: [
      {
        providerId: "seoul-culture-9d8f26bb217a",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-d54439c6cab9",
    name: "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uB355\uC218\uAD81",
    area: "jung",
    district: "\uC911\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uAD6C \uC138\uC885\uB300\uB85C 99",
    lat: 37.5660868,
    lng: 126.9737258,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.mmca.go.kr/visitingInfo/deoksugungInfo.do",
    sources: [
      {
        providerId: "seoul-culture-d54439c6cab9",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-5371232b12f2",
    name: "\uBD81\uCD0C\uC804\uD1B5\uACF5\uC608\uCCB4\uD5D8\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "experience"],
    secondaryGroups: ["experience"],
    categoryLabel: "\uCCB4\uD5D8\xB7\uBB38\uD654",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124", "\uCCB4\uD5D8", "\uACF5\uC608"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uBD81\uCD0C\uB85C12\uAE38 24-5",
    lat: 37.582435,
    lng: 126.9859926,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://hanok.seoul.go.kr/front/kor/exp/expPlaceView.do?searchGubun=P300&spmSeq=128",
    reservationUrl:
      "https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id=S240122144020674558",
    admissionNote:
      "\uC785\uC7A5\uC740 \uBB34\uB8CC\uC608\uC694. \uCCB4\uD5D8\uC740 \uD604\uC7A5 \uC811\uC218\uC640 \uC0AC\uC804 \uC608\uC57D\uC774 \uAC00\uB2A5\uD558\uACE0 \uC7AC\uB8CC\uBE44\uB294 \uD504\uB85C\uADF8\uB7A8\uB9C8\uB2E4 \uB2EC\uB77C\uC694.",
    checkedOn: "2026-11-19",
    sources: [
      {
        providerId: "seoul-culture-5371232b12f2",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-a355f0c2df77",
    name: "\uBD81\uCD0C\uD55C\uC625\uC5ED\uC0AC\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uAE30\uD0C0",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uACC4\uB3D94\uAE38 3",
    lat: 37.5823065,
    lng: 126.987062,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://hanok.seoul.go.kr/front/kor/exp/expPlaceList.do?searchGubun=P300",
    sources: [
      {
        providerId: "seoul-culture-a355f0c2df77",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-11165e1ed71e",
    name: "\uC0BC\uCCAD\uACF5\uC6D0 \uC232\uC18D\uB3C4\uC11C\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture"],
    secondaryGroups: [],
    categoryLabel: "\uB3C4\uC11C\uAD00",
    tags: ["\uB3C4\uC11C\uAD00", "\uBB38\uD654\uC2DC\uC124"],
    aliases: [],
    address: "\uC11C\uC6B8 \uC885\uB85C\uAD6C \uBD81\uCD0C\uB85C 134-3 \uC0BC\uCCAD\uACF5\uC6D0 \uB0B4",
    lat: 37.5879787,
    lng: 126.9840868,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.jfac.or.kr/site/main/content/samcheong01",
    sources: [
      {
        providerId: "seoul-culture-11165e1ed71e",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-37adadc6b31a",
    name: "\uC11C\uB300\uBB38\uC790\uC5F0\uC0AC\uBC15\uBB3C\uAD00",
    area: "seodaemun",
    district: "\uC11C\uB300\uBB38\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uB300\uBB38\uAD6C \uC5F0\uD76C\uB85C32\uAE38 51",
    lat: 37.576752,
    lng: 126.9378582,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://namu.sdm.go.kr/site/main/home",
    sources: [
      {
        providerId: "seoul-culture-37adadc6b31a",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-e01b1829ac44",
    name: "\uC11C\uC6B8\uAE30\uB85D\uC6D0",
    area: "eunpyeong",
    district: "\uC740\uD3C9\uAD6C",
    group: "culture",
    facets: ["culture"],
    secondaryGroups: [],
    categoryLabel: "\uAE30\uD0C0",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC740\uD3C9\uAD6C \uD1B5\uC77C\uB85C62\uAE38 7",
    lat: 37.607551,
    lng: 126.9348233,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://archives.seoul.go.kr/",
    sources: [
      {
        providerId: "seoul-culture-e01b1829ac44",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-091c2f58f856",
    name: "\uC11C\uC6B8\uC2DC\uB9BD \uB0A8\uC11C\uC6B8\uBBF8\uC220\uAD00",
    area: "gwanak",
    district: "\uAD00\uC545\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAD00\uC545\uAD6C \uB0A8\uBD80\uC21C\uD658\uB85C 2076",
    lat: 37.4760535,
    lng: 126.9794659,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://sema.seoul.go.kr/kr/visit/namseoul",
    sources: [
      {
        providerId: "seoul-culture-091c2f58f856",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-a237b26cf2e4",
    name: "\uC11C\uC6B8\uC2DC\uB9BD\uBBF8\uC220\uAD00 \uC11C\uC18C\uBB38\uBCF8\uAD00",
    area: "jung",
    district: "\uC911\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uAD6C \uB355\uC218\uAD81\uAE38 61",
    lat: 37.5641061,
    lng: 126.9736993,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://sema.seoul.go.kr/kr/visit/seosomun",
    sources: [
      {
        providerId: "seoul-culture-a237b26cf2e4",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-65abc21fd035",
    name: "\uC11C\uC6B8\uC6B0\uB9AC\uC18C\uB9AC\uBC15\uBB3C\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC728\uACE1\uB85C 96",
    lat: 37.5771579,
    lng: 126.989622,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://museum.seoul.go.kr/sekm",
    sources: [
      {
        providerId: "seoul-culture-65abc21fd035",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-fecbaff8ed42",
    name: "\uC11C\uC6B8\uD48D\uBB3C\uC2DC\uC7A5 \uC804\uD1B5\uBB38\uD654\uCCB4\uD5D8\uAD00",
    area: "dongdaemun",
    district: "\uB3D9\uB300\uBB38\uAD6C",
    group: "culture",
    facets: ["culture", "experience"],
    secondaryGroups: ["experience"],
    categoryLabel: "\uCCB4\uD5D8\xB7\uBB38\uD654",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124", "\uCCB4\uD5D8"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3D9\uB300\uBB38\uAD6C \uCC9C\uD638\uB300\uB85C4\uAE38 21",
    lat: 37.5727132,
    lng: 127.0255029,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    visitorInfoUrl:
      "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=a149ff38-2078-445c-b2be-177f06ecf8b3",
    sources: [
      {
        providerId: "seoul-culture-fecbaff8ed42",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-a831da4ae147",
    name: "\uC131\uBD81\uAD6C\uB9BD \uCD5C\uB9CC\uB9B0\uBBF8\uC220\uAD00",
    area: "seongbuk",
    district: "\uC131\uBD81\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uBD81\uAD6C \uC194\uC0D8\uB85C7\uAE38 23",
    lat: 37.6106598,
    lng: 127.004288,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://sma.sbculture.or.kr/cml/index.do",
    sources: [
      {
        providerId: "seoul-culture-a831da4ae147",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-f21f2147ab98",
    name: "\uC131\uC218\uC544\uD2B8\uD640",
    area: "seongdong",
    district: "\uC131\uB3D9\uAD6C",
    group: "culture",
    facets: ["culture"],
    secondaryGroups: [],
    categoryLabel: "\uBB38\uD654\uC608\uC220\uD68C\uAD00",
    tags: ["\uBB38\uD654\uC608\uC220\uD68C\uAD00", "\uBB38\uD654\uC2DC\uC124"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uB69D\uC12C\uB85C1\uAE38 43",
    lat: 37.5454288,
    lng: 127.0469481,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.sdfac.or.kr/kor/sdfac/sub/contents.do?gotoMenuNo=01020100",
    sources: [
      {
        providerId: "seoul-culture-f21f2147ab98",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-053e2b1777db",
    name: "\uC218\uB3C4\uBC15\uBB3C\uAD00",
    area: "seongdong",
    district: "\uC131\uB3D9\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uC655\uC2ED\uB9AC\uB85C 27",
    lat: 37.539827,
    lng: 127.042263,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://arisu.seoul.go.kr/home/sub?menukey=7512",
    addressSourceUrl: "https://arisu.seoul.go.kr/home/sub?menukey=7510",
    closedWeekdays: [1],
    admissionNote:
      "\uC0C1\uC124\uC804\uC2DC\uB294 \uBB34\uB8CC\uC608\uC694. \uD574\uC124\uACFC \uCCB4\uD5D8\uC740 \uBBF8\uB9AC \uC608\uC57D\uD558\uC138\uC694.",
    checkedOn: "2026-11-19",
    sources: [
      {
        providerId: "seoul-culture-053e2b1777db",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-57a0f0a68c98",
    name: "\uC5F0\uC138\uB300\uD559\uAD50 \uAE40\uB300\uC911\uB3C4\uC11C\uAD00",
    area: "mapo",
    district: "\uB9C8\uD3EC\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uB3C4\uC11C\uAD00",
    tags: ["\uB3C4\uC11C\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [
      "\uC5F0\uC138\uB300 \uAE40\uB300\uC911\uB3C4\uC11C\uAD00",
      "\uAE40\uB300\uC911\uB3C4\uC11C\uAD00",
    ],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB9C8\uD3EC\uAD6C \uC2E0\uCD0C\uB85C4\uAE38 5-26",
    lat: 37.5569824,
    lng: 126.92959,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.kdjlibrary.org/gallery/gallery",
    reservationUrl: "https://www.kdjlibrary.org/gallery/visitCalendar",
    closedWeekdays: [0, 6],
    admissionNote:
      "\uC804\uC2DC\uAD00\uC740 \uD3C9\uC77C \uC608\uC57D\uC81C\uB85C \uC6B4\uC601\uD574\uC694. \uBC29\uBB38 1\uC8FC \uC804\uAE4C\uC9C0 \uC2E0\uCCAD\uD558\uC138\uC694.",
    checkedOn: "2026-11-19",
    sources: [
      {
        providerId: "seoul-culture-57a0f0a68c98",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-aa4dc6b99524",
    name: "\uC639\uAE30\uD14C\uB9C8\uACF5\uC6D0 \uCCB4\uD5D8\uC7A5",
    area: "jungnang",
    district: "\uC911\uB791\uAD6C",
    group: "culture",
    facets: ["culture", "experience"],
    secondaryGroups: ["experience"],
    categoryLabel: "\uCCB4\uD5D8\xB7\uBB38\uD654",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124", "\uCCB4\uD5D8", "\uACF5\uC608"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uB791\uAD6C \uC2E0\uB0B4\uB85C21\uAE38 116",
    lat: 37.6126537,
    lng: 127.0885194,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    sources: [
      {
        providerId: "seoul-culture-aa4dc6b99524",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-16c965678ac7",
    name: "\uC6B0\uB7802\uACBD",
    area: "seongdong",
    district: "\uC131\uB3D9\uAD6C",
    group: "culture",
    facets: ["culture"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC5F0\uC7A5",
    tags: ["\uACF5\uC5F0\uC7A5", "\uBB38\uD654\uC2DC\uC124"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A57\uAE38 11 2\uCE35",
    lat: 37.5437898,
    lng: 127.0544169,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.wooranfdn.org/about/space.jsp",
    sources: [
      {
        providerId: "seoul-culture-16c965678ac7",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-65326e21583d",
    name: "\uC720\uB9AC\uC9C0\uACF5\uC608\uAD00",
    area: "seocho",
    district: "\uC11C\uCD08\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: [
      "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
      "\uBB38\uD654\uC2DC\uC124",
      "\uC804\uC2DC",
      "\uACF5\uC608",
    ],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uCD08\uAD6C \uC911\uC559\uB85C 555",
    lat: 37.4577578,
    lng: 127.0123542,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.yoolizzycraftmuseum.com",
    sources: [
      {
        providerId: "seoul-culture-65326e21583d",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-467b7430f380",
    name: "\uC778\uC0AC\uB3C4\uC2DC\uC720\uC801\uC804\uC2DC\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC885\uB85C11\uAE38 18 G1 \uC11C\uC6B8 \uC9C0\uD5581\uCE35",
    lat: 37.5707849,
    lng: 126.9861987,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl:
      "https://museum.seoul.go.kr/www/intro/annexIntro/annex_insadosi/annex_insadosi_02.jsp?sso=ok",
    sources: [
      {
        providerId: "seoul-culture-467b7430f380",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-culture-b83fb38e4908",
    name: "\uD669\uD559\uC815 \uAD6D\uAD81\uC804\uC2DC\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition", "experience"],
    secondaryGroups: ["exhibition", "experience"],
    categoryLabel: "\uCCB4\uD5D8\xB7\uBB38\uD654",
    tags: [
      "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
      "\uBB38\uD654\uC2DC\uC124",
      "\uC804\uC2DC",
      "\uCCB4\uD5D8",
    ],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC0AC\uC9C1\uB85C9\uAE38 15-32",
    lat: 37.5779184,
    lng: 126.9639458,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.jfac.or.kr/site/main/content/kbow01",
    sources: [
      {
        providerId: "seoul-culture-b83fb38e4908",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-forest",
    name: "\uC11C\uC6B8\uC232",
    area: "seongdong",
    district: "\uC131\uB3D9\uAD6C",
    group: "walk",
    facets: ["walk"],
    secondaryGroups: [],
    categoryLabel: "\uACF5\uC6D0\xB7\uC0B0\uCC45",
    tags: ["\uC0B0\uCC45", "\uACF5\uC6D0"],
    aliases: [],
    address:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uB69D\uC12C\uB85C 273 (\uC131\uC218\uB3D91\uAC00)",
    lat: 37.5430717,
    lng: 127.0417982,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
    asOf: "2026-09-23",
    providerKey: "OA-394",
    officialUrl: "https://parks.seoul.go.kr/mini/seoulforest/main.do",
    sources: [
      {
        providerId: "seoul-park-a4eb56d3e820",
        dataset: "OA-394",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uC8FC\uC694 \uACF5\uC6D0\uD604\uD669",
        url: "https://data.seoul.go.kr/dataList/OA-394/A/1/datasetView.do",
        asOf: "2026-09-23",
      },
    ],
  },
  {
    id: "osm-w343346373",
    name: "\uACB8\uC7AC\uC815\uC120\uBBF8\uC220\uAD00",
    area: "gangseo",
    district: "\uAC15\uC11C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uAC15\uC11C\uAD6C \uC591\uCC9C\uB85C47\uAE38 36",
    lat: 37.572223,
    lng: 126.838412,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://culture.gangseo.seoul.kr/gsfc/main/contents.do?menuNo=800056",
    closedWeekdays: [1],
    admissionNote:
      "\uC6D4\uC694\uC77C\uACFC \uC124\xB7\uCD94\uC11D \uB2F9\uC77C, 1\uC6D4 1\uC77C\uC5D0 \uC26C\uC5B4\uC694. \uC77C\uBC18 \uC131\uC778 \uAD00\uB78C\uB8CC\uB294 1,000\uC6D0\uC774\uC5D0\uC694.",
    checkedOn: "2026-11-19",
    sources: [
      {
        providerId: "seoul-culture-76d02ffcee08",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w168364800",
    name: "\uAD6D\uB9BD\uC911\uC559\uBC15\uBB3C\uAD00",
    area: "yongsan",
    district: "\uC6A9\uC0B0\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC6A9\uC0B0\uAD6C \uC11C\uBE59\uACE0\uB85C 137",
    lat: 37.5238558,
    lng: 126.980203,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.museum.go.kr/MUSEUM/contents/M0101000000.do?menuId=tour-guidance",
    sources: [
      {
        providerId: "seoul-culture-a772b7e761e9",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "mmca-seoul",
    name: "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC0BC\uCCAD\uB85C 30",
    lat: 37.578628,
    lng: 126.980088,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.mmca.go.kr/visitingInfo/seoulInfo.do",
    sources: [
      {
        providerId: "seoul-culture-eba309afd063",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "bukchon-culture-center",
    name: "\uBD81\uCD0C\uBB38\uD654\uC13C\uD130",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture"],
    secondaryGroups: [],
    categoryLabel: "\uAE30\uD0C0",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 37",
    lat: 37.5790744,
    lng: 126.9864319,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://hanok.seoul.go.kr/front/kor/exp/expCenter.do?tab=1",
    sources: [
      {
        providerId: "seoul-culture-7ae619e5b44b",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w414765804",
    name: "\uBD81\uCD0C\uD55C\uC625\uCCAD",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uBD81\uCD0C\uB85C12\uAE38 29-1",
    lat: 37.5827367,
    lng: 126.9856453,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://hanok.seoul.go.kr/front/kor/life/lifeSarang.do?tab=7",
    sources: [
      {
        providerId: "seoul-culture-7d4b794369a8",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "seoul-museum-of-craft-art",
    name: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",
    area: "jongno",
    district: "\uC885\uB85C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC885\uB85C\uAD6C \uC728\uACE1\uB85C3\uAE38 4",
    lat: 37.5766482,
    lng: 126.9835334,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://craftmuseum.seoul.go.kr/preview/visit",
    admissionNote:
      "\uC6D4\uC694\uC77C\uC740 \uC6D0\uCE59\uC801\uC73C\uB85C \uD734\uAD00\uD558\uACE0 \uACF5\uD734\uC77C\uC778 \uC6D4\uC694\uC77C\uC740 \uAC1C\uAD00\uD574\uC694.",
    checkedOn: "2026-11-19",
    sources: [
      {
        providerId: "seoul-culture-f7c941a0d4e9",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w553495819",
    name: "\uC11C\uC6B8\uB3C4\uC2DC\uAC74\uCD95\uC804\uC2DC\uAD00",
    area: "jung",
    district: "\uC911\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC911\uAD6C \uC138\uC885\uB300\uB85C 119",
    lat: 37.5668838,
    lng: 126.9767024,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://sca.seoul.go.kr/seoulhour/site/urbanArch/home",
    sources: [
      {
        providerId: "seoul-culture-4c712ad5e307",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w474937198",
    name: "\uC11C\uC6B8\uB85C\uBD07\uC778\uACF5\uC9C0\uB2A5\uACFC\uD559\uAD00",
    area: "dobong",
    district: "\uB3C4\uBD09\uAD6C",
    group: "culture",
    facets: ["culture", "experience"],
    secondaryGroups: ["experience"],
    categoryLabel: "\uCCB4\uD5D8\xB7\uBB38\uD654",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124", "\uCCB4\uD5D8"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB3C4\uBD09\uAD6C \uB9C8\uB4E4\uB85C13\uAE38 56",
    lat: 37.6555838,
    lng: 127.0495062,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://science.seoul.go.kr/RAIM/index.do",
    sources: [
      {
        providerId: "seoul-culture-df8cedf7e74c",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w1126563219",
    name: "\uC11C\uC6B8\uC0DD\uD65C\uC0AC\uBC15\uBB3C\uAD00",
    area: "nowon",
    district: "\uB178\uC6D0\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB178\uC6D0\uAD6C \uB3D9\uC77C\uB85C174\uAE38 27",
    lat: 37.6201739,
    lng: 127.0769362,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://museum.seoul.go.kr/sulm/index.do",
    sources: [
      {
        providerId: "seoul-culture-d663cc0ccf1b",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-r7757855",
    name: "\uC11C\uC6B8\uC2DC\uB9BD \uBD81\uC11C\uC6B8\uBBF8\uC220\uAD00",
    area: "nowon",
    district: "\uB178\uC6D0\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC",
    tags: ["\uBBF8\uC220\uAD00/\uAC24\uB7EC\uB9AC", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: ["\uBD81\uC11C\uC6B8\uBBF8\uC220\uAD00"],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB178\uC6D0\uAD6C \uB3D9\uC77C\uB85C 1238",
    lat: 37.6406605,
    lng: 127.0668656,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://sema.seoul.go.kr/kr/visit/bukseoul",
    sources: [
      {
        providerId: "seoul-culture-fe8f2de01408",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w545592753",
    name: "\uC11C\uC6B8\uC2DC\uB9BD\uACFC\uD559\uAD00",
    area: "nowon",
    district: "\uB178\uC6D0\uAD6C",
    group: "culture",
    facets: ["culture", "experience"],
    secondaryGroups: ["experience"],
    categoryLabel: "\uCCB4\uD5D8\xB7\uBB38\uD654",
    tags: ["\uAE30\uD0C0", "\uBB38\uD654\uC2DC\uC124", "\uCCB4\uD5D8"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uB178\uC6D0\uAD6C \uD55C\uAE00\uBE44\uC11D\uB85C 160",
    lat: 37.6419941,
    lng: 127.0774371,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://science.seoul.go.kr/tmpl/static/info/use",
    sources: [
      {
        providerId: "seoul-culture-4be5d7df1f2c",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w690415744",
    name: "\uC1A1\uD30C\uCC45\uBC15\uBB3C\uAD00",
    area: "songpa",
    district: "\uC1A1\uD30C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC1A1\uD30C\uAD6C \uC1A1\uD30C\uB300\uB85C37\uAE38 77",
    lat: 37.4988842,
    lng: 127.1043834,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://www.bookmuseum.go.kr/",
    sources: [
      {
        providerId: "seoul-culture-1784c06c731c",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w976970948",
    name: "\uC740\uD3C9\uC5ED\uC0AC\uD55C\uC625\uBC15\uBB3C\uAD00",
    area: "eunpyeong",
    district: "\uC740\uD3C9\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8 \uC740\uD3C9\uAD6C \uC5F0\uC11C\uB85C50\uAE38 8",
    lat: 37.640401,
    lng: 126.9380555,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    visitorInfoUrl: "https://korean.visitseoul.net/attractions/Eunpyeong-History-Hanok-Museum/KOP44b0tv",
    sources: [
      {
        providerId: "seoul-culture-c7b3a86e13e0",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w487580779",
    name: "\uCCAD\uACC4\uCC9C\uBC15\uBB3C\uAD00",
    area: "seongdong",
    district: "\uC131\uB3D9\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC131\uB3D9\uAD6C \uCCAD\uACC4\uCC9C\uB85C 530",
    lat: 37.5712662,
    lng: 127.0350432,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://museum.seoul.go.kr/cgcm/index.do",
    sources: [
      {
        providerId: "seoul-culture-562030a219f0",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
  {
    id: "osm-w415026027",
    name: "\uD55C\uC131\uBC31\uC81C\uBC15\uBB3C\uAD00",
    area: "songpa",
    district: "\uC1A1\uD30C\uAD6C",
    group: "culture",
    facets: ["culture", "exhibition"],
    secondaryGroups: ["exhibition"],
    categoryLabel: "\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00",
    tags: ["\uBC15\uBB3C\uAD00/\uAE30\uB150\uAD00", "\uBB38\uD654\uC2DC\uC124", "\uC804\uC2DC"],
    aliases: [],
    address: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC1A1\uD30C\uAD6C \uC704\uB840\uC131\uB300\uB85C 71",
    lat: 37.5154388,
    lng: 127.1208894,
    sourceLabel:
      "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
    sourceUrl: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
    asOf: "2026-11-19",
    providerKey: "OA-15487",
    officialUrl: "https://baekjemuseum.seoul.go.kr",
    sources: [
      {
        providerId: "seoul-culture-5dc4b6d2d40d",
        dataset: "OA-15487",
        label:
          "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC5F4\uB9B0\uB370\uC774\uD130\uAD11\uC7A5 \xB7 \uC11C\uC6B8\uC2DC \uBB38\uD654\uACF5\uAC04 \uC815\uBCF4",
        url: "https://data.seoul.go.kr/dataList/OA-15487/S/1/datasetView.do",
        asOf: "2026-11-19",
      },
    ],
  },
];
var Ca = {
  "seoul-park-a4eb56d3e820": "seoul-forest",
  "seoul-culture-76d02ffcee08": "osm-w343346373",
  "seoul-culture-a772b7e761e9": "osm-w168364800",
  "seoul-culture-eba309afd063": "mmca-seoul",
  "seoul-culture-467517a65e56": "seoul-park-467517a65e56",
  "seoul-culture-7ae619e5b44b": "bukchon-culture-center",
  "seoul-culture-7d4b794369a8": "osm-w414765804",
  "seoul-culture-f7c941a0d4e9": "seoul-museum-of-craft-art",
  "seoul-culture-4c712ad5e307": "osm-w553495819",
  "seoul-culture-df8cedf7e74c": "osm-w474937198",
  "seoul-culture-d663cc0ccf1b": "osm-w1126563219",
  "seoul-culture-fe8f2de01408": "osm-r7757855",
  "seoul-culture-4be5d7df1f2c": "osm-w545592753",
  "seoul-culture-1784c06c731c": "osm-w690415744",
  "seoul-culture-c7b3a86e13e0": "osm-w976970948",
  "seoul-culture-562030a219f0": "osm-w487580779",
  "seoul-culture-5dc4b6d2d40d": "osm-w415026027",
};
var Pa = [
  {
    id: "point-of-view-seoul",
    name: "\uD3EC\uC778\uD2B8\uC624\uBE0C\uBDF0 \uC11C\uC6B8",
    cluster: "seongsu",
    neighborhood: "\uC131\uC218",
    group: "shop",
    address: "\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A5\uAE38 18",
    lat: 37.543561,
    lng: 127.051403,
    description:
      "\uC885\uC774\uC640 \uD544\uAE30\uAD6C, \uC791\uC5C5 \uB3C4\uAD6C\uC640 \uC624\uBE0C\uC81C\uB97C \uCE35\uBCC4\uB85C \uC0B4\uD3B4\uBCF4\uB294 \uBB38\uAD6C \uD3B8\uC9D1\uC20D\uC774\uC5D0\uC694.",
    aliases: [
      "\uD3EC\uC778\uD2B8 \uC624\uBE0C \uBDF0 \uC11C\uC6B8",
      "\uD3EC\uC778\uD2B8\uC624\uBE0C\uBDF0 \uC131\uC218",
      "POINT OF VIEW SEOUL",
    ],
    sourceUrl: "https://korean.visitseoul.net/shopping-list/POINT-OF-VIEW-SEOUL/KOP01flpb",
    sourceLabel: "\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",
    checkedOn: "2026-11-19",
  },
  {
    id: "nagano-market-seoul",
    name: "\uB098\uAC00\uB178\uB9C8\uCF13 \uC11C\uC6B8",
    cluster: "seongsu",
    neighborhood: "\uC131\uC218",
    group: "shop",
    address: "\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A5\uAE38 97",
    lat: 37.541217,
    lng: 127.059992,
    description:
      "\uCE58\uC774\uCE74\uC640\uC640 \uB18D\uB2F4\uACF0 \uCE90\uB9AD\uD130\uC758 \uC778\uD615, \uBB38\uAD6C\uC640 \uC0DD\uD65C\uC18C\uD488\uC744 \uD310\uB9E4\uD558\uB294 \uACF5\uC2DD \uB9E4\uC7A5\uC774\uC5D0\uC694.",
    aliases: [
      "\uB098\uAC00\uB178\uB9C8\uCF13 SEOUL",
      "\uB098\uAC00\uB178\uB9C8\uCF13 \uC131\uC218",
      "\uB098\uAC00\uB178\uB9C8\uCF13 \uC11C\uC6B8\uC810",
    ],
    sourceUrl: "https://korean.visitseoul.net/area/NaganoMarketSEOUL/KOPk1tc0u",
    sourceLabel: "\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",
    checkedOn: "2026-11-19",
  },
  {
    id: "eql-grove-seongsu",
    name: "EQL GROVE \uC131\uC218",
    cluster: "seongsu",
    neighborhood: "\uC131\uC218",
    group: "popup",
    address: "\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A515\uAE38 11",
    lat: 37.542255,
    lng: 127.059466,
    description:
      "\uD3B8\uC9D1\uC20D EQL\uC758 \uC131\uC218 \uB9E4\uC7A5\uC73C\uB85C, \uBE0C\uB79C\uB4DC\uBCC4 \uD31D\uC5C5\uC744 \uC5EC\uB294 \uACF5\uAC04\uC774\uC5D0\uC694.",
    aliases: [
      "\uC774\uD050\uC5D8 \uC131\uC218",
      "\uC774\uD050\uC5D8 \uADF8\uB85C\uBE0C",
      "EQL \uADF8\uB85C\uBE0C \uC131\uC218",
      "\uC774\uD050\uC5D8\uADF8\uB85C\uBE0C \uC131\uC218",
    ],
    sourceUrl: "https://www.eqlstore.com/special/16043/view?prev=Y",
    sourceLabel: "\uD55C\uC12C EQL",
    checkedOn: "2026-11-19",
    secondaryGroups: ["shop"],
    popupKind: "venue",
  },
  {
    id: "onion-seongsu",
    name: "\uC5B4\uB2C8\uC5B8 \uC131\uC218",
    cluster: "seongsu",
    neighborhood: "\uC131\uC218",
    group: "cafe",
    address: "\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC544\uCC28\uC0B0\uB85C9\uAE38 8",
    lat: 37.544786,
    lng: 127.058119,
    description:
      "\uC624\uB798\uB41C \uACF5\uC7A5 \uAC74\uBB3C\uC744 \uACE0\uCCD0 \uB9CC\uB4E0 \uBCA0\uC774\uCEE4\uB9AC \uCE74\uD398\uC608\uC694.",
    aliases: [
      "\uC5B4\uB2C8\uC5B8 \uC131\uC218\uC810",
      "\uCE74\uD398 \uC5B4\uB2C8\uC5B8 \uC131\uC218",
      "Onion Seongsu",
    ],
    sourceUrl:
      "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=4894c511-2c88-4c1a-8e5a-ca58288c07f1",
    sourceLabel: "\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",
    checkedOn: "2026-11-19",
  },
  {
    id: "seongsu-yeonbang",
    name: "\uC131\uC218\uC5F0\uBC29",
    cluster: "seongsu",
    neighborhood: "\uC131\uC218",
    group: "culture",
    address: "\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC131\uC218\uC774\uB85C14\uAE38 14",
    lat: 37.541576,
    lng: 127.056778,
    description:
      "\uC2DD\uC74C\uB8CC \uB9E4\uC7A5\uACFC \uC0DD\uD65C\uC6A9\uD488 \uC0C1\uC810\uC744 \uD568\uAED8 \uB458\uB7EC\uBCFC \uC218 \uC788\uB294 \uBCF5\uD569\uBB38\uD654\uACF5\uAC04\uC774\uC5D0\uC694.",
    aliases: ["\uC131\uC218 \uC5F0\uBC29", "Seongsu Yeonbang"],
    sourceUrl: "https://korean.visitseoul.net/area/%EC%84%B1%EC%88%98%EC%97%B0%EB%B0%A9/KOP028794",
    sourceLabel: "\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",
    checkedOn: "2026-11-19",
  },
  {
    id: "somunnan-seongsu-gamjatang",
    name: "\uC18C\uBB38\uB09C\uC131\uC218\uAC10\uC790\uD0D5 \uBCF8\uC810",
    cluster: "seongsu",
    neighborhood: "\uC131\uC218",
    group: "food",
    address: "\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uC5F0\uBB34\uC7A5\uAE38 45",
    lat: 37.542787,
    lng: 127.0544,
    description:
      "\uC5F0\uBB34\uC7A5\uAE38\uC5D0 \uC788\uB294 \uAC10\uC790\uD0D5\uC9D1\uC73C\uB85C, \uC774 \uC8FC\uC18C\uB294 \uBCF8\uC810\uC774\uC5D0\uC694.",
    aliases: [
      "\uC18C\uBB38\uB09C\uC131\uC218\uAC10\uC790\uD0D5",
      "\uC18C\uBB38\uB09C \uC131\uC218 \uAC10\uC790\uD0D5 \uBCF8\uC810",
    ],
    sourceUrl: "https://korean.visitseoul.net/restaurants/SeongsuGamjatang/KOPlceoxk",
    sourceLabel: "\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",
    checkedOn: "2026-11-19",
  },
  {
    id: "object-seogyo",
    name: "\uC624\uBE0C\uC81D\uD2B8 \uC11C\uAD50\uBCF8\uC810",
    cluster: "hongdae",
    neighborhood: "\uD64D\uB300",
    group: "shop",
    address: "\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC640\uC6B0\uC0B0\uB85C35\uAE38 13",
    lat: 37.555754,
    lng: 126.929812,
    description:
      "\uAD6D\uB0B4 \uC791\uAC00\uB4E4\uC758 \uB514\uC790\uC778 \uC18C\uD488\uACFC \uBB38\uAD6C\uB97C \uB458\uB7EC\uBCF4\uB294 \uC624\uBE0C\uC81D\uD2B8\uC758 \uC11C\uAD50 \uB9E4\uC7A5\uC774\uC5D0\uC694.",
    aliases: [
      "\uC624\uBE0C\uC81D\uD2B8 \uC11C\uAD50\uC810",
      "\uC624\uBE0C\uC81D\uD2B8 \uD64D\uB300",
      "object seogyo",
    ],
    sourceUrl: "https://insideobject.shop/store.html",
    sourceLabel: "\uC624\uBE0C\uC81D\uD2B8",
    checkedOn: "2026-11-19",
  },
  {
    id: "sangsangmadang-design-square",
    name: "\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uB514\uC790\uC778\uC2A4\uD018\uC5B4",
    cluster: "hongdae",
    neighborhood: "\uD64D\uB300",
    group: "shop",
    address: "\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC5B4\uC6B8\uB9C8\uB2F9\uB85C 65",
    lat: 37.55101,
    lng: 126.92114,
    description:
      "\uD64D\uB300 \uC0C1\uC0C1\uB9C8\uB2F9 1\uCE35\uC5D0\uC11C \uB514\uC790\uC778 \uC18C\uD488\uACFC \uBB38\uAD6C, \uAE30\uD68D\uC804\uC744 \uD568\uAED8 \uBCFC \uC218 \uC788\uC5B4\uC694.",
    aliases: [
      "\uC0C1\uC0C1\uB9C8\uB2F9 \uB514\uC790\uC778\uC2A4\uD018\uC5B4",
      "KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300",
      "KT&G \uC0C1\uC0C1\uB9C8\uB2F9 \uB514\uC790\uC778\uC2A4\uD018\uC5B4",
      "\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300",
    ],
    sourceUrl:
      "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=60c2760a-cb76-4933-b121-c1f917fab4e4",
    sourceLabel: "\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",
    checkedOn: "2026-11-19",
    secondaryGroups: ["popup"],
    instagram: "ssmadangdesign",
    event: {
      title: "\uB9E4\uB2C8\uC5B4\uB9AC\uD2C0\uC5D0\uC11C \uB108\uC758 \uCD5C\uC560\uB97C \uCC3E\uC544\uBD10!",
      kind: "popup",
      start: "2026-11-10",
      end: "2026-12-20",
      sourceUrl: "https://www.sangsangmadang.com/display/detail/3207",
      admission: "\uBB34\uB8CC",
      note: "\uC0C1\uC0C1\uB9C8\uB2F9 \uD64D\uB300 \uB514\uC790\uC778\uC2A4\uD018\uC5B4 1\uCE35\uC758 \uCE90\uB9AD\uD130 \uC778\uD615\xB7\uD0A4\uB9C1 \uD31D\uC5C5\uC774\uC5D0\uC694.",
    },
  },
  {
    id: "gyeonguiseon-book-street",
    name: "\uACBD\uC758\uC120\uCC45\uAC70\uB9AC",
    cluster: "hongdae",
    neighborhood: "\uD64D\uB300",
    group: "walk",
    address: "\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC640\uC6B0\uC0B0\uB85C37\uAE38 35",
    lat: 37.55647,
    lng: 126.929001,
    description:
      "\uD64D\uB300\uC785\uAD6C\uC5ED \uC61B \uCCA0\uAE38\uC5D0 \uB9CC\uB4E0 \uCC45 \uD14C\uB9C8 \uC0B0\uCC45\uB85C\uC608\uC694. \uC9C0\uB3C4\uB294 \uC640\uC6B0\uC0B0\uB85C \uCABD \uC548\uB0B4 \uC9C0\uC810\uC744 \uAC00\uB9AC\uCF1C\uC694.",
    aliases: [
      "\uACBD\uC758\uC120 \uCC45\uAC70\uB9AC",
      "\uD64D\uB300 \uACBD\uC758\uC120\uCC45\uAC70\uB9AC",
      "\uACBD\uC758\uC120 \uCC45\uAC70\uB9AC \uD64D\uB300",
    ],
    sourceUrl: "https://access.visitkorea.or.kr/ms/detail.do?cotId=c4bdb0e9-7c13-4e94-b445-0f83b6504e95",
    sourceLabel: "\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",
    checkedOn: "2026-11-19",
  },
  {
    id: "cafe-layered-yeonnam",
    name: "\uCE74\uD398 \uB808\uC774\uC5B4\uB4DC \uC5F0\uB0A8\uC810",
    cluster: "hongdae",
    neighborhood: "\uC5F0\uB0A8",
    group: "cafe",
    address: "\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC131\uBBF8\uC0B0\uB85C 161-4",
    lat: 37.564995,
    lng: 126.924209,
    description:
      "\uC5EC\uB7EC \uC885\uB958\uC758 \uC2A4\uCF58\uACFC \uCF00\uC774\uD06C\uB97C \uD30C\uB294 \uC5F0\uB0A8\uB3D9 \uBCA0\uC774\uCEE4\uB9AC \uCE74\uD398\uC608\uC694.",
    aliases: [
      "\uCE74\uD398 \uB808\uC774\uC5B4\uB4DC \uC5F0\uB0A8",
      "\uB808\uC774\uC5B4\uB4DC \uC5F0\uB0A8",
      "Cafe Layered Yeonnam",
    ],
    sourceUrl: "https://korean.visitseoul.net/mapo-around/cafe-layered/KOP74gju2",
    sourceLabel: "\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",
    checkedOn: "2026-11-19",
  },
  {
    id: "tuktuk-noodle-thai",
    name: "\uD22D\uD22D\uB204\uB4E4\uD0C0\uC774 \uC5F0\uB0A8",
    cluster: "hongdae",
    neighborhood: "\uC5F0\uB0A8",
    group: "food",
    address: "\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC131\uBBF8\uC0B0\uB85C 161-8",
    lat: 37.56518,
    lng: 126.924029,
    description:
      "\uC5F0\uB0A8\uB3D9 \uACE8\uBAA9\uC5D0\uC11C \uC3E8\uB540\uACFC \uB620\uC58C\uAFCD \uB4F1 \uD0DC\uAD6D \uC694\uB9AC\uB97C \uB9DB\uBCFC \uC218 \uC788\uC5B4\uC694.",
    aliases: [
      "\uD22D\uD22D\uB204\uB4E4\uD0C0\uC774",
      "\uD22D\uD22D \uB204\uB4E4 \uD0C0\uC774 \uC5F0\uB0A8",
      "Tuk Tuk Noodle Thai",
    ],
    sourceUrl:
      "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=73288351-84ed-4627-8b6d-29a9e81b523a",
    sourceLabel: "\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",
    checkedOn: "2026-11-19",
  },
  {
    id: "onion-anguk",
    name: "\uC5B4\uB2C8\uC5B8 \uC548\uAD6D",
    cluster: "anguk",
    neighborhood: "\uC548\uAD6D",
    group: "cafe",
    address: "\uC11C\uC6B8 \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 5",
    lat: 37.57752,
    lng: 126.986678,
    description:
      "\uC548\uAD6D\uC5ED \uADFC\uCC98 \uD55C\uC625\uC758 \uB9C8\uB8E8\uC640 \uB9C8\uB2F9\uC744 \uC0B4\uB9B0 \uBCA0\uC774\uCEE4\uB9AC \uCE74\uD398\uC608\uC694.",
    aliases: [
      "\uC5B4\uB2C8\uC5B8 \uC548\uAD6D\uC810",
      "\uCE74\uD398 \uC5B4\uB2C8\uC5B8 \uC548\uAD6D",
      "Onion Anguk",
    ],
    sourceUrl:
      "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=a68306e2-d83f-461d-9d17-6a06298d4a9e",
    sourceLabel: "\uD55C\uAD6D\uAD00\uAD11\uACF5\uC0AC",
    checkedOn: "2026-11-19",
  },
  {
    id: "seoul-museum-of-craft-art",
    name: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",
    cluster: "anguk",
    neighborhood: "\uC548\uAD6D",
    group: "culture",
    address: "\uC11C\uC6B8 \uC885\uB85C\uAD6C \uC728\uACE1\uB85C3\uAE38 4",
    lat: 37.575953,
    lng: 126.983166,
    description:
      "\uACF5\uC608 \uC804\uC2DC\uB97C \uAC1C\uC778 \uC790\uC720\uAD00\uB78C\uD560 \uC218 \uC788\uACE0, \uACF5\uC608 \uCCB4\uD5D8\uC740 \uD504\uB85C\uADF8\uB7A8\uBCC4\uB85C \uC2E0\uCCAD\uD574\uC694.",
    aliases: [
      "\uC11C\uC6B8 \uACF5\uC608 \uBC15\uBB3C\uAD00",
      "SeMoCA",
      "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC548\uAD6D",
    ],
    sourceUrl: "https://craftmuseum.seoul.go.kr/preview/visit",
    sourceLabel: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00",
    checkedOn: "2026-11-19",
    instagram: "seoulmuseumofcraftart",
    booking: {
      label: "\uACF5\uC608 \uD504\uB85C\uADF8\uB7A8 \uC2E0\uCCAD",
      url: "https://craftmuseum.seoul.go.kr/progrm/list/1",
    },
    event: {
      title: "\uACF5\uC608\uB3D9\uD589@\uC1FC\uC708\uB3C4 #6. \uC2E4\uB8E8\uC5E3",
      kind: "exhibition",
      start: "2026-10-21",
      end: "2026-12-06",
      sourceUrl: "https://craftmuseum.seoul.go.kr/exhibit/plan/view/197",
      note: "\uC11C\uC6B8\uACF5\uC608\uBC15\uBB3C\uAD00 \uC804\uC2DC3\uB3D9 1\uCE35 \uC1FC\uC708\uB3C4 \uAC24\uB7EC\uB9AC\uC5D0\uC11C \uC624\uC138\uB9B0\uACFC \uBC31\uC7AC\uC6D0\uC758 \uACF5\uC608 \uC791\uC5C5\uC744 \uBCFC \uC218 \uC788\uC5B4\uC694.",
      checkedOn: "2026-11-20",
    },
  },
  {
    id: "bukchon-culture-center",
    name: "\uBD81\uCD0C\uBB38\uD654\uC13C\uD130",
    cluster: "anguk",
    neighborhood: "\uBD81\uCD0C",
    group: "culture",
    address: "\uC11C\uC6B8 \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 37",
    lat: 37.578999,
    lng: 126.98669,
    description:
      "\uC804\uD1B5 \uD55C\uC625\uC758 \uB9C8\uB2F9\uACFC \uC804\uC2DC\uAD00\uC744 \uB458\uB7EC\uBCF4\uACE0, \uD55C\uC625 \uD574\uC124\uC744 \uB530\uB85C \uC2E0\uCCAD\uD560 \uC218 \uC788\uC5B4\uC694.",
    aliases: [
      "\uBD81\uCD0C \uBB38\uD654\uC13C\uD130",
      "Bukchon Cultural Center",
      "\uC11C\uC6B8\uACF5\uACF5\uD55C\uC625 \uBD81\uCD0C\uBB38\uD654\uC13C\uD130",
    ],
    sourceUrl: "https://hanok.seoul.go.kr/front/kor/exp/expCenter.do?tab=1",
    sourceLabel: "\uC11C\uC6B8\uD55C\uC625\uD3EC\uD138",
    checkedOn: "2026-11-19",
    instagram: "bukchon_culture_center",
    booking: {
      label: "2026\uB144 \uD55C\uAD6D\uC5B4 \uD55C\uC625 \uD574\uC124 \uC608\uC57D",
      url: "https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id=S251205110536031129",
      end: "2026-12-31",
    },
    closedWeekdays: [1],
  },
  {
    id: "mmca-seoul",
    name: "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8",
    cluster: "anguk",
    neighborhood: "\uC0BC\uCCAD\xB7\uC548\uAD6D",
    group: "culture",
    address: "\uC11C\uC6B8 \uC885\uB85C\uAD6C \uC0BC\uCCAD\uB85C 30",
    lat: 37.578541,
    lng: 126.979889,
    description:
      "\uC0BC\uCCAD\uB85C\uC758 \uC11C\uC6B8\uAD00\uC5D0\uC11C \uAE30\uD68D\uC804\uC744 \uAD00\uB78C\uD560 \uC218 \uC788\uC5B4\uC694. \uAD00\uB78C\uB8CC\uB294 \uC804\uC2DC\uBCC4\uB85C \uD655\uC778\uD558\uC138\uC694.",
    aliases: [
      "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8\uAD00",
      "MMCA \uC11C\uC6B8",
      "MMCA Seoul",
    ],
    sourceUrl: "https://www.mmca.go.kr/visitingInfo/seoulInfo.do",
    sourceLabel: "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00",
    checkedOn: "2026-11-19",
    booking: { label: "\uBBF8\uC220\uAD00 \uACF5\uC2DD \uD2F0\uCF13", url: "https://booking.mmca.go.kr/" },
    event: {
      title: "MMCA\xD7LG OLED \uC2DC\uB9AC\uC988 2026",
      kind: "exhibition",
      start: "2026-07-31",
      end: "2026-11-29",
      sourceUrl: "https://www.mmca.go.kr/exhibitions/exhibitionsDetail.do?exhFlag=2&exhId=202601060002028",
      admission: "\uBB34\uB8CC",
      note: "\uAD6D\uB9BD\uD604\uB300\uBBF8\uC220\uAD00 \uC11C\uC6B8 \uC9C0\uD558 1\uCE35 \uC11C\uC6B8\uBC15\uC2A4\uC5D0\uC11C \uAE40 \uD06C\uB9AC\uC2A4\uD2F4 \uC120\uC758 \uC124\uCE58 \uC791\uD488\uC744 \uB9CC\uB0A0 \uC218 \uC788\uC5B4\uC694.",
      checkedOn: "2026-11-20",
    },
    photoFile: "anguk-mmca-exterior.webp",
  },
  {
    id: "seoul-forest",
    name: "\uC11C\uC6B8\uC232",
    cluster: "seongsu",
    neighborhood: "\uC131\uC218",
    group: "walk",
    address: "\uC11C\uC6B8 \uC131\uB3D9\uAD6C \uB69D\uC12C\uB85C 273",
    lat: 37.544071,
    lng: 127.042145,
    description:
      "\uC11C\uC6B8\uC232 \uC548\uC758 \uB098\uBB34 \uADF8\uB298\uACFC \uC0B0\uCC45\uB85C\uB97C \uB530\uB77C \uAC78\uC744 \uC218 \uC788\uC5B4\uC694. \uC9C0\uB3C4\uB294 \uB9CC\uB0A8 \uC7A5\uC18C\uB85C \uCC3E\uAE30 \uC26C\uC6B4 \uAD70\uB9C8\uC0C1\uC744 \uAC00\uB9AC\uCF1C\uC694.",
    aliases: ["\uC11C\uC6B8\uC232\uACF5\uC6D0", "\uC11C\uC6B8\uC232 \uAD70\uB9C8\uC0C1", "Seoul Forest"],
    sourceUrl: "https://parks.seoul.go.kr/park/detailView.do?pIdx=5",
    sourceLabel: "\uC11C\uC6B8\uD2B9\uBCC4\uC2DC \uC11C\uC6B8\uC758 \uACF5\uC6D0",
    checkedOn: "2026-11-19",
    pinLabel: "\uC11C\uC6B8\uC232 \uAD70\uB9C8\uC0C1",
    photoFile: "seongsu-seoul-forest.webp",
  },
  {
    id: "gyeongui-line-forest-yeonnam",
    name: "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uB3D9 \uAD6C\uAC04",
    cluster: "hongdae",
    neighborhood: "\uC5F0\uB0A8",
    group: "walk",
    address:
      "\uC11C\uC6B8 \uB9C8\uD3EC\uAD6C \uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38 (\uD64D\uB300\uC785\uAD6C\uC5ED 3\uBC88 \uCD9C\uAD6C \uBC29\uBA74)",
    lat: 37.559397,
    lng: 126.92487,
    description:
      "\uD64D\uB300\uC785\uAD6C\uC5ED\uC5D0\uC11C \uC5F0\uB0A8\uB3D9\uC73C\uB85C \uC774\uC5B4\uC9C0\uB294 \uC61B \uCCA0\uAE38 \uC0B0\uCC45\uB85C\uC608\uC694. \uC794\uB514\uBC2D\uC744 \uC9C0\uB098 \uBB3C\uAE38\uC744 \uB530\uB77C \uAC78\uC744 \uC218 \uC788\uC5B4\uC694.",
    aliases: [
      "\uC5F0\uD2B8\uB7F4\uD30C\uD06C",
      "\uC5F0\uB0A8\uB3D9 \uACBD\uC758\uC120\uC232\uAE38",
      "\uACBD\uC758\uC120\uC232\uAE38 \uC5F0\uB0A8\uAD6C\uAC04",
      "Gyeongui Line Forest Park Yeonnam",
    ],
    sourceUrl: "https://korean.visitseoul.net/area/%EA%B2%BD%EC%9D%98%EC%84%A0-%EC%88%B2%EA%B8%B8/KOP037160",
    sourceLabel: "\uC11C\uC6B8\uAD00\uAD11\uC7AC\uB2E8",
    checkedOn: "2026-11-19",
    pinLabel: "\uC5F0\uB0A8\uB3D9 \uAD6C\uAC04 \uD64D\uB300\uC785\uAD6C\uC5ED \uBC29\uBA74",
    photoFile: "yeonnam-gyeongui-forest.webp",
  },
  {
    id: "parsnips-bukchon",
    name: "\uD30C\uC2A4\uB2D9\uC2A4",
    cluster: "anguk",
    neighborhood: "\uBD81\uCD0C",
    group: "shop",
    address: "\uC11C\uC6B8 \uC885\uB85C\uAD6C \uACC4\uB3D9\uAE38 84-3",
    lat: 37.581117,
    lng: 126.987018,
    description:
      "\uACC4\uB3D9\uAE38\uC5D0\uC11C \uC2DD\uAE30\uC640 \uC0DD\uD65C\uC18C\uD488, \uAC00\uAD6C\uB97C \uD568\uAED8 \uB458\uB7EC\uBCFC \uC218 \uC788\uB294 \uD3B8\uC9D1\uC20D\uC774\uC5D0\uC694.",
    aliases: ["\uD30C\uC2A4\uB2D9\uC2A4 \uBD81\uCD0C", "\uD30C\uC2A4\uB2D9\uC2A4 \uACC4\uB3D9", "PARSNIPS"],
    sourceUrl: "https://parsnips.kr/66",
    sourceLabel: "\uD30C\uC2A4\uB2D9\uC2A4 \uACF5\uC2DD \uB9E4\uC7A5 \uC548\uB0B4",
    checkedOn: "2026-11-19",
  },
];
var Vs = ja.map((e) => {
    var t;
    return {
      ...e,
      civicId: e.id,
      id: Ca[e.id] || e.id,
      district: ((t = B[e.area]) == null ? void 0 : t.name) || e.district,
    };
  }),
  Tt = new Map(Pa.map((e) => [e.id, { ...e, area: e.cluster }]));
for (let e of Vs) {
  let t = Tt.get(e.id);
  Tt.set(
    e.id,
    t
      ? {
          ...e,
          ...t,
          area: t.area,
          civicId: e.civicId,
          civicSource: e.sourceUrl,
          tags: [...new Set([...(t.tags || []), ...(e.tags || [])])],
          facets: [...new Set([...(t.facets || []), ...(e.facets || [])])],
        }
      : e,
  );
}
var Ea = [...Tt.values()];
function Va(e, t, a, s) {
  var p;
  let o = ce(t.url);
  if (!o)
    throw Error(
      "\uC778\uC2A4\uD0C0 \uAC8C\uC2DC\uBB3C\xB7\uB9B4\uC2A4 \uB610\uB294 \uC9C0\uC6D0\uD558\uB294 \uC9C0\uB3C4 \uB9C1\uD06C\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
    );
  let i = e.find((d) => ce(d.url) === o),
    l = e.find((d) => d.id === t.id) || i,
    c = {
      id: (l == null ? void 0 : l.id) || s,
      url: o,
      note:
        ((p = t.note) == null ? void 0 : p.trim()) ||
        (l == null ? void 0 : l.note) ||
        (i == null ? void 0 : i.note) ||
        "",
      place: a || (l == null ? void 0 : l.place) || (i == null ? void 0 : i.place) || "",
    };
  return { entry: c, duplicate: !!i, updated: [c, ...e.filter((d) => d.id !== c.id && ce(d.url) !== o)] };
}
var Ae = null,
  Kt = (e) =>
    new Promise((t, a) => {
      let s = new FileReader();
      ((s.onload = () => t(s.result)),
        (s.onerror = () => a(Error("\uD30C\uC77C\uC744 \uC77D\uC9C0 \uBABB\uD588\uC5B4\uC694."))),
        s.readAsDataURL(e));
    });
async function Da(e, t) {
  let a = new Blob([JSON.stringify(e)], { type: "application/json" });
  if (a.size > 33554432)
    throw Error(
      "\uD55C \uBC88\uC5D0 \uB0B4\uBCF4\uB0BC \uC218 \uC788\uB294 \uD06C\uAE30\uB294 32MB\uC608\uC694. \uC0AC\uC9C4\uC740 \uC6D0\uBCF8\uC744 \uBCC4\uB3C4\uB85C \uBCF4\uAD00\uD574 \uC8FC\uC138\uC694.",
    );
  if (window.DanduriNative || /DanduriAndroid\/0\.(?:[5-9]|[1-9]\d)/.test(navigator.userAgent)) {
    let i = (await Kt(a)).split(",")[1];
    ((Ae = { name: t, encoded: i }),
      (window.danduriExportInfo = () => (Ae ? { name: Ae.name, length: Ae.encoded.length } : null)),
      (window.danduriExportChunk = (r) =>
        Number.isSafeInteger(r) && r >= 0 && Ae ? Ae.encoded.slice(r, r + 49152) : ""),
      (window.danduriExportDone = () => {
        Ae = null;
      }),
      location.assign("./save-records"));
    return;
  }
  let s = URL.createObjectURL(a),
    o = document.createElement("a");
  ((o.href = s),
    (o.download = t),
    document.body.append(o),
    o.click(),
    o.remove(),
    setTimeout(() => URL.revokeObjectURL(s), 3e4));
}
