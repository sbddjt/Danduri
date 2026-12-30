"""User-driven Seoul search. Kakao responses live only in the current request.

No Kakao response is cached. Only aggregate quota counters persist. The bounded
in-process cache contains independent catalog queries and their results only.
"""

import asyncio
import os
import re
import sqlite3
import time
from datetime import datetime, timedelta, timezone
from math import hypot
from collections import OrderedDict
from threading import Lock

import httpx

from .analysis import normalize
from .build_public_places import SEOUL
from .state import StorageUnavailable, transaction

DISTRICTS = {value: key + "구" for key, value in SEOUL.items()}
_cache_lock = Lock()
GIFTS = ("기념품점", "기념품 소매업", "문구/회화용품 소매업", "액세서리/잡화 소매업")
GROUPS = {"food": "FD6", "cafe": "CE7", "culture": "CT1", "walk": "AT4"}
LABELS = {
    "food": "음식점",
    "cafe": "카페",
    "shop": "쇼핑",
    "experience": "체험",
    "culture": "문화시설",
    "exhibition": "전시",
    "walk": "관광명소",
    "popup": "팝업",
    "other": "기타",
}
ALIASES = {
    "맛집": "food",
    "식당": "food",
    "음식점": "food",
    "카페": "cafe",
    "커피": "cafe",
    "소품샵": "shop",
    "쇼핑": "shop",
    "공방": "experience",
    "체험": "experience",
    "전시": "exhibition",
    "문화시설": "culture",
}


# Allow only floating-point noise when a 5 km endpoint is converted to degrees.
RADIUS_M = 5000
RADIUS_BOUND = RADIUS_M + 1e-7
DISTANCE_SQL = "((lat-?)*111200)*((lat-?)*111200)+((lng-?)*88500)*((lng-?)*88500)"


def distance(a, b):
    return hypot((a["lat"] - b["lat"]) * 111200, (a["lng"] - b["lng"]) * 88500)


def validate(payload):
    query = payload.get("query", "")
    district, group = payload.get("district", ""), payload.get("group", "")
    sort, page = payload.get("sort", "relevance"), payload.get("page", 1)
    if (
        not all(isinstance(v, str) for v in (query, district, group, sort))
        or len(query) > 100
        or district not in {"", *DISTRICTS}
        or group not in {"", *LABELS}
        or sort not in {"relevance", "distance"}
        or type(page) is not int
        or not 1 <= page <= 3
    ):
        raise ValueError("invalid_search")
    lat, lng = payload.get("lat"), payload.get("lng")
    center = None
    if lat is not None or lng is not None:
        if (
            type(lat) not in (int, float)
            or not 37.40 <= lat <= 37.72
            or type(lng) not in (int, float)
            or not 126.75 <= lng <= 127.20
        ):
            raise ValueError("invalid_location")
        center = {"lat": lat, "lng": lng}
    if sort == "distance" and not center:
        raise ValueError("location_required")
    query = " ".join(query.split())
    if not query and not district and not group and not center:
        raise ValueError("search_required")
    return query, district, group, sort, page, center


def local_search(catalog, query, district="", group="", sort="relevance", center=None, limit=45):
    # Only independently licensed catalog rows are cached. Kakao always stays live.
    key = (
        catalog.version,
        query,
        district,
        group,
        sort,
        (center["lat"], center["lng"]) if center else None,
        limit,
    )
    with _cache_lock:
        cache = getattr(catalog, "_venue_cache", None)
        if cache is None:
            catalog._venue_cache = cache = OrderedDict()
        if key in cache:
            cache.move_to_end(key)
            return [dict(row) for row in cache[key]]
    rows = _local_search(catalog, query, district, group, sort, center, limit)
    with _cache_lock:
        cache[key] = tuple(dict(row) for row in rows)
        if len(cache) > 64:
            cache.popitem(last=False)
    return rows


# District names come from SEOUL. A suffix alone is never location evidence.
_RELATION = re.compile(r"(홍대|[가-힣0-9]+[동가구]) (근처|주변|인근) (카페|맛집|식당|음식점)")


