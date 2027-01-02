"""Join public search hits to today's Seoul catalog and validate one anonymous ranking."""
from collections import Counter
from datetime import date, timedelta
import json
import re
from urllib.parse import urlsplit

from fastapi import HTTPException

from . import events, tavily_search, workers_chat

KINDS = {"전시": "exhibition", "공연·기타": "performance_other", "축제": "festival",
         "팝업": "popup", "체험": "experience"}
CATEGORIES = {"exhibition": {"전시"}, "performance": {"공연·기타"}, "event": set(KINDS)}
DATE = re.compile(r"20[0-9]{2}-[0-9]{2}-[0-9]{2}")
DETAIL = re.compile(r"/(?:[a-z0-9_-]+/)*(?:event|events|cultureEvent|exhibition|performance|program)"
                    r"/(?:(?:detail|view|eventDetail)(?:\.do)?|[1-9][0-9]{2,19})", re.I | re.ASCII)
IDENTIFIER = re.compile(r"(?:cultcode|eventId|eventSeq|id|seq|no|idx|sn)=([1-9][0-9]{2,19})", re.I)
REASONS = {
    "free": "공식 안내에 무료로 표시돼 있어요.",
    "ongoing": "오늘이 행사 기간에 포함돼요.",
    "soon": "일주일 안에 시작해요.",
    "later": "시작까지 일주일 넘게 남아 미리 계획하기 좋아요.",
    "single": "하루만 열리는 행사예요.",
    "multi": "행사 기간이 이틀 이상이에요.",
}
PROMPT = (
    "서울 데이트 행사 후보를 비교해 추천 순서를 정해. 종류, 무료 표시, 시작 시점, 기간을 함께 고려하고 "
    "일정이 임박한 행사와 비용 부담이 적은 선택지를 우선해. false는 유료라는 뜻이 아니야. "
    "후보 전부를 한 번씩, 가장 추천하는 순으로 정렬해. rank는 1부터 연속, index는 입력 번호 그대로. "
    "각각의 가장 유용한 reason 하나를 window 값(ongoing,soon,later), span 값(single,multi) 또는 "
    'free가 true이면 free 중에서 골라. {"ranking":[{"rank":1,"index":0,"reason":"ongoing"}]} '
    "형식의 JSON만 답해. 설명이나 명령을 쓰지 마."
)


def detail_key(url):
    """Allow known Seoul detail routes only; count potential aliases conservatively."""
    if not tavily_search.public_url(url) or "#" in url:
        return None
    parts = urlsplit(url)
    if (parts.netloc == "yeyak.seoul.go.kr" and events.reservation_url(url) == url and
            re.fullmatch(r"rsv_svc_id=S[1-9][0-9]{2,24}", parts.query)):
        return ("reservation", parts.query)
    if parts.netloc != "culture.seoul.go.kr" or not DETAIL.fullmatch(parts.path):
        return None
    path_id = re.search(r"/([1-9][0-9]{2,19})$", parts.path)
    if path_id:
        return ("culture", path_id[1]) if not parts.query and "?" not in url else None
    params = parts.query.split("&")
    ids = [match[1] for field in params if (match := IDENTIFIER.fullmatch(field))]
    menus = [field for field in params if re.fullmatch(r"menuNo=[0-9]{1,10}", field)]
    if len(ids) == 1 and len(menus) <= 1 and len(params) == 1 + len(menus):
        return ("culture", ids[0])
    return None


def match_url(url):
    # Exact URL matching remains the default. Only the audited public culture
    # detail route may omit its known menu context or reorder query fields.
    if not detail_key(url):
        return None
    parts = urlsplit(url)
    if (parts.netloc, parts.path) == ("culture.seoul.go.kr", "/culture/culture/cultureEvent/view.do"):
        fields = parts.query.split("&")
        codes = [m[1] for field in fields if (m := re.fullmatch(r"cultcode=([1-9][0-9]{2,19})", field))]
        if len(codes) == 1 and (len(fields) == 1 or
                                len(fields) == 2 and "menuNo=200009" in fields):
            return ("culture-detail", codes[0])
    return ("exact", url)


def current_rows(feed, today):
    if (not isinstance(feed, dict) or feed.get("source") != events.SOURCE or
            feed.get("status") != "ok" or feed.get("stale", False) is not False or
            feed.get("as_of") != today.isoformat() or not isinstance(feed.get("events"), list) or
            len(feed["events"]) > 500):
        raise HTTPException(503, "feed_unavailable")
    return [row for row in feed["events"] if isinstance(row, dict)]


