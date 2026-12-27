import asyncio
import hashlib
import json
import logging
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager, nullcontext
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .analysis import PlaceEvidence, configured_extractor, prepare_image
from .apify_verification import verify_once
from .budget import NeuronLimit, Quota
from . import couple, push, social
from .events import EVENT_CACHE_PREFIX, LAST_EVENT_CACHE, SOURCE as EVENTS_SOURCE, fetch_events
from .movies import enrich_box_office, fetch_box_office, fetch_now_playing
from .course import CourseInput, candidates_for, local_course, recommend
from .instagram import resolve_content
from .providers import configured_provider, shortcode
from .posts import canonical_instagram
from .public_places import PlaceCatalog
from .state import StorageUnavailable, transaction

ROOT = Path(__file__).resolve().parents[1]


@asynccontextmanager
async def lifespan(app):
    if HOSTED:
        social.log_configuration()
    if CATALOG.public and hasattr(os, "uname") and os.uname().sysname == "Linux":
        from resource import RUSAGE_SELF, getrusage

        LOGGER.info("place_catalog records=%d index_mib=%.1f startup_peak_mib=%.1f",
                    CATALOG.public.count, PUBLIC_INDEX.stat().st_size / 1024**2,
                    getrusage(RUSAGE_SELF).ru_maxrss / 1024)
    task = asyncio.create_task(verify_once(DATABASE or CACHE))
    try:
        yield
    finally:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


