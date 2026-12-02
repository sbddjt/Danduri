"""Bounded, opt-in imports from the official Apify Actors."""

import asyncio
import hashlib
import logging
import os
import re
import secrets
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_CEILING
from urllib.parse import urlsplit

import httpx

from .state import transaction

LOGGER = logging.getLogger("uvicorn.error")
API = "https://api.apify.com/v2"
RUN_LIMIT = 20_000  # USD millionths
MAX_MONTH = 4_000_000
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
CLIP_TYPES = {"video/mp4", "audio/mpeg", "audio/mp4", "audio/aac"}


@dataclass(frozen=True)
class SourceContent:
    status: str = "content_unavailable"
    caption: str = ""
    location: str = ""
    tags: tuple[str, ...] = ()
    transcript: str = ""
    images: tuple[str, ...] = field(default=(), repr=False)
    video: str = field(default="", repr=False)
    audio: str = field(default="", repr=False)
    duration: float = 0
    url: str = field(default="", repr=False)

    @property
    def text(self):
        return "\n".join(filter(None, (self.caption, self.location, " ".join(self.tags))))[:4000]

    @property
    def available(self):
        return bool(self.text or self.transcript or self.images or self.video or self.audio)


def shortcode(url):
    try:
        value = urlsplit(url)
    except ValueError:
        return ""
    match = re.fullmatch(r"/(?:p|reels?)/([A-Za-z0-9_-]{5,32})/?", value.path)
    return (match[1] if match and value.scheme == "https"
            and value.netloc.lower() in {"instagram.com", "www.instagram.com"} else "")


def media_url(url):
    if not isinstance(url, str) or len(url) > 4096:
        return ""
    try:
        parsed = urlsplit(url)
    except ValueError:
        return ""
    if parsed.scheme != "https" or not re.fullmatch(
        r"(?:[a-z0-9-]+\.)+(?:cdninstagram\.com|fbcdn\.net)", parsed.netloc.lower()
    ):
        return ""
    return url


def parse_content(rows, url):
    code = shortcode(url)
    for row in rows[:1] if isinstance(rows, list) else ():
        if not isinstance(row, dict) or row.get("error"):
            continue
        original = row.get("url") or row.get("inputUrl")
        valid_url = isinstance(original, str) and shortcode(original) == code
        if (original and not valid_url) or (row.get("shortCode") and row["shortCode"] != code):
            continue
        if not valid_url and row.get("shortCode") != code:
            continue

        def strings(value):
            return value if isinstance(value, list) else []

        assets = []
        for item in [row, *strings(row.get("childPosts"))[:8]]:
            if isinstance(item, dict):
                assets.extend([item.get("displayUrl"), *strings(item.get("images"))[:8],
                               *strings(item.get("carouselImages"))[:8]])
        images = tuple(dict.fromkeys(filter(None, map(media_url, assets))))[:3]
        tags = tuple("#" + tag.strip().lstrip("#")[:80] for tag in strings(row.get("hashtags"))[:20]
                     if isinstance(tag, str) and tag.strip())
        location = row.get("locationName")
        if not location and isinstance(row.get("location"), dict):
            location = row["location"].get("name")
        transcript = row.get("transcript")
        duration = row.get("videoDuration")
        content = SourceContent("ok", clean(row.get("caption"), 3200), clean(location, 180), tags,
                                clean(transcript, 2700), images, media_url(row.get("videoUrl")),
                                media_url(row.get("audioUrl")),
                                duration if type(duration) in {int, float} and 0 < duration <= 45 else 0,
                                url)
        if content.available:
            return content
    return SourceContent()


def clean(value, limit):
    return value.strip()[:limit] if isinstance(value, str) else ""


class DisabledProvider:
    version = "disabled"
    enabled = False