def _area_text(catalog, row, area):
    district = DISTRICTS.get(row["area"])
    if not district or row.get("district", district) != district:
        return False
    if area == district:
        return True
    context = getattr(catalog, "context", {}).get(row["id"])
    if context and context[1] == area:
        return True
    if area not in {"홍대", "연남동", "망원동", "서교동", "성수동2가"}:
        # SEMAS locality may include aliases. Require an independently attested
        # district + neighborhood pair, not just a name, address or alias.
        return (row.get("source") == "SEMAS" and area in row["locality"].split()
                and (row["area"], area) in catalog._venue_neighborhoods)
    if row["area"] != ("seongdong" if area == "성수동2가" else "mapo"):
        return False
    if area == "홍대":
        branch = context[0] if context else row.get("branch", "")
        return branch.startswith("홍대") or bool(re.search(r"홍대[가-힣0-9]*점$", normalize(row["name"])))
    return area in re.split(
        r"[\s,()]+", " ".join(row.get(k, "") for k in ("neighborhood", "locality", "address"))
    )


def _local_search(catalog, query, district="", group="", sort="relevance", center=None, limit=45):
    parts = query.split()
    literal = normalize(query) if len(parts) > 1 and {"근처", "주변", "인근"}.intersection(parts) else ""
    relation = _RELATION.fullmatch(" ".join(parts)) if literal else None
    if relation:
        if group and group != ALIASES[relation[3]]:
            return []
        named = next((key for key, label in DISTRICTS.items() if label == relation[1]), "")
        if named and district and named != district:
            return []
        parts = [relation[1], relation[3]]
    tokens = [normalize(t) for t in parts if t not in {"서울", "서울시", "서울특별시"}]
    if not district:
        district = next((area for area, name in DISTRICTS.items() if normalize(name) in tokens), "")
    if district:
        tokens = [token for token in tokens if token != normalize(DISTRICTS[district])]
    words = [t for t in tokens if t not in ALIASES]
    groups = {ALIASES[t] for t in tokens if t in ALIASES}
    gifts = "소품샵" in tokens or (group == "shop" and "쇼핑" not in tokens)
    if group:
        groups = {group}
    # Normalize the immutable OSM catalog once per process, instead of rebuilding
    # every name/address on each keystroke. This cache contains no provider data.
    normalized = getattr(catalog, "_venue_text", None)
    if normalized is None:
        normalized = {
            row["id"]: (
                normalize(row["name"] + row.get("branch", "")),
                normalize(
                    " ".join(
                        str(row.get(k, ""))
                        for k in (
                            "name",
                            "branch",
                            "registered_name",
                            "address",
                            "locality",
                            "neighborhood",
                            "district",
                            "category",
                            "categoryLabel",
                        )
                    )
                ),
            )
            for row in catalog.records.values()
        }
        # Catalog.context contains normalized branch, neighborhood and address.
        # Keep aliases bound to each OSM ID and out of serialized records.
        extras = {}
        for pid, context in getattr(catalog, "context", {}).items():
            if pid in normalized:
                extras[pid] = [s for s in context[:2] if isinstance(s, str) and 0 < len(s) <= 96]
        for alias, ids in getattr(catalog, "names", {}).items():
            if not isinstance(alias, str) or not 2 <= len(alias) <= 96:
                continue
            for pid in ids:
                labels = extras.get(pid)
                if labels is not None and len(labels) < 16 and alias != normalized[pid][0] and alias not in labels:
                    labels.append(alias)
        for pid, labels in extras.items():
            if labels:
                label, text = normalized[pid]
                normalized[pid] = label, " ".join([text, *labels])
        if catalog.public:
            catalog._venue_neighborhoods = {
                (catalog.records[pid]["area"], context[1])
                for pid, context in getattr(catalog, "context", {}).items()
                if pid in normalized and re.fullmatch(r"[가-힣0-9]+[동가]", context[1])
            }
        catalog._venue_text = normalized
    records = list(catalog.records.values())
    if catalog.public:
        # The partial gift index is selective. Excluding the broader region
        # index from this plan avoids scanning every retailer in the district.
        # For free text, let FTS drive the rowid lookup. Short terms without
        # a selective group use a sequential scan, avoiding random reads for
        # every business in Seoul through the region-only index prefix.
        skip_region_index = gifts or bool(
            words and (not district or not groups or any(len(w) >= 3 for w in words))
        )
        clauses, args = ["+region = ?" if skip_region_index else "region = ?"], ["서울특별시"]
        if district:
            clauses.append("district = ?")
            args.append(DISTRICTS[district])
        if groups:
            clauses.append("group_name IN (" + ",".join("?" for _ in groups) + ")")
            args.extend(sorted(groups))
        if gifts:
            clauses.append(
                "(category IN ('기념품점','기념품 소매업','문구/회화용품 소매업','액세서리/잡화 소매업') OR name LIKE '%소품%')"
            )
        if center:
            clauses.append("lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?")
            args.extend(
                (center["lat"] - 0.045, center["lat"] + 0.045, center["lng"] - 0.057, center["lng"] + 0.057)
            )
            # A dense corner of the bounding box must not consume the SQL limit.
            point = (center["lat"], center["lat"], center["lng"], center["lng"])
            clauses.append(f"({DISTANCE_SQL}) <= ?")
            args.extend((*point, RADIUS_BOUND ** 2))
        # Stored text removes spacing, allowing 상호명·지점·동네·업종 in any order.
        for word in words:
            clauses.append("search_text LIKE ? ESCAPE '\\'")
            args.append("%" + word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
        # FTS accelerates long substrings; two-character Korean names use the indexed region/group scan.
        long_words = [word for word in words if len(word) >= 3]
        if long_words:
            # detail=none indexes retain document IDs, so intersect exact trigrams
            # without reading every matching external-content row to evaluate LIKE.
            # The parameterized place.search_text LIKE above verifies full substrings.
            trigrams = sorted({word[i : i + 3] for word in long_words for i in range(len(word) - 2)})
            clauses.append("rowid IN (SELECT rowid FROM search_fts WHERE search_fts MATCH ?)")
            args.append(" AND ".join('"' + tri + '"' for tri in trigrams))
        order = "name, id"
        if center and sort == "distance":
            order = DISTANCE_SQL + ", name, id"
            args.extend(point)
        elif words or literal:
            scores = []
            if literal:
                # Preserve full names even before the SQL candidate cap.
                scores.append("CASE WHEN instr(search_text, ?) = 1 THEN 200 ELSE 0 END")
                args.append(literal)
            for word in words:
                scores.append(
                    "CASE WHEN instr(search_text, ?) = 1 THEN 65 WHEN instr(name, ?) > 0 THEN 45 ELSE 10 END"
                )
                args.extend((word, word))
            order = "(" + "+".join(scores) + ") DESC, name, id"
        # Category-only requests are already in index order. Read a small margin
        # for duplicate storefronts instead of materializing hundreds of records.
        cap = 300 if words or center else max(60, limit + 15)
        rows = catalog.public.query(
            "SELECT place.* FROM place WHERE " + " AND ".join(clauses) + " ORDER BY " + order + " LIMIT ?",
            [*args, cap],
        )
        records.extend(rows)
    ranked = []
    for row in records:
        if district and row.get("area") != district:
            continue
        if groups and row["group"] not in groups:
            continue
        if (
            gifts
            and row.get("source") == "SEMAS"
            and row.get("category") not in GIFTS
            and "소품" not in row["name"]
        ):
            continue
        cached = normalized.get(row["id"])
        if cached:
            label, text = cached
        else:
            label = normalize(row["name"] + row.get("branch", ""))
            text = normalize(
                " ".join(
                    str(row.get(k, ""))
                    for k in (
                        "name",
                        "branch",
                        "registered_name",
                        "address",
                        "locality",
                        "neighborhood",
                        "district",
                        "category",
                        "categoryLabel",
                    )
                )
            )
        if any(word not in text for word in words):
            continue
        exact = literal and literal in (label, normalize(row["name"]), normalize(row.get("registered_name", "")))
        if literal and not exact and not (relation and _area_text(catalog, row, relation[1])):
            continue
        meters = distance(row, center) if center else None
        if meters is not None:
            if meters > RADIUS_BOUND:
                continue
            meters = round(meters)
        score = (200 if exact else 0) + sum(
            100 if word == label else 65 if label.startswith(word) else 45 if word in label else 10
            for word in words
        )
        item = {
            **row,
            "categoryLabel": row.get("category")
            or row.get("categoryLabel")
            or LABELS.get(row["group"], "기타"),
        }
        if meters is not None:
            item["distance_m"] = meters
        ranked.append(((meters if sort == "distance" else -score), row["name"], row["id"], item))
    ranked.sort(key=lambda r: r[:3])
    result = []
    from .public_places import floors, road_key, place_names

    identities = {}
    for *_, row in ranked:
        duplicate = False
        for name in place_names(row):
            key = (name, road_key(row.get("address", "")))
            if not key[1]:
                continue
            for other in identities.get(key, []):
                f1, f2 = floors(row.get("address", "")), floors(other.get("address", ""))
                if distance(row, other) < 50 and (not f1 or not f2 or f1 == f2):
                    duplicate = True
            identities.setdefault(key, []).append(row)
        if not duplicate:
            result.append(row)
            if len(result) == limit:
                break
    return result


def provider_group(row, requested):
    """Use provider evidence only. An unfiltered name search may still show other places."""
    code = row.get("category_group_code") or ""
    label = normalize(row.get("category_name") or "")
    base = next((key for key, value in GROUPS.items() if value == code), None)
    tags = set()
    if base:
        tags.add(base)
    if code in ("", "CT1", "AT4", "MT1") and not re.search("병원|의원|약국", label):
        if re.search("갤러리|미술관|박물관|전시장|전시관|전시회|아트센터", label):
            tags.update(("culture", "exhibition"))
        if re.search("공방|체험|원데이클래스|방탈출|볼링장", label):
            tags.add("experience")
        if re.search("팝업스토어|팝업매장|팝업숍|팝업샵", label):
            tags.add("popup")
        elif code == "MT1" or re.search("소품샵|소품숍|기념품|쇼핑|문구점|잡화점", label):
            tags.add("shop")
        if not code:
            if re.search("카페|커피전문점", label):
                tags.add("cafe")
            elif "음식점" in label:
                tags.add("food")
    if requested:
        return requested if requested in tags else None
    return base or next((g for g in ("popup", "exhibition", "experience", "shop", "cafe", "food")
                         if g in tags), "other")


class KakaoSearch:
    def __init__(self, target):
        self.target = target
        self.lock = asyncio.Lock()
        self.retry_at = 0

    def reserve(self, endpoint):
        # Cross-worker reservations are atomic, and survive restarts. Failure closes remote search.
        now = datetime.now(timezone(timedelta(hours=9)))
        day, month, minute = now.strftime("%Y-%m-%d"), now.strftime("%Y-%m"), int(time.time() // 60)
        limits = [
            ("day:" + day, min(5000, max(0, int(os.getenv("DANDURI_KAKAO_DAILY_LIMIT", "1000"))))),
            ("month:" + month, min(100000, max(0, int(os.getenv("DANDURI_KAKAO_MONTHLY_LIMIT", "20000"))))),
            ("minute:" + str(minute), 30),
        ]
        with transaction(self.target, quota=True) as db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS local_search_quota (bucket TEXT PRIMARY KEY, used INTEGER NOT NULL)"
            )
            db.execute(
                "DELETE FROM local_search_quota WHERE bucket LIKE ? AND bucket != ?",
                ("minute:%", "minute:" + str(minute)),
            )
            buckets = tuple(bucket for bucket, _ in limits)
            for bucket in buckets:
                db.execute(
                    "INSERT INTO local_search_quota VALUES (?,0) ON CONFLICT(bucket) DO NOTHING", (bucket,)
                )
            # The existing SQLite immediate / PostgreSQL advisory transaction
            # lock serializes reservations. Check all caps before incrementing
            # any of them, so a denied minute/month never spends day quota.
            used = dict(db.execute(
                "SELECT bucket, used FROM local_search_quota WHERE bucket IN (?,?,?)", buckets
            ).fetchall())
            if any(used.get(bucket, cap) >= cap for bucket, cap in limits):
                return False
            updated = db.execute(
                "UPDATE local_search_quota SET used=used+1 WHERE bucket IN (?,?,?)", buckets
            )
            if updated.rowcount != len(buckets):
                raise StorageUnavailable("quota reservation incomplete")
        return True

    async def search(self, query, district, group, sort, page, center):
        key = os.getenv("KAKAO_REST_API_KEY", "").strip()
        if not key:
            return [], "not_configured", False
        if time.monotonic() < self.retry_at:
            return [], "rate_limited", False
        category = GROUPS.get(group, "")
        # Category endpoint requires a supported category and a geographic scope.
        use_category = not query and bool(category) and bool(center or district)
        endpoint = "category" if use_category else "keyword"
        params = {"size": 15, "page": page, "rect": "126.75,37.40,127.20,37.72"}
        if use_category:
            params["category_group_code"] = category
        else:
            params["query"] = " ".join(
                filter(None, ("서울", DISTRICTS.get(district), query or LABELS.get(group, "장소")))
            )
            if category:
                params["category_group_code"] = category
        if center:
            params.update(
                x=center["lng"],
                y=center["lat"],
                radius=5000,
                sort="distance" if sort == "distance" else "accuracy",
            )
        elif use_category:
            # Independent district centers from the bundled OSM map; address filter below enforces district.
            from pathlib import Path
            import json

            centers = json.loads(
                (Path(__file__).with_name("seoul_districts.json")).read_text(encoding="utf-8")
            )
            lng, lat = centers[district]
            params.update(x=lng, y=lat, radius=5000)
        try:
            async with self.lock:
                if not await asyncio.to_thread(self.reserve, endpoint):
                    return [], "quota_reached", False
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(4.0, connect=2.0), follow_redirects=False
            ) as client:
                response = await client.get(
                    "https://dapi.kakao.com/v2/local/search/" + endpoint + ".json",
                    params=params,
                    headers={"Authorization": "KakaoAK " + key},
                )
            if response.status_code == 429:
                self.retry_at = time.monotonic() + 60
                return [], "rate_limited", False
            response.raise_for_status()
            data = response.json()
            results = []
            for row in data["documents"]:
                address = row.get("road_address_name") or row.get("address_name", "")
                original = row.get("address_name", "")
                if not (
                    address.startswith(("서울 ", "서울특별시 "))
                    or original.startswith(("서울 ", "서울특별시 "))
                ):
                    continue
                if district and DISTRICTS[district] not in (address + " " + original).split():
                    continue
                identifier = str(row["id"])
                if not re.fullmatch(r"\d{1,20}", identifier):
                    continue
                lat, lng = float(row["y"]), float(row["x"])
                if not (37.40 <= lat <= 37.72 and 126.75 <= lng <= 127.20):
                    continue
                area = next(
                    (a for a, label in DISTRICTS.items() if label in (address + " " + original).split()), ""
                )
                if not area:
                    continue
                place_group = provider_group(row, group)
                if not place_group:
                    continue
                item = {
                    "id": "kakao-" + identifier,
                    "name": row["place_name"],
                    "address": address,
                    "area": area,
                    "lat": lat,
                    "lng": lng,
                    "group": place_group,
                    "phone": row.get("phone", ""),
                    "categoryLabel": row.get("category_name", ""),
                    "source": "KAKAO",
                    "sourceUrl": "https://place.map.kakao.com/" + identifier,
                    "transient": True,
                }
                if center:
                    item["distance_m"] = round(distance(item, center))
                results.append(item)
            return results, "ok", data.get("meta", {}).get("is_end") is False and page < 3
        except (httpx.HTTPError, ValueError, KeyError, TypeError, sqlite3.Error, StorageUnavailable):
            return [], "unavailable", False


async def search(catalog, kakao, payload):
    query, district, group, sort, page, center = validate(payload)
    local_task = asyncio.to_thread(local_search, catalog, query, district, group, sort, center, 45)
    remote_task = kakao.search(query, district, group, sort, page, center)
    local, (remote, status, more) = await asyncio.gather(local_task, remote_task)
    # Display sources separately: never replace an independent, saveable record with Kakao data.
    return {
        "candidates": local[(page - 1) * 15 : page * 15],
        "kakao": remote,
        "kakao_status": status,
        "kakaoNextPage": page + 1 if more and page < 3 else None,
        "nextPage": page + 1 if page < 3 and (more or len(local) > page * 15) else None,
        "source_date": catalog.public.date if catalog.public else None,
        "coverage": "seoul",
        "radius_m": 5000 if center else None,
    }
