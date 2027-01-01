"""One confirmed public search and at most one anonymous Workers AI ranking."""
import asyncio
import hashlib
import json
import os
import re
import secrets
import time
from dataclasses import dataclass
from datetime import datetime

import httpx
from fastapi import HTTPException

from . import couple, grounded_events as events, tavily_route, tavily_search, workers_chat
from .state import transaction

TTL = 180
FIELDS = {"mode", "turn", "district", "category", "consent", "consentVersion",
          "groundedConsent", "groundedConsentVersion"}
TOOL_FIELDS = {"nativeToolsConsent", "nativeToolsVersion", "chatConsent", "chatConsentVersion"}
WEB_OFFER = "offer_web_search"


def enabled():
    return (os.getenv("DANDURI_GROUNDED_EVENTS") == "1" and
            os.getenv("DANDURI_SEOUL_EVENTS_KEY", "") not in ("", "sample") and
            bool(workers_chat.config()) and tavily_search.enabled_key() is not None)


def tool_enabled():
    return (os.getenv("DANDURI_GROUNDED_TOOL") == "1" and
            workers_chat.native_available() and enabled())


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def turn_key(account, token, turn):
    return digest(json.dumps(["grounded-events-v1", account, token, turn]))


def parse(body):
    try:
        data = json.loads(body, object_pairs_hook=tavily_search.unique)
        if type(data) is not dict or not re.fullmatch("[a-f0-9]{32}", data["turn"]):
            raise ValueError()
        mode = data["mode"]
        if mode == "cancel" and set(data) == {"mode", "turn"}:
            return data, None
        if data.get("groundedConsentVersion") == 3:
            from . import semantic_events
            return data, semantic_events.confirmed_intent(data)
        tool = data.get("groundedConsentVersion") == 2
        expected = FIELDS | TOOL_FIELDS if tool else FIELDS
        if mode == "recommend":
            if tool:
                expected = expected | {"receipt"}
                if not re.fullmatch(workers_chat.PROOF, data["receipt"]):
                    raise ValueError()
            if (set(data) != expected | {"ticket", "confirmed"} or data["confirmed"] is not True or
                    not re.fullmatch("[a-f0-9]{64}", data["ticket"])):
                raise ValueError()
        elif mode != ("offer" if tool else "preview") or set(data) != expected:
            raise ValueError()
        consents = [("consent", "consentVersion", 1), ("groundedConsent", "groundedConsentVersion", 2 if tool else 1)]
        if tool:
            consents.extend([("nativeToolsConsent", "nativeToolsVersion", 1), ("chatConsent", "chatConsentVersion", 4)])
        for field, version, required in consents:
            if data[field] is not True or type(data[version]) is not int or data[version] != required:
                raise ValueError()
        intent = tavily_search.PublicIntent(data["district"], data["category"])
        intent.query()
        if intent.category not in events.CATEGORIES:
            raise ValueError()
        return data, intent
    except (ValueError, KeyError, TypeError, RecursionError):
        raise HTTPException(422, "invalid_request") from None


