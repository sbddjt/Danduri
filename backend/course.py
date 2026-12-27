"""Gemini proposes an order from catalog IDs; the server validates and measures it."""

import json
import math
from datetime import date, time
from itertools import permutations

from pydantic import BaseModel, ConfigDict, Field

from .analysis import normalize


class CourseInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    anchor: str = Field(max_length=40)
    candidates: list[str] = Field(max_length=18)
    preferred: list[str] = Field(default_factory=list, max_length=18)
    mutual: list[str] = Field(default_factory=list, max_length=18)
    include_public: bool = False
    day: date
    start: time
    minutes: int = Field(ge=45, le=720)
    budget: int = Field(ge=0, le=10_000_000)
    stop_count: int | None = Field(default=None, ge=2, le=6)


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
    nearby = records.nearby(anchor) if data.include_public and hasattr(records, "nearby") else []
    wanted = set(data.preferred)
    mutual = set(data.mutual)
    explicit = [records.get(identifier) for identifier in dict.fromkeys([*data.mutual, *data.preferred, *data.candidates])]
    pool = [*explicit, *nearby]
    seen = {place_identity(anchor)}
    for place in pool:
        identifier = place["id"] if place else None
        if place and identifier != data.anchor and distance(anchor, place) <= 1500:
            identity = place_identity(place)
            if identity in seen:
                continue
            seen.add(identity)
            row = {**place, "from_anchor_m": distance(anchor, place)}
            if identifier in wanted:
                row["saved"] = True
            if identifier in mutual:
                row["mutual"] = True
            for event in events:
                if (event["start"] <= data.day.isoformat() <= event["end"] and
                        event.get("lat") is not None and event.get("lng") is not None and
                        normalize(event["venue"]) == normalize(place["name"]) and distance(event, place) <= 150):
                    row["event"] = {"title": event["title"], "price": event["price"]}
                    break
            allowed[identifier] = row
    return anchor, dict(sorted(allowed.items(), key=lambda item: (
        not item[1].get("mutual", False), not item[1].get("saved", False), item[1]["from_anchor_m"], item[0]))[:24])


def place_identity(place):
    address = normalize(place.get("address", ""))
    return normalize(place["name"]), address or (round(place["lat"], 4), round(place["lng"], 4))


def route_metres(anchor, order, allowed):
    stops = [anchor, *(allowed[i] for i in order)]
    return sum(distance(a, b) for a, b in zip(stops, stops[1:]))


def validate_order(output, anchor, allowed, minutes, max_stops=4):
    order = output.get("ids") if isinstance(output, dict) else None
    if (not isinstance(order, list) or not 1 <= len(order) < max_stops or
            any(not isinstance(i, str) or i not in allowed for i in order) or len(set(order)) != len(order)):
        raise ValueError("invalid_place_ids")
    routes = []
    for candidate in permutations(order):
        metres = route_metres(anchor, candidate, allowed)
        estimate = estimated_minutes(metres, len(candidate) + 1)
        if metres <= 3000 and estimate <= minutes:
            groups = [anchor.get("group"), *(allowed[identifier].get("group") for identifier in candidate)]
            repeats = sum(first == second and first in {"food", "cafe"} for first, second in zip(groups, groups[1:]))
            routes.append((repeats, metres, candidate, estimate))
    if not routes:
        raise ValueError("route_exceeds_limits")
    _, metres, order, estimate = min(routes)
    reason = output.get("reason")
    if reason == "event" and not any("event" in allowed[i] for i in order):
        reason = None
    return {"ids": [anchor["id"], *order], "metres": metres, "estimated_minutes": estimate,
            "reason": REASONS.get(reason, "확인된 주변 장소로 코스를 구성했어요.")}


