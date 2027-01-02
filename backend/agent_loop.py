"""Dormant prototype: a bounded agent loop with one human approval in the middle.

    message:  user text -> one completion (tool_choice auto) -> reply, note or offer
    approve:  offer -> one search -> at most one completion (tool_choice none)

Nothing imports this module. Transport, search, authorization, storage and clock are
injected, so it has no route, flag, table, network call or log. The model alone reads
the sentence. This code checks finite values, signatures, order and evidence.
See AGENT_LOOP.md for the contract and what is missing before any integration.
"""
import asyncio
import hashlib
import hmac
import json
import re
import time
from dataclasses import dataclass, replace
from typing import Protocol

from . import semantic_events, tavily_search, workers_chat
from .workers_chat import ProviderResponseError

MAX_CALLS, MAX_SEARCHES = 2, 1
MAX_THREAD_TURNS = 256  # fail closed; never evict replay tombstones
OFFER_TTL = 180                         # as grounded_route.TTL
MEMORY_TURNS, MEMORY_TTL = 2, 600       # exactly what the signed recent pairs already allow
CALL_TIMEOUT, TOTAL_TIMEOUT, LEASE = 10, 30, 40
MAX_EVIDENCE, MAX_PICKS = 4, 3
KEEP, CLEAR = "keep", "clear"
HEX = re.compile(r"[a-f0-9]{32}")

AREAS = {**{d: d for d in sorted(tavily_search.DISTRICTS)},
         **{alias: district for district, aliases in semantic_events.PUBLIC_AREA_GROUPS.items()
            for alias in aliases.split("·")}}
PLACES = {"escape_room": "방탈출카페", "cafe": "카페", "restaurant": "맛집", "activity": "놀거리",
          "shop": "소품샵", "cinema": "영화관"}
EVENTS = ("exhibition", "performance", "event")
TOOLS = {"search_places": tuple(PLACES), "search_events": EVENTS, "note_conditions": (*PLACES, *EVENTS)}

# Model-visible evidence. "unknown" is a value, never something to fill in.
FACTS = {"price": ("free", "paid"), "window": ("ongoing", "soon", "later"), "setting": ("indoor", "outdoor")}
PUBLIC_SOURCES = ("SEOUL_EVENTS", "SEMAS", "OSM")   # Kakao, reviews and web text are never model input

PROMPT = (
    "너는 단둘이 앱의 한국어 대화 비서 단둘이야. 최근 대화와 현재 조건, 지금 말을 함께 이해해. "
    "잡담이나 모호한 말에는 도구 없이 짧게 답하거나 빠진 것 하나만 물어봐. "
    "서울의 실제 장소를 찾아 달라면 search_places, 전시·공연·행사를 찾아 달라면 search_events, "
    "찾지는 않고 조건만 바뀌면 note_conditions를 한 번만 불러. "
    "말하지 않은 조건은 keep, 그만두겠다는 조건은 clear, 새로 말한 조건만 새 값이야. 방탈출카페는 cafe가 아니라 escape_room이야. "
    "도구는 제안일 뿐이고 사용자가 승인해야 검색해. 찾았다거나 저장·예약했다고 말하지 말고 "
    "장소 이름, 가격, 운영 여부, 날씨를 지어내지 마."
)
ANSWER_PROMPT = (
    "도구 결과의 evidence만 근거로 어울리는 후보를 최대 세 개 골라 순서를 정해. unknown은 모르는 값이라 근거로 쓸 수 없어. "
    "맞는 후보가 없으면 picks를 비워. 설명 없이 JSON 객체만 출력해. "
    '{"picks":[{"id":"e1","facts":["price"]}]}처럼 id와 근거로 쓴 항목 이름만 써.'
)


class AgentError(Exception):
    """Fixed reasons only: no text, identifier or provider output."""


class Store(Protocol):
    """Server-provisioned checkpoint; missing means unavailable, never implicitly created.

    swap atomically rejects a proposing transition for a pre-cancelled turn.
    cancel_unstarted atomically records an unseen turn's cancellation (bounded,
    non-evicting), or returns started/budget/missing. Both operations must
    serialize against each other; this is an adapter contract, not a database.
    """
    async def load(self, key): ...
    async def swap(self, key, expected_revision, record): ...   # atomic; literal True only if committed
    async def cancel_unstarted(self, key, turn): ...  # cancelled, started, budget, missing


