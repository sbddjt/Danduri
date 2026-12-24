"""Search the official SEMAS snapshot through a small, read-only SQLite index."""

import re
import sqlite3
from contextlib import closing
from math import hypot

from .analysis import Catalog, PlaceEvidence, ROAD, normalize

SOURCE = "SEMAS"
VERSION = "3"
FLOORS = re.compile(r"(?<!\d)(지하|지상|지|B)?\s*(\d{1,2})\s*층", re.IGNORECASE)
BRANCH_SUFFIX = re.compile(r"(?:역점|본점|지점|점)$")


def road_key(address):
    road = ROAD.search(address)
    return normalize(road[1]) + ":" + road[2] if road else ""


def floors(address):
    road = ROAD.search(address)
    return {(-1 if prefix.lower() in {"지하", "지", "b"} else 1) * int(number)
            for prefix, number in FLOORS.findall(address[road.end():] if road else address)}


def branch_root(value):
    return BRANCH_SUFFIX.sub("", normalize(value))


def place_names(place):
    names = (place["name"], place.get("registered_name", ""), place["name"] + (place.get("branch") or ""))
    return {label for name in names for label in (normalize(name), branch_root(name)) if label}


class PublicPlaces:
    def __init__(self, path):
        self.uri = path.resolve().as_uri() + "?mode=ro&immutable=1"
        with closing(sqlite3.connect(self.uri, uri=True)) as db:
            meta = dict(db.execute("SELECT key, value FROM metadata"))
        if meta["schema"] != VERSION:
            raise ValueError("unsupported public-place index schema")
        self.seoul_records = int(meta.get("seoul_records", -1))
        self.date = meta["date"]
        self.version = meta["digest"]
        self.count = int(meta.get("count", "0"))
        self.regions = meta.get("regions", "").split(",") if meta.get("regions") else []

    @staticmethod
    def record(row, snapshot):
        keys = ("id", "name", "area", "group", "lat", "lng", "address", "branch", "locality", "district", "region", "category", "registered_name")
        return {**dict(zip(keys, row[:len(keys)], strict=True)), "source": SOURCE, "source_date": snapshot}

    def query(self, sql, values):
        with closing(sqlite3.connect(self.uri, uri=True)) as db:
            return [self.record(row, self.date) for row in db.execute(sql, values)]

    def get(self, identifier):
        row = next(iter(self.query("SELECT * FROM place WHERE id = ?", (identifier,))), None)
        if row or self.seoul_records < 0:
            return row
        canonical = self.query("SELECT place.* FROM place JOIN merged_ids ON place.id=merged_ids.canonical "
                               "WHERE merged_ids.id=?", (identifier,))
        return {**canonical[0], "id": identifier} if canonical else None

    def ranked_nearby(self, anchor, radius, group=""):
        lat, lng = anchor["lat"], anchor["lng"]
        sql = "SELECT * FROM place WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? AND id != ?"
        values = (lat-radius/111200, lat+radius/111200, lng-radius/88500, lng+radius/88500, anchor.get("id", ""))
        if group:
            sql += " AND group_name = ?"
            values += (group,)
        else:
            # The older nearby endpoint is explicitly a restaurant/cafe picker.
            sql += " AND group_name IN ('food', 'cafe')"
        ranked = ((hypot((row["lat"]-lat)*111200, (row["lng"]-lng)*88500), row["id"], row)
                  for row in self.query(sql, values))
        return sorted(result for result in ranked if result[0] <= radius)

    def nearby(self, anchor, radius=1500):
        groups = {"food": [], "cafe": []}
        for _, _, row in self.ranked_nearby(anchor, radius):
            group = groups.get(row["group"])
            if group is None:
                continue
            if len(group) < 6:
                group.append(row)
            if all(len(group) == 6 for group in groups.values()):
                break
        return groups["food"] + groups["cafe"]

    def browse_food(self, locality, group):
        # Match whole administrative names, accepting the common short form 연남 → 연남동.
        clauses, params = [], [group]
        for token in locality.split():
            names = (token,) if token.endswith(("동", "구", "시", "읍", "면", "군", "도")) else (
                token, token + "동", token + "시", token + "구"
            )
            context = "(' ' || region || ' ' || district || ' ' || locality || ' ')"
            clauses.append("(" + " OR ".join(f"{context} LIKE ?" for _ in names) + ")")
            params.extend(f"% {name} %" for name in names)
        return self.query("SELECT * FROM place WHERE group_name = ? AND " + " AND ".join(clauses) +
                          " GROUP BY name, address ORDER BY name, address, MIN(id) LIMIT 12", params)

    def match(self, hint):
        key = road_key(hint.address)
        labels = {normalize(label) for label in (hint.name, hint.alternative_name) if normalize(label)}
        if not labels and not key:
            return []
        if key:
            candidates = self.query("SELECT * FROM place WHERE road = ?", (key,))
        else:
            placeholders = ",".join("?" for _ in labels)
            candidates = self.query(f"SELECT DISTINCT place.* FROM name JOIN place ON place.id = name.id "
                                    f"WHERE name.label IN ({placeholders})", tuple(labels))
        rank = []
        branch, locality = branch_root(hint.branch), normalize(hint.locality).removesuffix("역")
        hint_floors = floors(hint.address) if key else set()
        address_context = ROAD.split(hint.address)[0].replace("서울시", "서울").split() if key else []
        seen = set()
        for place in candidates:
            known = normalize(" ".join(place[k] for k in ("region", "district", "locality", "address", "branch")))
            if any(token not in known for token in map(normalize, address_context)):
                continue
            place_floors = floors(place["address"])
            if hint_floors and not hint_floors.intersection(place_floors):
                continue
            identity = place_names(place)
            name_match = labels & identity
            # Some storefront names include the branch while the separate field is empty.
            if labels and not name_match and not any(label + branch in identity for label in labels if branch):
                continue
            if branch and branch not in known and not any(label + branch in identity for label in labels):
                continue
            if locality and locality not in known:
                continue
            duplicate_key = (normalize(place["name"] + place["branch"]), normalize(place["address"]))
            if duplicate_key in seen:
                continue
            seen.add(duplicate_key)
            score = 2 * bool(name_match) + 4 * bool(hint_floors) + bool(branch)
            rank.append((score, place))
        rank.sort(key=lambda item: (-item[0], item[1]["region"] != "서울특별시", item[1]["name"], item[1]["id"]))
        return [{**place, "match_kind": "exact" if labels else "address",
                 "ambiguous": not labels or len(rank) != 1} for _, place in rank[:5]]


