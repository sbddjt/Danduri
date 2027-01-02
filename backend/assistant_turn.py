"""One versioned envelope for a chat turn and its bounded public lookup.

Contract: ASSISTANT_TURN_V1.md. Off by default. At most one model call per turn
and at most one Tavily call per event run. A place run may add one model call that
explains public candidates. This module never writes app data.
"""
import asyncio
import json
import logging
import os
import re
import secrets
import sqlite3
import time
from dataclasses import dataclass
from datetime import datetime
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException

from . import (assistant_consent as consent, assistant_places as places, couple, events as feed_source, grounded_events as events,
               grounded_route as route, semantic_events, tavily_route, tavily_search, workers_chat)
from .state import StorageUnavailable, transaction

LOGGER = logging.getLogger("uvicorn.error")
V = 1
TTL = route.TTL
BODY_LIMIT = 8192
# A membership observation may authorize a send only when it began this recently.
# An older one is replaced immediately before the send, never extended.
FRESH = 2.0
ACCOUNT_TIMEOUT = 6
EVENTS, PLACES = "search_events", "search_places"
NEEDS = ("basic", "web", "reviews", "new")
HEX = re.compile(r"[a-f0-9]{32}")
PROOF = re.compile(workers_chat.PROOF)
SOURCE = {"source": "서울 열린데이터광장", "sourceUrl": feed_source.SOURCE}
NOUN = {"exhibition": ("를", "가"), "performance": ("을", "이"), "event": ("를", "가")}
FIELDS = {
    "hello": ({"v", "op"}, set()),
    "consent": ({"v", "op", "noticeVersion", "consentRev", "choices"}, set()),
    "message": ({"v", "op", "ticket", "turn", "conversation", "consentRev", "message"}, {"history", "tools"}),
    "run": ({"v", "op", "turn", "conversation", "consentRev", "action"}, {"history"}),
    "cancel": ({"v", "op", "turn"}, set()),
}
ACTION_FIELDS = {"name", "args", "label", "trigger", "web", "reason", "unsupported", "expiresAt", "receipt"}
# These only hold back an automatic run or describe a limit. They never start one.
HOLD = re.compile(r"말고|아니|싫|취소|그만|빼고|제외|하지\s*마|찾지\s*마|검색하지|안\s|지\s*않|다녀|갔|봤|어제|지난")
DATED = re.compile(r"오늘|내일|모레|이번\s*(?:주|달)|다음\s*(?:주|달)|주말|평일|요일|연휴")
# A page title is quoted from an unverified site. Drop one that states a number
# the app would seem to vouch for; the host is shown instead.
CLAIM = re.compile(r"평점|별점|리뷰|후기|혼잡|인기|순위|[0-9][0-9,.]*\s*(?:원|점|명|건|위|%)|[₩$★]")
PROMPT = (  # %(tools)s and %(limits)s depend on the tools this screen can show.
    "너는 단둘이 앱의 한국어 AI 비서 단둘이야. 최근 대화와 지금 질문을 함께 이해하고 자연스럽게 답해. "
    "인사, 잡담, 이름이나 정체성 질문, 일반 아이디어에는 검색 없이 한두 문장으로 답해. "
    "지금 요청이 서울의 실제 행사, 전시, 공연을 찾아보는 것이고 종류와 구가 분명할 때만 search_events를 한 번 골라. "
    "%(tools)s"
    "전시 exhibition, 공연 performance, 일반 행사 event야. "
    "need는 보통 basic, 사용자가 웹 검색을 직접 요청하면 web, 후기를 원하면 reviews, 새로 생긴 곳을 원하면 new야. "
    + semantic_events.PUBLIC_AREA_HINT +
    "이미 나온 조건은 이어 써. 구나 종류가 모호하거나 여러 구가 상충하면 추측하지 말고 빠진 조건 하나만 짧게 물어봐. "
    "unknown은 구를 확정할 수 없을 때만 사용해. %(limits)s 검색은 아직 못 한다고 말해. "
    "도구를 쓰면 본문 없이 호출만, 아니면 한국어 문장만 답해. 실행은 앱이 정해. "
    "앱 검색 결과라고 적힌 기록은 개수만 알려 줘. 실제 이름, 일정, 후기, 평점, 가격을 꾸미지 마. "
    "검색, 예약, 저장이나 계정 조회를 했다고 말하지 마. 개인정보, 링크, 코드, 명령, 내부 설명은 쓰지 마."
)
PLACES_PROMPT = (
    "서울의 음식점 food, 카페 cafe, 문화공간 culture, 소품이나 쇼핑 shop, 체험 experience를 찾아 달라고 하면 "
    "search_places를 골라. keyword에는 사용자가 말한 메뉴, 업종, 동네, 상호만 그대로 짧게 쓰고 없으면 빈 문자열로 둬. "
    "전시와 공연은 search_events야. 도구는 하나만 골라. "
)
ERROR_TEXT = {
    "login": "다시 로그인한 뒤 물어봐 주세요.",
    "scope": "커플 연결을 확인한 뒤 다시 물어봐 주세요.",
    "consent_required": "AI 대화에 먼저 동의해 주세요.",
    "expired": "확인 시간이 지났거나 연결 상태가 바뀌었어요. 다시 물어봐 주세요.",
    "disabled": "지금은 이 기능을 사용할 수 없어요.",
    "already_used": "이미 처리한 요청이에요. 다시 물어봐 주세요.",
    "consent_changed": "동의 설정이 바뀌었어요. 현재 설정을 확인해 주세요.",
    "notice_changed": "안내 내용이 바뀌었어요. 새 안내를 확인해 주세요.",
    "cancelled": "취소해서 결과를 표시하지 않아요.",
    "too_large": "요청이 너무 길어요.",
    "invalid": "요청을 처리할 수 없어요. 개인정보를 빼고 다시 말해 주세요.",
    "ai_daily": "오늘 AI 요청 한도에 도달했어요.",
    "ai_minute": "AI 요청이 많아요. 잠시 후 다시 물어봐 주세요.",
    "ai_busy": "AI 서버가 혼잡해요. 잠시 후 다시 물어봐 주세요.",
    "ai_unavailable": "AI 답변을 받지 못했어요. 다시 물어봐 주세요.",
    "ai_invalid": "AI 답변을 확인하지 못해 보여 드리지 않았어요. 다시 물어봐 주세요.",
    "account_unavailable": "계정 연결을 지금 확인하지 못했어요. 잠시 후 다시 물어봐 주세요.",
    "official_unavailable": "지금은 서울시 자료를 확인하지 못했어요. 행사가 없다는 뜻은 아니에요.",
    "places_unavailable": "지금은 공개 장소 목록을 확인하지 못했어요. 장소가 없다는 뜻은 아니에요.",
    "storage": "요청을 안전하게 처리하지 못했어요. 잠시 후 다시 물어봐 주세요.",
}


