"""Stateless public-place suggestions. No free text in either direction."""
import asyncio
import hashlib
import hmac
import json
import os
import re
import time
from pathlib import Path
from typing import Annotated, Literal

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from . import couple
from .budget import Quota
from .course import distance, place_identity

PUBLIC = re.compile(r"^(?:osm-[nwr][0-9]{1,16}|semas-[A-Za-z0-9]{1,30})$")
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["type"],
          "properties": {"type": {"type": "string", "enum": ["insert", "replace", "move", "clarify"]},
                         "slot": {"type": "integer"}, "to": {"type": "integer"},
                         "candidateIndex": {"type": "integer", "minimum": 0, "maximum": 19}}}
COURSE_INTENT = Literal["none", "food", "cafe", "walk", "culture", "shop", "experience", "popup", "indoors"]
COURSE_GROUPS = frozenset(("food", "cafe", "walk", "culture", "shop", "experience", "popup"))
COURSE_REASONS = ("short_route", "varied_stops", "requested_category", "avoids_walk")
COURSE_PROMPT = ("Choose one of the already prepared options. Only compare the supplied categories and "
                 "approximate straight-distance buckets (0 = under 500 metres; larger = farther). "
                 "Prefer the requested category, or no walk category for indoors intent. "
                 "A non-walk category does not establish that a place is indoors. "
                 "Return only the option index and one reason from its reasons list. "
                 "Never invent facts, advice, places, dates, opening hours, prices, weather or prose.")
COURSE_TIMEOUT = 12

PROMPT = ("Select only the requested operation and slot. For insert/replace choose a matching candidateIndex "
          "from the list, prioritizing nearby places, using prior categories for variety. For move use slot "
          "and to only. If unclear return only type clarify. Never include other fields or prose.")


class Turn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    ticket: str = Field(pattern=r"^[0-9]{10}\.[a-f0-9]{64}$")
    kind: Literal["insert", "replace", "move"]
    group: Literal["food", "cafe", "walk"]
    slot: int = Field(ge=1, le=10)
    count: int = Field(ge=2, le=10)
    to: int | None = Field(default=None, ge=1, le=10)
    anchor: str = Field(max_length=36)
    candidates: list[str] = Field(max_length=20)
    history: list[Literal["food", "cafe", "walk"]] = Field(max_length=4)


PublicId = Annotated[str, Field(min_length=1, max_length=36)]
CourseOption = Annotated[list[PublicId], Field(min_length=2, max_length=4)]


class DiscoverCourseTurn(BaseModel):
    """Client sends public candidate IDs only, never conversation or itinerary details."""
    model_config = ConfigDict(extra="forbid", strict=True)
    ticket: str = Field(pattern=r"^[0-9]{10}\.[a-f0-9]{64}$")
    kind: Literal["choose_course"]
    intent: COURSE_INTENT
    courses: list[CourseOption] = Field(min_length=2, max_length=3)


def public(catalog, identifier):
    if not PUBLIC.fullmatch(identifier):
        raise ValueError()
    row = catalog.get(identifier)
    source = "SEMAS" if identifier.startswith("semas-") else "OpenStreetMap"
    if not row or row["id"] != identifier or row.get("source") != source or row.get("custom"):
        raise ValueError()
    return row


def prepare(data, catalog):
    anchor = public(catalog, data.anchor)
    if data.slot > data.count + (data.kind == "insert") or (data.kind == "insert" and data.count == 10):
        raise ValueError()
    if data.kind == "move":
        if not data.to or data.to > data.count or data.to == data.slot or data.candidates:
            raise ValueError()
    elif data.to is not None or not data.candidates:
        raise ValueError()
    if len(set(data.candidates)) != len(data.candidates):
        raise ValueError()
    choices = []
    for index, identifier in enumerate(data.candidates):
        row = public(catalog, identifier)
        metres = distance(anchor, row)
        if identifier == data.anchor or metres > 1500 or row["group"] != data.group:
            raise ValueError()
        choices.append({"index": index, "group": data.group, "near": metres <= 500})
    return {**data.model_dump(include={"count", "kind", "slot", "to", "group", "history"}), "choices": choices}


