import base64
import hashlib
import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient
from PIL import Image

from . import main
from .analysis import CloudflareExtractor, configured_extractor, GeminiExtractor, PlaceEvidence, grounded_hints
from .budget import NeuronLimit, Quota, WorkersBudget
from .providers import DisabledProvider, SourceContent

URL = "https://www.instagram.com/p/DANDURITest/"


class AuthorizedFixture:
    version = "test-caption-provider"
    enabled = True
    media = False

    def __init__(self):
        self.calls = 0

    def allows(self, url):
        return url == URL

    async def fetch(self, url, item):
        self.calls += 1
        assert url == URL
        return SourceContent(status="ok", caption="Blue Bottle Coffee에서 커피를 마셨어요."), 2700, True


class AnalysisTests(unittest.TestCase):
    def setUp(self):
        self.directory = self.enterContext(tempfile.TemporaryDirectory())
        self.provider = AuthorizedFixture()
        self.enterContext(patch.multiple(main, CACHE=Path(self.directory) / "results.db",
                                        TOKEN="", PROVIDER=self.provider))
        self.enterContext(patch.object(main.EXTRACTOR, "key", ""))
        self.client = self.enterContext(TestClient(main.APP, client=("127.0.0.1", 40000)))

    def analyze(self, **params):
        return self.client.post("/v1/imports/analyze", json=params)

    def test_authorized_link_matches_and_canonical_repeats_use_cache(self):
        a = self.analyze(url=URL + "?igsh=ignored").json()
        b = self.analyze(url=URL[:-1]).json()
        self.assertEqual(a["status"], "candidates")
        self.assertEqual(a["candidates"][0]["address"], "서울특별시 종로구 북촌로5길 76")
        self.assertTrue(b["cached"])
        self.assertEqual(self.provider.calls, 1)
        self.assertNotIn("Blue Bottle Coffee에서".encode(), main.CACHE.read_bytes())

    def test_caption_and_failed_link_leave_manual_choices(self):
        with patch.object(main, "PROVIDER", DisabledProvider()):
            failure = self.analyze(url=URL).json()
            self.assertEqual(failure["reason"], "provider_disabled")
            self.assertIn("screenshot", failure["actions"])
            result = self.analyze(url=URL, caption="Blue Bottle Coffee").json()
            self.assertEqual(result["candidates"][0]["id"], "osm-w313919899")
        self.assertEqual(self.provider.calls, 0)

    def test_unknown_and_ambiguous_places(self):
        self.assertEqual(self.analyze(caption="Danduri Unknown Cafe QA 987654").json()["candidates"], [])
        result = self.analyze(caption="스타벅스").json()
        self.assertGreater(len(result["candidates"]), 1)
        self.assertTrue(all(place["ambiguous"] for place in result["candidates"]))

    def test_multiple_places_in_one_caption(self):
        result = self.analyze(caption="Blue Bottle Coffee\n황생가칼국수").json()
        self.assertEqual({place["name"] for place in result["candidates"]},
                         {"Blue Bottle Coffee", "황생가칼국수"})

    def test_image_validation_and_opt_in(self):
        buffer = io.BytesIO()
        Image.new("RGB", (24, 24)).save(buffer, format="PNG")
        image = base64.b64encode(buffer.getvalue()).decode()
        self.assertEqual(self.analyze(image_base64=image).json()["reason"], "image_consent_required")
        self.assertEqual(self.analyze(image_base64=image, use_ai=True).json()["reason"],
                         "image_analysis_not_configured")
        self.assertEqual(self.analyze(image_base64="not an image", use_ai=True).status_code, 422)

    def test_image_model_candidates_are_resolved_against_osm(self):
        buffer = io.BytesIO()
        Image.new("RGB", (24, 24)).save(buffer, format="PNG")
        image = base64.b64encode(buffer.getvalue()).decode()
        extract = AsyncMock(return_value=["Danduri Unknown Cafe QA 987654", "Blue Bottle Coffee"])
        with patch.object(main.EXTRACTOR, "key", "test-only"), patch.object(main.EXTRACTOR, "extract", extract):
            result = self.analyze(image_base64=image, use_ai=True).json()
            repeated = self.analyze(image_base64=image, use_ai=True).json()
        self.assertEqual([place["id"] for place in result["candidates"]], ["osm-w313919899"])
        self.assertTrue(repeated["cached"])
        extract.assert_awaited_once()

    def test_multiple_images_share_cache_across_order_seats_and_legacy_single_input(self):
        def frame(color):
            buffer = io.BytesIO()
            Image.new("RGB", (24, 24), color).save(buffer, format="PNG")
            return base64.b64encode(buffer.getvalue()).decode()

        a, b = frame("white"), frame("navy")
        identity = AsyncMock(side_effect=["couple:test:1", "couple:test:2", "couple:test:1", "couple:test:2", "couple:other:1"])
        extract = AsyncMock(return_value=[PlaceEvidence("Blue Bottle Coffee"), PlaceEvidence("황생가칼국수")])
        with patch.object(main, "analysis_account", identity), patch.object(main.EXTRACTOR, "key", "test"), \
                patch.object(main.EXTRACTOR, "extract", extract), patch.object(main.Quota, "reserve", return_value=True):
            first = self.analyze(images_base64=[a, b], use_ai=True).json()
            self.assertEqual({row["name"] for row in first["candidates"]}, {"Blue Bottle Coffee", "황생가칼국수"})
            self.assertEqual(len(extract.await_args.args[1]), 2)
            self.assertTrue(self.analyze(images_base64=[b, a, a], use_ai=True).json()["cached"])
            self.assertFalse(self.analyze(image_base64=a, use_ai=True).json()["cached"])
            self.assertTrue(self.analyze(images_base64=[a, a], use_ai=True).json()["cached"])
            self.assertFalse(self.analyze(images_base64=[a, b], use_ai=True).json()["cached"])
        self.assertEqual(extract.await_count, 3)

    def test_matching_preserves_exact_road_number_and_rejects_unindexed_branch(self):
        catalog = main.CATALOG
        self.assertEqual([p["id"] for p in catalog.match_evidence(PlaceEvidence("육미안", address="동교로38길 5"))],
                         ["osm-n12074618582"])
        self.assertFalse(catalog.match_evidence(PlaceEvidence("육미안", address="동교로38길 50")))
        self.assertFalse(catalog.match_evidence(PlaceEvidence("육미안", branch="신규상암점")))

    def test_image_reports_unreadable_or_unmatched_names_without_inventing_a_place(self):
        buffer = io.BytesIO()
        Image.new("RGB", (24, 24)).save(buffer, format="PNG")
        image = base64.b64encode(buffer.getvalue()).decode()
        with patch.object(main.EXTRACTOR, "key", "test-only"), patch.object(main.EXTRACTOR, "extract", AsyncMock(return_value=[])):
            unreadable = self.analyze(image_base64=image, use_ai=True).json()
        self.assertEqual(unreadable["reason"], "image_place_not_read")
        self.assertNotIn("search_hints", unreadable)
        buffer = io.BytesIO()
        Image.new("RGB", (24, 24), "red").save(buffer, format="PNG")
        image = base64.b64encode(buffer.getvalue()).decode()
        with patch.object(main.EXTRACTOR, "key", "test-only"), patch.object(main.EXTRACTOR, "extract", AsyncMock(return_value=["Danduri Unknown Cafe QA 987654"])):
            unmatched = self.analyze(image_base64=image, use_ai=True).json()
        self.assertEqual(unmatched["reason"], "image_place_not_indexed")
        self.assertEqual(unmatched["search_hints"], ["Danduri Unknown Cafe QA 987654"])
        self.assertEqual(unmatched["candidates"], [])

    def test_image_hint_with_extra_location_words_matches_existing_osm_name(self):
        candidates = main.CATALOG.match("", ["Blue Bottle Coffee 북촌 방문"])
        self.assertIn("osm-w313919899", {candidate["id"] for candidate in candidates})

    def test_structured_address_disambiguates_and_outside_city_does_not_select_seoul(self):
        result = main.CATALOG.match("", [PlaceEvidence("Starbucks", address="도산대로 458")])
        self.assertEqual(result[0]["id"], "osm-n7808592485")
        self.assertEqual(main.CATALOG.match("스타벅스 부산", [PlaceEvidence("스타벅스", locality="부산")]), [])

    def test_structured_fields_require_visible_evidence(self):
        value = '{"places":[{"name":"스타벅스","evidence":"스타벅스 도산대로 458","address":"도산대로 458","locality":"부산"}]}'
        self.assertEqual(grounded_hints(value, "스타벅스 도산대로 458", None),
                         [PlaceEvidence("스타벅스", address="도산대로 458")])

    def test_yeonnam_restaurant_matches_visible_name_in_reversed_osm_order(self):
        for hint in (PlaceEvidence("육미안 연남"), PlaceEvidence("육미안", locality="연남동"),
                     PlaceEvidence("육미안 연남점"), PlaceEvidence("육미안", branch="연남")):
            self.assertEqual([row["id"] for row in main.CATALOG.match("", [hint])], ["osm-n12074618582"])

    def test_external_url_and_unauthorized_requests(self):
        self.assertEqual(self.analyze(url="https://www.instagram.com.example.net/p/test/").status_code, 422)
        with patch.object(main, "TOKEN", "test-token"):
            self.assertEqual(self.analyze(url=URL).status_code, 401)
            self.assertEqual(self.provider.calls, 0)

    def test_daily_budget_and_cache(self):
        extract = AsyncMock(return_value=[])
        with patch.dict(os.environ, {"DANDURI_AI_MAX_PER_DAY": "1"}), patch.object(main.EXTRACTOR, "key", "test"), patch.object(main.EXTRACTOR, "extract", extract):
            first = self.analyze(caption="QA unknown alpha 987654", use_ai=True).json()
            repeat = self.analyze(caption="QA unknown alpha 987654", use_ai=True).json()
            blocked = self.analyze(caption="QA unknown beta 987654", use_ai=True).json()
        self.assertEqual(first["reason"], "no_catalog_match")
        self.assertTrue(repeat["cached"])
        self.assertEqual(blocked["reason"], "ai_quota_reached")
        extract.assert_awaited_once()

    def test_provider_429_persists_cooldown(self):
        request = httpx.Request("POST", "https://example.org")
        error = httpx.HTTPStatusError("quota", request=request, response=httpx.Response(429))
        extract = AsyncMock(side_effect=error)
        with patch.object(main.EXTRACTOR, "key", "test"), patch.object(main.EXTRACTOR, "extract", extract):
            self.assertEqual(self.analyze(caption="QA unknown first 987654", use_ai=True).json()["reason"],
                             "ai_quota_reached")
            self.assertEqual(self.analyze(caption="QA unknown next 987654", use_ai=True).json()["reason"],
                             "ai_quota_reached")
        extract.assert_awaited_once()

    def test_provider_opt_in(self):
        with patch.dict(os.environ, {"DANDURI_AI_PROVIDER": "gemini", "GEMINI_API_KEY": "test"}, clear=True):
            self.assertEqual(configured_extractor().name, "off")
            os.environ["DANDURI_GEMINI_FREE_CONFIRMED"] = "1"
            self.assertEqual(configured_extractor().name, "gemini")
        with patch.dict(os.environ, {"DANDURI_AI_PROVIDER": "openai", "OPENAI_API_KEY": "test"}, clear=True):
            self.assertEqual(configured_extractor().name, "off")

    def test_beta_codes_authenticate_two_accounts_and_isolate_cache(self):
        a = "A" * 43
        b = "B" * 43
        tokens = {name: hashlib.sha256(code.encode()).hexdigest()
                  for name, code in (("one", a), ("two", b))}
        with patch.multiple(main, HOSTED=True, BETA_TOKENS=tokens):
            self.assertEqual(self.client.get("/health").status_code, 200)
            self.assertEqual(self.client.get("/v1/access").status_code, 401)
            self.assertEqual(self.client.get("/v1/access", headers={"Authorization": f"Bearer {a}"}).status_code, 200)
            for code, cached in ((a, False), (a, True), (b, False), (b, True)):
                response = self.client.post("/v1/imports/analyze", json={"caption": "Blue Bottle Coffee"},
                                            headers={"Authorization": f"Bearer {code}"})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["cached"], cached)
        self.assertEqual(self.provider.calls, 0)


