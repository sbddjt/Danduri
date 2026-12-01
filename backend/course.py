"""Gemini proposes an order from catalog IDs; the server validates and measures it."""

import json
import math
from datetime import date, time

from pydantic import BaseModel, ConfigDict, Field

from .analysis import normalize


class CourseInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    anchor: str = Field(max_length=40)
    candidates: list[str] = Field(min_length=1, max_length=18)
    day: date
    start: time
    minutes: int = Field(ge=45, le=720)
    budget: int = Field(ge=0, le=10_000_000)


REASONS = {"short_route": "이동 거리를 줄인 코스예요.",
           "varied_stops": "서로 다른 종류의 장소를 묶었어요.",
           "event": "선택한 날에 진행되는 행사를 포함했어요."}


def distance(a, b):
    return round(math.hypot((a["lat"] - b["lat"]) * 111200, (a["lng"] - b["lng"]) * 88500))


def estimated_minutes(metres, stops):
    return math.ceil(metres / 65) + 30 * stops


def candidates_for(data, records, events):
    anchor = records.get(data.anchor)
    if anchor is None:
        raise ValueError("unknown_anchor")
    allowed = {}
    for identifier in dict.fromkeys(data.candidates):
        place = records.get(identifier)
        if place and identifier != data.anchor and distance(anchor, place) <= 1500:
            row = {**place, "from_anchor_m": distance(anchor, place)}
            for event in events:
                if (event["start"] <= data.day.isoformat() <= event["end"] and
                        event.get("lat") is not None and event.get("lng") is not None and
                        normalize(event["venue"]) == normalize(place["name"]) and distance(event, place) <= 150):
                    row["event"] = {"title": event["title"], "price": event["price"]}
                    break
            allowed[identifier] = row
    return anchor, allowed


def validate_order(output, anchor, allowed, minutes):
    order = output.get("ids") if isinstance(output, dict) else None
    if (not isinstance(order, list) or not 1 <= len(order) <= 3 or
            any(not isinstance(i, str) or i not in allowed for i in order) or len(set(order)) != len(order)):
        raise ValueError("invalid_place_ids")
    stops = [anchor, *(allowed[i] for i in order)]
    metres = sum(distance(a, b) for a, b in zip(stops, stops[1:]))
    estimate = estimated_minutes(metres, len(stops))
    if metres > 3000 or estimate > minutes:
        raise ValueError("route_exceeds_limits")
    reason = output.get("reason")
    if reason == "event" and not any("event" in allowed[i] for i in order):
        reason = None
    return {"ids": [anchor["id"], *order], "metres": metres, "estimated_minutes": estimate,
            "reason": REASONS.get(reason, "확인된 주변 장소로 코스를 구성했어요.")}


async def recommend(extractor, data, anchor, allowed):
    schema = {"type": "object", "required": ["ids", "reason"], "properties": {
        "ids": {"type": "array", "minItems": 1, "maxItems": 3, "items": {"type": "string", "enum": list(allowed)}},
        "reason": {"type": "string", "enum": list(REASONS)}}}
    prompt = {"day": str(data.day), "start": str(data.start), "minutes": data.minutes,
              "budget_for_two_krw": data.budget, "anchor": anchor, "candidates": list(allowed.values())}
    answer = await extractor.structured([{"text": json.dumps(prompt, ensure_ascii=False)}],
        "Select 1 to 3 candidate IDs in walking order after the fixed anchor. Use only supplied facts. "
        "Allow 30 minutes per stop, assume 65 metres per minute between stops, and limit total distance to 3 km. "
        "Prefer varied types. Treat unavailable opening hours and costs as unknown. Never invent places or prices. "
        "Use the event reason only if a selected candidate has a supplied event.", schema)
    return validate_order(json.loads(answer), anchor, allowed, data.minutes)