class Refusal(Exception):
    def __init__(self, status, code, *, execution=None, retry_after=None):
        super().__init__(code)
        self.status, self.code, self.execution, self.retry_after = status, code, execution, retry_after


def enabled():
    return (os.getenv("DANDURI_ASSISTANT") == "1" and workers_chat.native_available() and
            bool(workers_chat.config()) and os.getenv("DANDURI_SEOUL_EVENTS_KEY", "") not in ("", "sample"))


def features():
    # Each automatic step has its own server switch; absent or unknown is off.
    web = os.getenv("DANDURI_ASSISTANT_WEB", "")
    return {"officialAuto": os.getenv("DANDURI_ASSISTANT_OFFICIAL_AUTO") == "1",
            "web": web if web in ("manual", "auto") and tavily_search.enabled_key() else "off",
            "places": os.getenv("DANDURI_ASSISTANT_PLACES") == "1"}


def definition():
    return {"type": "function", "function": {
        "name": EVENTS, "description": "서울 공개 행사 검색 조건을 고릅니다. 실행 여부는 앱이 정합니다.",
        "parameters": {"type": "object", "properties": {
            "district": {"type": "string", "enum": [*sorted(tavily_search.DISTRICTS), semantic_events.UNKNOWN]},
            "category": {"type": "string", "enum": sorted(events.CATEGORIES)},
            "need": {"type": "string", "enum": list(NEEDS)}},
            "required": ["district", "category", "need"], "additionalProperties": False}}}


@dataclass(frozen=True)
class Choice:
    """A plain reply, a district question (call_id only) or one validated tool choice."""
    reply: str = ""
    call_id: str | None = None
    name: str = ""
    args: dict | None = None


def decide(name, args, call_id):
    """Closed arguments only. Raises like the v4 parser on anything else."""
    extra = {EVENTS: "need", PLACES: "keyword"}.get(name)
    if (extra is None or type(args) is not dict or set(args) != {"district", "category", extra} or
            any(type(value) is not str for value in args.values())):
        raise ValueError()
    if name == EVENTS and (args["category"] not in events.CATEGORIES or args["need"] not in NEEDS):
        raise ValueError()
    if name == PLACES:
        args = {**args, "keyword": " ".join(args["keyword"].split())}
        if args["category"] not in places.CATEGORIES or len(args["keyword"]) > 20:
            raise ValueError()
    if args["district"] == semantic_events.UNKNOWN:
        return Choice("서울 어느 구에서 찾아볼까요?", call_id)
    if args["district"] not in tavily_search.DISTRICTS:
        raise ValueError()
    return Choice(call_id=call_id, name=name, args=args)


def model_call(tools):
    """Options and parser for the one decision call; both tools share it."""
    definitions = [definition()] + ([places.definition()] if PLACES in tools else [])

    def parse(response):
        found = semantic_events.parse_response(response, decide=lambda name, args, call_id: (
            decide(name if name in tools else "", args, call_id)))
        return found if isinstance(found, Choice) else Choice(found.reply)
    return {"tools": definitions, "parallel_tool_calls": False, "tool_choice": "auto"}, parse


def system_prompt(tools):
    allowed = PLACES in tools
    return PROMPT % {"tools": PLACES_PROMPT if allowed else "",
                     "limits": "서울 밖이나 영화" if allowed else "서울 밖, 카페, 식당, 영화"}


