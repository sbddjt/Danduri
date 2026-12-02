"""Normalize the published Seoul cultural events feed for the visit planner."""

import hashlib
import re
import unicodedata
from datetime import date, timedelta
from html import unescape
from urllib.parse import parse_qs, urlsplit

import httpx

SOURCE = "https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do"
API = "http://openapi.seoul.go.kr:8088"
EVENT_CACHE_PREFIX = "seoul-events-v3:"
LAST_EVENT_CACHE = "seoul-events-v2:last-good"
CANCEL_NOTICE = re.compile(r"(?:^|[\[({\s])(?:행사\s*취소|공연\s*취소|전시\s*취소|취소\s*안내|운영\s*중단)(?=$|[\])}\s:])")
REGISTRATION_NOTICE = re.compile(r"(?:신청자|참가자|참여자|수강생|지원자|자원봉사자|활동가)\s*모집")


def official_url(value):
    try:
        parts = urlsplit(value.strip())
    except ValueError:
        return ""
    return value.strip() if (parts.scheme in {"https", "http"} and parts.hostname and
                             parts.username is None and parts.password is None) else ""


def poster_url(value):
    url = official_url(str(value or ""))
    parts = urlsplit(url)
    if (parts.scheme, parts.netloc, parts.path) != ("https", "culture.seoul.go.kr", "/cmmn/file/getImage.do"):
        return ""
    file_id = parse_qs(parts.query).get("atchFileId", [""])[0]
    return f"https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId={file_id}&thumb=Y" if re.fullmatch(r"[0-9a-fA-F]{32}", file_id) else ""


def reservation_url(url):
    parts = urlsplit(url)
    service_id = parse_qs(parts.query).get("rsv_svc_id", [""])[0]
    if (parts.scheme == "https" and parts.netloc == "yeyak.seoul.go.kr"
            and parts.path == "/web/reservation/selectReservView.do" and re.fullmatch(r"S[0-9]+", service_id)):
        return f"https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id={service_id}"
    return ""


def event_text(value, limit):
    cleaned = " ".join(re.sub(r"<[^>]*>", " ", unescape(str(value or ""))).split())
    if cleaned in {"-", "–", "없음"}:
        return ""
    return cleaned if len(cleaned) <= limit else cleaned[:limit-1].rstrip() + "…"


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
        if CANCEL_NOTICE.search(title) or REGISTRATION_NOTICE.search(title):
            continue
        if re.search(r"(?:온라인|비대면|유튜브|YouTube)(?:$|\s|[·/])", venue, re.IGNORECASE):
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
        explicitly_free = bool(re.fullmatch(r"(?:전액\s*)?무료(?:\s*입장)?", fee))
        free = explicitly_free or (not fee and str(row.get("IS_FREE") or "").strip() == "무료")
        try:
            lat, lng = float(row.get("LAT")), float(row.get("LOT"))
        except (ValueError, TypeError):
            lat, lng = None, None
        if lat is not None and not (37.40 <= lat <= 37.72 and 126.75 <= lng <= 127.20):
            lat, lng = None, None
        key = tuple(re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", value)).casefold()
                    for value in (title, venue, district)) + (start, end)
        event_id = hashlib.sha256("|".join(key).encode()).hexdigest()[:20]
        organizer_url = official_url(str(row.get("ORG_LINK") or ""))
        detail_url = official_url(str(row.get("HMPG_ADDR") or ""))
        event = {
            "id": event_id, "title": title, "venue": venue, "district": district, "kind": kind,
            "start": start, "end": end, "price": fee or ("무료" if free else "요금 확인 필요"),
            "free": free, "lat": lat, "lng": lng,
            "url": organizer_url or detail_url,
            "detail_url": detail_url,
            "booking_url": reservation_url(organizer_url) or reservation_url(detail_url),
            "image": poster_url(row.get("MAIN_IMG")),
            "summary": event_text(row.get("PROGRAM"), 260),
            "hours": event_text(row.get("PRO_TIME"), 160),
        }
        previous = events.get(key)
        if previous is None:
            events[key] = event
        else:
            for field in ("detail_url", "booking_url", "image", "summary", "hours"):
                previous[field] = previous[field] or event[field]
            if not previous["url"] or (event["url"].startswith("https://") and not previous["url"].startswith("https://")):
                previous["url"] = event["url"]
            if previous["lat"] is None:
                previous["lat"], previous["lng"] = event["lat"], event["lng"]
            if previous["price"] == "요금 확인 필요":
                previous["price"], previous["free"] = event["price"], event["free"]
            elif previous["price"] != event["price"] and event["price"] != "요금 확인 필요":
                previous["price"], previous["free"] = "공식 안내에서 확인", False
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