def transition(path, key, binding, action, *, call_id=None, receipt=None, approved_binding=None):
    # Same serialized SQLite/Postgres quota store as both providers. No
    # plaintext tickets, accounts, requests or recommendations are persisted.
    with transaction(path, quota=True) as db:
        now = int(time.time())
        db.execute("""CREATE TABLE IF NOT EXISTS grounded_turns (
            turn_hash TEXT PRIMARY KEY, binding TEXT NOT NULL, issued BIGINT NOT NULL, phase TEXT NOT NULL)""")
        db.execute("DELETE FROM grounded_turns WHERE issued <= ?", (now - TTL,))
        row = db.execute("SELECT binding,issued,phase FROM grounded_turns WHERE turn_hash=?", (key,)).fetchone()
        if action in ("offer", "publish", "accept"):
            # Only the opaque provider correlation handle survives between
            # requests. Never round-trip it through the browser or logs.
            db.execute("""CREATE TABLE IF NOT EXISTS grounded_offers (
                turn_hash TEXT PRIMARY KEY, issued BIGINT NOT NULL, call_id TEXT NOT NULL, proof_hash TEXT NOT NULL)""")
            db.execute("DELETE FROM grounded_offers WHERE issued <= ?", (now - TTL,))
        if action == "cancel":
            # A tombstone also covers cancellation racing a delayed preview.
            if row and row[2] == "offered":
                db.execute("DELETE FROM grounded_offers WHERE turn_hash=?", (key,))
            db.execute("""INSERT INTO grounded_turns VALUES (?, '', ?, 'cancelled')
                          ON CONFLICT(turn_hash) DO UPDATE SET phase='cancelled'""", (key, now))
            return
        if action in ("preview", "offer"):
            if row:
                raise HTTPException(409, "already_used")
            phase = "proposing" if action == "offer" else "pending"
            db.execute("INSERT INTO grounded_turns VALUES (?,?,?,?)", (key, binding, now, phase))
            return now
        if not row or row[0] != binding or row[1] > now or row[2] == "cancelled":
            raise HTTPException(403, "expired")
        if action == "publish" and row[2] == "proposing":
            db.execute("INSERT INTO grounded_offers VALUES (?,?,?,?)", (key, row[1], call_id, digest(receipt)))
            # A semantic chat starts without arguments. Bind the validated
            # model choice atomically with its one-use receipt.
            db.execute("UPDATE grounded_turns SET phase='offered',binding=? WHERE turn_hash=?",
                       (approved_binding or binding, key))
            return row[1]
        if action in ("recommend", "accept"):
            if row[2] != ("offered" if action == "accept" else "pending"):
                raise HTTPException(409, "already_used")
            if action == "accept":
                offer = db.execute("SELECT call_id,proof_hash FROM grounded_offers WHERE turn_hash=?", (key,)).fetchone()
                if not offer or not secrets.compare_digest(offer[1], digest(receipt)):
                    raise HTTPException(403, "expired")
                db.execute("DELETE FROM grounded_offers WHERE turn_hash=?", (key,))
            db.execute("UPDATE grounded_turns SET phase='running' WHERE turn_hash=?", (key,))
            return (row[1], offer[0]) if action == "accept" else row[1]
        phase = {"web": "running", "ai": "running", "offer_ai": "proposing"}.get(action, action)
        if row[2] != phase:
            raise HTTPException(403, "expired")
        if action in ("web", "ai", "offer_ai"):
            # A parallel chat can hit a limit while the account check is in
            # flight. Read the shared guard under the same lock as cancel.
            require_capacity(workers_chat.active_cooldown(db, now, path))
        if action == "web":
            lease = db.execute("SELECT lease_until,lease_hash,halted FROM tavily_guard WHERE singleton=1").fetchone()
            if not lease or lease[1] != binding or lease[2] or lease[0] <= now + 9:
                raise HTTPException(503, "unavailable")
        return row[1]


@dataclass(repr=False, frozen=True)
class Turn:
    request: object
    main: object
    path: object
    token: str
    account: str
    settings: tuple
    web_key: str
    key: str
    binding: str
    issued: int
    tool: bool = False
    semantic: bool = False
    chat_deadline: int | None = None

    def today(self):
        return datetime.fromtimestamp(self.issued, self.main.SEOUL_TIME).date()

    async def check(self, phase="running"):
        # Re-read the provider-independent session, then the durable cancel
        # flag. Recheck local state last, including time spent waiting on DB.
        if await self.main.analysis_account(self.request) != self.account:
            raise HTTPException(403, "expired")
        issued = await asyncio.to_thread(transition, self.path, self.key, self.binding, phase)
        if await self.request.is_disconnected():
            raise HTTPException(403, "cancelled")
        now = time.time()
        if (issued != self.issued or not 0 <= now - issued < TTL or
                (self.chat_deadline is not None and now >= self.chat_deadline) or
                datetime.fromtimestamp(now, self.main.SEOUL_TIME).date() != self.today() or
                couple.session_token(self.request) != self.token):
            raise HTTPException(403, "expired")
        if self.semantic:
            from . import semantic_events
            if not semantic_events.enabled():
                raise HTTPException(503, "unavailable")
        if (not enabled() or (self.tool and not tool_enabled()) or workers_chat.config() != self.settings or
                tavily_search.enabled_key() != self.web_key or
                workers_chat.quota_path(self.main) != self.path or tavily_route.quota_path(self.main) != self.path):
            raise HTTPException(503, "unavailable")