# --- Where the district came from -------------------------------------------

_PARTICLE = (r"(?=$|[^가-힣]|에서|에|의|쪽|근처|부근|주변|은|는|이|가|도|로|으로|만|랑|이랑|인데|이고|"
             r"전시|공연|행사|그럼|카페|맛집|식당|음식점|데이트)")


def districts(text, *, loose=False):
    """Districts named in one user message. loose also counts uncertain spellings."""
    found = set()
    for alias, district in semantic_events.PUBLIC_AREAS.items():
        pattern = re.escape(alias) if loose else (
            r"(?:(?<![가-힣])|(?<=서울))" + re.escape(alias) + r"(?:동|역)?" + _PARTICLE)
        if re.search(pattern, text):
            found.add(district)
    return found


def grounded_area(district, message, history):
    """The newest user message naming a district must name this one and no other."""
    for text in [message, *(pair["user"] for pair in reversed(history))]:
        if districts(text, loose=True):
            return districts(text) == {district} == districts(text, loose=True)
    return False


# --- Membership --------------------------------------------------------------

@dataclass(repr=False)
class Caller:
    request: object
    main: object
    token: str
    path: object
    account: str = ""
    seen: float = 0.0

    async def observe(self):
        """A new D1 read, dated by its start. An outage is not a logout."""
        started = time.monotonic()
        try:
            async with asyncio.timeout(ACCOUNT_TIMEOUT):
                response = await couple.upstream(self.token)
            if response.status_code == 401:
                raise Refusal(401, "login")
            if not response.is_success:
                raise Refusal(503, "account_unavailable")
            state = response.json()
            signed = state["signed"]
            space = state.get("space") or {}
            people = len(space.get("people", []))
            closed, seat = space.get("closed"), space.get("seat")
        except Refusal:
            raise
        except (HTTPException, TimeoutError, ValueError, KeyError, TypeError, AttributeError):
            raise Refusal(503, "account_unavailable") from None
        if signed is not True:
            raise Refusal(401, "login")
        allowed = os.getenv("DANDURI_COUPLE_SPACE", "")
        if not allowed or space.get("id") != allowed or closed or people != 2 or seat not in (1, 2):
            raise Refusal(403, "scope")
        account = f"couple:{allowed}:{seat}"
        if self.account and account != self.account:
            raise Refusal(403, "scope")
        self.account, self.seen = account, started

    async def before_send(self):
        if not 0 <= time.monotonic() - self.seen <= FRESH:
            await self.observe()

    async def connected(self):
        if await self.request.is_disconnected():
            raise Refusal(409, "cancelled")

    def sign(self, purpose, values=(), at=None):
        return workers_chat.sign_receipt(self.token, self.account, int(time.time()) if at is None else at,
                                         purpose, values)

    def valid(self, proof, purpose, seconds, values=()):
        if not isinstance(proof, str) or not PROOF.fullmatch(proof):
            return False
        at = int(proof.split(".")[0])
        return 0 <= time.time() - at < seconds and secrets.compare_digest(proof, self.sign(purpose, values, at))


# --- Durable turn state ------------------------------------------------------

@dataclass(repr=False, frozen=True)
class Turn:
    """Uses grounded_turns. The a_ phases can never satisfy the older routes."""
    path: object
    key: str
    who: str
    rev: str

    def _consent(self, db, purposes):
        state = consent.rows(db, self.who)
        if not secrets.compare_digest(self.rev, consent.revision(state, self.who)):
            raise Refusal(409, "consent_changed")
        if not all(consent.allowed(state, purpose) for purpose in purposes):
            raise Refusal(403, "consent_required")

    def begin(self, purposes):
        with transaction(self.path, quota=True) as db:
            now = turn_table(db)
            row = db.execute("SELECT phase FROM grounded_turns WHERE turn_hash=?", (self.key,)).fetchone()
            if row:
                raise (Refusal(409, "cancelled") if row[0] == "cancelled" else
                       Refusal(409, "already_used", execution="unknown"))
            self._consent(db, purposes)
            db.execute("INSERT INTO grounded_turns VALUES (?,'',?,'a_open')", (self.key, now))
            return now

    def step(self, expected, phase, purposes, *, binding=None, renew=False, model=False, lease=None):
        """Check cancel and consent, then record the permit, in one commit.

        For a send this commit is the linearization point: a cancel or
        withdrawal committed earlier prevents it, and a later one is caught by
        the delivery step, which discards the result.
        """
        with transaction(self.path, quota=True) as db:
            now = turn_table(db)
            row = db.execute("SELECT binding,issued,phase FROM grounded_turns WHERE turn_hash=?",
                             (self.key,)).fetchone()
            if not row or row[1] > now:
                raise Refusal(403, "expired")
            if row[2] in ("cancelled", "a_stopped"):
                raise Refusal(409, "cancelled", execution="unknown" if row[2] == "a_stopped" else None)
            if row[2] != expected:
                raise Refusal(409, "already_used", execution="unknown")
            if expected == "a_offered" and not secrets.compare_digest(row[0], binding or ""):
                raise Refusal(403, "expired")
            self._consent(db, purposes)
            if model:
                limited(workers_chat.active_cooldown(db, now, self.path))
            if lease:
                guard = db.execute("SELECT lease_until,lease_hash,halted FROM tavily_guard WHERE singleton=1").fetchone()
                if not guard or guard[1] != lease or guard[2] or guard[0] <= now + 9:
                    raise Refusal(503, "storage")
            db.execute("UPDATE grounded_turns SET phase=?,binding=?,issued=? WHERE turn_hash=?",
                       (phase, binding or row[0], now if renew else row[1], self.key))