class ApifyUsage:
    def __init__(self, target, daily, monthly, month_budget):
        self.target = target
        self.daily = daily
        self.monthly = monthly
        self.month_budget = month_budget

    @staticmethod
    def create(db):
        db.execute("CREATE TABLE IF NOT EXISTS apify_run (id TEXT PRIMARY KEY, item TEXT NOT NULL, "
                   "started BIGINT NOT NULL, expires BIGINT NOT NULL, actual BIGINT)")
        db.execute("CREATE TABLE IF NOT EXISTS apify_pause (id INTEGER PRIMARY KEY, until_at BIGINT NOT NULL)")
        db.execute("CREATE INDEX IF NOT EXISTS apify_run_started ON apify_run (started)")
        db.execute("CREATE INDEX IF NOT EXISTS apify_run_item ON apify_run (item, expires)")

    @staticmethod
    def window(db, now):
        day = int(now.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
        month = int(now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).timestamp())
        return db.execute("SELECT COUNT(*), COALESCE(SUM(CASE WHEN started >= ? THEN 1 ELSE 0 END),0), "
                          "COALESCE(SUM(COALESCE(actual, ?)),0), COALESCE(SUM(actual),0), COUNT(actual) "
                          "FROM apify_run WHERE started >= ?", (day, RUN_LIMIT, month)).fetchone()

    def reserve(self, item):
        now = datetime.now(timezone.utc)
        timestamp = int(now.timestamp())
        with transaction(self.target, quota=True) as db:
            self.create(db)
            db.execute("DELETE FROM apify_run WHERE started < ?", (timestamp - 93 * 86400,))
            pause = db.execute("SELECT until_at FROM apify_pause WHERE id=1").fetchone()
            if pause and pause[0] > timestamp:
                return "", "provider_quota_reached"
            if db.execute("SELECT 1 FROM apify_run WHERE item=? AND expires>?", (item, timestamp)).fetchone():
                return "", "provider_recent"
            month, day, spend, _, _ = self.window(db, now)
            if day >= self.daily or month >= self.monthly or spend + RUN_LIMIT > self.month_budget:
                return "", "provider_quota_reached"
            run = secrets.token_hex(16)
            db.execute("INSERT INTO apify_run VALUES (?, ?, ?, ?, NULL)", (run, item, timestamp, timestamp + 600))
        return run, ""

    def finish(self, run, actual, pause_until=0):
        with transaction(self.target, quota=True) as db:
            db.execute("UPDATE apify_run SET actual=? WHERE id=?", (actual, run))
            if pause_until:
                db.execute("INSERT INTO apify_pause VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET until_at=excluded.until_at "
                           "WHERE apify_pause.until_at < excluded.until_at", (pause_until,))

    def snapshot(self):
        with transaction(self.target, quota=True) as db:
            self.create(db)
            month, day, spend, actual, known = self.window(db, datetime.now(timezone.utc))
        return {"day_calls": day, "month_calls": month, "accounted_microusd": spend,
                "reported_microusd": actual, "unreported_calls": month - known}


