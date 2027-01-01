from concurrent.futures import ThreadPoolExecutor
import hmac
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

from . import couple, main, tavily_route, tavily_search
from .state import transaction
from .test_tavily_search import ENV, SAMPLE

URL = "/v1/tavily-search"
ORIGIN = "https://fixture.invalid"
FIELDS = {"consent": True, "consentVersion": 1, "district": "마포구", "category": "cafe"}


class TavilyRouteTest(TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "quota.db"
        self.enterContext(patch.dict(os.environ, {**ENV, "DANDURI_COUPLE_SPACE": "fixture-space",
                                                 "DANDURI_AI_QUOTA_PATH": str(self.path)}))
        self.enterContext(patch.multiple(main, CACHE=self.path, DATABASE="", HOSTED=False))
        self.state = {"signed": True, "space": {"id": "fixture-space", "seat": 1, "people": [1, 2]}}
        self.enterContext(patch.object(couple, "upstream", new=AsyncMock(
            side_effect=lambda token: httpx.Response(200, json=self.state))))
        self.client = TestClient(main.APP, base_url=ORIGIN)
        self.addCleanup(self.client.close)
        self.client.cookies.set(couple.COOKIE, "a"*48)
        self.calls = []
        self.reply = {"results": [SAMPLE], "usage": {"credits": 1}}

        async def mock(request):
            self.calls.append(request)
            return httpx.Response(200, json=self.reply)
        original = tavily_search.search

        async def search(intent, *, reserve):
            return await original(intent, reserve=reserve, transport=httpx.MockTransport(mock))
        self.enterContext(patch.object(tavily_search, "search", side_effect=search))

    def post(self, payload, **extra):
        return self.client.post(URL, json=payload, headers={"Origin": ORIGIN, **extra})

    def preview(self):
        result = self.post({"mode": "preview", **FIELDS})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertIn("no-store", result.headers["cache-control"])
        self.assertEqual(result.json()["query"], "서울 마포구 카페")
        return {"mode": "search", **FIELDS, "ticket": result.json()["ticket"]}

    def test_preview_explicit_and_once(self):
        turn = self.preview()
        self.assertEqual(self.calls, [])
        response = self.post(turn)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["sources"][0]["url"], SAMPLE["url"])
        self.assertEqual(len(self.calls), 1)
        sent = json.loads(self.calls[0].content)
        self.assertEqual(sent["query"], "서울 마포구 카페")
        for marker in ("fixture-space", "seat", "ticket", "consent", "history"):
            self.assertNotIn(marker, self.calls[0].content.decode())
        replay = self.post(turn)
        self.assertEqual(replay.status_code, 429)
        self.assertEqual(replay.json()["detail"], "already_used")
        self.assertEqual(len(self.calls), 1)

    def test_reviews_preview_binding_scope_and_legacy_token(self):
        legacy = self.preview()
        at, nonce, old_mac = legacy["ticket"].split(".")
        original_values = ["tavily-preview-v1", "couple:fixture-space:1", at, nonce, "마포구", "cafe"]
        expected = hmac.digest(("a"*48).encode(), json.dumps(original_values, ensure_ascii=False,
                               separators=(",", ":")).encode(), "sha256").hex()
        self.assertTrue(hmac.compare_digest(old_mac, expected), "default uses unchanged v1 preview MAC")
        self.assertEqual(self.post({**legacy, "preference":"reviews"}).status_code, 403)
        review = self.post({"mode":"preview", **FIELDS, "preference":"reviews"})
        self.assertEqual(review.status_code, 200, review.text)
        self.assertEqual(review.json()["query"], "서울 마포구 카페 방문자 후기 추천")
        self.assertEqual(self.calls, [])
        turn = {"mode":"search", **FIELDS, "preference":"reviews", "ticket":review.json()["ticket"]}
        for bad in ("none", "reviews extra private input", "", None, True, ["reviews"]):
            response = self.post({**turn,"preference":bad})
            self.assertEqual(response.status_code, 403 if bad == "none" else 422)
        without = {k:v for k,v in turn.items() if k != "preference"}
        self.assertEqual(self.post(without).status_code, 403)
        self.assertEqual(self.post({**turn, "category":"restaurant"}).status_code, 403)
        self.state["space"]["seat"] = 2
        self.assertEqual(self.post(turn).status_code, 403)
        self.state["space"]["seat"] = 1
        self.assertEqual(self.calls, [])
        response = self.post(turn)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["query"], "서울 마포구 카페 방문자 후기 추천")
        self.assertEqual(len(self.calls), 1)
        sent = json.loads(self.calls[0].content)
        self.assertEqual(sent["query"], response.json()["query"])
        self.assertEqual(sent["search_depth"], "basic")
        for marker in ("fixture-space","seat","ticket","consent","history","preference"):
            self.assertNotIn(marker, self.calls[0].content.decode())
        self.assertEqual(self.post(turn).json()["detail"], "already_used")
        # Explicit default and absent default use the same old signed intent.
        self.assertEqual(self.post({**legacy,"preference":"none"}).status_code, 200)
        self.assertEqual(len(self.calls), 2)
        another = self.post({"mode":"preview",**FIELDS,"preference":"reviews"}).json()
        self.assertEqual(self.post({**turn,"ticket":another["ticket"]}).status_code,429)
        self.assertEqual(len(self.calls), 2, "review preference shares the existing global rolling quota")

    def test_default_off_scope_and_privacy(self):
        with patch.dict(os.environ, {"DANDURI_TAVILY_SEARCH": "0"}):
            self.assertEqual(self.post({"mode": "preview", **FIELDS}).status_code, 404)
        self.assertEqual(self.client.post(URL, json={"mode": "preview", **FIELDS}).status_code, 403)
        self.assertEqual(self.post({"mode": "preview", **FIELDS}, Authorization="Bearer synthetic").status_code, 401)
        for change in ({"consent": False}, {"consentVersion": True}, {"district": "내 집"},
                       {"history": []}, {"message": "private"}, {"category": "010-0000-0000"}):
            self.assertEqual(self.post({"mode": "preview", **FIELDS, **change}).status_code, 422)
        turn = self.preview()
        self.assertEqual(self.post({**turn, "district": "은평구"}).status_code, 403)
        self.state["space"]["seat"] = 2
        self.assertEqual(self.post(turn).status_code, 403)
        self.assertEqual(self.calls, [])

    def test_fail_closed_hosted(self):
        with patch.object(main, "HOSTED", True):
            self.assertEqual(self.post({"mode": "preview", **FIELDS}).status_code, 503)
        self.assertEqual(self.calls, [])

    def test_stale_response(self):
        search_original = tavily_search.search.side_effect
        # Use the existing mock transport hook to alter the seat while the
        # actual provider call completes, rather than bypassing reservation.
        async def stale(intent, *, reserve):
            self.state["space"]["seat"] = 1
            result = await search_original(intent, reserve=reserve)
            self.state["space"]["seat"] = 2
            return result
        turn = self.preview()
        with patch.object(tavily_search.search, "side_effect", stale):
            self.assertEqual(self.post(turn).status_code, 403)
        self.assertEqual(len(self.calls), 1)

    def test_scope_changed_during_reservation(self):
        original = tavily_route.reserve
        def reserve_then_switch(*args):
            result = original(*args)
            self.state["space"]["seat"] = 2
            return result
        turn = self.preview()
        with patch.object(tavily_route, "reserve", side_effect=reserve_then_switch):
            result = self.post(turn)
        self.assertEqual(result.status_code, 403, result.text)
        self.assertEqual(self.calls, [])
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM tavily_attempts").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT lease_until FROM tavily_guard WHERE singleton=1").fetchone()[0], 0)
        self.state["space"]["seat"] = 1
        self.assertEqual(self.post(turn).json()["detail"], "already_used")

    def test_nonsecret_capability_flag(self):
        flags = {"DANDURI_WORKERS_CHAT": "1", "DANDURI_WORKERS_AI_FREE_CONFIRMED": "1",
                 "DANDURI_WORKERS_AI_ACCOUNT_ID": "a"*32, "DANDURI_WORKERS_AI_TOKEN": "synthetic"}
        def capability():
            return self.client.post("/v1/workers-chat", json={"capability": True}, headers={"Origin": ORIGIN}).json()
        with patch.dict(os.environ, flags):
            self.assertIs(capability().get("webSearch"), True)
            self.assertEqual(capability().get("webSearchVersion"), 1)
            with patch.dict(os.environ, {"DANDURI_TAVILY_SEARCH": "0"}):
                self.assertNotIn("webSearch", capability())
            with patch.object(main, "HOSTED", True):
                self.assertNotIn("webSearch", capability())
        self.assertEqual(self.calls, [])

    def test_usage_ambiguity_halts(self):
        self.reply = {"results": [SAMPLE], "usage": {"credits": 2}}
        self.assertEqual(self.post(self.preview()).status_code, 503)
        self.reply = {"results": [SAMPLE], "usage": {"credits": 1}}
        second = self.post(self.preview())
        self.assertEqual(second.status_code, 503)
        self.assertEqual(second.json()["detail"], "credit_unavailable")
        self.assertEqual(len(self.calls), 1)