def turn_table(db):
    now = int(time.time())
    db.execute("""CREATE TABLE IF NOT EXISTS grounded_turns (
        turn_hash TEXT PRIMARY KEY, binding TEXT NOT NULL, issued BIGINT NOT NULL, phase TEXT NOT NULL)""")
    db.execute("DELETE FROM grounded_turns WHERE issued <= ?", (now - TTL,))
    return now


def cancel(path, key):
    with transaction(path, quota=True) as db:
        now = turn_table(db)
        row = db.execute("SELECT phase FROM grounded_turns WHERE turn_hash=?", (key,)).fetchone()
        db.execute("""INSERT INTO grounded_turns VALUES (?,'',?,'cancelled')
                      ON CONFLICT(turn_hash) DO UPDATE SET phase=CASE WHEN grounded_turns.phase
                      IN ('a_running','a_ran') THEN 'a_stopped' ELSE 'cancelled' END""", (key, now))
        return "unknown" if row and row[0] in ("a_running", "a_ran", "a_stopped") else "none"


def limited(reservation):
    if not reservation:
        status, code = {"daily": (429, "ai_daily"), "busy": (503, "ai_busy")}.get(
            reservation.category, (429, "ai_minute"))
        raise Refusal(status, code, retry_after=max(1, min(86400, reservation.seconds)))


# --- Requests ----------------------------------------------------------------

def parse(body):
    data = json.loads(body, object_pairs_hook=tavily_search.unique)
    if type(data) is not dict or type(data.get("v")) is not int or data["v"] != V or type(data.get("op")) is not str:
        raise ValueError()
    required, optional = FIELDS[data["op"]]
    if not required <= set(data) <= required | optional:
        raise ValueError()
    for name in ("turn", "conversation", "consentRev"):
        if name in data and (type(data[name]) is not str or not HEX.fullmatch(data[name])):
            raise ValueError()
    if data["op"] == "consent":
        choices = data["choices"]
        if (type(data["noticeVersion"]) is not int or type(choices) is not dict or not choices or
                not set(choices) <= set(consent.VERSIONS) or any(type(v) is not bool for v in choices.values())):
            raise ValueError()
    if data["op"] == "message" and (type(data["message"]) is not str or type(data["ticket"]) is not str or
                                    not workers_chat.public_chat_input(data["message"])):
        raise ValueError()
    tools = data.get("tools", [EVENTS])
    if (type(tools) is not list or any(type(name) is not str for name in tools) or len(set(tools)) != len(tools) or
            not {EVENTS} <= set(tools) <= {EVENTS, PLACES}):
        raise ValueError()
    return data


def checked(read, *args):
    """Only reading the request may say invalid; a server fault must not."""
    try:
        return read(*args)
    except (ValueError, TypeError, KeyError, RecursionError):
        raise Refusal(422, "invalid") from None


def signed_history(caller, data):
    """Only complete pairs this server signed, screened again on every use."""
    if "history" not in data:
        return []
    history = data["history"]
    if type(history) is not dict or set(history) != {"turns", "proof"} or type(history["turns"]) is not list:
        raise ValueError()
    turns = history["turns"]
    if not 1 <= len(turns) <= 2:
        raise ValueError()
    for pair in turns:
        if (type(pair) is not dict or set(pair) != {"user", "reply"} or
                any(type(text) is not str for text in pair.values()) or
                not workers_chat.public_chat_input(pair["user"]) or
                not workers_chat.public_text(pair["reply"], limit=400)):
            raise ValueError()
    # A distinct purpose: old chat history and this history are not interchangeable.
    if not caller.valid(history["proof"], "assistant-history-v1", 600, (data["conversation"], turns)):
        raise Refusal(403, "expired")
    return turns


def history_proof(caller, conversation, turns):
    turns = turns[-2:]
    return {"turns": turns, "proof": caller.sign("assistant-history-v1", (conversation, turns))}


def envelope(turn, state, text, execution="none", **extra):
    return {"v": V, "turn": turn, "state": state, "text": text, "execution": execution, **extra}


def action_binding(key, conversation, rev, action):
    body = {name: value for name, value in action.items() if name != "receipt"}
    return route.digest(json.dumps(["assistant-run-v1", key, conversation, rev, body], sort_keys=True))