@dataclass(frozen=True, repr=False)
class Session:
    """An already authenticated couple seat. The caller owns that check."""
    account: str
    token: str
    conversation: str
    space: str
    seat: int

    @property
    def key(self):
        return hashlib.sha256(json.dumps(["agent-thread-v2", self.account, self.space, self.seat, self.conversation]).encode()).hexdigest()


@dataclass(frozen=True, repr=False)
class Slot:
    value: str = ""
    number: int = 0                     # completed-message number that set it
    at: int = 0


@dataclass(frozen=True, repr=False)
class ConsentGrant:
    """Trusted server authority generation; monotonically increases on every grant/revocation."""
    epoch: int


@dataclass(frozen=True, repr=False)
class Pending:
    tool: str
    area: str
    category: str
    call_id: str                        # provider-owned and server-side only
    issued: int


@dataclass(frozen=True, repr=False)
class Record:
    revision: int = 0
    phase: str = "idle"                 # idle, proposing, awaiting, approved, searching, answering
    turn: str = ""
    lease: int = 0
    number: int = 0
    area: Slot = Slot()
    category: Slot = Slot()
    pending: Pending | None = None
    calls: int = 0
    searches: int = 0
    consumed_turns: tuple = ()
    consent_epoch: int = 0


@dataclass(frozen=True, repr=False)
class Scope:
    """The finite search a person approved. An adapter turns it into provider arguments."""
    tool: str
    area: str
    district: str
    category: str
    text: str


@dataclass(frozen=True, repr=False)
class Evidence:
    """One server-verified search row. card is an opaque id for the screen, never for the model."""
    source: str
    card: str
    district: str
    category: str
    price: str = "unknown"
    window: str = "unknown"
    setting: str = "unknown"


@dataclass(frozen=True, repr=False)
class Result:
    kind: str                           # reply, need, offer, found, empty
    revision: int
    reply: str = ""
    need: str = ""
    text: str = ""
    receipt: str = ""
    expires: int = 0
    cards: tuple = ()
    picks: tuple = ()                   # ((card, (fact names...)), ...) in the order the model chose
    answer: str = ""                    # grounded, no_consent, no_public_facts, invalid, unavailable
    memory_consent_required: bool = False


def scope_of(tool, area, category):
    if tool == "search_places":
        return Scope(tool, area, AREAS[area], category, f"{area} {PLACES[category]}")
    # The existing public event search is always district-wide, so that is what is shown.
    return Scope(tool, AREAS[area], AREAS[area], category, tavily_search.PublicIntent(AREAS[area], category).query())


def definitions():
    tools = []
    for name, categories in TOOLS.items():
        first = [KEEP, CLEAR] if name == "note_conditions" else [KEEP]
        properties = {"area": {"type": "string", "enum": [*first, *AREAS]},
                      "category": {"type": "string", "enum": [*first, *categories]}}
        if name == "note_conditions":
            properties["reply"] = {"type": "string"}
        description = "조건만 기억하고 짧게 답합니다." if name == "note_conditions" else "검색을 제안합니다. 승인 전에는 실행하지 않습니다."
        tools.append({"type": "function", "function": {"name": name, "description": description, "parameters": {
            "type": "object", "properties": properties, "required": list(properties), "additionalProperties": False}}})
    return tools


def first_request(conditions, pairs, text):
    messages = [{"role": "system", "content": PROMPT + " 현재 조건: " + json.dumps(
        {name: value or "none" for name, value in conditions.items()}, ensure_ascii=False, separators=(",", ":"))}]
    for pair in pairs:
        messages += [{"role": "user", "content": pair["user"]}, {"role": "assistant", "content": pair["reply"]}]
    return {"messages": [*messages, {"role": "user", "content": text}], "tools": definitions(),
            "tool_choice": "auto", "parallel_tool_calls": False}


def final_request(pending, facts):
    """Same call id on both sides. Arguments are canonical and no chat text is replayed."""
    arguments = json.dumps({"area": pending.area, "category": pending.category}, ensure_ascii=False, separators=(",", ":"))
    return {"messages": [
        {"role": "system", "content": ANSWER_PROMPT},
        {"role": "user", "content": "승인한 검색 결과에서 후보를 골라 줘."},
        {"role": "assistant", "content": None, "tool_calls": [
            {"id": pending.call_id, "type": "function", "function": {"name": pending.tool, "arguments": arguments}}]},
        {"role": "tool", "tool_call_id": pending.call_id, "content": json.dumps({"evidence": facts}, separators=(",", ":"))},
    ], "tool_choice": "none"}


