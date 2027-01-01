"""Synthetic grounded search status contract; no provider or live database."""
from types import SimpleNamespace
from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException

from . import grounded_route as route, tavily_search


class SearchStatusTests(IsolatedAsyncioTestCase):
    async def run_search(self, reservation, outcome, scope_error=None):
        turn = SimpleNamespace(account="couple:synthetic:1", path="synthetic-only",
                               binding="synthetic-binding", check=AsyncMock(side_effect=scope_error))

        async def transport(intent, *, reserve):
            return tavily_search.Result(outcome if await reserve() else "quota")

        with patch.object(route.tavily_route, "reserve", return_value=reservation) as reserve, \
                patch.object(route.tavily_route, "finish") as finish, \
                patch.object(route.tavily_search, "search", side_effect=transport):
            try:
                result = await route.search(turn, None)
            except HTTPException as exc:
                result = exc
            reserve.assert_called_once()
            if reservation == "ok":
                finish.assert_called_once()
            else:
                finish.assert_not_called()
                turn.check.assert_not_awaited()
            return result

    async def test_known_local_limits(self):
        for status, code in (("quota", 429), ("busy", 429), ("credit_unavailable", 503),
                             ("already_used", 429), ("quota_storage", 429)):
            with self.subTest(status=status):
                error = await self.run_search(status, "empty")
                self.assertEqual((error.status_code, error.detail), (code, status))
                self.assertEqual(error.headers, {"X-Danduri-Search-Status": status}
                                 if status in ("quota", "busy", "credit_unavailable") else None)

    async def test_known_provider_limits_only(self):
        for status, code in (("rate_limited", 429), ("credit_unavailable", 503),
                             ("timeout", 503), ("unavailable", 503), ("usage_unverified", 503)):
            with self.subTest(status=status):
                error = await self.run_search("ok", status)
                self.assertEqual((error.status_code, error.detail), (code, status))
                self.assertEqual(error.headers, {"X-Danduri-Search-Status": status}
                                 if status in ("rate_limited", "credit_unavailable") else None)

    async def test_scope_error_unchanged(self):
        error = HTTPException(403, "expired")
        self.assertIs(await self.run_search("ok", "empty", error), error)

    async def test_success_unchanged(self):
        self.assertEqual(await self.run_search("ok", "empty"), ())

    async def test_unattributed_quota_is_not_labeled(self):
        turn = SimpleNamespace()
        with patch.object(route.tavily_search, "search", return_value=tavily_search.Result("quota")):
            with self.assertRaises(HTTPException) as caught:
                await route.search(turn, None)
        self.assertEqual(caught.exception.status_code, 503)
        self.assertIsNone(caught.exception.headers)