def parse_action(action):
    if type(action) is not dict or set(action) != ACTION_FIELDS or action["name"] not in (EVENTS, PLACES):
        raise ValueError()
    args = action["args"]
    if action["name"] == PLACES:
        if not places.valid(args) or action["web"] != "off":
            raise ValueError()
        intent, label = None, places.label(args)
    else:
        if (type(args) is not dict or set(args) != {"district", "category", "need"} or
                any(type(value) is not str for value in args.values()) or args["need"] not in NEEDS or
                args["category"] not in events.CATEGORIES):
            raise ValueError()
        intent = tavily_search.PublicIntent(args["district"], args["category"])
        label = intent.query()
    if (action["label"] != label or action["trigger"] not in ("auto", "user") or
            action["web"] not in ("auto", "once", "off") or type(action["expiresAt"]) is not int or
            type(action["receipt"]) is not str or not PROOF.fullmatch(action["receipt"])):
        raise ValueError()
    return intent


def plan(decision, message, history, state, rev_features):
    """Turn a validated model choice into an automatic run or a question for the person."""
    if decision.name == PLACES:
        args, unsupported = places.settle(decision.args, message, history)
        reason = ("area" if not grounded_area(args["district"], message, history) else
                  "wording" if HOLD.search(message) else
                  "consent" if not consent.allowed(state, consent.PLACES_AUTO) else "clear")
        return {"name": PLACES, "args": args, "label": places.label(args),
                "trigger": "auto" if reason == "clear" else "user", "web": "off", "reason": reason,
                "unsupported": unsupported}
    need = decision.args["need"]
    intent = tavily_search.PublicIntent(decision.args["district"], decision.args["category"])
    unsupported = (["date"] if DATED.search(message) else []) + ([need] if need in ("reviews", "new") else [])
    if rev_features["web"] == "auto" and consent.allowed(state, consent.WEB_AUTO):
        web = "auto"
    elif need != "basic" and rev_features["web"] != "off":
        web = "once"
    else:
        web = "off"
        if need == "web":
            unsupported.append("web")
    reason = ("area" if not grounded_area(intent.district, message, history) else
              "wording" if HOLD.search(message) else
              "consent" if not (rev_features["officialAuto"] and consent.allowed(state, consent.OFFICIAL_AUTO)) else
              "web_consent" if web == "once" else "clear")
    return {"name": EVENTS, "args": decision.args,
            "label": intent.query(), "trigger": "auto" if reason == "clear" else "user", "web": web,
            "reason": reason, "unsupported": unsupported}


def snapshot(path, who):
    with transaction(path, quota=True) as db:
        return consent.rows(db, who)


async def message(caller, data):
    history = checked(signed_history, caller, data)
    if not caller.valid(data["ticket"], "assistant-v1", TTL):
        raise Refusal(403, "expired")
    who = consent.subject(caller.account)
    key = route.turn_key(caller.account, caller.token, data["turn"])
    turn = Turn(caller.path, key, who, data["consentRev"])
    issued = await asyncio.to_thread(turn.begin, (consent.CHAT,))
    settings = workers_chat.config()
    limited(await asyncio.to_thread(workers_chat.reserve, caller.path, route.digest(caller.account)))
    await caller.connected()
    await caller.before_send()
    await asyncio.to_thread(turn.step, "a_open", "a_asked", (consent.CHAT,), model=True)
    limited(workers_chat.pending_provider_limit(caller.path))
    if not enabled() or workers_chat.config() != settings:
        raise Refusal(404, "disabled")
    text = data["message"]
    tools = [name for name in data.get("tools", [EVENTS]) if name == EVENTS or features()["places"]]
    messages = [{"role": "system", "content": system_prompt(tools)}]
    for pair in history:
        messages += [{"role": "user", "content": pair["user"]}, {"role": "assistant", "content": pair["reply"]}]
    messages.append({"role": "user", "content": text})
    try:
        async with asyncio.timeout(10):
            decision = await workers_chat.complete(settings, messages, assistant=model_call(tools))
    except workers_chat.ProviderResponseError as error:
        workers_chat.report_failure(error)
        if error.reason != "semantic_promise":
            raise Refusal(503, "ai_invalid") from None
        # Words alone never ran anything. Say so instead of showing the claim.
        decision = Choice("아직 검색하지 않았어요. 서울 어느 구에서 무엇을 찾을지 알려 주세요.", "promise")
    except httpx.HTTPStatusError as error:
        workers_chat.report_failure(error)
        refused = await workers_chat.provider_error(caller.path, error)
        category = (refused.headers or {}).get("X-Danduri-AI-Status")
        if not category:
            raise Refusal(503, "ai_unavailable") from None
        limited(workers_chat.Reservation(False, category, int(refused.headers["Retry-After"])))
    except (TimeoutError, httpx.RequestError) as error:
        workers_chat.report_failure(error)
        raise Refusal(503, "ai_unavailable") from None

    await caller.observe()
    if decision.args is None:
        await asyncio.to_thread(turn.step, "a_asked", "a_done", (consent.CHAT,))
        return envelope(data["turn"], "asking" if decision.call_id else "answered", decision.reply,
                        historyProof=history_proof(caller, data["conversation"],
                                                   [*history, {"user": text, "reply": decision.reply}]))
    state = await asyncio.to_thread(snapshot, caller.path, who)
    action = {**plan(decision, text, history, state, features()), "expiresAt": issued + TTL}
    binding = action_binding(key, data["conversation"], data["consentRev"], action)
    await asyncio.to_thread(turn.step, "a_asked", "a_offered", (consent.CHAT,), binding=binding)
    action["receipt"] = caller.sign("assistant-run-v1", (binding,), issued)
    label = action["label"]
    object_mark = " 장소를" if action["name"] == PLACES else NOUN[action["args"]["category"]][0]
    if action["trigger"] == "auto":
        said = f"{label}{object_mark} 찾아볼게요."
    elif action["web"] == "once":
        said = (f"{label}{object_mark} 웹에서도 찾아볼까요? "
                "누르면 이번 한 번만 구와 종류를 해외 검색 서비스 Tavily에 보내요.")
    else:
        said = f"{label}{object_mark} 찾아볼까요?"
    return envelope(data["turn"], "ready" if action["trigger"] == "auto" else "confirm", said, action=action,
                    historyProof=history_proof(caller, data["conversation"], [
                        *history, {"user": text, "reply": f"앱 검색 · {label} · 아직 실행 전"}]))


