import records from "../../../shared/together/search/index.json";
import { expandRow } from "../mobile/directory";
let indexed: Map<string, number> | undefined;
export function seoulPlace(id: string) {
  if (!/^osm-[nwr]\d{1,16}$/.test(id)) return null;
  if (!indexed) indexed = new Map(records.map((r, i) => [String(r[0]), i]));
  const index = indexed.get(id);
  return index === undefined
    ? null
    : expandRow(records[index] as Parameters<typeof expandRow>[0]);
}
