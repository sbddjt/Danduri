from datetime import date
from unittest import IsolatedAsyncioTestCase
from unittest.mock import patch

import httpx

from . import movies


class MovieFeedTest(IsolatedAsyncioTestCase):
    async def test_uses_korean_release_feed_and_filters_invalid_rows(self):
        row = {"id": 42, "title": "극장 영화", "poster_path": "/valid.jpg",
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
                {**row, "id": 45, "poster_path": "//other.test/example.jpg"}]})

        client = httpx.AsyncClient(transport=httpx.MockTransport(respond))
        with patch.object(movies.httpx, "AsyncClient", return_value=client):
            result = await movies.fetch_now_playing("test-only", date(2026, 12, 3))
        self.assertEqual([movie["id"] for movie in result], [42, 45])
        self.assertEqual(result[0]["image"], "https://image.tmdb.org/t/p/w342/valid.jpg")
        self.assertEqual(result[0]["summary"], "영화 소개")
        self.assertEqual(result[1]["image"], "")