class PlaceCatalog(Catalog):
    def __init__(self, osm_index, public_index=None):
        super().__init__(osm_index)
        self.public = PublicPlaces(public_index) if public_index and public_index.is_file() else None
        if self.public:
            self.version += ":" + self.public.version

    def search_for_plan(self, query):
        category = re.fullmatch(r"([가-힣0-9]{2,14}(?: [가-힣0-9]{2,14}){0,2})\s+(맛집|식당|음식점|카페)", query)
        exact = self.match(query)
        if not category or not self.public:
            return exact
        group = "cafe" if category[2] == "카페" else "food"
        places = self.public.browse_food(category[1], group)
        return list({place["id"]: place for place in [*exact, *places]}.values())[:16]

    def get(self, identifier):
        return self.records.get(identifier) or (self.public.get(identifier) if self.public and identifier.startswith("semas-") else None)

    def nearby(self, anchor):
        return self.public.nearby(anchor) if self.public else []

    def nearby_search(self, lat, lng, group, offset=0):
        return [{**row, "distance_m": round(distance)}
                for distance, _, row in self.public.ranked_nearby({"lat": lat, "lng": lng}, 1500, group)[offset:offset + 25]]

    def match_evidence(self, hint):
        osm = super().match_evidence(hint)
        if hint_floors := floors(hint.address):
            osm = [place for place in osm if not floors(place["address"]) or hint_floors & floors(place["address"])]
        if not self.public or (osm and not any(row["ambiguous"] for row in osm)):
            return osm
        public = self.public.match(hint)
        # Preserve the exact OSM result for duplicate businesses while allowing a new branch.
        def same_store(place, row):
            public_floors, osm_floors = floors(place["address"]), floors(row["address"])
            return (road_key(place["address"]) == road_key(row["address"]) and bool(place_names(place) & place_names(row))
                    and (not public_floors or not osm_floors or bool(public_floors & osm_floors))
                    and hypot((place["lat"] - row["lat"]) * 111200, (place["lng"] - row["lng"]) * 88500) < 85)

        public = [place for place in public if not any(same_store(place, row) for row in osm)]
        return (public + osm if hint.address else osm + public)[:5]

    def match(self, text, hints=None):
        found = super().match(text, hints)
        if not self.public or hints or not text or len(text.strip()) > 100:
            return found
        if road := ROAD.search(text):
            prefix = text[:road.start()].split()
            loc = []
            while prefix and (prefix[-1] in {"서울", "경기", "경기도", "인천", "부산", "대구", "제주"} or
                              prefix[-1].endswith(("특별시", "광역시", "자치도", "시", "구", "군"))):
                loc.insert(0, prefix.pop())
            address = " ".join([*loc, text[road.start():]])
            return self.match_evidence(PlaceEvidence(" ".join(prefix), address=address))
        parts = text.strip().split()
        if len(parts) >= 2:
            root, qualifier = " ".join(parts[:-1]), parts[-1]
            area = re.compile(r"(?:서울|경기|경기도|인천|서울특별시|인천광역시|[가-힣]{2,8}(?:시|군|구|동))$")
            for location, name in ((parts[0], " ".join(parts[1:])), (qualifier, root)):
                if area.fullmatch(location):
                    matches = self.match_evidence(PlaceEvidence(name, locality=location))
                    if matches:
                        return matches
            contextual = self.match_evidence(PlaceEvidence(root, locality=qualifier) if qualifier.endswith("역")
                                             else PlaceEvidence(root, branch=qualifier))
            return self.match_evidence(PlaceEvidence(text)) or contextual or found
        return self.match_evidence(PlaceEvidence(text)) or found
