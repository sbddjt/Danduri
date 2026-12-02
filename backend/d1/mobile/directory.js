import { distinctPlaces } from "./place-match";
import districts from "./seoul-areas.json";
const compact = (s) =>
  String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s.,·()_-]/g, "");
export const isOsmId = (id) => /^osm-[nwr]\d{1,16}$/.test(id);
export function osmUrl(id) {
  if (!isOsmId(id)) return "";
  return (
    "https://www.openstreetmap.org/" +
    { n: "node", w: "way", r: "relation" }[id[4]] +
    "/" +
    id.slice(5)
  );
}
export function expandRow([
  id,
  name,
  area,
  group,
  lat,
  lng,
  address,
  branch,
  neighborhood,
  categoryLabel,
  aliases,
]) {
  return {
    id,
    name,
    area,
    group,
    lat,
    lng,
    address,
    branch,
    neighborhood,
    categoryLabel,
    aliases,
    district: districts[area].name,
    sourceLabel: "OpenStreetMap",
    sourceUrl: osmUrl(id),
  };
}
export const displayName = (p) =>
  p.branch && !compact(p.name).includes(compact(p.branch))
    ? p.name + " " + p.branch
    : p.name;
const categories = {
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
  문구: "shop",
  팝업: "popup",
  산책: "walk",
};
export const searchKinds = {
  food: "맛집",
  cafe: "카페",
  exhibition: "전시",
  shop: "소품샵",
  popup: "팝업",
  experience: "체험",
  walk: "산책",
  culture: "문화시설",
};
export function fitsCategory(
  p,
  category,
  asOf = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
) {
  if (!category || category === "all") return true;
  if (p.facets?.includes(category)) return true;
  const labels = [p.categoryLabel, ...(p.tags || [])].join(" ");
  if (category === "popup")
    return (
      (p.event?.kind === "popup" &&
        p.event.start <= asOf &&
        asOf <= p.event.end) ||
      p.popupKind === "venue" ||
      p.group === "popup"
    );
  if (category === "exhibition")
    return (
      (p.event?.kind === "exhibition" &&
        p.event.start <= asOf &&
        asOf <= p.event.end) ||
      /전시|갤러리|미술관/.test(labels)
    );
  if (category === "experience")
    return p.group === "experience" || /체험|공방|워크숍|만들기/.test(labels);
  return p.group === category || p.secondaryGroups?.includes(category);
}
export function searchDirectory(
  records,
  query = "",
  district = "",
  category = "",
  limit = 32,
) {
  const tokens = String(query)
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t && !["서울", "서울시", "서울특별시"].includes(t));
  const allTokens = tokens.map(compact),
    found = [];
  const districtName = districts[district]?.name || district;
  const asOf = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Seoul",
  });
  for (const p of records) {
    if (
      district &&
      p.district !== districtName &&
      p.area !== district &&
      !String(p.address || "").includes(districtName)
    )
      continue;
    if (!fitsCategory(p, category, asOf)) continue;
    const name = compact(displayName(p)),
      words = p.aliases || [];
    const address = compact(p.address),
      where = compact((p.neighborhood || "") + (p.district || "")),
      type = compact([p.categoryLabel, ...(p.tags || [])].join(" "));
    let score = 0,
      ok = true;
    for (let i = 0; i < tokens.length; i++) {
      const t = allTokens[i];
      let hit = 0;
      if (name === t) hit = 90;
      else if (name.startsWith(t)) hit = 65;
      else if (name.includes(t)) hit = 52;
      else if (words.some((n) => compact(n).includes(t))) hit = 42;
      else if (where.includes(t) || address.includes(t)) hit = 20;
      else if (
        type.includes(t) ||
        (categories[t] && fitsCategory(p, categories[t], asOf)) ||
        p.secondaryGroups?.includes(categories[t])
      )
        hit = 16;
      if (!hit) {
        ok = false;
        break;
      }
      score += hit;
    }
    if (ok) found.push({ p, score: score + (!isOsmId(p.id) ? 6 : 0) });
  }
  return distinctPlaces(
    found
      .sort(
        (a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name, "ko"),
      )
      .map((v) => v.p),
  ).slice(0, limit);
}
let ready,
  rows = [];
export function loadDirectory() {
  if (!ready)
    ready = fetch("./search/index.json")
      .then((r) => {
        if (!r.ok) throw Error("서울 장소 목록을 불러오지 못했어요.");
        return r.json();
      })
      .then((a) => {
        rows = a.map(expandRow);
        return rows;
      })
      .catch((e) => {
        ready = null;
        throw e;
      });
  return ready;
}
export function currentDirectory() {
  return rows;
}
export function byOsmId(id) {
  return isOsmId(id) ? rows.find((p) => p.id === id) : undefined;
}
export { districts };
