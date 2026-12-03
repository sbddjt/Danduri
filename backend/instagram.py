"""Resolve authorized post evidence against the existing place catalog."""

import asyncio
import base64
import sqlite3

import httpx

from .analysis import prepare_image
from .budget import NeuronLimit
from .providers import CLIP_TYPES, IMAGE_TYPES
from .state import StorageUnavailable


def exact(candidates):
    return bool(candidates) and all(row.get("address") and not row.get("ambiguous")
                                   and row.get("match_kind", "exact") == "exact" for row in candidates)


def direct_matches(catalog, text):
    places = {row["id"]: row for row in catalog.match(text)}
    if not exact(list(places.values())):
        for line in list(dict.fromkeys(text.splitlines()))[:12]:
            line = line.strip()
            if 2 <= len(line) <= 100:
                for row in catalog.match(line):
                    if not row.get("ambiguous") and row.get("match_kind", "exact") == "exact":
                        places[row["id"]] = row
    return list(places.values())[:12]


async def resolve_content(content, provider, catalog, extractor, quota):
    text = content.text
    candidates = direct_matches(catalog, text) if text else []
    hints = []
    attempts = 0
    reason = ""
    stage = "caption"
    model_used = False

    def unresolved():
        return any(not catalog.match_evidence(hint) for hint in hints)

    async def extract(method, *args):
        nonlocal attempts, reason, model_used, candidates
        try:
            if extractor.name != "cloudflare" and not await asyncio.to_thread(quota.reserve, extractor.name):
                reason = "ai_quota_reached"
                return
            attempts += 1
            new_hints = await method(*args)
            model_used = True
            hints.extend(hint for hint in new_hints if hint not in hints)
            if hints:
                grounded = catalog.match("", hints)
                current = [row for row in candidates if exact([row])]
                candidates = list({row["id"]: row for row in current + grounded}.values())[:12]
        except NeuronLimit:
            reason = "ai_quota_reached"
        except httpx.HTTPStatusError as error:
            reason = "analysis_unavailable"
            if error.response.status_code == 429:
                reason = "ai_quota_reached"
                value = error.response.headers.get("retry-after", "")
                try:
                    await asyncio.to_thread(quota.cool_down, extractor.name,
                                            int(value) if value.isdecimal() and len(value) <= 8 else None)
                except (StorageUnavailable, sqlite3.Error):
                    reason = "quota_unavailable"
        except (StorageUnavailable, sqlite3.Error):
            reason = "quota_unavailable"
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            reason = "analysis_unavailable"

    if not exact(candidates) and content.transcript:
        stage = "transcript"
        text = "\n".join(filter(None, (text, content.transcript)))[:6700]
        candidates = direct_matches(catalog, text)

    if not exact(candidates) and extractor.name in {"gemini", "cloudflare"} and extractor.key:
        try:
            async with asyncio.timeout(49):
                if text:
                    await extract(extractor.extract, text, None)
                if (not exact(candidates) or unresolved()) and not reason and provider.media:
                    frames = []
                    for url in content.images:
                        downloaded = await provider.download(url, IMAGE_TYPES, 1_500_000)
                        if downloaded:
                            try:
                                frames.append(await asyncio.to_thread(prepare_image, base64.b64encode(downloaded[1])))
                            except (OSError, ValueError):
                                continue
                    if frames:
                        stage = "image"
                        await extract(extractor.extract, text, tuple(frames))
                    if extractor.name == "gemini" and (not exact(candidates) or unresolved()) and not reason and content.duration:
                        for url in filter(None, (content.video, content.audio)):
                            clip = await provider.download(url, CLIP_TYPES, 4_000_000)
                            if clip:
                                stage = "clip"
                                await extract(extractor.extract_clip, text, *clip)
                                break
        except TimeoutError:
            reason = "analysis_unavailable"

    missing = list(dict.fromkeys(hint.query for hint in hints if not catalog.match_evidence(hint)))[:5]
    return {"candidates": candidates, "search_hints": missing, "analysis_stage": stage,
            "place_hints_extracted": bool(hints or candidates),
            "reason": "" if candidates else reason or "no_catalog_match",
            "analysis_incomplete": bool(reason),
            "api_attempts": attempts, **({"model_provider": extractor.name} if model_used else {})}
