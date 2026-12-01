import asyncio
import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .analysis import Catalog, configured_extractor, prepare_image
from .budget import Quota
from .providers import configured_provider

ROOT = Path(__file__).resolve().parents[1]
APP = FastAPI(title="Danduri place analysis", docs_url=None, redoc_url=None, openapi_url=None)
CATALOG = Catalog(ROOT / "shared/together/search/index.json")
PROVIDER = configured_provider()
EXTRACTOR = configured_extractor()
CACHE = Path(os.getenv("DANDURI_CACHE_PATH", ROOT / "backend/.state/analysis.sqlite3"))
TOKEN = os.getenv("DANDURI_ANALYSIS_TOKEN", "")
SERIAL = asyncio.Lock()


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")
    url: str = Field(default="", max_length=1800)
    caption: str = Field(default="", max_length=4000)
    image_base64: str = Field(default="", max_length=4_000_000)
    use_ai: bool = False


def canonical_instagram(raw: str) -> str:
    try:
        url = urlsplit(raw)
        path = re.fullmatch(r"/(p|reel)/([A-Za-z0-9_-]{5,32})/?", url.path)
    except ValueError:
        path = None
    if not path or url.scheme != "https" or url.netloc.lower() not in {"instagram.com", "www.instagram.com"}:
        raise HTTPException(422, "invalid_instagram_url")
    return f"https://www.instagram.com/{path[1]}/{path[2]}/"


def cache_read(key: str):
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(CACHE)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS result (key TEXT PRIMARY KEY, expires INTEGER, payload TEXT)")
        db.execute("DELETE FROM result WHERE expires <= ?", (int(time.time()),))
        row = db.execute("SELECT payload FROM result WHERE key = ?", (key,)).fetchone()
    return json.loads(row[0]) if row else None


def cache_write(key: str, result: dict, seconds: int):
    with closing(sqlite3.connect(CACHE)) as db, db:
        db.execute("INSERT OR REPLACE INTO result VALUES (?, ?, ?)",
                   (key, int(time.time()) + seconds, json.dumps(result, ensure_ascii=False)))


def result_for(candidates, source, reason):
    return {"status": "candidates" if candidates else "needs_input",
            "candidates": candidates, "evidence_source": source, "reason": reason,
            "actions": ["caption", "screenshot", "search", "save_link"]}


@APP.get("/health")
def health():
    return {"status": "ok"}


@APP.post("/v1/imports/analyze")
async def analyze(request: Request):
    if TOKEN and not secrets.compare_digest(request.headers.get("authorization", ""), "Bearer " + TOKEN):
        raise HTTPException(401, "unauthorized")
    if not TOKEN and (not request.client or request.client.host not in {"127.0.0.1", "::1"}):
        raise HTTPException(403, "local_only")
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
    try:
        image = prepare_image(data.image_base64) if data.image_base64 else None
    except (ValueError, OSError):
        raise HTTPException(422, "invalid_image") from None
    if not (url or caption or image):
        raise HTTPException(422, "missing_input")
    if image and not data.use_ai:
        return {**result_for([], "", "image_consent_required"), "cached": False}

    ai_enabled = data.use_ai and bool(EXTRACTOR.key)
    source = "image" if image else "caption" if caption else "provider"
    key_data = [3, CATALOG.version, PROVIDER.version, url, caption,
                hashlib.sha256(image).hexdigest() if image else "", data.use_ai,
                (EXTRACTOR.name, EXTRACTOR.model) if ai_enabled else None]
    key = hashlib.sha256(json.dumps(key_data).encode()).hexdigest()
    async with SERIAL:
        cached = cache_read(key)
        if cached is not None:
            return {**cached, "cached": True}
        if source == "provider":
            try:
                content = await PROVIDER.fetch(url)
            except (httpx.HTTPError, ValueError):
                return {**result_for([], "", "provider_unavailable"), "cached": False}
            caption = content.text
            if not caption:
                result = result_for([], "", content.status)
                if content.status == "content_unavailable":
                    cache_write(key, result, 600)
                return {**result, "cached": False}
        candidates = CATALOG.match(caption)
        if ai_enabled and (image or not candidates or any(p["ambiguous"] for p in candidates)):
            quota_path = Path(os.getenv("DANDURI_AI_QUOTA_PATH", str(CACHE)))
            try:
                allowed = Quota(quota_path).reserve(EXTRACTOR.name)
            except (sqlite3.Error, ValueError):
                return {**result_for(candidates, source, "quota_unavailable"), "cached": False}
            if not allowed:
                return {**result_for(candidates, source, "ai_quota_reached"), "cached": False}
            try:
                hints = await EXTRACTOR.extract(caption, image)
                candidates = CATALOG.match(caption, hints)
            except httpx.HTTPStatusError as error:
                if error.response.status_code == 429:
                    retry = error.response.headers.get("retry-after", "")
                    try:
                        Quota(quota_path).cool_down(EXTRACTOR.name, int(retry) if retry.isdecimal() and len(retry) <= 8 else None)
                    except (sqlite3.Error, ValueError):
                        return {**result_for(candidates, source, "quota_unavailable"), "cached": False}
                    return {**result_for(candidates, source, "ai_quota_reached"), "cached": False}
                return {**result_for(candidates, source, "analysis_unavailable"), "cached": False}
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                return {**result_for(candidates, source, "analysis_unavailable"), "cached": False}
        reason = "" if candidates else "image_analysis_not_configured" if image and not ai_enabled else "no_catalog_match"
        result = result_for(candidates, source, reason)
        if reason != "image_analysis_not_configured":
            cache_write(key, result, 86_400 if candidates else 600)
        return {**result, "cached": False}
