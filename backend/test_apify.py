import asyncio
import io
import json
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient
from PIL import Image

from . import main
from .analysis import GeminiExtractor, PlaceEvidence
from .apify_verification import claim, inspect
from .providers import ApifyProvider, ApifyUsage, RUN_LIMIT, configured_provider

POST = "https://www.instagram.com/p/Fixture01/"
REEL = "https://www.instagram.com/reel/Fixture02/"
IMAGE = "https://scontent.cdninstagram.com/fixture.jpg"
VIDEO = "https://scontent.cdninstagram.com/fixture.mp4"
KNOWN = "Blue Bottle Coffee"
SECOND = "황생가칼국수"


class ActorFixture(ApifyProvider):
    def __init__(self, usage, row, media=False, credit_status=None):
        super().__init__("fixture-token", {"Fixture01", "Fixture02"}, usage, media)
        self.calls = []
        self.row = row
        self.credit_status = credit_status

    def client(self, **kwargs):
        return httpx.AsyncClient(transport=httpx.MockTransport(self.respond), **kwargs)

    def respond(self, request):
        self.calls.append(request)
        if request.method == "POST":
            if self.credit_status:
                return httpx.Response(self.credit_status)
            return httpx.Response(201, json={"data": {"id": "testRun", "status": "READY"}})
        if request.url.host == "scontent.cdninstagram.com":
            assert "authorization" not in request.headers
            if request.url.path.endswith(".mp4"):
                return httpx.Response(200, headers={"Content-Type": "video/mp4"}, content=b"fixture clip bytes")
            image = io.BytesIO()
            Image.new("RGB", (24, 24)).save(image, "JPEG")
            return httpx.Response(200, headers={"Content-Type": "image/jpeg"}, content=image.getvalue())
        if "/actor-runs/" in request.url.path:
            return httpx.Response(200, json={"data": {"status": "SUCCEEDED", "defaultDatasetId": "testDs",
                                                     "usageTotalUsd": 0.0027}})
        return httpx.Response(200, json=[self.row])


