"""Fetch content only through explicitly configured, authorized providers."""

import hashlib
import os
from dataclasses import dataclass
from typing import Protocol
from urllib.parse import quote

import httpx


@dataclass(frozen=True)
class SourceContent:
    text: str = ""
    status: str = "content_unavailable"


class ContentProvider(Protocol):
    version: str

    async def fetch(self, canonical_url: str) -> SourceContent: ...


class DisabledProvider:
    version = "disabled"

    async def fetch(self, canonical_url: str) -> SourceContent:
        return SourceContent(status="provider_disabled")


class ApifyProvider:
    def __init__(self, token: str, allowed_urls: set[str]):
        self.token = token
        self.allowed_urls = allowed_urls
        authorization = "\n".join(sorted(allowed_urls))
        self.version = "apify-actors-v1:" + hashlib.sha256(authorization.encode()).hexdigest()

    async def fetch(self, canonical_url: str) -> SourceContent:
        if canonical_url not in self.allowed_urls:
            return SourceContent(status="url_not_authorized")
        actor = "instagram-reel-scraper" if "/reel/" in canonical_url else "instagram-post-scraper"
        endpoint = f"https://api.apify.com/v2/acts/apify~{quote(actor)}/run-sync-get-dataset-items"
        options = {"username": [canonical_url]}
        if actor == "instagram-post-scraper":
            options["dataDetailLevel"] = "basicData"
        async with httpx.AsyncClient(timeout=24, follow_redirects=False) as client:
            response = await client.post(
                endpoint,
                params={"timeout": 20, "maxItems": 1, "maxTotalChargeUsd": "0.02"},
                headers={"Authorization": f"Bearer {self.token}"},
                json=options,
            )
            response.raise_for_status()
            rows = response.json()
            if not isinstance(rows, list):
                raise ValueError("unexpected provider response")
            for row in rows[:1]:
                if not isinstance(row, dict):
                    continue
                if row.get("error"):
                    continue
                text = "\n".join(
                    value[:2000] for field in ("caption", "transcript", "locationName")
                    if isinstance(value := row.get(field), str) and value.strip()
                )[:4000]
                if text:
                    return SourceContent(text, "ok")
        return SourceContent()


def configured_provider() -> ContentProvider:
    token = os.getenv("APIFY_API_TOKEN")
    authorized = set(os.getenv("DANDURI_APIFY_ALLOWED_URLS", "").split())
    if (os.getenv("DANDURI_CONTENT_PROVIDER") == "apify"
            and os.getenv("DANDURI_ALLOW_METERED_COLLECTION") == "1" and token and authorized):
        return ApifyProvider(token, authorized)
    return DisabledProvider()
