import base64
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
from PIL import Image

from . import main
from .providers import DisabledProvider, SourceContent

URL = "https://www.instagram.com/p/DANDURITest/"


class AuthorizedFixture:
    version = "test-caption-provider"

    def __init__(self):
        self.calls = 0

    async def fetch(self, url):
        self.calls += 1
        assert url == URL
        return SourceContent("Blue Bottle Coffee에서 커피를 마셨어요.", "ok")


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

    def test_external_url_and_unauthorized_requests(self):
        self.assertEqual(self.analyze(url="https://www.instagram.com.example.net/p/test/").status_code, 422)
        with patch.object(main, "TOKEN", "test-token"):
            self.assertEqual(self.analyze(url=URL).status_code, 401)
            self.assertEqual(self.provider.calls, 0)


if __name__ == "__main__":
    unittest.main()
