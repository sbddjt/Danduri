"""Normalize the published Seoul cultural events feed without using its images."""

import hashlib
import re
import unicodedata
from datetime import date, timedelta
from urllib.parse import urlsplit

import httpx

SOURCE = "https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do"
API = "http://openapi.seoul.go.kr:8088"


def official_url(value):
    try:
        parts = urlsplit(value.strip())
    except ValueError:
        return ""
    return value.strip() if parts.scheme in {"https", "http"} and parts.hostname and not parts.username else ""


def normalize_events(rows, today):
    events = {}
    for row in rows:
        start, end = (str(row.get(field) or "")[:10] for field in ("STRTDATE", "END_DATE"))
        try:
            begins, ends = date.fromisoformat(start), date.fromisoformat(end)
        except ValueError:
            continue
        if ends < today or ends < begins or begins > today + timedelta(days=90):
            continue
        title, venue, district = (str(row.get(field) or "").strip()[:240] for field in ("TITLE", "PLACE", "GUNAME"))
        if not all((title, venue, district)):
            continue
        category = str(row.get("CODENAME") or "").strip()
        if "팝업" in title or "팝업" in category:
            kind = "팝업"
        elif "전시" in category or "미술" in category:
            kind = "전시"
        elif "축제" in category or "시즌" in category:
            kind = "축제"
        elif "체험" in category or "교육" in category:
            kind = "체험"
        else:
            kind = "공연·기타"
        fee = str(row.get("USE_FEE") or "").strip()[:240]
        free = str(row.get("IS_FREE") or "").strip() == "무료"
        try:
            lat, lng = float(row.get("LAT")), float(row.get("LOT"))
        except (ValueError, TypeError):
            lat, lng = None, None
        if lat is not None and not (37.40 <= lat <= 37.72 and 126.75 <= lng <= 127.20):
            lat, lng = None, None
        key = tuple(re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", value)).casefold()
                    for value in (title, venue, district)) + (start, end)
        event_id = hashlib.sha256("|".join(key).encode()).hexdigest()[:20]
        events.setdefault(key, {
            "id": event_id, "title": title, "venue": venue, "district": district, "kind": kind,
            "start": start, "end": end, "price": fee or ("무료" if free else "요금 확인 필요"),
            "free": free, "lat": lat, "lng": lng,
            "url": official_url(str(row.get("ORG_LINK") or "")) or official_url(str(row.get("HMPG_ADDR") or "")),
        })
    return sorted(events.values(), key=lambda event: (max(today.isoformat(), event["start"]), event["end"], event["title"]))


async def fetch_events(key, today, sample=False):
    if not re.fullmatch(r"[A-Za-z0-9]+", key):
        raise ValueError("invalid event API key format")
    page_size = 5 if sample else 1000
    rows = []
    async with httpx.AsyncClient(timeout=10, follow_redirects=False, trust_env=False) as client:
        for start in range(1, 30_001, page_size):
            response = await client.get(f"{API}/{key}/json/culturalEventInfo/{start}/{start + page_size - 1}/")
            response.raise_for_status()
            service = response.json()["culturalEventInfo"]
            if service["RESULT"]["CODE"] != "INFO-000":
                raise ValueError("event source refused request")
            rows.extend(service["row"])
            if sample or start + page_size - 1 >= int(service["list_total_count"]):
                return normalize_events(rows, today)
    raise ValueError("event catalog exceeds scan limit")