def require_capacity(reservation):
    if not reservation:
        raise workers_chat.limit_error(reservation.category, reservation.seconds, reservation.reason)


def search_error(code, status):
    # Expose only known search-specific causes, not a guessed reset period
    # or an indication that an outbound search actually ran.
    headers = ({"X-Danduri-Search-Status": status}
               if status in ("quota", "busy", "rate_limited", "credit_unavailable") else None)
    return HTTPException(code, status, headers=headers)


async def search(turn, intent):
    # search() maps callback errors to quota_storage. Retain a fixed cause
    # locally, and release only our lease even when post-reserve auth fails.
    reserved = False
    failure = None
    status = "unavailable"

    async def charge():
        nonlocal reserved, failure
        seat = digest("tavily:" + turn.account)
        result = await asyncio.to_thread(tavily_route.reserve, turn.path, seat, turn.binding)
        if result != "ok":
            failure = search_error(503 if result == "credit_unavailable" else 429, result)
            return False
        reserved = True
        try:
            await turn.check("web")
        except HTTPException as error:
            failure = error
            return False
        return True

    try:
        result = await tavily_search.search(intent, reserve=charge)
        status = result.status
    finally:
        if reserved:
            await asyncio.to_thread(tavily_route.finish, turn.path, turn.binding, status)
    if failure:
        raise failure
    if not reserved or status not in ("ok", "empty"):
        code = 429 if status == "rate_limited" else 503
        if reserved:
            raise search_error(code, status)
        raise HTTPException(code, status)
    await turn.check()
    return result.sources


def tool_messages(call_id=None, facts=None):
    # Both rounds have the same fixed prefix. The first assistant message
    # is rebuilt from validated fields only, never copied from provider text.
    messages = [
        {"role": "system", "content": (
            "도구 결과가 없으면 offer_web_search를 빈 인자로 한 번만 제안해. 다른 문장은 쓰지 마. "
            "사용자가 승인한 뒤 도구 결과를 받으면 다음 규칙을 적용해. " + events.PROMPT)},
        {"role": "user", "content": "공개 행사 정보를 확인하고 조건에 맞는 후보를 추천해 줘."},
    ]
    if call_id is not None:
        messages.extend([
            {"role": "assistant", "content": None, "tool_calls": [
                {"id": call_id, "type": "function", "function": {"name": WEB_OFFER, "arguments": "{}"}}]},
            {"role": "tool", "tool_call_id": call_id,
             "content": json.dumps({"candidates": facts}, separators=(",", ":"))},
        ])
    return messages


def signed_offer(turn, call_id):
    purpose = "semantic-events-v1" if turn.semantic else "grounded-offer-v1"
    return workers_chat.sign_receipt(turn.token, turn.account, turn.issued, purpose,
                                     (turn.binding, WEB_OFFER, workers_chat.native_receipt(WEB_OFFER), call_id))


async def infer(turn, *, facts=None, cards=None, call_id=None, chat_messages=None, intent=None, required_intent=None):
    offering = facts is None
    await turn.check("proposing" if offering else "running")
    require_capacity(await asyncio.to_thread(workers_chat.reserve, turn.path, digest(turn.account)))
    await turn.check("offer_ai" if offering else "ai")
    require_capacity(workers_chat.pending_provider_limit(turn.path))
    try:
        async with asyncio.timeout(10):
            if chat_messages is not None:
                decision = await workers_chat.complete(turn.settings, chat_messages, semantic=True,
                                                       semantic_required=required_intent is not None)
                if required_intent is not None and decision.call_id is None:
                    raise workers_chat.ProviderResponseError("semantic_required_missing")
                if required_intent is not None and decision.intent != required_intent:
                    raise workers_chat.ProviderResponseError("semantic_required_mismatch")
                return decision
            if offering:
                return await workers_chat.complete(turn.settings, tool_messages(), event_offer=True)
            if turn.semantic:
                from . import semantic_events
                messages = semantic_events.result_messages(intent, call_id, facts)
            else:
                messages = tool_messages(call_id, facts) if turn.tool else events.messages(facts)
            raw = await workers_chat.complete(turn.settings, messages, ranking=True)
        return events.ranked_cards(raw, facts, cards)
    except httpx.HTTPStatusError as error:
        if turn.semantic:
            workers_chat.report_failure(error, phase="semantic_offer" if offering else "semantic_ranking")
        raise await workers_chat.provider_error(turn.path, error) from None
    except workers_chat.ProviderResponseError as error:
        if turn.semantic:
            workers_chat.report_failure(error, phase="semantic_offer" if offering else "semantic_ranking")
        raise HTTPException(503, "unavailable", headers={"X-Danduri-AI-Status": "answer_invalid"}) from None
    except (TimeoutError, httpx.RequestError) as error:
        if turn.semantic:
            workers_chat.report_failure(error, phase="semantic_offer" if offering else "semantic_ranking")
        raise


