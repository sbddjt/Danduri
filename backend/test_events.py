from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from . import main
from .events import normalize_events


class EventNormalizationTest(TestCase):
    def test_expiry_deduplication_and_source_fields(self):
        row = {"TITLE": "겨울 전시", "PLACE": "서울공예박물관", "GUNAME": "종로구",
               "CODENAME": "전시/미술", "STRTDATE": "2026-12-01", "END_DATE": "2026-12-10",
               "IS_FREE": "무료", "LAT": "37.576", "LOT": "126.984", "ORG_LINK": "javascript:alert(1)",
               "HMPG_ADDR": "https://culture.seoul.go.kr/"}
        result = normalize_events([row, {**row, "TITLE": "겨울  전시"},
                                   {**row, "END_DATE": "2026-12-01"},
                                   {**row, "STRTDATE": None}], date(2026, 12, 2))
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["kind"], "전시")
        self.assertEqual(result[0]["price"], "무료")
        self.assertEqual(result[0]["url"], row["HMPG_ADDR"])
        self.assertEqual(result[0]["lat"], 37.576)

    def test_unknown_fee_does_not_become_free(self):
        row = {"TITLE": "공연", "PLACE": "공연장", "GUNAME": "송파구",
               "STRTDATE": "2026-12-02", "END_DATE": "2026-12-03"}
        result = normalize_events([row], date(2026, 12, 2))
        self.assertFalse(result[0]["free"])
        self.assertEqual(result[0]["price"], "요금 확인 필요")
        self.assertIsNone(result[0]["lat"])

    def test_authenticated_device_requests_share_daily_cache(self):
        feed = AsyncMock(return_value=[{"title": "test fixture"}])
        with TemporaryDirectory() as directory, patch.object(main, "CACHE", Path(directory) / "events.sqlite"), \
                patch.object(main, "DATABASE", ""), patch.object(main, "TOKEN", "test-token"), \
                patch.object(main, "BETA_TOKENS", {}), patch.object(main, "HOSTED", False), \
                patch.object(main, "fetch_events", feed), patch.dict("os.environ", {"DANDURI_SEOUL_EVENTS_KEY": "test"}), \
                TestClient(main.APP) as client:
            self.assertEqual(client.get("/v1/events").status_code, 401)
            headers = {"Authorization": "Bearer test-token"}
            self.assertEqual(client.get("/v1/events", headers=headers).json()["status"], "ok")
            self.assertEqual(client.get("/v1/events", headers=headers).json()["events"], [{"title": "test fixture"}])
            feed.assert_awaited_once()