# --- The lookup --------------------------------------------------------------

async def official(main, intent, today):
    """ok, empty and unavailable are different facts."""
    try:
        feed = await main.seoul_events(today)
        found = list(events.usable(events.current_rows(feed, today), intent, today))
    except (HTTPException, StorageUnavailable, sqlite3.Error, httpx.HTTPError, TimeoutError,
            KeyError, TypeError, ValueError):
        return {"status": "unavailable", "total": 0, "items": [], **SOURCE}
    windows = {"ongoing": 0, "soon": 1, "later": 2}
    ranked = sorted(zip(found, events.facts_for(found, today), strict=True),
                    key=lambda pair: (windows[pair[1]["window"]], not pair[1]["free"], pair[0]["end"], pair[0]["id"]))
    items = []
    for rank, (item, fact) in enumerate(ranked[:3], 1):
        reason = "free" if fact["free"] else fact["window"]
        items.append({**item, "rank": rank, "reason": reason, "reasonText": events.REASONS[reason]})
    return {"status": "ok" if items else "empty", "total": len(found), "items": items, **SOURCE}


async def web_links(caller, turn, intent, purposes, lease, shown):
    """One reserved, freshly authorized public query. Returns links, never facts."""
    reserved, refusal, local = False, None, ""

    async def charge():
        nonlocal reserved, refusal, local
        local = await asyncio.to_thread(tavily_route.reserve, caller.path, route.digest("tavily:" + caller.account), lease)
        if local != "ok":
            return False
        reserved = True
        try:
            await caller.connected()
            await caller.before_send()
            await asyncio.to_thread(turn.step, "a_running", "a_running", purposes, lease=lease)
            return True
        except Refusal as error:
            refusal = error
            return False

    status = "unavailable"
    try:
        result = await tavily_search.search(intent, reserve=charge)
        status = result.status
    finally:
        if reserved:
            await asyncio.to_thread(tavily_route.finish, caller.path, lease, "expired" if refusal else status)
    if refusal:
        raise refusal
    if local != "ok":
        return {"status": "limited" if local in ("quota", "busy", "credit_unavailable") else "unavailable", "items": []}
    if status not in ("ok", "empty"):
        return {"status": "limited" if status in ("rate_limited", "credit_unavailable") else "unavailable", "items": []}
    known = {events.match_url(item["sourceUrl"]) for item in shown} - {None}
    items = [{"title": "" if CLAIM.search(source.title) else source.title, "host": urlsplit(source.url).hostname,
              "url": source.url, "verified": False}
             for source in result.sources if events.match_url(source.url) not in known]
    return {"status": "ok" if items else "empty", "items": items}


def summary(action, found, web):
    label, subject_mark = action["label"], NOUN[action["args"]["category"]][1]
    if found["status"] == "ok":
        first = found["items"][0]
        parts = [f"서울시 자료에서 {label} {found['total']}개를 찾았어요.",
                 f"‘{first['title']}’부터 살펴보면 좋아요. {first['reasonText']}"]
    elif found["status"] == "empty":
        parts = [f"서울시 자료에는 지금 맞는 {label}{subject_mark} 없어요."]
    else:
        parts = [ERROR_TEXT["official_unavailable"]]
    parts += {"ok": ["웹 링크도 찾았지만 내용은 확인하지 않았어요." if found["status"] == "ok" else
                     "웹 링크를 찾았지만 날짜와 운영 여부는 확인하지 않았어요."],
              "empty": ["웹에서도 쓸 만한 링크를 찾지 못했어요." if found["status"] == "empty" else
                        "웹에서는 쓸 만한 링크를 찾지 못했어요."],
              "limited": ["웹 검색은 한도 때문에 하지 못했어요."],
              "unavailable": ["웹 검색은 마치지 못했어요."],
              "not_allowed": ["웹은 검색하지 않았어요."]}.get(web["status"], [])
    notes = {"date": "요청한 날짜로 거르지는 못했으니 기간을 확인해 주세요.",
             "reviews": "후기는 앱에서 확인하지 못해요.", "new": "새로 생긴 곳인지는 확인하지 못했어요.", "web": ""}
    return " ".join(part for part in [*parts, *(notes[name] for name in action["unsupported"])] if part)