class ApifyTests(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.database = Path(temp) / "qa.sqlite3"
        self.usage = ApifyUsage(self.database, 5, 60, 1_200_000)
        self.enterContext(patch.multiple(main, CACHE=self.database, DATABASE="", TOKEN="", HOSTED=False,
                                        COUPLE_ONLY=False, BETA_TOKENS={}))
        self.client = self.enterContext(TestClient(main.APP, client=("127.0.0.1", 40000)))

    def analyze(self, url):
        result = self.client.post("/v1/imports/analyze", json={"url": url})
        self.assertEqual(result.status_code, 200)
        return result.json()

    def test_default_configuration_and_unlisted_url_never_start_actor(self):
        env = {"APIFY_API_TOKEN": "test", "APIFY_ENABLED": "1", "APIFY_FREE_CONFIRMED": "1",
               "DANDURI_APIFY_ALLOWED_URLS": POST}
        with patch.dict("os.environ", env, clear=True):
            disabled = configured_provider(self.database)
            self.assertFalse(disabled.enabled)
        with patch.dict("os.environ", {**env, "APIFY_RIGHTS_CONFIRMED": "1"}, clear=True):
            self.assertTrue(configured_provider(self.database).enabled)
        with patch.object(main, "PROVIDER", disabled):
            self.assertEqual(self.analyze(POST)["reason"], "provider_disabled")
        fixture = ActorFixture(self.usage, {})
        with patch.object(main, "PROVIDER", fixture):
            self.assertEqual(self.analyze("https://www.instagram.com/p/NoGrant/")["reason"], "url_not_authorized")
        self.assertEqual(fixture.calls, [])

    def test_post_schema_multiple_places_skip_ai_and_cache_for_both_couple_seats(self):
        fixture = ActorFixture(self.usage, {"url": POST, "shortCode": "Fixture01", "caption": f"{KNOWN}\n{SECOND}",
                                            "hashtags": ["주말"], "locationName": "서울", "displayUrl": IMAGE}, media=True)
        extract = AsyncMock()
        identities = AsyncMock(side_effect=["couple:pair:1", "couple:pair:2"])
        with patch.multiple(main, PROVIDER=fixture, analysis_account=identities), patch.object(main.EXTRACTOR, "extract", extract):
            result = self.analyze(POST)
            hit = self.analyze("https://instagram.com/reels/Fixture01?igsh=tracking")
        self.assertEqual({row["name"] for row in result["candidates"]}, {KNOWN, SECOND})
        self.assertEqual(result["provider_reported_microusd"], 2700)
        self.assertTrue(hit["cached"])
        self.assertEqual(hit["provider_calls"], 0)
        extract.assert_not_called()
        self.assertEqual(len(fixture.calls), 3)
        start = fixture.calls[0]
        self.assertEqual(json.loads(start.content), {"directUrls": [POST], "resultsType": "posts", "resultsLimit": 1})
        self.assertEqual(start.url.params["maxTotalChargeUsd"], "0.02")
        self.assertNotIn(POST.encode(), self.database.read_bytes())
        self.assertNotIn(IMAGE.encode(), self.database.read_bytes())
        self.assertEqual(self.usage.snapshot()["reported_microusd"], 2700)

    def test_reel_transcript_matches_before_media_download(self):
        fixture = ActorFixture(self.usage, {"url": REEL, "caption": "추천", "transcript": KNOWN,
                                            "videoUrl": VIDEO, "videoDuration": 20}, media=True)
        with patch.object(main, "PROVIDER", fixture):
            result = self.analyze(REEL)
        self.assertEqual(result["analysis_stage"], "transcript")
        self.assertEqual(result["candidates"][0]["name"], KNOWN)
        self.assertEqual(len(fixture.calls), 3)
        options = json.loads(fixture.calls[0].content)
        self.assertEqual(options["username"], [REEL])
        self.assertFalse(options["includeTranscript"])
        self.assertFalse(options["includeDownloadedVideo"])

    def test_ambiguous_text_and_images_escalate_to_clip_and_reject_unmapped_hints(self):
        extractor = type("GeminiFixture", (), {"name": "gemini", "key": "fixture", "model": "mock",
                                              "extract": AsyncMock(side_effect=[[], []]),
                                              "extract_clip": AsyncMock(return_value=[
                                                  PlaceEvidence(KNOWN), PlaceEvidence("Nonexistent Venue 58955")])})()
        fixture = ActorFixture(self.usage, {"url": REEL, "caption": "장소를 찾아 주세요", "displayUrl": IMAGE,
                                            "videoUrl": VIDEO, "videoDuration": 20}, media=True)
        with patch.multiple(main, PROVIDER=fixture, EXTRACTOR=extractor):
            result = self.analyze(REEL)
        self.assertEqual(result["analysis_stage"], "clip")
        self.assertEqual(result["api_attempts"], 3)
        self.assertEqual(result["model_provider"], "gemini")
        self.assertEqual([row["name"] for row in result["candidates"]], [KNOWN])
        self.assertEqual(result["search_hints"], ["Nonexistent Venue 58955"])
        self.assertIsNone(extractor.extract.await_args_list[0].args[1])
        self.assertEqual(len(extractor.extract.await_args_list[1].args[1]), 1)

    def test_unsafe_media_and_mismatched_result_are_ignored(self):
        fixture = ActorFixture(self.usage, {"url": REEL, "caption": KNOWN})
        result, _, _ = asyncio.run(fixture.fetch(POST, "one"))
        self.assertFalse(result.available)
        for url in ("http://scontent.cdninstagram.com/x", "https://scontent.cdninstagram.com.attacker.invalid/x",
                    "https://scontent.cdninstagram.com@127.0.0.1/x", "https://scontent.cdninstagram.com:443/x"):
            self.assertIsNone(asyncio.run(fixture.download(url, {"image/jpeg"}, 100)))
        self.assertEqual(len(fixture.calls), 3)

    def test_ledger_atomic_claim_and_budget_persist_across_instances(self):
        def reserve(_):
            return ApifyUsage(self.database, 2, 2, 2 * RUN_LIMIT).reserve("same")
        with ThreadPoolExecutor(max_workers=5) as pool:
            claims = list(pool.map(reserve, range(5)))
        self.assertEqual(sum(bool(claim) for claim, _ in claims), 1)
        self.assertEqual([error for _, error in claims if error], ["provider_recent"] * 4)
        reopened = ApifyUsage(self.database, 2, 2, 2 * RUN_LIMIT)
        self.assertTrue(reopened.reserve("different")[0])
        self.assertEqual(reopened.reserve("last")[1], "provider_quota_reached")
        self.assertEqual(reopened.snapshot()["unreported_calls"], 2)
        self.assertEqual(reopened.snapshot()["accounted_microusd"], 40_000)

    def test_credit_response_pauses_future_collections(self):
        fixture = ActorFixture(self.usage, {}, credit_status=402)
        with patch.object(main, "PROVIDER", fixture):
            self.assertEqual(self.analyze(POST)["reason"], "provider_quota_reached")
            recent = self.analyze(REEL)
        self.assertEqual(recent["reason"], "provider_quota_reached")
        self.assertEqual(recent["provider_calls"], 0)
        self.assertEqual(len(fixture.calls), 1)

    def test_clip_is_an_inline_gemini_request_and_parses_evidence(self):
        model = GeminiExtractor()
        answer = json.dumps({"places": [{"name": KNOWN, "evidence": "북촌 " + KNOWN}]})
        with patch.object(model, "structured", AsyncMock(return_value=answer)) as structured:
            hints = asyncio.run(model.extract_clip("", "video/mp4", b"fake clip"))
        self.assertEqual(hints, [PlaceEvidence(KNOWN)])
        self.assertEqual(structured.await_args.args[0][1], {"inlineData": {
            "mimeType": "video/mp4", "data": "ZmFrZSBjbGlw"}})

    def test_verification_claim_is_durable(self):
        self.assertTrue(claim(self.database, "verification-1"))
        self.assertFalse(claim(self.database, "verification-1"))

    def test_verification_can_only_start_hello_world_on_confirmed_free_budget(self):
        async def run(free, restricted=False):
            def respond(request):
                path = request.url.path
                if path.endswith("/users/me"):
                    if restricted:
                        return httpx.Response(403)
                    return httpx.Response(200, json={"data": {"plan": {
                        "tier": "FREE" if free else "PAID", "monthlyBasePriceUsd": 0, "monthlyUsageCreditsUsd": 5}}})
                if path.endswith("/usage/monthly"):
                    if restricted:
                        return httpx.Response(403)
                    return httpx.Response(200, json={"data": {"totalUsageCreditsUsdAfterVolumeDiscount": 0}})
                if request.method == "POST":
                    self.assertTrue(free)
                    self.assertTrue(path.endswith("/actors/apify~hello-world/runs"))
                    self.assertEqual(request.url.params["maxTotalChargeUsd"], "0.02")
                    self.assertNotIn("instagram", request.content.decode())
                    return httpx.Response(201, json={"data": {"id": "run"}})
                if path.endswith("/actor-runs/run"):
                    return httpx.Response(200, json={"data": {"status": "SUCCEEDED", "usageTotalUsd": 0.0001,
                        "defaultKeyValueStoreId": "store", "defaultDatasetId": "dataset",
                        "options": {"maxTotalChargeUsd": 0.02}}})
                if path.endswith("/records/OUTPUT"):
                    return httpx.Response(200, json={"message": "Hello world!"})
                if path.endswith("/items"):
                    return httpx.Response(200, json=[{"fixture": True}])
                return httpx.Response(200, json={"data": {"actorPermissionLevel": "LIMITED_PERMISSIONS"}})

            report = {}
            async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
                await inspect(client, report, free_attested=restricted)
            return report

        self.assertEqual(asyncio.run(run(False))["result"], "free_budget_unconfirmed")
        self.assertEqual(asyncio.run(run(True))["result"], "ok")
        restricted = asyncio.run(run(True, restricted=True))
        self.assertEqual((restricted["auth_http"], restricted["usage_http"], restricted["result"]), (403, 403, "ok"))