class ApifyProvider:
    enabled = True

    def __init__(self, token, authorized, usage, media=False):
        self.token = token
        self.authorized = authorized
        self.usage = usage
        self.media = media
        digest = hashlib.sha256(" ".join(sorted(authorized)).encode()).hexdigest()
        self.version = f"apify-v2:{int(media)}:{digest}"

    def allows(self, url):
        return shortcode(url) in self.authorized

    def client(self, **kwargs):
        return httpx.AsyncClient(follow_redirects=False, trust_env=False, **kwargs)

    async def fetch(self, url, item):
        if not self.allows(url):
            return SourceContent("url_not_authorized"), None, False
        reservation, reason = await asyncio.to_thread(self.usage.reserve, item)
        if not reservation:
            return SourceContent(reason), None, False
        actual = None
        pause = 0
        try:
            async with asyncio.timeout(30), self.client(timeout=23) as client:
                result, actual = await self.collect(client, url)
            return result, actual, True
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            try:
                error_type = error.response.json()["error"]["type"]
            except (ValueError, TypeError, KeyError):
                error_type = ""
            exhausted = status == 402 or error_type in {"limit-exceeded", "monthly-usage-limit-exceeded",
                                                        "not-enough-usage-to-run-paid-actor"}
            if exhausted or status == 429:
                now = datetime.now(timezone.utc)
                next_month = now.replace(year=now.year + (now.month == 12), month=now.month % 12 + 1,
                                         day=1, hour=0, minute=0, second=0, microsecond=0)
                pause = int(next_month.timestamp()) if exhausted else int(time.time()) + 600
                return SourceContent("provider_quota_reached"), actual, True
            return SourceContent("provider_unavailable"), actual, True
        except (TimeoutError, httpx.HTTPError, ValueError, TypeError, KeyError, AttributeError):
            return SourceContent("provider_unavailable"), actual, True
        finally:
            await asyncio.to_thread(self.usage.finish, reservation, actual, pause)
            LOGGER.info("instagram_collection provider=apify reported_microusd=%s", actual)

    async def collect(self, client, url):
        if "/reel/" in url:
            actor = "instagram-reel-scraper"
            options = {"username": [url], "resultsLimit": 1, "includeTranscript": False,
                       "includeDownloadedVideo": False, "includeSharesCount": False, "skipTrialReels": True}
        else:
            actor = "instagram-scraper"
            options = {"directUrls": [url], "resultsType": "posts", "resultsLimit": 1}
        headers = {"Authorization": f"Bearer {self.token}"}
        start = await client.post(f"{API}/acts/apify~{actor}/runs", json=options, headers=headers,
                                  params={"timeout": 20, "waitForFinish": 0, "maxItems": 1,
                                          "maxTotalChargeUsd": "0.02"})
        start.raise_for_status()
        run = start.json()["data"]
        if run["status"] in {"READY", "RUNNING"}:
            response = await client.get(f"{API}/actor-runs/{resource_id(run['id'])}",
                                        params={"waitForFinish": 20}, headers=headers)
            response.raise_for_status()
            run = response.json()["data"]
        if run["status"] != "SUCCEEDED":
            return SourceContent("provider_unavailable"), reported_cost(run)
        actual = reported_cost(run)
        try:
            response = await client.get(f"{API}/datasets/{resource_id(run['defaultDatasetId'])}/items",
                                        params={"limit": 1, "format": "json"}, headers=headers)
            response.raise_for_status()
            return parse_content(response.json(), url), actual
        except (httpx.HTTPError, ValueError, AttributeError, KeyError):
            return SourceContent("provider_unavailable"), actual

    async def download(self, url, accepted, limit):
        if not self.media or not media_url(url):
            return None
        try:
            async with asyncio.timeout(4), self.client(timeout=3) as client, client.stream("GET", url) as response:
                kind = response.headers.get("content-type", "").split(";", 1)[0].strip().lower()
                length = response.headers.get("content-length", "")
                if response.status_code != 200 or kind not in accepted or (length.isdecimal() and int(length) > limit):
                    return None
                payload = bytearray()
                async for chunk in response.aiter_bytes(65536):
                    payload.extend(chunk)
                    if len(payload) > limit:
                        return None
                return (kind, bytes(payload)) if payload else None
        except (TimeoutError, httpx.HTTPError):
            return None


def resource_id(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", value):
        raise ValueError("invalid Apify resource identifier")
    return value


def reported_cost(run):
    try:
        value = Decimal(str(run.get("usageTotalUsd")))
        if value.is_finite() and 0 <= value < 1000:
            return int((value * 1_000_000).to_integral_value(rounding=ROUND_CEILING))
    except InvalidOperation:
        pass
    return None


def configured_provider(target):
    token = os.getenv("APIFY_API_TOKEN", "").strip()
    grants = set(filter(None, map(shortcode, os.getenv("DANDURI_APIFY_ALLOWED_URLS", "").split())))
    if not (os.getenv("APIFY_ENABLED") == "1" and os.getenv("APIFY_RIGHTS_CONFIRMED") == "1"
            and os.getenv("APIFY_FREE_CONFIRMED") == "1" and token and grants):
        return DisabledProvider()
    daily = int(os.getenv("APIFY_DAILY_LIMIT", "5"))
    monthly = int(os.getenv("APIFY_MONTHLY_LIMIT", "60"))
    budget = int(os.getenv("APIFY_MONTHLY_BUDGET_MICROUSD", "1200000"))
    if not (1 <= daily <= monthly <= 200 and RUN_LIMIT <= budget <= MAX_MONTH):
        raise ValueError("invalid Apify limits")
    return ApifyProvider(token, grants, ApifyUsage(target, daily, monthly, budget),
                         media=os.getenv("APIFY_MEDIA_RIGHTS_CONFIRMED") == "1")