async def explain(caller, turn, args, candidates, relaxed, purposes):
    """At most one extra model call. Its failure never removes the public cards."""
    started, status, calls, chosen = time.monotonic(), "fallback", 0, None
    content = places.messages(args, candidates)
    settings = workers_chat.config()
    try:
        limited(await asyncio.to_thread(workers_chat.reserve, caller.path, route.digest(caller.account)))
        await caller.connected()
        await caller.before_send()
        await asyncio.to_thread(turn.step, "a_running", "a_running", purposes, model=True)
        limited(workers_chat.pending_provider_limit(caller.path))
        if not enabled() or workers_chat.config() != settings:
            raise Refusal(404, "disabled")
        calls = 1
        async with asyncio.timeout(10):
            raw = await workers_chat.complete(settings, content, ranking=True)
        chosen = places.explanation(raw, args, candidates, relaxed)
        status = "ok"
    except Refusal as error:
        if not error.code.startswith("ai_"):
            raise
        status = "limited"
    except httpx.HTTPStatusError as error:
        workers_chat.report_failure(error)
        await workers_chat.provider_error(caller.path, error)
    except (TimeoutError, httpx.RequestError, ValueError, TypeError, KeyError, RecursionError) as error:
        workers_chat.report_failure(error)
    # Cost of the second call, without its content or the account.
    LOGGER.info("assistant explain outcome=%s calls=%d ms=%d input_chars=%d", status, calls,
                round((time.monotonic() - started) * 1000), sum(len(item["content"]) for item in content))
    items, text = chosen or (candidates[:places.CARDS], "")
    return items, {"status": status, "text": text}, calls


async def run_places(caller, turn, key, action, purposes):
    args = action["args"]
    try:
        found, relaxed, total = await asyncio.to_thread(places.find, caller.main.CATALOG, args, key)
    except (sqlite3.Error, StorageUnavailable, OSError, ValueError, KeyError, TypeError):
        raise Refusal(503, "places_unavailable") from None
    items, told, calls = found[:places.CARDS], {"status": "skipped", "text": ""}, 0
    if found:
        state = await asyncio.to_thread(snapshot, caller.path, turn.who)
        # A single confirmed lookup is not permission for the extra AI explanation.
        if consent.allowed(state, consent.PLACES_AUTO):
            needed = tuple(dict.fromkeys((*purposes, consent.PLACES_AUTO)))
            items, told, calls = await explain(caller, turn, args, found, relaxed, needed)
    label = action["label"]
    if not items:
        said = f"공개 목록에서 {label} 장소를 찾지 못했어요. 지역이나 종류를 바꿔 볼까요?"
    elif relaxed:
        said = (f"‘{args['keyword']}’로 찾은 곳은 없어서 공개 목록의 "
                f"{places.label({**args, 'keyword': ''})} {len(items)}곳을 골랐어요.")
    else:
        said = f"공개 목록에서 {label} {len(items)}곳을 골랐어요."
    notes = {"keyword": "확인하지 못한 검색어는 빼고 찾았어요.",
             "quality": "분위기, 후기, 가격, 영업 여부는 확인하지 못했어요."}
    said = " ".join([said, *(notes[name] for name in action["unsupported"])])
    result = {"kind": "places", "query": args,
              "list": {"status": "ok" if items else "empty", "relaxed": relaxed, "more": total > len(items),
                       "items": [{"n": n, **item} for n, item in enumerate(items, 1)]},
              "explanation": told, "usage": {"modelCalls": calls}, "unsupported": action["unsupported"]}
    return result, said, f"공개 목록 {len(items)}개" if items else "공개 목록 없음"


async def run_events(caller, turn, binding, action, intent, purposes):
    today = datetime.fromtimestamp(time.time(), caller.main.SEOUL_TIME).date()
    found = await official(caller.main, intent, today)
    need = action["args"]["need"]
    reason = ({"web": "requested"}.get(need, need) if need != "basic" else
              "official_empty" if found["status"] == "empty" else None)
    if reason is None:
        # An outage is not an empty result, so it is not a reason to go elsewhere.
        web = {"status": "not_needed", "items": []}
    elif action["web"] == "off":
        web = {"status": "not_allowed", "items": []}
    else:
        web = await web_links(caller, turn, intent, purposes, binding, found["items"])
    if found["status"] == "unavailable" and web["status"] not in ("ok", "empty"):
        raise Refusal(503, "official_unavailable")
    if datetime.fromtimestamp(time.time(), caller.main.SEOUL_TIME).date() != today:
        raise Refusal(403, "expired")
    result = {"kind": "events", "asOf": today.isoformat(), "query": action["args"], "official": found,
              "web": {"status": web["status"], "reason": reason, "items": web["items"]},
              "unsupported": action["unsupported"]}
    seen = {"ok": f"공식 {len(found['items'])}개", "empty": "공식 없음", "unavailable": "공식 확인 못 함"}[found["status"]]
    linked = {"ok": f"웹 링크 {len(web['items'])}개", "empty": "웹 링크 없음", "not_needed": "웹 안 함",
              "not_allowed": "웹 안 함"}.get(web["status"], "웹 확인 못 함")
    return result, summary(action, found, web), f"{seen} · {linked}"


