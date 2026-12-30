"""Stateless public-place suggestions. No free text in either direction."""
import asyncio
import hashlib
import hmac
import json
import os
import re
import time
from pathlib import Path
from typing import Literal

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

from . import couple
from .budget import Quota
from .course import distance

PUBLIC = re.compile(r"^(?:osm-[nwr][0-9]{1,16}|semas-[A-Za-z0-9]{1,30})$")
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["type"],
          "properties": {"type": {"type": "string", "enum": ["insert", "replace", "move", "clarify"]},
                         "slot": {"type": "integer"}, "to": {"type": "integer"},
                         "candidateId": {"type": "string"}}}
PROMPT = ("Select only the requested operation and slot. For insert/replace choose a matching candidateId "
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
    for identifier in data.candidates:
        row = public(catalog, identifier)
        metres = distance(anchor, row)
        if identifier == data.anchor or metres > 1500 or row["group"] != data.group:
            raise ValueError()
        choices.append({"id": identifier, "group": data.group, "near": metres <= 500})
    return {**data.model_dump(include={"count", "kind", "slot", "to", "group", "history"}), "choices": choices}


def unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError()
    return dict(pairs)


def validate(answer, data):
    reply = json.loads(answer, object_pairs_hook=unique)
    if reply == {"type": "clarify"}:
        return {"reply": "어느 장소를 바꿀까요? 번호와 원하는 종류를 함께 알려 주세요."}
    action = {"type": data.kind, "slot": data.slot}
    if not isinstance(reply, dict) or type(reply.get("slot")) is not int:
        raise ValueError()
    if data.kind == "move":
        if type(reply.get("to")) is not int:
            raise ValueError()
        action["to"] = data.to
        reason = "요청한 장소를 옮기고 나머지 순서는 유지해요."
    else:
        if reply.get("candidateId") not in data.candidates:
            raise ValueError()
        action["candidateId"] = reply["candidateId"]
        reason = "첫 장소에서 직선거리 1.5km 안에 있는 요청하신 종류의 장소예요."
    if reply != action:
        raise ValueError()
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
        data = Turn.model_validate(payload)
        at = int(data.ticket.split(".")[0])
        if not 0 <= time.time()-at < 300 or not hmac.compare_digest(data.ticket, ticket(at)):
            raise HTTPException(403, "expired")
        context = prepare(data, main.CATALOG)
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
        answer = await model.structured([{"text": json.dumps(context)}], PROMPT, SCHEMA)
        if await main.analysis_account(request) != account or time.time()-at >= 300:
            raise HTTPException(403, "expired")
        return validate(answer, data)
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