async def recommend(turn, intent, call_id=None):
    require_capacity(await asyncio.to_thread(workers_chat.recheck_cooldown, turn.path))
    await turn.check()
    today = turn.today()
    feed = await turn.main.seoul_events(today)
    await turn.check()
    events.current_rows(feed, today)
    sources = await search(turn, intent)
    rows = events.current_rows(feed, today)
    cards, independent, leads = events.match(rows, sources, intent, today)
    ranked = []
    if cards:
        facts = events.facts_for(cards, today)
        ranked = await infer(turn, facts=facts, cards=cards, call_id=call_id, intent=intent)
    await turn.check()
    events.current_rows(feed, today)
    return events.answer(ranked, independent, leads, today)


async def handle(request, main):
    main.require_web_origin(request)
    if not enabled():
        raise HTTPException(404, "disabled")
    token = couple.session_token(request)
    if not token or "authorization" in request.headers:
        raise HTTPException(401, "unauthorized")
    path = workers_chat.quota_path(main)
    if path != tavily_route.quota_path(main):
        raise HTTPException(503, "quota_storage")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 1024:
            raise HTTPException(413, "input_too_large")
        body.extend(chunk)
    data, intent = parse(body)
    semantic = data.get("groundedConsentVersion") == 3
    tool = semantic or data.get("groundedConsentVersion") == 2
    if semantic:
        from . import semantic_events
        if not semantic_events.enabled():
            raise HTTPException(404, "disabled")
    if tool and not tool_enabled():
        raise HTTPException(404, "disabled")
    account = await main.analysis_account(request)
    if not re.fullmatch(r"couple:.+:[12]", account):
        raise HTTPException(403, "invalid_scope")
    mode = data["mode"]
    key = turn_key(account, token, data["turn"])
    if mode == "cancel":
        await asyncio.to_thread(transition, path, key, "", mode)
        return {"status": "cancelled"}
    ticket = secrets.token_hex(32) if mode in ("preview", "offer") else data["ticket"]
    settings = workers_chat.config()
    web_key = tavily_search.enabled_key()
    if not settings or not web_key:
        raise HTTPException(503, "unavailable")
    if semantic:
        binding = semantic_events.binding(key, ticket, data["conversation"], settings, intent)
    else:
        scope = [key, ticket, intent.district, intent.category, data["consentVersion"], data["groundedConsentVersion"]]
        if tool:
            # A provider account change must not transfer the correlation ID.
            scope.extend([data["nativeToolsVersion"], data["chatConsentVersion"], settings[0], workers_chat.MODEL])
        binding = digest(json.dumps(scope))
    call_id = None
    if tool and mode == "recommend":
        issued, call_id = await asyncio.to_thread(transition, path, key, binding, "accept", receipt=data["receipt"])
    else:
        issued = await asyncio.to_thread(transition, path, key, binding, mode)
    turn = Turn(request, main, path, token, account, settings, web_key, key, binding, issued, tool, semantic)
    if mode == "preview":
        await turn.check("pending")
        return {"query": intent.query(), "ticket": ticket, "expiresAt": issued + TTL}
    if mode == "offer":
        call_id = await infer(turn)
        await turn.check("proposing")
        proof = signed_offer(turn, call_id)
        await asyncio.to_thread(transition, path, key, binding, "publish", call_id=call_id, receipt=proof)
        await turn.check("offered")
        return {"query": intent.query(), "ticket": ticket, "expiresAt": issued + TTL,
                "proposal": WEB_OFFER, "reply": workers_chat.native_receipt(WEB_OFFER), "receipt": proof}
    if tool and not secrets.compare_digest(data["receipt"], signed_offer(turn, call_id)):
        raise HTTPException(403, "expired")
    return await recommend(turn, intent, call_id)