class TavilyQuotaTest(TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "quota.db"
        self.now = 1798761600  # fixed UTC midnight
        self.enterContext(patch.object(tavily_route.time, "time", return_value=self.now))

    def test_atomic_global_one_flight_and_rolling_minute(self):
        with ThreadPoolExecutor(max_workers=6) as pool:
            results = list(pool.map(lambda x: tavily_route.reserve(self.path, "seat", str(x)), range(6)))
        self.assertEqual(results.count("ok"), 1)
        self.assertEqual(results.count("busy"), 5)
        ticket = str(results.index("ok"))
        tavily_route.finish(self.path, ticket, "ok")
        self.assertEqual(tavily_route.reserve(self.path, "seat", ticket), "already_used")
        self.assertEqual(tavily_route.reserve(self.path, "other", "second"), "ok")
        tavily_route.finish(self.path, "second", "ok")
        self.assertEqual(tavily_route.reserve(self.path, "third", "third"), "quota")
        with patch.object(tavily_route.time, "time", return_value=self.now+60):
            self.assertEqual(tavily_route.reserve(self.path, "third", "third"), "ok")
            tavily_route.finish(self.path, "third", "ok")

    def test_daily_seat_and_global(self):
        self.assertEqual(tavily_route.reserve(self.path, "init", "init"), "ok")
        tavily_route.finish(self.path, "init", "ok")
        with transaction(self.path, quota=True) as db:
            db.execute("DELETE FROM tavily_attempts")
            for i in range(10):
                db.execute("INSERT INTO tavily_attempts VALUES(?,?,?)", (self.now+60,"seat",f"seat{i}"))
        with patch.object(tavily_route.time, "time", return_value=self.now+120):
            self.assertEqual(tavily_route.reserve(self.path,"seat","blocked"), "quota")
            self.assertEqual(tavily_route.reserve(self.path,"other","allowed"), "ok")
            tavily_route.finish(self.path,"allowed","ok")
        with transaction(self.path, quota=True) as db:
            for i in range(9):
                db.execute("INSERT INTO tavily_attempts VALUES(?,?,?)", (self.now+60,"other",f"other{i}"))
        with patch.object(tavily_route.time, "time", return_value=self.now+240):
            self.assertEqual(tavily_route.reserve(self.path,"third","global"), "quota")

    def test_month_and_persistent_halt(self):
        self.assertEqual(tavily_route.reserve(self.path, "init", "init"), "ok")
        tavily_route.finish(self.path, "init", "ok")
        with transaction(self.path, quota=True) as db:
            db.execute("DELETE FROM tavily_attempts")
            for i in range(800):
                db.execute("INSERT INTO tavily_attempts VALUES(?,?,?)", (self.now-2*tavily_route.DAY,"seat",f"old{i}"))
        self.assertEqual(tavily_route.reserve(self.path,"other","monthly"), "quota")
        with patch.object(tavily_route.time, "time", return_value=self.now+31*tavily_route.DAY):
            self.assertEqual(tavily_route.reserve(self.path,"other","new"), "ok")
            tavily_route.finish(self.path,"new","credit_unavailable")
            self.assertEqual(tavily_route.reserve(self.path,"other","halt"), "credit_unavailable")