def _reply(content):
    reply = workers_chat.native_reply(content)
    if semantic_events.PROMISE.search(re.sub(r"\s+", "", reply)):
        raise ProviderResponseError("semantic_promise")
    return reply


def parse_first(response):
    """(reply, None) or (note reply, (tool, args, call_id)). Only the Chat Completions shape is accepted."""
    data, choice, message = workers_chat.native_message(response)
    if (data.get("error") or data.get("success") is False or message.get("reasoning") or
            message.get("reasoning_content") or message.get("tool_call_id") is not None or
            type(choice.get("index", 0)) is not int or choice.get("index", 0) != 0):
        raise ProviderResponseError("semantic_tool_meta")
    calls, content, finish = message.get("tool_calls"), message.get("content"), choice.get("finish_reason")
    if finish == "stop" and calls in (None, []):
        return _reply(content), None
    if finish != "tool_calls":
        raise ProviderResponseError({"length": "finish_length", "content_filter": "refusal"}.get(finish, "semantic_finish")
                                    if isinstance(finish, str) else "semantic_finish")
    if not isinstance(calls, list) or len(calls) != 1:
        raise ProviderResponseError("semantic_tool_count")
    call = calls[0]
    if (not isinstance(call, dict) or set(call) - {"id", "type", "function", "index"} or call.get("type") != "function" or
            type(call.get("index", 0)) is not int or call.get("index", 0) != 0):
        raise ProviderResponseError("semantic_call_shape")
    if not workers_chat.valid_native_call_id(call.get("id")):
        raise ProviderResponseError("semantic_call_id")
    function = call.get("function")
    if not isinstance(function, dict) or set(function) != {"name", "arguments"}:
        raise ProviderResponseError("semantic_fn_shape")
    name, raw = function["name"], function["arguments"]
    if not isinstance(name, str) or name not in TOOLS:
        raise ProviderResponseError("semantic_fn_name")
    if not isinstance(raw, str):
        raise ProviderResponseError("semantic_args_type")
    schema = next(t["function"]["parameters"]["properties"] for t in definitions() if t["function"]["name"] == name)
    try:
        if len(raw.encode()) > 1024:
            raise ValueError()
        args = json.loads(raw, object_pairs_hook=tavily_search.unique)
        if (type(args) is not dict or set(args) != set(schema) or any(type(v) is not str for v in args.values()) or
                any(args[k] not in rule["enum"] for k, rule in schema.items() if "enum" in rule)):
            raise ValueError()
    except (ValueError, TypeError, RecursionError):
        raise ProviderResponseError("semantic_args") from None
    workers_chat.discard_native_companion(content)
    return _reply(args.pop("reply")) if name == "note_conditions" else "", (name, args, call["id"])


def eligible(scope, rows):
    """Check every row, then return {evidence id: row} for those with something known to compare."""
    if (not isinstance(rows, (list, tuple)) or len(rows) > 45 or not all(isinstance(r, Evidence) for r in rows) or
            any(not isinstance(r.card, str) or not r.card for r in rows) or len({r.card for r in rows}) != len(rows) or
            any(r.district != scope.district or r.category != scope.category or
                r.source not in (*PUBLIC_SOURCES, "KAKAO", "TAVILY") for r in rows) or
            any(getattr(r, name) not in ("unknown", *allowed) for r in rows for name, allowed in FACTS.items())):
        raise AgentError("unavailable")
    known = [r for r in rows if r.source in PUBLIC_SOURCES and any(getattr(r, name) != "unknown" for name in FACTS)]
    return {f"e{n}": row for n, row in enumerate(known[:MAX_EVIDENCE], 1)}


