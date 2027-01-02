"""Synthetic ASGI-only venue authorization tests; no live account or provider."""
import asyncio
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from . import couple, venue_search

ORIGIN = "https://fixture.invalid"
TOKEN = "a" * 48
COOKIE = f"{couple.COOKIE}={TOKEN}"
BODY = {"action": "venueSearch", "query": "카페"}


class VenueAuthTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(couple.router)
        app.state.post_catalog = object()
        app.state.venue_search = object()
        self.app = app
        self.client = TestClient(app, base_url=ORIGIN)
        self.addCleanup(self.client.close)
        self.auth = self.enterContext(patch.object(couple, "upstream", new=AsyncMock(
            return_value=httpx.Response(200, json={"signed": True}))))
        self.lookup = self.enterContext(patch.object(venue_search, "search", new=AsyncMock(
            return_value={"candidates": [], "kakao": [], "kakao_status": "ok",
                          "kakaoNextPage": None, "nextPage": None})))
        self.reserve = self.enterContext(patch.object(venue_search.KakaoSearch, "reserve"))

    def post(self, *, cookie=COOKIE, origin=ORIGIN, payload=BODY, **headers):
        if cookie is not None:
            headers["Cookie"] = cookie
        if origin is not None:
            headers["Origin"] = origin
        return self.client.post("/v1/couple", json=payload, headers=headers)

    def denied(self, expected, **kwargs):
        response = self.post(**kwargs)
        self.assertEqual(response.status_code, expected)
        self.lookup.assert_not_awaited()
        self.reserve.assert_not_called()
        return response

    def test_no_cookie_correct_origin(self):
        self.denied(401, cookie=None)
        self.auth.assert_not_awaited()

    def test_empty_cookie(self):
        self.denied(401, cookie=f"{couple.COOKIE}=")
        self.auth.assert_not_awaited()

    def test_short_cookie(self):
        self.denied(401, cookie=f"{couple.COOKIE}=abc")
        self.auth.assert_not_awaited()

    def test_nonhex_cookie(self):
        self.denied(401, cookie=f"{couple.COOKIE}={'g'*48}")
        self.auth.assert_not_awaited()

    def test_uppercase_cookie(self):
        self.denied(401, cookie=f"{couple.COOKIE}={'A'*48}")
        self.auth.assert_not_awaited()

    def test_wrong_cookie_name(self):
        self.denied(401, cookie=f"{couple.UPSTREAM_COOKIE}={TOKEN}")
        self.auth.assert_not_awaited()

    def test_bearer_only_does_not_authorize(self):
        self.denied(401, cookie=None, Authorization="Bearer synthetic")
        self.auth.assert_not_awaited()

    def test_wrong_origin_before_auth(self):
        self.denied(403, origin="https://elsewhere.invalid")
        self.auth.assert_not_awaited()

    def test_missing_origin_before_auth(self):
        self.denied(403, origin=None)
        self.auth.assert_not_awaited()

    def test_expired_or_signed_out(self):
        self.auth.return_value = httpx.Response(200, json={"signed": False})
        self.denied(401)
        self.auth.assert_awaited_once_with(TOKEN, summary=True)

    def test_missing_signed_field(self):
        self.auth.return_value = httpx.Response(200, json={})
        self.denied(401)

    def test_malformed_signed_values(self):
        for value in (1, "true", ["yes"], {}, None):
            with self.subTest(value=value):
                self.auth.return_value = httpx.Response(200, json={"signed": value})
                self.denied(401)

    def test_malformed_json(self):
        self.auth.return_value = httpx.Response(200, content=b"<html>")
        self.denied(503)

    def test_non_dict_summary(self):
        self.auth.return_value = httpx.Response(200, json=[True])
        self.denied(401)

    def test_upstream_5xx(self):
        self.auth.return_value = httpx.Response(503, json={"signed": True})
        self.denied(503)

    def test_upstream_non_200_with_signed_true(self):
        for status in (201, 302, 401, 403):
            with self.subTest(status=status):
                self.auth.return_value = httpx.Response(status, json={"signed": True})
                self.denied(401)

    def test_upstream_timeout_mapped_by_existing_adapter(self):
        self.auth.side_effect = HTTPException(503, "couple_unavailable")
        self.denied(503)

    def test_venue_specific_timeout_cancels_slow_auth_before_lookup(self):
        settled = []
        async def slow(*args, **kwargs):
            try:
                await asyncio.sleep(10)
            finally:
                settled.append(True)
        self.auth.side_effect = slow
        with patch.object(couple, "VENUE_AUTH_TIMEOUT", 0.01):
            self.denied(503)
        self.assertEqual(settled, [True])
        self.auth.assert_awaited_once_with(TOKEN, summary=True)

    def test_late_signed_auth_after_swallowed_timeout_still_refused(self):
        async def slow(*args, **kwargs):
            try:
                await asyncio.sleep(10)
            except asyncio.CancelledError:
                return httpx.Response(200, json={"signed": True})
        self.auth.side_effect = slow
        with patch.object(couple, "VENUE_AUTH_TIMEOUT", 0.01):
            self.denied(503)
        self.auth.assert_awaited_once_with(TOKEN, summary=True)

    def test_signed_single_user_keeps_existing_search_result(self):
        self.auth.return_value = httpx.Response(200, json={"signed": True, "connected": False})
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), self.lookup.return_value)
        self.assertEqual(response.headers["cache-control"], "private, no-store")
        self.auth.assert_awaited_once_with(TOKEN, summary=True)
        self.lookup.assert_awaited_once_with(self.app.state.post_catalog, self.app.state.venue_search, BODY)

    def test_signed_paired_user_keeps_existing_search_result(self):
        self.auth.return_value = httpx.Response(200, json={"signed": True, "connected": True})
        response = self.post()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), self.lookup.return_value)
        self.auth.assert_awaited_once_with(TOKEN, summary=True)
        self.lookup.assert_awaited_once()

    def test_signed_validation_error_unchanged(self):
        self.lookup.side_effect = ValueError("invalid_query")
        response = self.post()
        self.assertEqual((response.status_code, response.json()), (422, {"detail": "invalid_query"}))
        self.auth.assert_awaited_once_with(TOKEN, summary=True)
        self.lookup.assert_awaited_once()

    def test_auth_must_settle_before_lookup(self):
        order = []
        async def auth(*args, **kwargs):
            order.append("auth")
            return httpx.Response(200, json={"signed": True})
        async def lookup(*args):
            order.append("lookup")
            return self.lookup.return_value
        self.auth.side_effect = auth
        self.lookup.side_effect = lookup
        self.assertEqual(self.post().status_code, 200)
        self.assertEqual(order, ["auth", "lookup"])


