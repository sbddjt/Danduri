import civic from "./civic-venues.json";
import aliases from "./civic-aliases.json";
import verified from "./venues.json";
import districts from "./seoul-areas.json";
export const civicPlaces = civic.map((p) => ({
  ...p,
  civicId: p.id,
  id: aliases[p.id] || p.id,
  district: districts[p.area]?.name || p.district,
}));
const known = new Map(verified.map((p) => [p.id, { ...p, area: p.cluster }]));
for (const p of civicPlaces) {
  const original = known.get(p.id);
  known.set(
    p.id,
    original
      ? {
          ...p,
          ...original,
          area: original.area,
          civicId: p.civicId,
          civicSource: p.sourceUrl,
          tags: [...new Set([...(original.tags || []), ...(p.tags || [])])],
          facets: [
            ...new Set([...(original.facets || []), ...(p.facets || [])]),
          ],
        }
      : p,
  );
}
export const catalogPlaces = [...known.values()];
export const civicById = (id) => {
  const p = known.get(aliases[id] || id);
  return p?.civicId ? p : undefined;
};