def parse_final(response, evidence):
    """Every cited id and fact must exist. One wrong citation rejects the whole answer."""
    raw = workers_chat.parse_provider_reply(response, ranking=True)   # also refuses any tool call
    try:
        data = json.loads(raw, object_pairs_hook=tavily_search.unique)
        if type(data) is not dict or set(data) != {"picks"} or type(data["picks"]) is not list or len(data["picks"]) > MAX_PICKS:
            raise ValueError()
        picks = {}
        for pick in data["picks"]:
            if type(pick) is not dict or set(pick) != {"id", "facts"} or type(pick["facts"]) is not list or not pick["facts"]:
                raise ValueError()
            row, names = evidence[pick["id"]], pick["facts"]
            if (row.card in picks or len(set(names)) != len(names) or any(name not in FACTS for name in names) or
                    any(getattr(row, name) == "unknown" for name in names)):
                raise ValueError()
            picks[row.card] = tuple(names)
    except (ValueError, TypeError, KeyError, RecursionError):
        raise ProviderResponseError("shape") from None
    return tuple(picks.items())


class _Run:
    """The checkpoint this request owns. Each move is a compare-and-swap, made before the side effect."""

    def __init__(self, store, session, record):
        self.store, self.key, self.record, self.owned = store, session.key, record, False

    async def move(self, **changes):
        following = replace(self.record, revision=self.record.revision + 1, **changes)
        if await self.store.swap(self.key, self.record.revision, following) is not True:
            raise AgentError("stale")
        self.record, self.owned = following, True

    async def release(self):
        # Best effort. If this fails too, the lease ends the run; nothing is resumed.
        if not self.owned:
            return
        try:
            async with asyncio.timeout(2):
                await self.move(phase="idle", pending=None, lease=0)
        except Exception:
            return


