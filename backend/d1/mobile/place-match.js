import legacyIds from "./legacy-place-ids.json";
const legacy = new Map(legacyIds.map((row) => [row.id, row.canonicalId]));
export const spotId = (id) => legacy.get(id) || id;
const clean = (value) =>
  String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·(),._-]/g, "");
const roadNumber = (address) => {
  const match = String(address || "").match(
    /([가-힣A-Za-z0-9·.-]+(?:대로|로|길))\s*(\d+(?:-\d+)?)(?!\d)/,
  );
  return match ? clean(match[1]) + " " + match[2] : "";
};
export function matchKey(place) {
  let name = clean(place.name);
  const branch = clean(place.branch);
  if (branch && !name.includes(branch)) name += branch;
  const road = roadNumber(place.address);
  return name && road ? name + "|" + road : "";
}
export function sameSpot(a, b) {
  const key = matchKey(a);
  if (!key || key !== matchKey(b)) return false;
  const latitude = (a.lat - b.lat) * 111200,
    longitude = (a.lng - b.lng) * 88500;
  return latitude * latitude + longitude * longitude <= 75 * 75;
}
export function distinctPlaces(rows) {
  const ids = new Set(),
    positions = new Map(),
    result = [];
  for (const p of rows) {
    const keyId = spotId(p.id);
    if (ids.has(keyId)) continue;
    ids.add(keyId);
    const key = matchKey(p),
      previous = key && positions.get(key);
    if (previous && previous.some((x) => sameSpot(x, p))) continue;
    if (key) {
      if (previous) previous.push(p);
      else positions.set(key, [p]);
    }
    result.push(p);
  }
  return result;
}