class GeminiContractTest(unittest.IsolatedAsyncioTestCase):
    async def test_text_and_image_format_and_grounded_response(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-only"}, clear=True):
            extractor = GeminiExtractor()
        client = AsyncMock()
        client.__aenter__.return_value = client
        client.post.return_value = httpx.Response(200, request=httpx.Request("POST", "https://example.org"), json={
            "candidates": [{"content": {"parts": [{"text": '{"places":[{"name":"Blue Bottle Coffee","evidence":"Blue Bottle Coffee"}]}' }]}}]
        })
        with patch("backend.analysis.httpx.AsyncClient", return_value=client):
            self.assertEqual(await extractor.extract("", (b"first frame", b"second frame")), [PlaceEvidence("Blue Bottle Coffee")])
        client.post.assert_awaited_once()
        call = client.post.await_args
        self.assertTrue(call.args[0].endswith("gemini-3.5-flash-lite:generateContent"))
        self.assertNotIn("test-only", call.args[0])
        self.assertEqual(call.kwargs["headers"]["x-goog-api-key"], "test-only")
        parts = call.kwargs["json"]["contents"][0]["parts"]
        self.assertEqual([base64.b64decode(part["inlineData"]["data"]) for part in parts[1:]],
                         [b"first frame", b"second frame"])


class QuotaTest(unittest.TestCase):
    def test_workers_budget_settles_actual_usage_and_resets_at_utc_midnight(self):
        root = self.enterContext(tempfile.TemporaryDirectory())
        budget = WorkersBudget(Path(root) / "quota.db")
        start = 1796169600
        with patch("backend.budget.time.time", return_value=start):
            day = budget.reserve(8_900_000)
            with self.assertRaises(NeuronLimit):
                budget.reserve(100_001)
            budget.settle(day, 8_900_000, budget.cost(1000, 100))
            self.assertEqual(budget.reserve(8_900_000), day)
            budget.cool_down(86_400)
            with self.assertRaises(NeuronLimit):
                budget.reserve(1)
        with patch("backend.budget.time.time", return_value=start + 86_400):
            self.assertEqual(budget.reserve(9_000_000), day + 1)

    def test_minute_rollover_and_month_cap_survive_reopen_and_provider_switch(self):
        root = self.enterContext(tempfile.TemporaryDirectory())
        path = Path(root) / "quota.db"
        self.enterContext(patch.dict(os.environ, {"DANDURI_AI_MAX_PER_MINUTE": "1",
                                                 "DANDURI_AI_MAX_PER_DAY": "10",
                                                 "DANDURI_AI_MAX_PER_MONTH": "2"}))
        # 2026-12-02T00:00:00Z
        start = 1796169600
        with patch("backend.budget.time.time", return_value=start):
            self.assertTrue(Quota(path).reserve("gemini"))
            self.assertFalse(Quota(path).reserve("openai"))
        with patch("backend.budget.time.time", return_value=start + 60):
            self.assertTrue(Quota(path).reserve("gemini"))
        with patch("backend.budget.time.time", return_value=start + 86400):
            self.assertFalse(Quota(path).reserve("gemini"))


class CloudflareContractTest(unittest.IsolatedAsyncioTestCase):
    async def test_usage_settlement_and_shared_429_cooldown(self):
        root = self.enterContext(tempfile.TemporaryDirectory())
        with patch.dict(os.environ, {"DANDURI_AI_QUOTA_PATH": str(Path(root) / "quota.db"),
                                     "CLOUDFLARE_ACCOUNT_ID": "a" * 32,
                                     "CLOUDFLARE_API_TOKEN": "test-only"}, clear=True):
            extractor = CloudflareExtractor()
        client = AsyncMock()
        client.__aenter__.return_value = client
        client.post.side_effect = [
            httpx.Response(200, request=httpx.Request("POST", "https://example.org"), json={
                "choices": [{"finish_reason": "stop", "message": {"content": '{"stops":[1]}'}}],
                "usage": {"prompt_tokens": 100, "completion_tokens": 10},
            }),
            httpx.Response(429, json={"errors": [{"code": 3036}]}),
        ]
        with patch("backend.analysis.httpx.AsyncClient", return_value=client):
            with patch.object(extractor.budget, "settle", wraps=extractor.budget.settle) as settle:
                self.assertEqual(await extractor.course_text("pick a stop"), '{"stops":[1]}')
                self.assertEqual(settle.call_args.args[-1], WorkersBudget.cost(100, 10))
            self.assertEqual(client.post.await_args.kwargs["headers"]["Authorization"], "Bearer test-only")
            self.assertNotIn("test-only", client.post.await_args.args[0])
            with self.assertRaises(NeuronLimit):
                await extractor.course_text("another course")
            with self.assertRaises(NeuronLimit):
                await extractor.extract("another caption", None)
        self.assertEqual(client.post.await_count, 2)


if __name__ == "__main__":
    unittest.main()