class Agent:
    def __init__(self, *, store, complete, search, authenticate, authorize, clock=time.time):
        """complete(request) -> httpx.Response, search(Scope) -> [Evidence], authorize(Session) -> ConsentGrant (from authoritative server, never request input).

        authenticate(Session) validates current server-issued account/space/seat and token.
        All adapters are trusted: no retry, no event-loop blocking, no Task.uncancel().
        """
        self.store, self.complete, self.search, self.authorize = store, complete, search, authorize
        self.authenticate, self.clock = authenticate, clock

    def _now(self):
        return int(self.clock())

    async def _membership(self, session):
        if (type(session) is not Session or not isinstance(session.account, str) or not session.account or
                not isinstance(session.space, str) or not session.space or type(session.seat) is not int or
                session.seat not in (1, 2) or not isinstance(session.token, str) or not session.token or
                not isinstance(session.conversation, str) or not HEX.fullmatch(session.conversation)):
            raise AgentError("invalid")
        try:
            valid = await self.authenticate(session)
        except Exception:
            valid = False
        if asyncio.current_task().cancelling():
            raise asyncio.CancelledError
        if valid is not True:
            raise AgentError("unauthorized")

    async def _load(self, session, revision, turn):
        if (type(revision) is not int or not isinstance(turn, str) or not HEX.fullmatch(turn)):
            raise AgentError("invalid")
        await self._membership(session)
        record = await self.store.load(session.key)
        if record is None or record.revision != revision:
            raise AgentError("stale")
        return record

    async def _allowed(self, session, expected_epoch=None):
        try:
            allowed = await self.authorize(session)
        except Exception:
            allowed = False
        if asyncio.current_task().cancelling():
            raise asyncio.CancelledError
        if (type(allowed) is not ConsentGrant or type(allowed.epoch) is not int or allowed.epoch <= 0 or
                (expected_epoch is not None and allowed.epoch != expected_epoch)):
            raise AgentError("unauthorized")
        return allowed.epoch

    async def _before_dispatch(self, run, session):
        """Recheck after reservation; host still needs an atomic outbound fence."""
        await self._membership(session)
        await self._allowed(session, run.record.consent_epoch)
        current = await self.store.load(run.key)
        if current != run.record:
            raise AgentError("stale")
        if asyncio.current_task().cancelling():
            raise asyncio.CancelledError

    async def _before_result(self, run, session):
        """Recheck post-commit before delivering; real server owns final authorization."""
        current = await self.store.load(run.key)
        if current != run.record:
            raise AgentError("stale")
        await self._allowed(session, run.record.consent_epoch)
        await self._membership(session)

    async def _ask(self, run, session, request, pending=None):
        """The caller has already counted this call in the checkpoint."""
        if run.record.calls > MAX_CALLS:
            raise AgentError("budget")
        await self._before_dispatch(run, session)
        if pending is not None:
            self._fresh(pending)
        async with asyncio.timeout(CALL_TIMEOUT):
            response = await self.complete(request)
        if response.status_code != 200:
            raise AgentError("unavailable")
        return response

    async def _bounded(self, run, work):
        try:
            async with asyncio.timeout(TOTAL_TIMEOUT):
                return await work
        except AgentError as error:
            failure = str(error)
        except ProviderResponseError:
            failure = "answer_invalid"
        except TimeoutError:
            failure = "timeout"
        except Exception:
            failure = "unavailable"
        # Cancellation propagates, even if an adapter replaced it; the lease closes the run.
        if asyncio.current_task().cancelling():
            raise asyncio.CancelledError
        await run.release()
        raise AgentError(failure)

    async def message(self, session, *, revision, turn, text, pairs=(), consent):
        """Exactly one completion; unproven history is disabled until server provenance exists."""
        if (consent is not True or not isinstance(text, str) or not workers_chat.public_chat_input(text) or
                not isinstance(pairs, (list, tuple)) or len(pairs) > 2 or
                any(not isinstance(p, dict) or set(p) != {"user", "reply"} or not all(isinstance(v, str) for v in p.values()) or
                    not workers_chat.public_chat_input(p["user"]) or not workers_chat.public_text(p["reply"], limit=400)
                    for p in pairs)):
            raise AgentError("invalid")
        if pairs:
            raise AgentError("unauthorized")
        record = await self._load(session, revision, turn)
        if turn in record.consumed_turns or turn == record.turn:
            raise AgentError("stale")
        if len(record.consumed_turns) >= MAX_THREAD_TURNS:
            raise AgentError("budget")
        if record.phase not in ("idle", "awaiting") and self._now() < record.lease:
            raise AgentError("busy")
        run = _Run(self.store, session, record)
        return await self._bounded(run, self._propose(run, session, turn, text, pairs))

    async def _propose(self, run, session, turn, text, pairs):
        epoch = await self._allowed(session)
        if epoch < run.record.consent_epoch:
            raise AgentError("unauthorized")
        changed = epoch != run.record.consent_epoch
        if changed and pairs and run.record.consent_epoch:
            raise AgentError("unauthorized")
        number, started = run.record.number + 1, self._now()
        old = {name: Slot() if changed else getattr(run.record, name) for name in ("area", "category")}
        live = {name: slot if slot.value and number - slot.number <= MEMORY_TURNS and 0 <= started - slot.at < MEMORY_TTL
                else Slot() for name, slot in old.items()}
        lost = [name for name in old if old[name].value and not live[name].value]
        # A new message ends any earlier offer before the model is asked.
        await run.move(phase="proposing", turn=turn, lease=started + LEASE, pending=None, calls=1, searches=0,
                       consumed_turns=(*run.record.consumed_turns, turn), consent_epoch=epoch, **({
                           "area": Slot(), "category": Slot()} if changed else {}))
        reply, call = parse_first(await self._ask(run, session, first_request({k: s.value for k, s in live.items()}, pairs, text)))
        await self._membership(session)
        await self._allowed(session, epoch)
        tool, args, call_id = call or ("", {}, "")
        for name, value in args.items():
            if value != KEEP:
                live[name] = Slot() if value == CLEAR else Slot(value, number, started)
        forgotten = any(not live[name].value and args.get(name) != CLEAR for name in lost)
        done = {**live, "number": number, "phase": "idle", "lease": 0}
        if tool in ("", "note_conditions"):
            await run.move(**done)
            await self._before_result(run, session)
            return Result("reply", run.record.revision, reply=reply, memory_consent_required=forgotten)
        area, category = live["area"].value, live["category"].value
        if not area or category not in TOOLS[tool]:
            await run.move(**done)
            await self._before_result(run, session)
            return Result("need", run.record.revision, need="category" if area else "area", memory_consent_required=forgotten)
        pending = Pending(tool, area, category, call_id, self._now())
        await run.move(**{**done, "phase": "awaiting", "pending": pending})
        await self._before_result(run, session)
        self._fresh(pending)
        return Result("offer", run.record.revision, text=scope_of(tool, area, category).text,
                      receipt=self._receipt(session, run.record), expires=pending.issued + OFFER_TTL,
                      memory_consent_required=forgotten)

    def _receipt(self, session, record):
        p = record.pending
        return workers_chat.sign_receipt(session.token, session.account, p.issued, "agent-offer-v2", (
            session.space, session.seat, session.conversation, record.revision, record.turn, record.consent_epoch, p.tool, p.area, p.category, p.call_id,
            scope_of(p.tool, p.area, p.category).text))

    async def approve(self, session, *, revision, turn, receipt, search, grounding):
        """search approves the shown query. grounding separately approves sending its public facts to the model."""
        if search is not True or type(grounding) is not bool or not isinstance(receipt, str):
            raise AgentError("invalid")
        record = await self._load(session, revision, turn)
        if record.phase != "awaiting" or record.turn != turn:
            raise AgentError("stale")
        if not receipt.isascii() or not hmac.compare_digest(receipt, self._receipt(session, record)):
            raise AgentError("unauthorized")
        self._fresh(record.pending)
        run = _Run(self.store, session, record)
        return await self._bounded(run, self._execute(run, session, grounding))

    def _fresh(self, pending):
        if not 0 <= self._now() - pending.issued < OFFER_TTL:
            raise AgentError("expired")

    async def _execute(self, run, session, grounding):
        pending = run.record.pending
        scope = scope_of(pending.tool, pending.area, pending.category)
        await run.move(phase="approved", lease=self._now() + LEASE)          # consumes the approval
        await self._allowed(session, run.record.consent_epoch)
        self._fresh(pending)
        if run.record.searches >= MAX_SEARCHES:
            raise AgentError("budget")
        await run.move(phase="searching", searches=run.record.searches + 1)
        await self._before_dispatch(run, session)
        self._fresh(pending)
        async with asyncio.timeout(CALL_TIMEOUT):
            rows = await self.search(scope)
        await self._membership(session)
        evidence = eligible(scope, rows)
        await self._allowed(session, run.record.consent_epoch)
        self._fresh(pending)
        picks, answer = (), "no_consent" if not grounding else "no_public_facts"
        if grounding and evidence:
            await run.move(phase="answering", calls=run.record.calls + 1)
            facts = [{"id": key, "category": row.category, **{name: getattr(row, name) for name in FACTS}}
                     for key, row in evidence.items()]
            try:
                picks, answer = parse_final(await self._ask(run, session, final_request(pending, facts), pending), evidence), "grounded"
            except ProviderResponseError:
                answer = "invalid"
            except AgentError as error:
                if str(error) != "unavailable":
                    raise
                answer = "unavailable"
            except Exception:
                answer = "unavailable"
            # The verified rows stand on their own; a failed answer is reported, not replaced.
            await self._membership(session)
            await self._allowed(session, run.record.consent_epoch)
            self._fresh(pending)
        await run.move(phase="idle", pending=None, lease=0)
        await self._before_result(run, session)
        self._fresh(pending)
        return Result("found" if rows else "empty", run.record.revision, cards=tuple(row.card for row in rows),
                      picks=picks, answer=answer if rows else "")

    async def status(self, session):
        """(revision, phase) after a failed or lost answer. Reads only; never resumes or repeats work."""
        await self._membership(session)
        record = await self.store.load(session.key)
        if record is None:
            raise AgentError("stale")
        await self._membership(session)
        return record.revision, record.phase

    async def cancel(self, session, *, turn):
        """Cancel only the specified turn, never a newer offer. Unknown means ask again."""
        if not isinstance(turn, str) or not HEX.fullmatch(turn):
            raise AgentError("invalid")
        said = {"awaiting": "before_approval", "approved": "before_send", "proposing": "maybe_sent",
                "searching": "maybe_sent", "answering": "maybe_sent"}
        await self._membership(session)
        try:
            pre = await self.store.cancel_unstarted(session.key, turn)
            if pre == "cancelled":
                await self._membership(session)
                return "before_send"
            if pre != "started":
                return "unknown"
            for _ in range(3):
                record = await self.store.load(session.key)
                if record is None:
                    return "unknown"
                await self._membership(session)
                if record.phase == "idle":
                    return "nothing"
                if record.turn != turn:
                    return "stale"
                try:
                    await _Run(self.store, session, record).move(phase="idle", pending=None, lease=0)
                    await self._membership(session)
                    return said[record.phase]
                except AgentError:
                    continue
        except Exception:
            return "unknown"
        return "unknown"