class VenueAuthRealSearchBoundaryTests(unittest.TestCase):
    def test_real_search_entrypoint_not_reached_without_session(self):
        app = FastAPI()
        app.include_router(couple.router)
        app.state.post_catalog = object()
        app.state.venue_search = venue_search.KakaoSearch("unused-synthetic-path")
        with TestClient(app, base_url=ORIGIN) as client, \
                patch.object(venue_search, "local_search") as local, \
                patch.object(venue_search.KakaoSearch, "search", new=AsyncMock()) as remote, \
                patch.object(venue_search.KakaoSearch, "reserve") as quota:
            response = client.post("/v1/couple", json=BODY, headers={"Origin": ORIGIN})
        self.assertEqual(response.status_code, 401)
        local.assert_not_called()
        remote.assert_not_awaited()
        quota.assert_not_called()

    def test_signed_real_search_response_shape_and_single_dispatch(self):
        from types import SimpleNamespace
        app = FastAPI()
        app.include_router(couple.router)
        app.state.post_catalog = SimpleNamespace(public=None)
        app.state.venue_search = venue_search.KakaoSearch("unused-synthetic-path")
        local_rows = [{"id": "osm-fixture"}]
        remote_rows = [{"id": "kakao-fixture", "transient": True}]
        with TestClient(app, base_url=ORIGIN) as client, \
                patch.object(couple, "upstream", new=AsyncMock(return_value=httpx.Response(
                    200, json={"signed": True, "connected": False}))) as auth, \
                patch.object(venue_search, "local_search", return_value=local_rows) as local, \
                patch.object(app.state.venue_search, "search", new=AsyncMock(
                    return_value=(remote_rows, "ok", False))) as remote:
            response = client.post("/v1/couple", json=BODY, headers={"Origin": ORIGIN, "Cookie": COOKIE})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"candidates": local_rows, "kakao": remote_rows,
            "kakao_status": "ok", "kakaoNextPage": None, "nextPage": None,
            "source_date": None, "coverage": "seoul", "radius_m": None})
        auth.assert_awaited_once_with(TOKEN, summary=True)
        local.assert_called_once()
        remote.assert_awaited_once()
