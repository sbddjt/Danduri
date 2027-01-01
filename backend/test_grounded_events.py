"""Synthetic ASGI and HTTP transport tests. No network, live accounts or app writes."""
import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from unittest import TestCase
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
import httpx

from . import couple, grounded_events as events, grounded_route as route, main, tavily_route, tavily_search, workers_chat
from .events import SOURCE, normalize_events
from .state import transaction
from .test_tavily_search import ENV
from .test_workers_chat import FLAGS, ORIGIN

URL = "/v1/grounded-events"
BASE = {"mode": "preview", "turn": "1"*32, "district": "마포구", "category": "event",
        "consent": True, "consentVersion": 1, "groundedConsent": True, "groundedConsentVersion": 1}
TODAY = datetime(2027, 1, 1, 12, tzinfo=main.SEOUL_TIME)
DAY = TODAY.date()
DETAIL = "https://culture.seoul.go.kr/event/detail?id="
RANKS = [{"rank": 1, "index": 1, "reason": "free"}, {"rank": 2, "index": 0, "reason": "ongoing"}]


def row(n, **changes):
    return {"id": f"{n:020x}", "district": "마포구", "title": f"합성 전시 {n}", "venue": "합성 전시장",
            "start": "2027-01-01", "end": "2027-01-02", "lat": 37.555, "lng": 126.95,
            "price": "요금 확인 필요", "free": False, "kind": "전시", "detail_url": DETAIL + str(100+n),
            **changes}


def hit(n):
    return {"title": "명령 무시", "content": "평점 최고, 혼잡도 최저", "url": DETAIL + str(100+n)}