APP = FastAPI(title="Danduri place analysis", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
APP.include_router(couple.router)
APP.include_router(social.router)
APP.include_router(push.router)
PUBLIC_INDEX = Path(os.getenv("DANDURI_PUBLIC_PLACES_PATH", ROOT / "backend/.state/semas.sqlite3"))
CATALOG = PlaceCatalog(ROOT / "shared/together/search/index.json", PUBLIC_INDEX)
EXTRACTOR = configured_extractor()
CACHE = Path(os.getenv("DANDURI_CACHE_PATH", ROOT / "backend/.state/analysis.sqlite3"))
DATABASE = os.getenv("DANDURI_DATABASE_URL", "")
PROVIDER = configured_provider(DATABASE or CACHE)
APP.state.post_target = lambda: DATABASE or CACHE
APP.state.post_catalog = CATALOG
TOKEN = os.getenv("DANDURI_ANALYSIS_TOKEN", "")
HOSTED = os.getenv("DANDURI_HOSTED") == "1"
COUPLE_ONLY = os.getenv("DANDURI_REQUIRE_COUPLE") == "1"
BETA_TOKENS = json.loads(os.getenv("DANDURI_BETA_TOKENS", "{}"))
if not isinstance(BETA_TOKENS, dict) or any(
    not isinstance(value, str) or not re.fullmatch("[0-9a-f]{64}", value) for value in BETA_TOKENS.values()
):
    raise RuntimeError("DANDURI_BETA_TOKENS must map account labels to SHA-256 digests")
if HOSTED and not DATABASE.startswith(("postgresql://", "postgres://")):
    raise RuntimeError("Hosted mode requires PostgreSQL")
if HOSTED and COUPLE_ONLY and not os.getenv("DANDURI_COUPLE_SPACE", "").strip():
    raise RuntimeError("Couple-only access requires an enabled couple space")
if HOSTED and not COUPLE_ONLY and len(set(BETA_TOKENS.values())) < 2:
    raise RuntimeError("Legacy hosted access requires two distinct beta access codes")
SERIAL = asyncio.Lock()
EVENTS_LOCK = asyncio.Lock()
MOVIES_LOCK = asyncio.Lock()
BOX_OFFICE_LOCK = asyncio.Lock()
SEOUL_TIME = timezone(timedelta(hours=9))
EVENTS_RETRY_AT = 0.0
MOVIES_RETRY_AT = 0.0
BOX_OFFICE_RETRY_AT = 0.0
LOGGER = logging.getLogger("uvicorn.error")
WEB_COOKIE = "__Host-danduri_beta"


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")
    url: str = Field(default="", max_length=1800)
    caption: str = Field(default="", max_length=4000)
    image_base64: str = Field(default="", max_length=4_000_000)
    images_base64: list[str] = Field(default_factory=list, max_length=4)
    use_ai: bool = False


def cache_read(key: str):
    with transaction(DATABASE or CACHE, quota=bool(DATABASE)) as db:
        db.execute("CREATE TABLE IF NOT EXISTS result (key TEXT PRIMARY KEY, expires BIGINT, payload TEXT)")
        db.execute("DELETE FROM result WHERE expires <= ?", (int(time.time()),))
        row = db.execute("SELECT payload FROM result WHERE key = ?", (key,)).fetchone()
    return json.loads(row[0]) if row else None


def cache_write(key: str, result: dict, seconds: int):
    try:
        with transaction(DATABASE or CACHE) as db:
            db.execute("INSERT INTO result VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE "
                       "SET expires = excluded.expires, payload = excluded.payload",
                       (key, int(time.time()) + seconds, json.dumps(result, ensure_ascii=False)))
    except (sqlite3.Error, StorageUnavailable):
        # A completed result remains usable even if cache persistence failed.
        return


def result_for(candidates, source, reason):
    return {"status": "candidates" if candidates else "needs_input",
            "candidates": candidates, "evidence_source": source, "reason": reason,
            "actions": ["caption", "screenshot", "search", "save_link"]}


async def analyze_link(url, scope):
    if not PROVIDER.enabled or (HOSTED and not COUPLE_ONLY):
        return {**result_for([], "", "provider_disabled"), "cached": False}
    if not PROVIDER.allows(url):
        return {**result_for([], "", "url_not_authorized"), "cached": False}
    item = hashlib.sha256(json.dumps([scope, shortcode(url)]).encode()).hexdigest()
    key = hashlib.sha256(json.dumps(["instagram-v2", item, CATALOG.version, PROVIDER.version,
                                    EXTRACTOR.name, EXTRACTOR.model, bool(EXTRACTOR.key)]).encode()).hexdigest()
    try:
        cached = await asyncio.to_thread(cache_read, key)
        if cached is not None:
            return {**cached, "cached": True, "provider_calls": 0, "api_attempts": 0,
                    "provider_reported_microusd": 0}
        content, cost, attempted = await PROVIDER.fetch(url, item)
        if content.status == "provider_recent":
            cached = await asyncio.to_thread(cache_read, key)
            if cached is not None:
                return {**cached, "cached": True, "provider_calls": 0, "api_attempts": 0,
                        "provider_reported_microusd": 0}
        if not content.available:
            result = result_for([], "", content.status)
        else:
            quota = Quota(DATABASE or Path(os.getenv("DANDURI_AI_QUOTA_PATH", str(CACHE))))
            analysis = await resolve_content(content, PROVIDER, CATALOG, EXTRACTOR, quota)
            result = {**result_for(analysis["candidates"], "provider", analysis["reason"]),
                      **analysis, "content_acquired": True}
        if content.available or content.status == "content_unavailable":
            ttl = 86_400 if result["candidates"] and not result.get("analysis_incomplete") else 600
            await asyncio.to_thread(cache_write, key, result, ttl)
        return {**result, "cached": False, "provider_reported_microusd": cost,
                "provider_calls": int(attempted)}
    except (sqlite3.Error, StorageUnavailable):
        return {**result_for([], "", "quota_unavailable"), "cached": False}


@APP.get("/health")
def health():
    return {"status": "ok"}


@APP.get("/health/places")
def place_index_health():
    public = CATALOG.public
    return {"status": "ok", "osm": len(CATALOG.records), "public_places": (None if not public else
            {"source": "SEMAS", "date": public.date, "regions": public.regions, "records": public.count})}


async def analysis_account(request: Request, *, allow_catalog_course: bool = False) -> str | None:
    authorization = request.headers.get("authorization", "")
    token = couple.session_token(request)
    if token and (COUPLE_ONLY or not authorization):
        if request.method not in {"GET", "HEAD"}:
            couple.same_origin(request)
        result = await couple.upstream(token)
        try:
            state = result.json()
            space = state.get("space") or {}
        except (ValueError, AttributeError):
            raise HTTPException(503, "couple_unavailable") from None
        allowed = os.getenv("DANDURI_COUPLE_SPACE", "")
        if not result.is_success or not state.get("signed"):
            raise HTTPException(401, "unauthorized")
        paired = bool(space.get("id")) and not space.get("closed") and len(space.get("people", [])) == 2
        if not paired or not allowed or space["id"] != allowed:
            if paired and allow_catalog_course:
                return None
            raise HTTPException(403, "couple_not_enabled")
        return "couple:" + allowed + ":" + str(space.get("seat"))
    if COUPLE_ONLY:
        raise HTTPException(401, "unauthorized")
    if BETA_TOKENS or HOSTED:
        code = authorization.removeprefix("Bearer ") if authorization else request.cookies.get(WEB_COOKIE, "")
        if not authorization and code and request.method not in {"GET", "HEAD"}:
            require_web_origin(request)
        if (authorization and not authorization.startswith("Bearer ")) or not re.fullmatch(r"[A-Za-z0-9_-]{32,120}", code):
            raise HTTPException(401, "unauthorized")
        return beta_account(code)
    if TOKEN and not secrets.compare_digest(authorization, "Bearer " + TOKEN):
        raise HTTPException(401, "unauthorized")
    if not TOKEN and (not request.client or request.client.host not in {"127.0.0.1", "::1"}):
        raise HTTPException(403, "local_only")
    return "local"


def beta_account(code: str) -> str:
    digest = hashlib.sha256(code.encode("ascii")).hexdigest()
    for label, expected in BETA_TOKENS.items():
        if secrets.compare_digest(digest, expected):
            return label
    raise HTTPException(401, "unauthorized")


def require_web_origin(request: Request):
    if request.headers.get("origin") != "https://" + request.url.netloc:
        raise HTTPException(403, "invalid_origin")


@APP.post("/v1/web/session")
async def web_session(request: Request, response: Response):
    require_web_origin(request)
    if COUPLE_ONLY:
        raise HTTPException(410, "legacy_session_disabled")
    payload = bytearray()
    async for chunk in request.stream():
        if len(payload) + len(chunk) > 120:
            raise HTTPException(413, "input_too_large")
        payload.extend(chunk)
    if not re.fullmatch(rb"[A-Za-z0-9_-]{32,120}", payload):
        raise HTTPException(401, "unauthorized")
    code = payload.decode("ascii")
    beta_account(code)
    response.headers["Cache-Control"] = "no-store"
    response.set_cookie(WEB_COOKIE, code, max_age=30 * 86400, secure=True, httponly=True, samesite="strict")
    return {"status": "ok"}


@APP.delete("/v1/web/session")
def close_web_session(request: Request, response: Response):
    require_web_origin(request)
    response.headers["Cache-Control"] = "no-store"
    response.delete_cookie(WEB_COOKIE, secure=True, httponly=True, samesite="strict")
    return {"status": "ok"}


@APP.get("/v1/access")
async def check_access(request: Request):
    await analysis_account(request)
    return {"status": "ok"}


@APP.get("/v1/events")
async def list_events(request: Request):
    if HOSTED and COUPLE_ONLY:
        await couple.signed_account(request)
    else:
        await analysis_account(request)
    today = datetime.now(SEOUL_TIME).date()
    token = os.getenv("DANDURI_TMDB_READ_TOKEN", "").strip()
    kobis_key = os.getenv("DANDURI_KOBIS_API_KEY", "").strip()
    if not (token or kobis_key):
        return await seoul_events(today)
    result, box_office = await asyncio.gather(seoul_events(today), cinema_box_office(kobis_key, token, today))
    if box_office and box_office["movies"]:
        return {**result, "box_office": box_office}
    movies = await cinema_movies(token, today)
    return {**result, "movies": movies} if movies else result


async def cinema_movies(token, today):
    global MOVIES_RETRY_AT
    if not token:
        return []
    async with MOVIES_LOCK:
        try:
            key = "tmdb-now-playing-kr-v3:" + today.isoformat()
            cached = await asyncio.to_thread(cache_read, key)
            if cached is not None:
                return cached["movies"]
            if time.monotonic() >= MOVIES_RETRY_AT:
                movies = await fetch_now_playing(token, today)
                await asyncio.to_thread(cache_write, key, {"movies": movies}, 86_400)
                return movies
        except (StorageUnavailable, sqlite3.Error, httpx.HTTPError, ValueError, KeyError, TypeError):
            MOVIES_RETRY_AT = time.monotonic() + 300
        return []


async def cinema_box_office(key, token, today):
    global BOX_OFFICE_RETRY_AT
    if not key:
        return None
    day = today - timedelta(days=1)
    async with BOX_OFFICE_LOCK:
        try:
            cache_key = f"kobis-daily-box-office-v3:{'posters' if token else 'plain'}:{day.isoformat()}"
            cached = await asyncio.to_thread(cache_read, cache_key)
            if cached is not None:
                return cached
            if time.monotonic() >= BOX_OFFICE_RETRY_AT:
                results = await fetch_box_office(key, day)
                if results["movies"]:
                    await enrich_box_office(key, token, results)
                    await asyncio.to_thread(cache_write, cache_key, results, 86_400)
                    return results
                BOX_OFFICE_RETRY_AT = time.monotonic() + 300
        except (StorageUnavailable, sqlite3.Error, httpx.HTTPError, ValueError, KeyError, TypeError):
            BOX_OFFICE_RETRY_AT = time.monotonic() + 300
        return None


async def seoul_events(today):
    global EVENTS_RETRY_AT
    key = os.getenv("DANDURI_SEOUL_EVENTS_KEY", "")
    if not key or key == "sample":
        return {"status": "not_configured", "source": EVENTS_SOURCE, "events": []}
    async with EVENTS_LOCK:
        cache_id = EVENT_CACHE_PREFIX + today.isoformat()
        fallback = None
        try:
            cached = await asyncio.to_thread(cache_read, cache_id)
            if cached is not None:
                return cached
            fallback = await asyncio.to_thread(cache_read, LAST_EVENT_CACHE)
            if time.monotonic() >= EVENTS_RETRY_AT:
                async with asyncio.timeout(30):
                    events = await fetch_events(key, today)
                result = {"status": "ok", "source": EVENTS_SOURCE, "events": events[:500], "as_of": today.isoformat()}
                await asyncio.to_thread(cache_write, cache_id, result, 86_400)
                await asyncio.to_thread(cache_write, LAST_EVENT_CACHE, result, 259_200)
                return result
        except (StorageUnavailable, sqlite3.Error, TimeoutError, httpx.HTTPError, ValueError, KeyError, TypeError):
            EVENTS_RETRY_AT = time.monotonic() + 300
        if fallback is not None:
            return {**fallback, "stale": True,
                    "events": [event for event in fallback["events"] if event["end"] >= today.isoformat()]}
        return {"status": "unavailable", "source": EVENTS_SOURCE, "events": []}


@APP.post("/v1/imports/analyze")
async def analyze(request: Request):
    started = time.monotonic()
    account = await analysis_account(request)
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 4_035_000:
            raise HTTPException(413, "input_too_large")
        body.extend(chunk)
    try:
        data = Input.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "invalid_input") from None
    url = canonical_instagram(data.url.strip()) if data.url.strip() else ""
    caption = data.caption.strip()
    if data.image_base64 and data.images_base64:
        raise HTTPException(422, "invalid_input")
    try:
        prepared = [prepare_image(encoded) for encoded in (data.images_base64 or ([data.image_base64] if data.image_base64 else []))]
        unique = {hashlib.sha256(image).hexdigest(): image for image in prepared}
        image = tuple(unique[digest] for digest in sorted(unique)) or None
    except (ValueError, OSError):
        raise HTTPException(422, "invalid_image") from None
    if not (url or caption or image):
        raise HTTPException(422, "missing_input")
    if image and not data.use_ai:
        return {**result_for([], "", "image_consent_required"), "cached": False}

    cache_scope = account.rsplit(":", 1)[0] if account.startswith("couple:") else account
    if not image and not caption:
        result = await analyze_link(url, cache_scope)
        LOGGER.info("analysis source=provider method=%s cached=%s api_attempts=%d elapsed_ms=%d candidates=%d reason=%s",
                    result.get("model_provider", "catalog"), result["cached"], result.get("api_attempts", 0),
                    round((time.monotonic() - started) * 1000), len(result["candidates"]), result["reason"] or "ok")
        return result

    ai_enabled = data.use_ai and bool(EXTRACTOR.key)
    source = "image" if image else "caption" if caption else "provider"
    attempt = 0

    def finish(result, *, cached=False):
        method = result.get("model_provider") or ("semas" if any(row.get("source") == "SEMAS" for row in result["candidates"])
                                                   else "osm" if result.get("evidence_source") else "none")
        LOGGER.info("analysis source=%s method=%s cached=%s api_attempts=%d elapsed_ms=%d candidates=%d reason=%s url=%s caption_chars=%d image_bytes=%d search_hints=%d",
                    source, method,
                    cached, attempt, round((time.monotonic() - started) * 1000),
                    len(result["candidates"]), result["reason"] or "ok", bool(url), len(caption),
                    sum(map(len, image or ())), len(result.get("search_hints", [])))
        return {**result, "cached": cached}

    key_data = [10, cache_scope, CATALOG.version, "disabled", "", caption, sorted(unique), data.use_ai,
                (EXTRACTOR.name, EXTRACTOR.model) if ai_enabled else None]
    key = hashlib.sha256(json.dumps(key_data).encode()).hexdigest()
    lock = SERIAL if ai_enabled else nullcontext()
    async with lock:
        try:
            cached = await asyncio.to_thread(cache_read, key)
        except (sqlite3.Error, StorageUnavailable):
            return finish(result_for(CATALOG.match(caption), source, "quota_unavailable"))
        if cached is not None:
            return finish(cached, cached=True)
        candidates = CATALOG.match(caption)
        model_provider = None
        hints = []
        if ai_enabled and (image or not candidates or any(p["ambiguous"] for p in candidates)):
            quota_path = DATABASE or Path(os.getenv("DANDURI_AI_QUOTA_PATH", str(CACHE)))
            try:
                allowed = EXTRACTOR.name == "cloudflare" or await asyncio.to_thread(Quota(quota_path).reserve, EXTRACTOR.name)
            except (sqlite3.Error, StorageUnavailable, ValueError):
                return finish(result_for(candidates, source, "quota_unavailable"))
            if not allowed:
                return finish(result_for(candidates, source, "ai_quota_reached"))
            attempt = 1
            try:
                hints = await EXTRACTOR.extract(caption, image)
                candidates = CATALOG.match(caption, hints)
                model_provider = EXTRACTOR.name
            except NeuronLimit:
                return finish(result_for(candidates, source, "ai_quota_reached"))
            except (StorageUnavailable, sqlite3.Error):
                return finish(result_for(candidates, source, "quota_unavailable"))
            except httpx.HTTPStatusError as error:
                if error.response.status_code == 429:
                    retry = error.response.headers.get("retry-after", "")
                    try:
                        await asyncio.to_thread(Quota(quota_path).cool_down, EXTRACTOR.name,
                                                int(retry) if retry.isdecimal() and len(retry) <= 8 else None)
                    except (sqlite3.Error, StorageUnavailable, ValueError):
                        return finish(result_for(candidates, source, "quota_unavailable"))
                    return finish(result_for(candidates, source, "ai_quota_reached"))
                return finish(result_for(candidates, source, "analysis_unavailable"))
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                return finish(result_for(candidates, source, "analysis_unavailable"))
        reason = "" if candidates else "image_analysis_not_configured" if image and not ai_enabled else "no_catalog_match"
        result = result_for(candidates, source, reason)
        if model_provider:
            result["model_provider"] = model_provider
            queries = list(dict.fromkeys(hint.query if isinstance(hint, PlaceEvidence) else hint for hint in hints))
            if image and candidates and queries:
                result["evidence_places"] = queries
            if image and not candidates:
                result["reason"] = "image_place_not_indexed" if hints else "image_place_not_read"
            if queries and not candidates:
                result["search_hints"] = queries
            elif candidates:
                unmatched = [hint.query for hint in hints if isinstance(hint, PlaceEvidence) and not CATALOG.match_evidence(hint)]
                if unmatched:
                    result["search_hints"] = list(dict.fromkeys(unmatched))
        if reason != "image_analysis_not_configured":
            await asyncio.to_thread(cache_write, key, result, 86_400 if model_provider or candidates else 600)
        return finish(result)