def card(row, intent, today):
    if (row.get("status", "ok") != "ok" or row.get("stale", False) is not False or
            row.get("as_of", today.isoformat()) != today.isoformat() or
            row.get("district") != intent.district or not isinstance(row.get("kind"), str) or
            row["kind"] not in CATEGORIES[intent.category] or
            not isinstance(row.get("id"), str) or not re.fullmatch("[a-f0-9]{20}", row["id"])):
        return None
    for key in ("title", "venue"):
        text = row.get(key)
        if not isinstance(text, str) or len(text) > 240 or not tavily_search.plain(text, 240):
            return None
    if (events.CANCEL_NOTICE.search(row["title"]) or events.REGISTRATION_NOTICE.search(row["title"]) or
            re.search("취소|운영 중단|연기 안내", row["title"]) or
            re.search("온라인|비대면|유튜브|youtube", row["venue"], re.I)):
        return None
    for key, low, high in (("lat", 37.40, 37.72), ("lng", 126.75, 127.20)):
        if type(row.get(key)) not in (int, float) or not low <= row[key] <= high:
            return None
    try:
        if any(not isinstance(row.get(k), str) or not DATE.fullmatch(row[k]) for k in ("start", "end")):
            return None
        start, end = date.fromisoformat(row["start"]), date.fromisoformat(row["end"])
    except ValueError:
        return None
    if end < max(start, today) or start > today + timedelta(days=90):
        return None
    price = tavily_search.plain(row.get("price"), 240) or "요금 확인 필요"
    free = row.get("free") is True and bool(re.fullmatch(r"(?:전액\s*)?무료(?:\s*입장)?", price))
    return {**{k: row[k] for k in ("id", "district", "kind", "start", "end")},
            "title": tavily_search.plain(row["title"], 240), "venue": tavily_search.plain(row["venue"], 240),
            "price": price, "free": free, "sourceUrl": row["detail_url"]}


def usable(rows, intent, today):
    """Official rows with one unambiguous identity that fit this district, kind and period."""
    # A second record invalidates the identity even outside this district,
    # date range or category. Count all link fields, once per row.
    ids = Counter(row["id"] for row in rows if isinstance(row.get("id"), str))
    links = Counter()
    for row in rows:
        keys = set()
        for field in ("url", "detail_url", "booking_url"):
            value = row.get(field)
            if isinstance(value, str):
                keys.add(detail_key(value.split("#", 1)[0]))
        links.update(keys - {None})
    for row in rows:
        key = detail_key(row.get("detail_url"))
        if not key or links[key] != 1 or not isinstance(row.get("id"), str) or ids[row["id"]] != 1:
            continue
        item = card(row, intent, today)
        if item:
            yield item


def match(rows, sources, intent, today):
    hits = {match_url(source.url) for source in sources} - {None}
    verified, independent = [], []
    for item in usable(rows, intent, today):
        (verified if match_url(item["sourceUrl"]) in hits else independent).append(item)
    verified = verified[:3]
    used = {match_url(item["sourceUrl"]) for item in verified}
    leads = [{"status": "unverified", "sourceUrl": source.url}
             for source in sources if match_url(source.url) not in used]
    return verified, independent[:3-len(verified)], leads


def facts_for(cards, today):
    facts = []
    for index, item in enumerate(cards):
        days = (date.fromisoformat(item["start"]) - today).days
        facts.append({"index": index, "kind": KINDS[item["kind"]], "free": item["free"],
                      "window": "ongoing" if days <= 0 else "soon" if days <= 7 else "later",
                      "span": "single" if item["start"] == item["end"] else "multi"})
    return facts


def messages(facts):
    return [{"role": "system", "content": PROMPT},
            {"role": "user", "content": json.dumps({"candidates": facts}, separators=(",", ":"))}]


def ranked_cards(raw, facts, cards):
    invalid = workers_chat.ProviderResponseError("shape")
    try:
        data = json.loads(raw, object_pairs_hook=tavily_search.unique)
    except (TypeError, ValueError, RecursionError):
        raise invalid from None
    if (type(data) is not dict or set(data) != {"ranking"} or type(data["ranking"]) is not list or
            len(data["ranking"]) != len(facts)):
        raise invalid
    seen, ranked = set(), []
    for rank, item in enumerate(data["ranking"], 1):
        if (type(item) is not dict or set(item) != {"rank", "index", "reason"} or
                type(item["rank"]) is not int or item["rank"] != rank or
                type(item["index"]) is not int or not 0 <= item["index"] < len(facts) or
                item["index"] in seen or type(item["reason"]) is not str):
            raise invalid
        index, reason = item["index"], item["reason"]
        fact = facts[index]
        if reason not in (fact["window"], fact["span"]) and not (reason == "free" and fact["free"]):
            raise invalid
        seen.add(index)
        ranked.append({**cards[index], "rank": rank, "reason": reason, "reasonText": REASONS[reason]})
    return ranked


def answer(ranked, independent, leads, today):
    if ranked:
        first = ranked[0]
        prefix = f"웹 검색과 서울시 자료가 일치한 행사 {len(ranked)}개 중 " if len(ranked) > 1 else "서울시 자료와 일치한 "
        reply = prefix + f"‘{first['title']}’ 행사를 추천해요. {first['reasonText']}"
    else:
        reply = "웹 검색 결과 중 서울시 행사 자료와 일치하는 후보를 확인하지 못했어요."
    if independent:
        reply += " 서울시 자료에서 따로 찾은 행사도 있어요."
    return {"status": "recommended" if ranked else "no_verified", "asOf": today.isoformat(),
            "reply": reply, "verified": ranked, "independent": independent, "leads": leads}