def prepare_course(data, catalog):
    """Verify every option from canonical sources; strip identifiers and location data."""
    features = []
    seen_options = set()
    for index, ids in enumerate(data.courses):
        if len(set(ids)) != len(ids):
            raise ValueError("duplicate_ids")
        rows = [public(catalog, identifier) for identifier in ids]
        for row in rows:
            lat, lng = row["lat"], row["lng"]
            if (type(lat) not in (int, float) or type(lng) not in (int, float)
                    or not 37.4 <= lat <= 37.75 or not 126.7 <= lng <= 127.25
                    or row["group"] not in COURSE_GROUPS or not isinstance(row["name"], str)
                    or not row["name"].strip()):
                raise ValueError("invalid_public_place")
        identities = frozenset(place_identity(row) for row in rows)
        if len(identities) != len(rows) or identities in seen_options:
            raise ValueError("duplicate_places")
        seen_options.add(identities)
        segments = [distance(a, b) for a, b in zip(rows, rows[1:])]
        total = sum(segments)
        if max(segments) > 2400 or total > 5000:
            raise ValueError("route_exceeds_limits")
        features.append({"index": index, "groups": [row["group"] for row in rows],
                         "distance_bucket": total // 500})

    shortest = min(row["distance_bucket"] for row in features)
    for row in features:
        groups = set(row["groups"])
        reasons = []
        if row["distance_bucket"] == shortest:
            reasons.append("short_route")
        if len(groups) >= 2:
            reasons.append("varied_stops")
        if data.intent in groups:
            reasons.append("requested_category")
        if data.intent == "indoors" and "walk" not in groups:
            reasons.append("avoids_walk")
        row["reasons"] = reasons
    # The only model-visible data is a tiny bounded categorical comparison.
    return {"intent": data.intent, "options": features}


def course_schema(context):
    return {"type": "object", "additionalProperties": False,
            "required": ["index", "reason"],
            "properties": {"index": {"type": "integer", "enum": [row["index"] for row in context["options"]]},
                           "reason": {"type": "string", "enum": list(COURSE_REASONS)}}}


def validate_course(answer, context):
    if not isinstance(answer, str) or len(answer) > 512:
        raise ValueError("invalid_response")
    reply = json.loads(answer, object_pairs_hook=unique)
    if not isinstance(reply, dict) or set(reply) != {"index", "reason"}:
        raise ValueError("invalid_response")
    index, reason = reply["index"], reply["reason"]
    if (type(index) is not int or not 0 <= index < len(context["options"])
            or not isinstance(reason, str) or reason not in context["options"][index]["reasons"]):
        raise ValueError("unverified_reason")
    # Frontend looks up the verified original option. Never return model prose.
    return {"index": index, "reason": reason}


def unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError()
    return dict(pairs)


def validate(answer, data):
    if not isinstance(answer, str) or len(answer) > 512:
        raise ValueError("invalid_response")
    reply = json.loads(answer, object_pairs_hook=unique)
    if reply == {"type": "clarify"}:
        return {"reply": "어느 장소를 바꿀까요? 번호와 원하는 종류를 함께 알려 주세요."}
    expected = {"type": data.kind, "slot": data.slot}
    if not isinstance(reply, dict) or type(reply.get("slot")) is not int:
        raise ValueError()
    if data.kind == "move":
        if type(reply.get("to")) is not int:
            raise ValueError()
        expected["to"] = data.to
        reason = "요청한 장소를 옮기고 나머지 순서는 유지해요."
    else:
        index = reply.get("candidateIndex")
        if type(index) is not int or not 0 <= index < len(data.candidates):
            raise ValueError()
        expected["candidateIndex"] = index
        reason = "첫 장소에서 직선거리 1.5km 안에 있는 요청하신 종류의 장소예요."
    if reply != expected:
        raise ValueError()
    action = dict(expected)
    # Resolve the verified index locally; a remote model never sees canonical IDs.
    if "candidateIndex" in action:
        action["candidateId"] = data.candidates[action.pop("candidateIndex")]
    return {"reply": reason, "action": action}


async def handle(request, main):
    main.require_web_origin(request)
    model = main.EXTRACTOR
    if (os.getenv("DANDURI_DATE_ASSISTANT") != "1" or os.getenv("DANDURI_AI_PROVIDER") != "gemini"
            or os.getenv("DANDURI_GEMINI_FREE_CONFIRMED") != "1" or model.name != "gemini" or not model.key):
        raise HTTPException(404, "disabled")
    token = couple.session_token(request)
    if not token or request.headers.get("authorization"):
        raise HTTPException(401, "unauthorized")
    account = await main.analysis_account(request)
    if not re.fullmatch(r"couple:.+:[12]", account):
        raise HTTPException(403, "invalid_scope")
    body = bytearray()
    async for chunk in request.stream():
        if len(body)+len(chunk) > 2048:
            raise HTTPException(413, "input_too_large")
        body.extend(chunk)

    def ticket(at):
        mac = hmac.digest(token.encode(), f"date:{account}:{at}".encode(), "sha256").hex()
        return f"{at}.{mac}"

    try:
        payload = json.loads(body, object_pairs_hook=unique)
        if payload == {"capability": True} and payload["capability"] is True:
            return {"ticket": ticket(int(time.time()))}
        discover = isinstance(payload, dict) and payload.get("kind") == "choose_course"
        data = DiscoverCourseTurn.model_validate(payload) if discover else Turn.model_validate(payload)
        at = int(data.ticket.split(".")[0])
        if not 0 <= time.time()-at < 300 or not hmac.compare_digest(data.ticket, ticket(at)):
            raise HTTPException(403, "expired")
        context = prepare_course(data, main.CATALOG) if discover else prepare(data, main.CATALOG)
    except (ValueError, TypeError, KeyError, RecursionError):
        raise HTTPException(422, "invalid_request") from None
    try:
        # Never split the course and analysis budgets across two stores.
        if not main.DATABASE and Path(os.getenv("DANDURI_AI_QUOTA_PATH", str(main.CACHE))) != main.CACHE:
            raise HTTPException(503, "unavailable")
        quota = Quota(main.DATABASE or main.CACHE)
        scope = hashlib.sha256(account.encode()).hexdigest()
        if not await asyncio.to_thread(quota.reserve, "gemini", assistant=scope):
            raise HTTPException(429, "quota")
        if discover:
            answer = await asyncio.wait_for(
                model.structured([{"text": json.dumps(context, separators=(",", ":"))}],
                                 COURSE_PROMPT, course_schema(context)), timeout=COURSE_TIMEOUT)
        else:
            answer = await model.structured([{"text": json.dumps(context)}], PROMPT, SCHEMA)
        if await main.analysis_account(request) != account or time.time()-at >= 300:
            raise HTTPException(403, "expired")
        return validate_course(answer, context) if discover else validate(answer, data)
    except HTTPException:
        raise
    except httpx.HTTPStatusError as error:
        if error.response.status_code == 429:
            try:
                await asyncio.to_thread(quota.cool_down, "gemini", None)
            except Exception:
                raise HTTPException(503, "unavailable") from None
            raise HTTPException(429, "quota") from None
        raise HTTPException(503, "unavailable") from None
    except Exception:
        raise HTTPException(503, "unavailable") from None
