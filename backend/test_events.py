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

    def test_visit_details_and_booking_require_official_urls(self):
        image = "https://culture.seoul.go.kr/cmmn/file/getImage.do?atchFileId=" + "a" * 32
        booking = "https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id=S261020143521956865"
        row = {"TITLE": "전시", "PLACE": "전시장", "GUNAME": "종로구",
               "STRTDATE": "2026-12-02", "END_DATE": "2026-12-03", "PRO_TIME": "10:00~19:00",
               "PROGRAM": "<p>작가와 함께하는&nbsp;전시</p>", "HMPG_ADDR": "https://culture.seoul.go.kr/"}
        today = date(2026, 12, 2)
        unrelated = "https://yeyak.seoul.go.kr/web/search.do?rsv_svc_id=S261020143521956865"
        first = {**row, "MAIN_IMG": image.replace("culture.seoul.go.kr", "other.example"), "ORG_LINK": unrelated}
        sparse = normalize_events([first], today)[0]
        self.assertEqual((sparse["image"], sparse["booking_url"]), ("", ""))
        result = normalize_events([first, {**row, "MAIN_IMG": image, "ORG_LINK": booking + "&locale=ko"}], today)[0]
        self.assertEqual(result["image"], image + "&thumb=Y")
        self.assertEqual(result["booking_url"], booking)
        self.assertEqual(result["summary"], "작가와 함께하는 전시")
        self.assertEqual(result["hours"], "10:00~19:00")
        self.assertEqual(result["detail_url"], row["HMPG_ADDR"])

    def test_canceled_online_and_signup_notices_are_removed_and_conflicting_fees_are_unknown(self):
        row = {"TITLE": "겨울 전시", "PLACE": "시립미술관", "GUNAME": "중구",
               "STRTDATE": "2026-12-01", "END_DATE": "2026-12-10", "IS_FREE": "무료", "USE_FEE": "무료"}
        events = normalize_events([row, {**row, "USE_FEE": "5,000원", "ORG_LINK": "https://sema.seoul.go.kr/"},
                                   {**row, "TITLE": "[공연 취소] 겨울무대"},
                                   {**row, "TITLE": "강연 참가자 모집"},
                                   {**row, "PLACE": "온라인"}], date(2026, 12, 2))
        self.assertEqual(len(events), 1)
        self.assertFalse(events[0]["free"])
        self.assertEqual(events[0]["price"], "공식 안내에서 확인")
        self.assertEqual(events[0]["url"], "https://sema.seoul.go.kr/")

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

    def test_movies_are_optional_and_share_daily_cache(self):
        feed = AsyncMock(return_value=[{"id": 1, "title": "검증용 상영작"}])
        with TemporaryDirectory() as directory, patch.object(main, "CACHE", Path(directory) / "movies.sqlite"), \
                patch.object(main, "DATABASE", ""), patch.object(main, "TOKEN", "test-token"), \
                patch.object(main, "BETA_TOKENS", {}), patch.object(main, "HOSTED", False), \
                patch.object(main, "MOVIES_RETRY_AT", 0), patch.object(main, "fetch_now_playing", feed), \
                patch.dict("os.environ", {"DANDURI_SEOUL_EVENTS_KEY": "", "DANDURI_TMDB_READ_TOKEN": ""}), \
                TestClient(main.APP) as client:
            headers = {"Authorization": "Bearer test-token"}
            self.assertNotIn("movies", client.get("/v1/events", headers=headers).json())
            feed.assert_not_awaited()
            with patch.dict("os.environ", {"DANDURI_TMDB_READ_TOKEN": "test-only"}):
                self.assertNotIn("movies", client.get("/v1/events?seoul_only=true", headers=headers).json())
                feed.assert_not_awaited()
                self.assertEqual(client.get("/v1/events?seoul_only=true").status_code, 401)
                self.assertEqual(client.get("/v1/events", headers=headers).json()["movies"], feed.return_value)
                self.assertEqual(client.get("/v1/events", headers=headers).json()["movies"], feed.return_value)
                feed.assert_awaited_once()