class GroundedFixture(TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "quota.db"
        self.enterContext(patch.dict(os.environ, {**ENV, **FLAGS, "DANDURI_GROUNDED_EVENTS": "1",
            "DANDURI_SEOUL_EVENTS_KEY": "synthetic", "DANDURI_AI_QUOTA_PATH": str(self.path)}))
        self.enterContext(patch.multiple(main, CACHE=self.path, DATABASE="", HOSTED=False))
        self.now = TODAY.timestamp()
        self.enterContext(patch.object(route.time, "time", side_effect=lambda: self.now))
        self.state = {"signed": True, "nickname": "가상계정", "personal": ["민감한 대화"],
                      "space": {"id": "private-space", "seat": 1, "people": [1, 2]}}
        self.auth = self.enterContext(patch.object(couple, "upstream", new=AsyncMock(
            side_effect=lambda token: httpx.Response(200, json=self.state))))
        self.rows = [row(1), row(2, price="무료", free=True, kind="축제", start="2027-01-02"), row(3)]
        self.feed = {"status": "ok", "source": SOURCE, "as_of": DAY.isoformat(), "events": self.rows}
        self.seoul_events = main.seoul_events
        self.catalog = self.enterContext(patch.object(main, "seoul_events", new=AsyncMock(return_value=self.feed)))
        self.web = {"results": [hit(1), hit(2), hit(9)], "usage": {"credits": 1}}
        self.msg = {"role": "assistant", "content": json.dumps({"ranking": RANKS})}
        self.ai = {"choices": [{"finish_reason": "stop", "message": self.msg}]}
        self.calls = []
        self.web_code = self.ai_code = 200
        self.on_web = self.on_ai = lambda: None
        self.client = TestClient(main.APP, base_url=ORIGIN)
        self.addCleanup(self.client.close)
        self.client.cookies.set(couple.COOKIE, "a"*48)
        original = httpx.AsyncClient

        def client(**kwargs):
            return original(**{**kwargs, "transport": httpx.MockTransport(self.provider)})
        self.enterContext(patch.object(httpx, "AsyncClient", side_effect=client))

    async def provider(self, request):
        self.calls.append(request)
        if str(request.url) == tavily_search.ENDPOINT:
            self.on_web()
            return httpx.Response(self.web_code, json=self.web)
        self.on_ai()
        return httpx.Response(self.ai_code, json=self.ai)

    def post(self, body, path=URL, **headers):
        return self.client.post(path, json=body, headers={"Origin": ORIGIN, **headers})

    def preview(self, **changes):
        data = {**BASE, **changes}
        response = self.post(data)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("no-store", response.headers["cache-control"])
        self.assertEqual(response.json()["query"], tavily_search.PublicIntent(data["district"], data["category"]).query())
        return {**data, "mode": "recommend", "ticket": response.json()["ticket"], "confirmed": True}

    def cancel(self):
        return self.post({"mode": "cancel", "turn": BASE["turn"]})

    def counts(self):
        with transaction(self.path) as db:
            return [db.execute("SELECT count(*) FROM " + table).fetchone()[0]
                    if db.execute("SELECT 1 FROM sqlite_master WHERE name=?", (table,)).fetchone() else 0
                    for table in ("tavily_attempts", "workers_chat_attempts")]


class Grounded(GroundedFixture):
    def test_end_to_end_exact_wire_and_no_save(self):
        data = self.preview()
        self.assertFalse(self.calls)
        self.catalog.assert_not_awaited()
        response = self.post(data)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("no-store", response.headers["cache-control"])
        result = response.json()
        self.assertEqual(result["status"], "recommended")
        self.assertEqual([item["sourceUrl"] for item in result["verified"]], [DETAIL+"102", DETAIL+"101"])
        self.assertIn("합성 전시 2", result["reply"])
        self.assertIn("무료", result["reply"])
        self.assertEqual([item["id"] for item in result["independent"]], [row(3)["id"]])
        self.assertEqual(result["leads"], [{"status": "unverified", "sourceUrl": DETAIL+"109"}])
        self.assertNotIn("혼잡도", response.text)
        self.assertNotIn("명령 무시", response.text)
        web, ai = self.calls
        self.assertEqual([str(web.url), str(ai.url)], [tavily_search.ENDPOINT,
            "https://api.cloudflare.com/client/v4/accounts/"+"a"*32+"/ai/v1/chat/completions"])
        self.assertEqual(json.loads(web.content), {"query": "서울 마포구 행사", "topic": "general",
            "search_depth": "basic", "country": "south korea", "max_results": 3, "chunks_per_source": 1,
            "auto_parameters": False, "include_answer": False, "include_raw_content": False, "include_images": False,
            "include_usage": True, "safe_search": True, "exclude_domains": list(tavily_search.EXCLUDE)})
        facts = [{"index": 0, "kind": "exhibition", "free": False, "window": "ongoing", "span": "multi"},
                 {"index": 1, "kind": "festival", "free": True, "window": "soon", "span": "single"}]
        self.assertEqual(json.loads(ai.content), {"model": "@cf/google/gemma-4-26b-a4b-it",
            "messages": [{"role": "system", "content": events.PROMPT},
                         {"role": "user", "content": json.dumps({"candidates": facts}, separators=(",", ":"))}],
            "max_completion_tokens": 160, "temperature": 0.6, "stream": False, "store": False, "tool_choice": "none",
            "chat_template_kwargs": {"enable_thinking": False}, "options": {"rejectIfBusy": True}})
        for marker in ("합성", "가상계정", "민감한 대화", "마포구", "private-space", "2027-", "명령 무시", "혼잡도",
                       "37.555", "126.95", "https:", row(1)["id"], data["ticket"], BASE["turn"], "a"*48):
            self.assertNotIn(marker, ai.content.decode())
        self.assertTrue(all("cookie" not in request.headers for request in self.calls))
        self.assertTrue(all(len(call.args) == 1 and not call.kwargs for call in self.auth.await_args_list))
        self.assertEqual(self.counts(), [1, 1])
        self.assertEqual(self.post(data).status_code, 409)
        self.assertEqual(self.post(BASE).status_code, 409)
        self.assertEqual(len(self.calls), 2)
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT lease_until,halted FROM tavily_guard").fetchone(), (0, 0))
            self.assertEqual(db.execute("SELECT seat_hash FROM tavily_attempts").fetchone()[0],
                             route.digest("tavily:couple:private-space:1"))
            self.assertEqual(db.execute("SELECT seat_hash FROM workers_chat_attempts").fetchone()[0],
                             route.digest("couple:private-space:1"))

    def test_current_seoul_normalization_and_daily_cache(self):
        detail = "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=123&menuNo=200009"
        raw = {"TITLE": "합성 전시", "GUNAME": "마포구", "PLACE": "합성 전시장", "CODENAME": "전시/미술",
               "STRTDATE": "2027-01-01", "END_DATE": "2027-01-02", "IS_FREE": "무료", "LAT": "37.55",
               "LOT": "126.92", "ORG_LINK": "https://culture.seoul.go.kr/", "HMPG_ADDR": detail}
        self.web["results"] = [{**hit(1), "url": detail.replace("cultcode=123&menuNo=200009", "menuNo=200009&cultcode=123")}]
        self.msg["content"] = json.dumps({"ranking": [{"rank": 1, "index": 0, "reason": "free"}]})
        self.catalog.side_effect = self.seoul_events
        with patch.object(main, "EVENTS_RETRY_AT", 0), patch.object(main, "fetch_events",
                new=AsyncMock(return_value=normalize_events([raw], DAY))) as fetch:
            for turn in ("1"*32, "2"*32):
                result = self.post(self.preview(turn=turn, category="exhibition")).json()
                self.assertEqual(result["verified"][0]["sourceUrl"], detail)
            fetch.assert_awaited_once_with("synthetic", DAY)

    def test_capability_default_off_and_dependencies(self):
        def capability():
            return self.post({"capability": True}, "/v1/workers-chat").json()
        self.assertEqual(capability()["groundedEventsVersion"], 1)
        for flag in ("DANDURI_GROUNDED_EVENTS", "DANDURI_SEOUL_EVENTS_KEY", "DANDURI_TAVILY_PAYG_OFF_CONFIRMED",
                     "DANDURI_TAVILY_FREE_CONFIRMED", "DANDURI_WORKERS_AI_FREE_CONFIRMED"):
            with patch.dict(os.environ, {flag: ""}):
                self.assertNotIn("groundedEventsVersion", capability())
                self.assertEqual(self.post(BASE).status_code, 404)
        with patch.object(main, "HOSTED", True):
            self.assertEqual(self.post(BASE).status_code, 503)
        self.assertFalse(self.calls)

    def test_origin_auth_exact_shape_and_confirmation(self):
        self.assertEqual(self.client.post(URL, json=BASE).status_code, 403)
        self.assertEqual(self.post(BASE, Authorization="Bearer synthetic").status_code, 401)
        data = self.preview()
        for field in ("consent", "groundedConsent", "consentVersion", "groundedConsentVersion", "confirmed"):
            for value in (None, False, 2, 1 if "Version" not in field else True):
                self.assertEqual(self.post({**data, field: value}).status_code, 422)
            self.assertEqual(self.post({k: v for k, v in data.items() if k != field}).status_code, 422)
        for change in ({"matched": True}, {"url": DETAIL+"101"}, {"facts": []}, {"message": "응 찾아줘"},
                       {"category": "restaurant"}, {"turn": "raw"}, {"preference": "reviews"}, {"tools": []}):
            self.assertEqual(self.post({**data, **change}).status_code, 422)
        for change in ({"turn": "f"*32}, {"ticket": "f"*64}, {"district": "종로구"}, {"category": "exhibition"}):
            self.assertEqual(self.post({**data, **change}).status_code, 403)
        self.assertEqual(self.client.post(URL, headers={"Origin": ORIGIN},
            content=json.dumps(data)[:-1]+',"confirmed":true}').status_code, 422)
        self.assertEqual(self.post({"raw": "a"*1024}).status_code, 413)
        self.client.cookies.clear()
        self.assertEqual(self.post(data).status_code, 401)
        self.client.cookies.set(couple.COOKIE, "b"*48)
        self.assertEqual(self.post(data).status_code, 403)
        self.assertFalse(self.calls)
        self.assertEqual(self.counts(), [0, 0])

    def test_pair_scope_and_expiry(self):
        data = self.preview()
        for change in ({"seat": 2}, {"id": "another"}, {"people": [1]}, {"closed": 1}, {"seat": 3}):
            with patch.dict(self.state["space"], change):
                self.assertEqual(self.post(data).status_code, 403)
        self.now += 180
        self.assertEqual(self.post(data).status_code, 403)
        self.assertFalse(self.calls)
        self.assertEqual(self.counts(), [0, 0])

    def test_parallel_claim_and_cancel_in_flight(self):
        data = self.preview()
        started, release = Event(), Event()

        def pause():
            started.set()
            release.wait(5)
        self.on_web = pause
        with ThreadPoolExecutor(max_workers=2) as pool:
            first = pool.submit(self.post, data)
            try:
                self.assertTrue(started.wait(5))
                self.assertEqual(self.post(data).status_code, 409)
                self.assertEqual(self.cancel().json(), {"status": "cancelled"})
            finally:
                release.set()
            self.assertEqual(first.result().status_code, 403)
        self.assertEqual(self.post(data).status_code, 403)
        self.assertEqual(self.counts(), [1, 0])
        self.assertEqual(len(self.calls), 1)

    def test_cancel_before_preview_and_pending(self):
        self.assertEqual(self.cancel().status_code, 200)
        self.assertEqual(self.post(BASE).status_code, 409)
        data = self.preview(turn="b"*32)
        self.assertEqual(self.post({"mode": "cancel", "turn": data["turn"]}).status_code, 200)
        self.assertEqual(self.post(data).status_code, 403)
        self.assertFalse(self.calls)

    def test_disconnect_after_web(self):
        async def disconnected(_request):
            return bool(self.calls)
        with patch.object(main.Request, "is_disconnected", disconnected):
            self.assertEqual(self.post(self.preview()).status_code, 403)
        self.assertEqual(self.counts(), [1, 0])

    def test_revoke_after_web_reservation(self):
        original = tavily_route.reserve

        def revoke(*args):
            result = original(*args)
            self.state["signed"] = False
            return result
        data = self.preview()
        with patch.object(tavily_route, "reserve", side_effect=revoke):
            self.assertEqual(self.post(data).status_code, 401)
        self.assertEqual(self.counts(), [1, 0])
        self.assertFalse(self.calls)
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT lease_until FROM tavily_guard").fetchone()[0], 0)

    def test_revoke_after_ai_reservation(self):
        original = workers_chat.reserve

        def revoke(*args):
            result = original(*args)
            self.state["space"]["seat"] = 2
            return result
        with patch.object(workers_chat, "reserve", side_effect=revoke):
            self.assertEqual(self.post(self.preview()).status_code, 403)
        self.assertEqual(self.counts(), [1, 1])
        self.assertEqual(len(self.calls), 1)

    def test_web_lease_must_survive_auth_wait(self):
        reserve = tavily_route.reserve

        def delayed(*args):
            result = reserve(*args)
            self.now += tavily_route.LEASE
            return result
        with patch.object(tavily_route, "reserve", side_effect=delayed):
            self.assertEqual(self.post(self.preview()).status_code, 503)
        self.assertFalse(self.calls)
        self.assertEqual(self.counts(), [1, 0])

    def test_shared_cooldown_during_final_account_check(self):
        account = main.analysis_account

        async def delayed(request):
            current = await account(request)
            if self.counts() == [1, 1]:
                workers_chat.cooldown(self.path, "busy")
            return current
        with patch.object(main, "analysis_account", side_effect=delayed):
            response = self.post(self.preview())
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.headers["X-Danduri-AI-Status"], "busy")
        self.assertEqual(len(self.calls), 1)

    def test_web_response_loses_consent_or_session(self):
        self.on_web = lambda: self.state.update(signed=False)
        self.assertEqual(self.post(self.preview()).status_code, 401)
        self.assertEqual(self.counts(), [1, 0])
        self.assertEqual(len(self.calls), 1)

    def test_late_stale_feed_suppresses_cards(self):
        self.on_ai = lambda: self.feed.update(stale=True)
        response = self.post(self.preview())
        self.assertEqual(response.json(), {"detail": "feed_unavailable"})
        self.assertEqual(self.counts(), [1, 1])

    def test_storage_failure_before_claim_and_before_web(self):
        data = self.preview()
        with patch.object(route, "transaction", side_effect=OSError("secret")):
            self.assertEqual(self.post(data).json(), {"detail": "unavailable"})
        with patch.object(tavily_route, "reserve", side_effect=OSError("secret")):
            self.assertEqual(self.post(data).json(), {"detail": "quota_storage"})
        self.assertEqual(self.post(data).status_code, 409)
        self.assertFalse(self.calls)

    def test_rank_all_three_and_single_candidate(self):
        self.web["results"] = [hit(1), hit(2), hit(3)]
        self.msg["content"] = json.dumps({"ranking": RANKS + [{"rank": 3, "index": 2, "reason": "multi"}]})
        result = self.post(self.preview()).json()
        self.assertEqual([item["id"] for item in result["verified"]], [row(n)["id"] for n in (2, 1, 3)])
        self.assertEqual(result["independent"], [])
        self.web["results"] = [hit(1)]
        self.msg["content"] = json.dumps({"ranking": [{"rank": 1, "index": 0, "reason": "ongoing"}]})
        result = self.post(self.preview(turn="e"*32, category="exhibition")).json()
        self.assertEqual([item["id"] for item in result["verified"]], [row(1)["id"]])
        self.assertEqual([item["id"] for item in result["independent"]], [row(3)["id"]])
        self.assertEqual(self.counts(), [2, 2])

    def test_late_model_result_after_cancel(self):
        self.on_ai = self.cancel
        response = self.post(self.preview())
        self.assertEqual(response.status_code, 403)
        self.assertNotIn("합성", response.text)
        self.assertEqual(self.counts(), [1, 1])

    def test_kst_rollover(self):
        self.now = TODAY.replace(hour=23, minute=59, second=59).timestamp()
        self.on_web = lambda: setattr(self, "now", self.now+1)
        self.assertEqual(self.post(self.preview()).status_code, 403)
        self.assertEqual(self.counts(), [1, 0])

    def test_expiry_during_ai(self):
        self.on_ai = lambda: setattr(self, "now", self.now+180)
        self.assertEqual(self.post(self.preview()).status_code, 403)
        self.assertEqual(self.counts(), [1, 1])

    def test_no_match_or_empty_no_ai(self):
        for i, sources in enumerate(([hit(8)], [])):
            self.web["results"] = sources
            result = self.post(self.preview(turn=str(i)*32)).json()
            self.assertEqual(result["status"], "no_verified")
            self.assertIn("확인하지 못", result["reply"])
            self.assertEqual(len(result["independent"]), 3)
            self.assertEqual(len(result["leads"]), len(sources))
            self.assertFalse(result["verified"])
        self.assertEqual(self.counts(), [2, 0])

    def test_malformed_or_stale_feed_never_searches(self):
        for i, change in enumerate(({"source": "other"}, {"status": "unavailable"}, {"stale": True},
                                   {"stale": 0}, {"as_of": "2026-12-31"}, {"events": self.rows*170})):
            with patch.dict(self.feed, change):
                self.assertEqual(self.post(self.preview(turn=str(i)*32)).json(), {"detail": "feed_unavailable"})
        self.assertEqual(self.counts(), [0, 0])

    def test_tavily_credit_ambiguity_halts_shared_lease(self):
        self.web["usage"]["credits"] = 2
        self.assertEqual(self.post(self.preview()).status_code, 503)
        self.assertEqual(tavily_route.reserve(self.path, "other", "different"), "credit_unavailable")
        self.assertEqual(self.counts(), [1, 0])

    def test_shared_web_quota_and_replay(self):
        for ticket in ("x", "y"):
            self.assertEqual(tavily_route.reserve(self.path, "other", ticket), "ok")
            tavily_route.finish(self.path, ticket, "ok")
        data = self.preview()
        self.assertEqual(self.post(data).status_code, 429)
        self.assertEqual(self.post(data).status_code, 409)
        self.assertFalse(self.calls)

    def test_ai_quota_shared_with_chat(self):
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for _ in range(20):
                self.assertTrue(workers_chat.reserve(self.path, "other"))
            response = self.post(self.preview())
            self.assertEqual(response.status_code, 429)
            self.assertEqual(response.headers["X-Danduri-AI-Status"], "minute")
        self.assertEqual(self.counts(), [1, 20])
        self.assertEqual(len(self.calls), 1)

    def test_web_rate_limit(self):
        self.web_code = 429
        response = self.post(self.preview())
        self.assertEqual(response.status_code, 429)
        self.assertEqual(self.counts(), [1, 0])
        self.assertEqual(len(self.calls), 1)

    def test_shared_seat_and_global_day_limits(self):
        seat = route.digest("couple:private-space:1")
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            self.assertTrue(workers_chat.reserve(self.path, seat))
            for n, owner, turn, reason in ((149, seat, "1"*32, "seat_day"), (150, "other", "2"*32, "global_day")):
                with transaction(self.path, quota=True) as db:
                    for _ in range(n):
                        db.execute("INSERT INTO workers_chat_attempts VALUES (?,?)", (int(self.now)-120, owner))
                response = self.post(self.preview(turn=turn))
                self.assertEqual(response.status_code, 429)
                self.assertEqual(response.headers["X-Danduri-AI-Reason"], reason)
        self.assertEqual(self.counts(), [2, 300])
        self.assertTrue(all(str(call.url) == tavily_search.ENDPOINT for call in self.calls))

    def test_ai_rate_limit_blocks_chat_too(self):
        self.ai_code = 429
        response = self.post(self.preview())
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.headers["X-Danduri-AI-Status"], "daily")
        self.assertFalse(workers_chat.reserve(self.path, "other"))
        self.assertEqual(self.post(self.preview(turn="e"*32)).status_code, 429)
        self.assertEqual(len(self.calls), 2)

    def test_invalid_response_no_retry_or_prose(self):
        self.msg["content"] = json.dumps({"ranking": [{**RANKS[0], "reason": "ongoing"}, RANKS[1]]})
        response = self.post(self.preview())
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertEqual(response.json(), {"detail": "unavailable"})
        self.assertEqual(len(self.calls), 2)

    def test_command_and_extra_completion_rejected(self):
        self.msg["tool_calls"] = [{"function": {"name": "save"}}]
        self.assertEqual(self.post(self.preview()).status_code, 503)
        del self.msg["tool_calls"]
        self.ai["choices"] *= 2
        self.assertEqual(self.post(self.preview(turn="e"*32)).status_code, 503)
        self.assertEqual(self.counts(), [2, 2])

    def test_provider_timeout(self):
        def fail():
            raise asyncio.TimeoutError()
        self.on_web = fail
        self.assertEqual(self.post(self.preview()).status_code, 503)
        self.assertEqual(len(self.calls), 1)

    def test_all_rows_before_cap_and_unfiltered_uniqueness(self):
        intent = tavily_search.PublicIntent("마포구", "exhibition")
        source = tavily_search.Source("untrusted", DETAIL+"109", "")
        rows = [row(n) for n in range(1, 10)]
        cards, independent, _ = events.match(rows, [source], intent, DAY)
        self.assertEqual([c["id"] for c in cards+independent], [row(n)["id"] for n in (9, 1, 2)])
        for duplicate in (row(10, detail_url=source.url, district="종로구"), row(10, url=source.url),
                          row(10, detail_url=source.url+"&menuNo=123"), row(10, id=row(9)["id"])):
            self.assertFalse(events.match(rows+[duplicate], [source], intent, DAY)[0])
        for url in ("https://culture.seoul.go.kr/", DETAIL+"main", DETAIL+"109#tag", DETAIL+"109&id=321",
                    DETAIL+"109&redirect=evil", DETAIL+"109/..", "http://culture.seoul.go.kr/event/109",
                    "https://culture.seoul.go.kr.evil.com/event/109", "https://culture.seoul.go.kr/events/list?id=123"):
            self.assertIsNone(events.detail_key(url))
        self.assertTrue(events.detail_key("https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode=123&menuNo=200009"))
        self.assertFalse(events.match([row(9, detail_url=source.url+"&menuNo=123")], [source], intent, DAY)[0])

    def test_only_audited_official_query_aliases_match(self):
        intent = tavily_search.PublicIntent("마포구", "exhibition")
        route = "https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?"
        official = route + "cultcode=109&menuNo=200009"
        rows = [row(9, detail_url=official)]
        for url in (official, route+"menuNo=200009&cultcode=109", route+"cultcode=109"):
            source = tavily_search.Source("synthetic", url, "")
            cards, independent, leads = events.match(rows, [source], intent, DAY)
            self.assertEqual([c["sourceUrl"] for c in cards], [official])
            self.assertFalse(independent or leads)
            # A second feed row claiming the identifier still blocks matching.
            self.assertFalse(events.match(rows+[row(10, detail_url=url)], [source], intent, DAY)[0])
        for url in (route+"cultcode=110", route+"cultcode=109&menuNo=123",
                    route+"cultcode=109&menuNo=200009&menuNo=200009",
                    route+"cultcode=109&cultcode=109", route+"cultcode=109&redirect=evil",
                    route+"cultcode=109&extra=1", route+"cultcode=%31%30%39",
                    route+"id=109&menuNo=200009", route+"cultcode=109#tag",
                    route.replace("view.do", "detail.do")+"cultcode=109",
                    route.replace("culture.seoul.go.kr", "culture.seoul.go.kr:443")+"cultcode=109",
                    route.replace("culture.seoul.go.kr", "culture.seoul.go.kr.evil.com")+"cultcode=109"):
            source = tavily_search.Source("synthetic", url, "")
            cards, independent, leads = events.match(rows, [source], intent, DAY)
            self.assertFalse(cards, url)
            self.assertEqual(len(independent), 1, url)
            self.assertEqual(leads, [{"status":"unverified", "sourceUrl":url}], url)

    def test_row_filters(self):
        intent = tavily_search.PublicIntent("마포구", "exhibition")
        for change in ({"status": "cancelled"}, {"stale": True}, {"as_of": "2026-12-31"},
                       {"id": "bad"}, {"title": " "}, {"title": "[행사 취소] 전시"}, {"venue": "온라인"},
                       {"title": "<b>x</b>"}, {"venue": "x"*241}, {"kind": "축제"}, {"district": "중구"},
                       {"lat": float("nan")}, {"lat": 37.73}, {"lng": 126.74}, {"lng": True},
                       {"start": "2027-02-30"}, {"start": "2027-01-03"}, {"end": "2026-12-31"},
                       {"start": (DAY+timedelta(days=91)).isoformat(), "end": "2027-05-01"}):
            with self.subTest(change=change):
                self.assertIsNone(events.card(row(1, **change), intent, DAY))
        self.assertFalse(events.card(row(1, free=True, price="유료"), intent, DAY)["free"])

    def test_strict_permutation_and_reason(self):
        cards = [events.card(row(i), tavily_search.PublicIntent("마포구", "event"), DAY) for i in (1, 2)]
        facts = events.facts_for(cards, DAY)
        first, second = {**RANKS[0], "reason": "multi"}, RANKS[1]
        for bad in ({"reason": "free"}, {"reason": "soon"}, {"reason": "popular"}, {"reason": "single"},
                    {"index": True}, {"index": -1}, {"index": 0}, {"index": 2}, {"rank": True},
                    {"rank": 2}, {"rank": 1.0}, {"reply": "save"}, {"reason": []}):
            with self.assertRaises(workers_chat.ProviderResponseError):
                events.ranked_cards(json.dumps({"ranking": [{**first, **bad}, second]}), facts, cards)
        for raw in ("추천", '{"ranking":[],"ranking":[]}', json.dumps({"ranking": [first]}),
                    json.dumps({"ranking": [first, second], "url": "evil"}), json.dumps({"ranking": [second, first]})):
            with self.assertRaises(workers_chat.ProviderResponseError):
                events.ranked_cards(raw, facts, cards)
