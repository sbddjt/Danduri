"""Optional public web source retrieval; callers must authorize and reserve quota."""
import asyncio
from dataclasses import dataclass
import ipaddress
import json
import os
import re
import unicodedata
from urllib.parse import urlsplit

import httpx

ENDPOINT = "https://api.tavily.com/search"
MAX_RESPONSE = 64 * 1024
DISTRICTS = frozenset("강남구 강동구 강북구 강서구 관악구 광진구 구로구 금천구 노원구 도봉구 동대문구 동작구 마포구 서대문구 서초구 성동구 성북구 송파구 양천구 영등포구 용산구 은평구 종로구 중구 중랑구".split())
CATEGORIES = {"restaurant": "맛집", "cafe": "카페", "activity": "데이트 놀거리",
              "exhibition": "전시", "performance": "공연", "event": "행사"}
# Deliberately conservative: omit these whole domains, including short links.
EXCLUDE = ("kakao.com", "kakao.co.kr", "daum.net", "naver.com", "naver.net",
           "naver.me", "kko.to", "bit.ly", "t.co", "tinyurl.com")
PRIVATE = re.compile(r"(?i)https?://|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){7,}|비밀번호|인증번호|주민등록번호|계좌번호|api[_ -]?key|bearer")
HOST = re.compile(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\Z", re.ASCII)
KEY = re.compile(r"tvly-[A-Za-z0-9_-]{12,200}\Z", re.ASCII)


@dataclass(frozen=True)
class PublicIntent:
    district: str
    category: str
    preference: str = "none"

    def query(self):
        if (type(self.district) is not str or self.district not in DISTRICTS or
                type(self.category) is not str or self.category not in CATEGORIES or
                type(self.preference) is not str or self.preference not in ("none", "reviews")):
            raise ValueError("invalid_intent")
        # A review-oriented search is still one bounded public query, not a
        # verified popularity ranking or an invitation to send conversation.
        suffix = " 방문자 후기 추천" if self.preference == "reviews" else ""
        return f"서울 {self.district} {CATEGORIES[self.category]}{suffix}"


@dataclass(frozen=True)
class Source:
    title: str
    url: str
    snippet: str


@dataclass(frozen=True)
class Result:
    status: str
    sources: tuple[Source, ...] = ()


def enabled_key(env=None):
    """Never use a key alone as opt-in. Operator must verify free/PAYG off."""
    env = os.environ if env is None else env
    key = env.get("DANDURI_TAVILY_API_KEY", "")
    if (env.get("DANDURI_TAVILY_SEARCH") != "1" or
        env.get("DANDURI_TAVILY_FREE_CONFIRMED") != "1" or
        env.get("DANDURI_TAVILY_PAYG_OFF_CONFIRMED") != "1" or
        type(key) is not str or not KEY.fullmatch(key)):
        return None
    return key


def public_url(value):
    """No network lookup or claim about a remote site's trustworthiness."""
    if type(value) is not str or not 1 <= len(value) <= 1000:
        return None
    if not value.startswith("https://"):
        return None
    if any(c.isspace() or unicodedata.category(c).startswith("C") for c in value) or "\\" in value or "%" in value.split("/", 3)[2]:
        return None
    try:
        parts = urlsplit(value)
        host = parts.hostname or ""
        if parts.scheme != "https" or parts.username is not None or parts.password is not None or parts.port not in (None, 443):
            return None
        if not HOST.fullmatch(host) or not parts.netloc.lower() in (host, host + ":443"):
            return None
        try:
            ipaddress.ip_address(host)
        except ValueError:
            pass
        else:
            return None
        if host.endswith((".local", ".localhost", ".internal", ".test", ".invalid", ".example", ".onion", ".lan", ".home")):
            return None
        if any(host == x or host.endswith("." + x) for x in EXCLUDE):
            return None
        return value
    except (ValueError, IndexError, UnicodeError):
        return None


def plain(value, limit):
    if type(value) is not str:
        return ""
    value = " ".join(value.split()).strip()
    if not value or PRIVATE.search(value) or any(c in "<>" or unicodedata.category(c).startswith("C") for c in value):
        return ""
    return value[:limit]


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate")
        result[key] = value
    return result


def parse_response(raw):
    if type(raw) is not bytes or len(raw) > MAX_RESPONSE:
        return Result("malformed")
    try:
        body = json.loads(raw.decode("utf-8"), object_pairs_hook=unique)
    except (ValueError, TypeError, RecursionError):
        return Result("malformed")
    if type(body) is not dict or type(body.get("results")) is not list or len(body["results"]) > 3:
        return Result("malformed")
    usage = body.get("usage")
    if type(usage) is not dict or type(usage.get("credits")) is not int or usage["credits"] != 1:
        return Result("usage_unverified")
    seen = set()
    sources = []
    for item in body["results"]:
        if type(item) is not dict:
            continue
        title = plain(item.get("title"), 100)
        snippet = plain(item.get("content"), 120)
        url = public_url(item.get("url"))
        if title and url and url not in seen:
            seen.add(url)
            sources.append(Source(title, url, snippet))
    return Result("ok" if sources else "empty", tuple(sources))


async def search(intent, *, reserve, env=None, transport=None):
    """Async transport. reserve() must atomically charge a durable attempt; no retries.
    Caller owns consent, authentication, scope guarding and persistent quota.
    Inject transport only in tests; never make user-controlled HTTP requests.
    """
    key = enabled_key(env)
    if key is None:
        return Result("disabled")
    if type(intent) is not PublicIntent:
        return Result("invalid_intent")
    try:
        query = intent.query()
    except ValueError:
        return Result("invalid_intent")
    try:
        if await reserve() is not True:
            return Result("quota")
    except Exception:
        return Result("quota_storage")
    payload = {"query": query, "topic": "general", "search_depth": "basic",
               "country": "south korea", "max_results": 3, "chunks_per_source": 1,
               "auto_parameters": False, "include_answer": False,
               "include_raw_content": False, "include_images": False,
               "include_usage": True, "safe_search": True,
               "exclude_domains": list(EXCLUDE)}
    try:
        async with asyncio.timeout(9), httpx.AsyncClient(timeout=httpx.Timeout(7.0), follow_redirects=False,
                          trust_env=False, transport=transport) as client:
            async with client.stream("POST", ENDPOINT, headers={"Authorization": "Bearer " + key,
                               "Accept": "application/json", "Accept-Encoding": "identity"}, json=payload) as response:
                code = response.status_code
                if code == 429:
                    return Result("rate_limited")
                if code in (402, 432, 433):
                    return Result("credit_unavailable")
                if code in (401, 403):
                    return Result("not_configured")
                if code != 200:
                    return Result("unavailable")
                if response.headers.get("content-encoding", "identity").lower() != "identity":
                    return Result("malformed")
                if response.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
                    return Result("malformed")
                data = bytearray()
                async for chunk in response.aiter_bytes(chunk_size=4096):
                    if len(data) + len(chunk) > MAX_RESPONSE:
                        return Result("malformed")
                    data.extend(chunk)
        return parse_response(bytes(data))
    except (TimeoutError, httpx.TimeoutException):
        return Result("timeout")
    except (httpx.HTTPError, ValueError, OSError):
        return Result("unavailable")