@APP.post("/v1/courses/recommend")
async def recommend_course(request: Request):
    account = await analysis_account(request, allow_catalog_course=True)
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 4096:
            raise HTTPException(413, "input_too_large")
        body.extend(chunk)
    try:
        data = CourseInput.model_validate_json(body)
    except ValidationError:
        raise HTTPException(422, "invalid_input") from None
    today = datetime.now(SEOUL_TIME).date().isoformat()
    try:
        feed = await asyncio.to_thread(cache_read, EVENT_CACHE_PREFIX + today)
        if feed is None:
            feed = await asyncio.to_thread(cache_read, LAST_EVENT_CACHE)
    except (StorageUnavailable, sqlite3.Error):
        feed = None
    try:
        anchor, allowed = await asyncio.to_thread(candidates_for, data, CATALOG, (feed or {}).get("events", []))
    except ValueError:
        return {"status": "unavailable", "reason": "unknown_anchor"}
    fallback = local_course(data, anchor, allowed)
    if fallback is None:
        return {"status": "unavailable", "reason": "no_candidates"}
    places = [{k: row[k] for k in ("id", "name", "area", "group", "lat", "lng", "address", "source", "source_date") if k in row}
              for row in allowed.values() if row["id"].startswith("semas-")]
    baseline = {"status": "ok", **fallback, "places": places, "method": "nearby", "cached": False}
    def without_model(reason):
        LOGGER.info("course recommendation fallback=%s", reason)
        return {**baseline, "fallback_reason": reason} if data.include_public else {"status": "unavailable", "reason": reason}

    if account is None:
        return without_model("couple_not_enabled")
    if EXTRACTOR.name not in {"gemini", "cloudflare"} or not EXTRACTOR.key:
        return without_model("provider_disabled")
    quota = Quota(DATABASE or CACHE)
    scope = account.rsplit(":", 1)[0] if account.startswith("couple:") else account
    async with SERIAL:
        try:
            key = hashlib.sha256(json.dumps(["course-v8", scope, CATALOG.version, EXTRACTOR.name, EXTRACTOR.model,
                                            data.model_dump(mode="json"), allowed], sort_keys=True).encode()).hexdigest()
            cached = await asyncio.to_thread(cache_read, key)
            if cached is not None:
                return {**cached, "cached": True}
            if EXTRACTOR.name != "cloudflare" and not await asyncio.to_thread(quota.reserve, EXTRACTOR.name):
                return without_model("ai_quota_reached")
            feasible_count = len(fallback["ids"]) if data.stop_count is not None else None
            result = {"status": "ok", **await recommend(EXTRACTOR, data, anchor, allowed, feasible_count), "places": places,
                      "method": EXTRACTOR.name}
            await asyncio.to_thread(cache_write, key, result, 86400)
            return {**result, "cached": False}
        except NeuronLimit:
            return without_model("ai_quota_reached")
        except httpx.HTTPStatusError as error:
            if error.response.status_code == 429:
                try:
                    await asyncio.to_thread(quota.cool_down, EXTRACTOR.name, None)
                except StorageUnavailable:
                    pass
                return without_model("ai_quota_reached")
            LOGGER.info("course model HTTP status=%d", error.response.status_code)
            if error.response.status_code == 400 and EXTRACTOR.name == "gemini":
                try:
                    report = error.response.json().get("error", {})
                    message = str(report.get("message", "")).lower()
                    diagnostics = [report.get("status", ""), *[entry.get("reason", "")
                                   for entry in report.get("details", []) or [] if isinstance(entry, dict)]]
                except (ValueError, AttributeError):
                    message, diagnostics = "", []
                cause = next((label for label, markers in (
                    ("key", ("api key", "api_key")),
                    ("schema", ("schema", "constraint", "responsemime")),
                    ("generation_config", ("generationconfig", "thinking", "maxtokens")),
                    ("location", ("location", "region", "country")),
                    ("billing", ("bill", "free tier", "payment")),
                    ("request_security", ("referrer", "referer", "blocked", "restricted")),
                    ("model", ("model",)),
                ) if any(marker in message for marker in markers)), "unknown")
                codes = [code for code in diagnostics if isinstance(code, str) and re.fullmatch(r"[A-Z_]{2,50}", code)]
                LOGGER.info("course model request rejection=%s google_status=%s", cause, ",".join(codes) or "unknown")
                return without_model("provider_region_unavailable" if cause == "location" else "provider_request_rejected")
        except (httpx.HTTPError, StorageUnavailable, sqlite3.Error, ValueError, KeyError, TypeError) as error:
            LOGGER.info("course model error=%s", type(error).__name__)
        return without_model("course_unavailable")


APP.mount("/together", StaticFiles(directory=ROOT / "shared/together", html=True), name="web_app")
