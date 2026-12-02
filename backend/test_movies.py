from datetime import date
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

import httpx

from . import movies


class MovieFeedTest(IsolatedAsyncioTestCase):
    async def test_uses_korean_release_feed_and_filters_invalid_rows(self):
        row = {"id": 42, "title": "극장 영화", "poster_path": "/valid.jpg", "vote_average": 8.25, "vote_count": 93,
               "release_date": "2026-12-02", "overview": "<p>영화 소개</p>", "adult": False}

        def respond(request):
            self.assertEqual(request.url.host, "api.themoviedb.org")
            self.assertEqual(request.url.path, "/3/movie/now_playing")
            self.assertEqual(request.url.params["region"], "KR")
            self.assertEqual(request.url.params["language"], "ko-KR")
            self.assertEqual(request.headers["Authorization"], "Bearer test-only")
            return httpx.Response(200, json={"results": [row, row,
                {**row, "id": 43, "release_date": "2026-12-04"},
                {**row, "id": 44, "adult": True},
                {**row, "id": 45, "poster_path": "//other.test/example.jpg", "vote_count": 0}]})

        client = httpx.AsyncClient(transport=httpx.MockTransport(respond))
        with patch.object(movies.httpx, "AsyncClient", return_value=client):
            result = await movies.fetch_now_playing("test-only", date(2026, 12, 3))
        self.assertEqual([movie["id"] for movie in result], [42, 45])
        self.assertEqual(result[0]["image"], "https://image.tmdb.org/t/p/w342/valid.jpg")
        self.assertEqual(set(result[0]), {"id", "title", "image"})
        self.assertEqual(result[1]["image"], "")

    async def test_box_office_reports_real_audience_for_requested_day(self):
        entry = {"movieCd": "20261807", "movieNm": "극장판 치이카와: 인어 섬의 비밀", "audiCnt": "2800",
                 "audiAcc": "3200000", "rank": "4", "openDt": "2026-09-30"}

        def respond(request):
            self.assertEqual(request.url.host, "www.kobis.or.kr")
            self.assertEqual(request.url.params["targetDt"], "20261202")
            return httpx.Response(200, json={"boxOfficeResult": {"showRange": "20261202~20261202",
                "dailyBoxOfficeList": [entry, {**entry, "movieCd": "20261234", "audiCnt": "0"}]}})

        client = httpx.AsyncClient(transport=httpx.MockTransport(respond))
        with patch.object(movies.httpx, "AsyncClient", return_value=client):
            result = await movies.fetch_box_office("test-only", date(2026, 12, 2))
        self.assertEqual(result["day"], "2026-12-02")
        self.assertEqual([(item["id"], item["audience"]) for item in result["movies"]], [("20261807", 2800)])
        self.assertEqual(result["movies"][0]["total"], 3200000)
        self.assertEqual(result["movies"][0]["release"], "2026-09-30")

    async def test_box_office_uses_kobis_details_and_only_matching_tmdb_poster(self):
        title = "극장판 치이카와: 인어 섬의 비밀"
        movie = {"id": "20261807", "title": title, "release": "2026-09-30"}

        def respond(request):
            if request.url.host == "www.kobis.or.kr":
                self.assertEqual(request.url.params["movieCd"], movie["id"])
                return httpx.Response(200, json={"movieInfoResult": {"movieInfo": {
                    "movieCd": "20261807", "showTm": "92", "genres": [{"genreNm": "애니메이션"}]}}})
            self.assertEqual(request.url.path, "/3/search/movie")
            return httpx.Response(200, json={"results": [
                {"id": 1, "title": title, "adult": False, "release_date": "2025-09-30", "poster_path": "/other.jpg"},
                {"id": 2, "title": title, "adult": False, "release_date": "2026-09-30", "poster_path": "/matched.jpg"}]})

        client = httpx.AsyncClient(transport=httpx.MockTransport(respond))
        with patch.object(movies.httpx, "AsyncClient", return_value=client):
            await movies.enrich_box_office("test-only", "test-token", {"movies": [movie]})
        self.assertEqual(movie["runtime"], "92")
        self.assertEqual(movie["genres"], "애니메이션")
        self.assertTrue(movie["image"].endswith("/matched.jpg"))


    async def test_english_title_and_production_year_unlock_alternate_poster(self):
        movie = {"id": "20261807", "title": "국내판 제목", "release": "2026-12-02"}

        def respond(request):
            if request.url.host == "www.kobis.or.kr":
                return httpx.Response(200, json={"movieInfoResult": {"movieInfo": {
                    "movieCd": movie["id"], "movieNmEn": "The Film", "prdtYear": "2024"}}})
            self.assertEqual(request.headers["Authorization"], "Bearer test-token")
            if request.url.path == "/3/movie/42/images":
                self.assertEqual(request.url.params["include_image_language"], "ko,en,null")
                return httpx.Response(200, json={"posters": [
                    {"iso_639_1": "en", "file_path": "/english.jpg"},
                    {"iso_639_1": "ko", "file_path": "/korean.jpg"}]})
            query = request.url.params["query"]
            rows = [] if query == movie["title"] else [
                {"id": 42, "original_title": "The Film", "adult": False, "release_date": "2024-04-01"},
                {"id": 43, "original_title": "The Film 2", "adult": False, "release_date": "2026-12-02"}]
            return httpx.Response(200, json={"results": rows})

        client = httpx.AsyncClient(transport=httpx.MockTransport(respond))
        with patch.object(movies.httpx, "AsyncClient", return_value=client):
            await movies.enrich_box_office("test-only", "test-token", {"movies": [movie]})
        self.assertTrue(movie["image"].endswith("/korean.jpg"))

    def test_title_year_collision_is_left_unmatched(self):
        candidates = [{"id": item, "title": "동명 영화", "adult": False, "release_date": "2026-05-01"}
                      for item in (1, 2)]
        self.assertIsNone(movies.match_tmdb(candidates, "동명 영화", "", "2026-09-30", "2026"))
