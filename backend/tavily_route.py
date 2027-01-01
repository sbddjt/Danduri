"""Explicit public query preview and one-shot authenticated web search."""
import asyncio
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path

from fastapi import HTTPException

from . import couple, tavily_search
from .state import transaction

DAY = 86400
MONTH = 31 * DAY  # rolling, conservative relative to a calendar month
LEASE = 45
TICKET = re.compile(r"([0-9]{10})\.([a-f0-9]{32})\.([a-f0-9]{64})\Z")


def quota_path(main):
    # Hosted free filesystems are ephemeral: an external durable database is
    # mandatory for Tavily, even if legacy features use local cache.
    if main.HOSTED and not main.DATABASE:
        raise HTTPException(503, "quota_storage")
    if main.DATABASE:
        return main.DATABASE
    path = main.CACHE
    if Path(os.getenv("DANDURI_AI_QUOTA_PATH", str(path))) != path:
        raise HTTPException(503, "quota_storage")
    return path


def available(main):
    if tavily_search.enabled_key() is None:
        return False
    try:
        quota_path(main)
        return True
    except HTTPException:
        return False


def reserve(path, seat_hash, ticket_hash):
    now = int(time.time())
    day = int(datetime.fromtimestamp(now, UTC).replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
    with transaction(path, quota=True) as db:
        db.execute("CREATE TABLE IF NOT EXISTS tavily_attempts (at BIGINT NOT NULL, seat_hash TEXT NOT NULL, ticket_hash TEXT PRIMARY KEY)")
        db.execute("CREATE TABLE IF NOT EXISTS tavily_guard (singleton INT PRIMARY KEY, lease_until BIGINT NOT NULL, lease_hash TEXT NOT NULL, halted INT NOT NULL)")
        db.execute("INSERT INTO tavily_guard VALUES(1,0,'',0) ON CONFLICT(singleton) DO NOTHING")
        db.execute("DELETE FROM tavily_attempts WHERE at < ?", (now-MONTH,))
        until, _, halted = db.execute("SELECT lease_until,lease_hash,halted FROM tavily_guard WHERE singleton=1").fetchone()
        if halted:
            return "credit_unavailable"
        if db.execute("SELECT 1 FROM tavily_attempts WHERE ticket_hash=?", (ticket_hash,)).fetchone():
            return "already_used"
        if until > now:
            return "busy"
        monthly, daily, own, minute = db.execute(
            "SELECT count(*), count(CASE WHEN at>=? THEN 1 END), count(CASE WHEN at>=? AND seat_hash=? THEN 1 END), count(CASE WHEN at>=? THEN 1 END) FROM tavily_attempts",
            (day, day, seat_hash, now-59)).fetchone()
        if monthly >= 800 or daily >= 20 or own >= 10 or minute >= 2:
            return "quota"
        db.execute("INSERT INTO tavily_attempts VALUES(?,?,?)", (now, seat_hash, ticket_hash))
        db.execute("UPDATE tavily_guard SET lease_until=?,lease_hash=? WHERE singleton=1", (now+LEASE, ticket_hash))
        return "ok"


def finish(path, ticket_hash, status):
    # Persistent halt on credit accounting ambiguity or provider credit limit.
    # No automatic reset: operator must inspect dashboard and durable record.
    with transaction(path, quota=True) as db:
        if status in ("usage_unverified", "credit_unavailable", "malformed"):
            db.execute("UPDATE tavily_guard SET halted=1 WHERE singleton=1")
        db.execute("UPDATE tavily_guard SET lease_until=0,lease_hash='' WHERE singleton=1 AND lease_hash=?", (ticket_hash,))


def ticket_mac(token, account, at, nonce, intent):
    # The default retains the exact old preview MAC; the new non-default
    # intent has a distinct version/binding so no ticket can be repurposed.
    values = (["tavily-preview-v1", account, at, nonce, intent.district, intent.category]
              if intent.preference == "none" else
              ["tavily-preview-v2", account, at, nonce, intent.district, intent.category, intent.preference])
    data = json.dumps(values, ensure_ascii=False, separators=(",", ":")).encode()
    return hmac.digest(token.encode(), data, "sha256").hex()


async def handle(request, main):
    main.require_web_origin(request)
    if tavily_search.enabled_key() is None:
        raise HTTPException(404, "disabled")
    token = couple.session_token(request)
    if not token or request.headers.get("authorization"):
        raise HTTPException(401, "unauthorized")
    account = await main.analysis_account(request)
    if not re.fullmatch(r"couple:.+:[12]", account):
        raise HTTPException(403, "invalid_scope")
    path = quota_path(main)
    body = bytearray()
    async for chunk in request.stream():
        if len(body)+len(chunk) > 1024:
            raise HTTPException(413, "input_too_large")
        body.extend(chunk)
    try:
        payload = json.loads(body, object_pairs_hook=tavily_search.unique)
        if type(payload) is not dict or payload.get("consent") is not True or type(payload.get("consentVersion")) is not int or payload["consentVersion"] != 1:
            raise ValueError()
        mode = payload.get("mode")
        fields = {"mode", "district", "category", "consent", "consentVersion"}
        if mode not in ("preview", "search"):
            raise ValueError()
        expected = fields if mode == "preview" else fields | {"ticket"}
        if set(payload) not in (expected, expected | {"preference"}):
            raise ValueError()
        intent = tavily_search.PublicIntent(payload["district"], payload["category"], payload.get("preference", "none"))
        query = intent.query()
    except (ValueError, TypeError, KeyError, RecursionError):
        raise HTTPException(422, "invalid_request") from None

    def valid(ticket):
        match = TICKET.fullmatch(ticket) if type(ticket) is str else None
        if not match:
            return False
        at, nonce, mac = match.groups()
        return 0 <= time.time()-int(at) < 180 and hmac.compare_digest(mac, ticket_mac(token, account, at, nonce, intent))
    if mode == "preview":
        at, nonce = str(int(time.time())), secrets.token_hex(16)
        ticket = f"{at}.{nonce}.{ticket_mac(token, account, at, nonce, intent)}"
        return {"query": query, "ticket": ticket}
    if not valid(payload["ticket"]):
        raise HTTPException(403, "expired")
    ticket_hash = hashlib.sha256(payload["ticket"].encode()).hexdigest()
    seat_hash = hashlib.sha256(("tavily:"+account).encode()).hexdigest()
    reservation = "quota_storage"

    async def charge():
        nonlocal reservation
        reservation = await asyncio.to_thread(reserve, path, seat_hash, ticket_hash)
        if reservation != "ok":
            return False
        # Storage may have waited on a concurrent transaction; re-check
        # authenticated scope and ticket after the await and before outbound.
        try:
            still_authorized = await main.analysis_account(request) == account and valid(payload["ticket"])
        except HTTPException:
            still_authorized = False
        if not still_authorized:
            reservation = "expired"
            # Keep charged attempt (including the one-use ticket), release
            # only this lease. A storage failure leaves the bounded lease.
            await asyncio.to_thread(finish, path, ticket_hash, "expired")
            return False
        return True

    try:
        result = await tavily_search.search(intent, reserve=charge)
        if reservation != "ok":
            status = reservation
            code = 403 if status == "expired" else 503 if status in ("quota_storage", "credit_unavailable") else 429
            raise HTTPException(code, status)
        await asyncio.to_thread(finish, path, ticket_hash, result.status)
        if await main.analysis_account(request) != account or not valid(payload["ticket"]):
            raise HTTPException(403, "expired")
        if result.status not in ("ok", "empty"):
            raise HTTPException(429 if result.status == "rate_limited" else 503, result.status)
        return {"query": query, "sources": [asdict(source) for source in result.sources], "status": result.status}
    except HTTPException:
        raise
    except Exception:
        # If the reservation/finish failed, lease expires conservatively.
        raise HTTPException(503, "unavailable") from None