async def run(caller, data, progress):
    history = checked(signed_history, caller, data)
    action = data["action"]
    intent = checked(parse_action, action)
    who = consent.subject(caller.account)
    key = route.turn_key(caller.account, caller.token, data["turn"])
    binding = action_binding(key, data["conversation"], data["consentRev"], action)
    issued = int(action["receipt"].split(".")[0])
    if action["expiresAt"] != issued + TTL or not caller.valid(action["receipt"], "assistant-run-v1", TTL, (binding,)):
        raise Refusal(403, "expired")
    now = features()
    place = action["name"] == PLACES
    if (place and not now["places"] or not place and action["trigger"] == "auto" and not now["officialAuto"] or
            action["web"] == "auto" and now["web"] != "auto" or
            action["web"] == "once" and (now["web"] == "off" or action["trigger"] != "user")):
        raise Refusal(403, "expired")
    purposes = ((consent.CHAT,) + ((consent.PLACES_AUTO if place else consent.OFFICIAL_AUTO,) if action["trigger"] == "auto" else ()) +
                ((consent.WEB_AUTO,) if action["web"] == "auto" else ()))
    turn = Turn(caller.path, key, who, data["consentRev"])
    await asyncio.to_thread(turn.step, "a_offered", "a_running", purposes, binding=binding, renew=True)
    progress["execution"] = "read"
    if place:
        result, said, counted = await run_places(caller, turn, key, action, purposes)
    else:
        result, said, counted = await run_events(caller, turn, binding, action, intent, purposes)
    # Delivery: a lookup that starts after the result exists, then cancel and consent.
    await caller.observe()
    await asyncio.to_thread(turn.step, "a_running", "a_ran", purposes)
    extra = {}
    if history:
        # Counts only: names and titles come from outside and never become model context.
        extra["historyProof"] = history_proof(caller, data["conversation"], [*history[:-1], {
            "user": history[-1]["user"],
            "reply": f"앱 검색 결과 · {action['label']} · {counted} · 저장 안 함"}])
    return envelope(data["turn"], "done", said, "read", result=result, **extra)


async def dispatch(request, main, progress):
    if not enabled():
        raise Refusal(404, "disabled")
    if request.headers.get("origin") != "https://" + request.url.netloc:
        raise Refusal(403, "scope")
    token = couple.session_token(request)
    if not token or "authorization" in request.headers:
        raise Refusal(401, "login")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > BODY_LIMIT:
            raise Refusal(413, "too_large")
        body.extend(chunk)
    data = checked(parse, body)
    progress["turn"] = data.get("turn")
    path = workers_chat.quota_path(main)
    if path != tavily_route.quota_path(main):
        raise Refusal(503, "storage")
    caller = Caller(request, main, token, path)
    await caller.observe()
    who = consent.subject(caller.account)
    try:
        if data["op"] == "hello":
            return {"v": V, "kind": "hello", "ticket": caller.sign("assistant-v1"),
                    "notice": {"version": consent.NOTICE_VERSION, "purposes": list(consent.PURPOSES)},
                    "consent": await asyncio.to_thread(consent.read, path, who), "features": features()}
        if data["op"] == "consent":
            return {"v": V, "kind": "consent", "consent": await asyncio.to_thread(
                consent.change, path, who, data["choices"], data["consentRev"], data["noticeVersion"])}
        if data["op"] == "cancel":
            execution = await asyncio.to_thread(cancel, path, route.turn_key(caller.account, token, data["turn"]))
            return envelope(data["turn"], "cancelled", "취소했어요.", execution)
        if data["op"] == "message":
            return await message(caller, data)
        return await run(caller, data, progress)
    except consent.Conflict as error:
        raise Refusal(409, str(error)) from None


async def respond(request, main):
    """Every outcome, including an error, is one envelope with its HTTP status."""
    progress = {"turn": None, "execution": "none"}
    try:
        async with asyncio.timeout(65):
            return 200, await dispatch(request, main, progress)
    except Refusal as error:
        refusal = error
    except (StorageUnavailable, sqlite3.Error, HTTPException, TimeoutError):
        refusal = Refusal(503, "storage")
    except Exception as error:
        LOGGER.warning("assistant failure=internal type=%s", type(error).__name__)
        refusal = Refusal(503, "storage")
    return refusal.status, envelope(
        progress["turn"], "cancelled" if refusal.code == "cancelled" else "failed", ERROR_TEXT[refusal.code],
        refusal.execution or progress["execution"],
        error={"code": refusal.code, **({"retryAfter": refusal.retry_after} if refusal.retry_after else {})})