def local_course(data, anchor, allowed):
    if data.stop_count is not None:
        return requested_course(data, anchor, allowed)
    ranked = []
    for length in range(1, min(3, len(allowed)) + 1):
        for order in permutations(allowed, length):
            metres = route_metres(anchor, order, allowed)
            if metres > 3000 or estimated_minutes(metres, length + 1) > data.minutes:
                continue
            groups = {row.get("group") for row in (anchor, *(allowed[i] for i in order))}
            if len(groups) <= length and length > 1:
                continue
            event = any("event" in allowed[i] for i in order)
            saved = sum(allowed[i].get("saved", False) for i in order)
            mutual = sum(allowed[i].get("mutual", False) for i in order)
            ranked.append((-(len(groups) - (None in groups)), -mutual, -saved, -event, -length, metres, order))
    if not ranked:
        return None
    best = min(ranked)
    return validate_order({"ids": list(best[-1]), "reason": "event" if best[3] else "short_route"},
                          anchor, allowed, data.minutes)


def requested_course(data, anchor, allowed):
    # Keep a bounded set of promising routes instead of enumerating 24P5 itineraries.
    routes = [((), 0, frozenset({anchor.get("group")} - {None}), 0, False)]
    best = None
    def rank(route):
        order, metres, groups, saved, event = route
        mutual = sum(allowed[i].get("mutual", False) for i in order)
        return (-len(groups), -mutual, -saved, -event, metres, order)

    for _ in range(data.stop_count - 1):
        next_routes = []
        for order, metres, groups, saved, event in routes:
            previous = allowed[order[-1]] if order else anchor
            for identifier, place in allowed.items():
                if identifier in order:
                    continue
                total = metres + distance(previous, place)
                if total > 3000 or estimated_minutes(total, len(order) + 2) > data.minutes:
                    continue
                next_routes.append(((*order, identifier), total, groups | ({place.get("group")} - {None}),
                                    saved + bool(place.get("saved")), event or "event" in place))
        if not next_routes:
            break
        routes = sorted(next_routes, key=rank)[:32]
        best = routes[0]
    if best is None:
        return None
    return validate_order({"ids": list(best[0]), "reason": "event" if best[4] else "short_route"},
                          anchor, allowed, data.minutes, data.stop_count)


async def recommend(extractor, data, anchor, allowed, feasible_count=None):
    size = feasible_count - 1 if feasible_count is not None else None
    # The model only needs short candidate numbers. Check count, IDs and route limits locally.
    identifiers = list(allowed)

    def prompt_place(place):
        keys = ("name", "group", "lat", "lng", "from_anchor_m", "saved", "mutual", "event")
        return {key: place[key] for key in keys if key in place}

    prompt = {"day": str(data.day), "start": str(data.start), "minutes": data.minutes,
              "budget_for_two_krw": data.budget, "anchor": prompt_place(anchor),
              "candidates": [{"number": number, **prompt_place(allowed[identifier])}
                             for number, identifier in enumerate(identifiers, 1)]}
    instruction = f"Select exactly {size} candidate numbers" if size else "Select 1 to 3 candidate numbers"
    answer = await extractor.course_text(
        f"{instruction} for stops after the fixed anchor. List unique numbers in walking order. Use only supplied facts. "
        "Allow 30 minutes per stop, assume 65 metres per minute between stops, and limit total distance to 3 km. "
        "Prefer varied types and nearby mutual candidates when they fit a short route. Treat unavailable opening hours and costs as unknown. "
        'Use the total budget for two as a preference. Never invent places, hours, or prices. '
        'Return only a JSON object with a stops array of integers, for example {"stops":[2,3,1]}.\n' +
        json.dumps(prompt, ensure_ascii=False))
    answer = answer.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    output = json.loads(answer)
    stops = output.get("stops") if isinstance(output, dict) else None
    if not isinstance(stops, list) or not all(type(number) is int and 1 <= number <= len(identifiers) for number in stops):
        raise ValueError("invalid_place_ids")
    if size is not None and len(stops) != size:
        raise ValueError("incomplete_route")
    order = [identifiers[number - 1] for number in stops]
    reason = "event" if any("event" in allowed[identifier] for identifier in order) else "short_route"
    return validate_order({"ids": order, "reason": reason}, anchor, allowed, data.minutes, feasible_count or 4)
