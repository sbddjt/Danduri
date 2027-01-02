import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

from . import main, couple, workers_chat
from .public_places import PlaceCatalog

URL = "/v1/workers-chat"
ORIGIN = "https://fixture.invalid"
FLAGS = {"DANDURI_WORKERS_CHAT":"1", "DANDURI_WORKERS_AI_FREE_CONFIRMED":"1",
         "DANDURI_WORKERS_AI_ACCOUNT_ID":"a"*32, "DANDURI_WORKERS_AI_TOKEN":"synthetic",
         "DANDURI_COUPLE_SPACE":"private-space"}


class WorkersChatTest(TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, FLAGS))
        self.path = Path(self.enterContext(TemporaryDirectory())) / "quota.db"
        self.enterContext(patch.multiple(main, CACHE=self.path, DATABASE=""))
        self.state = {"signed":True, "space":{"id":"private-space","seat":1,"people":[1,2]}}
        self.enterContext(patch.object(couple, "upstream", new=AsyncMock(
            side_effect=lambda token: httpx.Response(200, json=self.state))))
        self.client = TestClient(main.APP, base_url=ORIGIN)
        self.addCleanup(self.client.close)
        self.client.cookies.set(couple.COOKIE, "a"*48)
        self.provider = self.enterContext(patch.object(workers_chat, "complete",
                                    new=AsyncMock(return_value="따뜻한 실내 데이트는 어때요?")))
    def post(self, data):
        return self.client.post(URL, json=data, headers={"Origin": ORIGIN})
    def ticket(self):
        response = self.post({"capability":True})
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store",response.headers["cache-control"])
        return response.json()["ticket"]
    def turn(self, **extra):
        return {"ticket":self.ticket(),"consent":True,"message":"실내에서 할 만한 데이트 아이디어?",**extra}
    def test_auth_default_off(self):
        self.assertEqual(self.client.post(URL,json={}).status_code,403)
        for invalid_origin in ("null", "https://other.invalid"):
            rejected = self.client.post(URL, json={"capability": True}, headers={"Origin": invalid_origin})
            self.assertEqual(rejected.status_code, 403)
            self.assertEqual(rejected.json()["detail"], "invalid_origin")
        for flag in FLAGS.keys()-{"DANDURI_COUPLE_SPACE"}:
            with patch.dict(os.environ,{flag:""}):
                self.assertEqual(self.post({"capability":True}).status_code,404)
        payload=self.turn()
        self.state["space"]["seat"]=2
        self.assertEqual(self.post(payload).status_code,403)
        self.state["space"]["seat"]=1
        self.assertEqual(self.post({**payload,"consent":False}).status_code,422)
        self.assertEqual(self.client.post(URL,json=payload,headers={"Origin":ORIGIN,"Authorization":"Bearer fixture"}).status_code,401)
        self.provider.assert_not_awaited()
    def test_hosted_quota_requires_postgresql_before_capability_or_reserve(self):
        payload = self.turn()
        for database in ("", str(self.path), "sqlite:///fixture"):
            with self.subTest(database=database), patch.multiple(main, HOSTED=True, DATABASE=database), \
                    patch.object(main, "analysis_account", new=AsyncMock()) as auth, \
                    patch.object(workers_chat, "reserve") as reserve:
                self.assertEqual(self.post({"capability": True}).status_code, 503)
                self.assertEqual(self.post(payload).status_code, 503)
                auth.assert_not_awaited()
                reserve.assert_not_called()
        self.provider.assert_not_awaited()
        with patch.multiple(main, HOSTED=True, DATABASE="postgresql://fixture.invalid/synthetic"), \
                patch.object(workers_chat, "reserve", return_value=True) as reserve, \
                patch.object(workers_chat, "recheck_cooldown", return_value=workers_chat.Reservation(True)):
            self.assertEqual(self.post(payload).status_code, 200)
            reserve.assert_called_once()
            self.assertEqual(reserve.call_args.args[0], main.DATABASE)
        self.provider.assert_awaited_once()

    def test_reserved_turn_rechecks_scope_and_retains_attempt(self):
        real_reserve = workers_chat.reserve
        for change in ("seat", "logout", "space", "expiry"):
            with self.subTest(change=change), patch.object(main, "CACHE", Path(self.enterContext(TemporaryDirectory()))/"quota.db"):
                self.state = {"signed": True, "space": {"id": "private-space", "seat": 1, "people": [1, 2]}}
                now = [2000000000]
                def reserve_then_change(path, seat):
                    result = real_reserve(path, seat)
                    if change == "seat":
                        self.state["space"]["seat"] = 2
                    elif change == "logout":
                        self.state["signed"] = False
                    elif change == "space":
                        self.state["space"]["id"] = "different-space"
                    else:
                        now[0] += 300
                    return result
                with patch("backend.workers_chat.time.time", side_effect=lambda: now[0]):
                    payload = self.turn()
                    with patch.object(workers_chat, "reserve", side_effect=reserve_then_change) as reserve:
                        response = self.post(payload)
                    self.assertIn(response.status_code, (401, 403))
                    reserve.assert_called_once()
                self.provider.assert_not_awaited()
                from .state import transaction
                with transaction(main.CACHE) as db:
                    self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_attempts").fetchone()[0], 1)

    def test_reserved_turn_blocks_new_cooldown_before_provider(self):
        real_reserve = workers_chat.reserve
        payload = self.turn()
        def reserve_then_cooldown(path, seat):
            result = real_reserve(path, seat)
            workers_chat.cooldown(path, "daily")
            return result
        with patch.object(workers_chat, "reserve", side_effect=reserve_then_cooldown) as reserve:
            response = self.post(payload)
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.headers["x-danduri-ai-status"], "daily")
        reserve.assert_called_once()
        self.provider.assert_not_awaited()
        from .state import transaction
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_attempts").fetchone()[0], 1)

    def test_ordinary_deadline_cancels_slow_preflight_before_provider(self):
        import asyncio
        payload = self.turn()
        async def stalled_auth(_request):
            await asyncio.sleep(5)
        with patch.object(workers_chat, "ORDINARY_CHAT_DEADLINE", .5), patch.object(main, "analysis_account", new=AsyncMock(side_effect=stalled_auth)), patch.object(workers_chat, "reserve") as reserve:
            response = self.post(payload)
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "unavailable"})
        reserve.assert_not_called()
        self.provider.assert_not_awaited()

    def test_ordinary_deadline_keeps_charged_reservation_no_late_provider(self):
        import time
        from .state import transaction
        payload = self.turn()
        real_reserve = workers_chat.reserve
        # Charge first, then stall only the thread returning the reservation.
        def slow_reserve(path, seat):
            result = real_reserve(path, seat)
            time.sleep(.75)
            return result
        with patch.object(workers_chat, "ORDINARY_CHAT_DEADLINE", .5), patch.object(workers_chat, "reserve", side_effect=slow_reserve) as reserve:
            response = self.post(payload)
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "unavailable"})
        reserve.assert_called_once()
        self.provider.assert_not_awaited()
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_attempts").fetchone()[0], 1)

    def test_ordinary_deadline_cancels_inflight_provider_once(self):
        import asyncio
        from .state import transaction
        payload = self.turn()
        cancelled = []
        async def slow_provider(*_args, **_kwargs):
            try:
                await asyncio.sleep(5)
            finally:
                cancelled.append(True)
        self.provider.side_effect = slow_provider
        with patch.object(workers_chat, "ORDINARY_CHAT_DEADLINE", .5):
            response = self.post(payload)
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "unavailable"})
        self.assertEqual(cancelled, [True])
        self.provider.assert_awaited_once()
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_attempts").fetchone()[0], 1)

    def test_ordinary_deadline_cancels_post_provider_auth_without_reply_proof(self):
        import asyncio
        from .state import transaction
        payload = self.turn()
        expected = "couple:private-space:1"
        async def stalled():
            await asyncio.sleep(5)
        auth = AsyncMock(side_effect=[expected, expected, None])
        async def auth_call(request):
            reply = await auth(request)
            if reply is None:
                await stalled()
            return reply
        with patch.object(workers_chat, "ORDINARY_CHAT_DEADLINE", .5), patch.object(main, "analysis_account", side_effect=auth_call):
            response = self.post(payload)
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "unavailable"})
        self.provider.assert_awaited_once()
        self.assertEqual(auth.await_count, 3)
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_attempts").fetchone()[0], 1)

    def test_provider_429_at_deadline_blocks_ordinary_and_grounded_during_commit(self):
        import asyncio
        import threading
        from types import SimpleNamespace
        from fastapi import HTTPException
        from . import grounded_route
        from .state import transaction
        # Exact synthetic gate: known provider rejection, deadline already
        # expired, durable writer intentionally not yet committed.
        ready, release = threading.Event(), threading.Event()
        real_cooldown = workers_chat.cooldown
        other_path = Path(self.enterContext(TemporaryDirectory())) / "other.db"
        self.assertTrue(workers_chat.reserve(self.path, "initial"))
        grounded_route.transition(self.path, "key", "binding", "offer")
        error = httpx.HTTPStatusError("private", request=httpx.Request("POST", ORIGIN),
                                       response=httpx.Response(429, json={"success":False,"errors":[{"code":3036}]}))

        def delayed_cooldown(path, category):
            ready.set()
            if not release.wait(5):
                raise RuntimeError("test blocked")
            return real_cooldown(path, category)

        async def exercise():
            with patch.object(workers_chat, "cooldown", side_effect=delayed_cooldown) as persist:
                try:
                    response = await workers_chat.provider_error(self.path, error, asyncio.get_running_loop().time())
                    self.assertEqual(response.status_code, 429)
                    self.assertEqual(response.headers["X-Danduri-AI-Reason"], "provider_day")
                    self.assertTrue(await asyncio.to_thread(ready.wait, 2))
                    self.assertFalse(workers_chat.reserve(self.path, "next"))
                    self.assertFalse(workers_chat.recheck_cooldown(self.path))
                    self.assertTrue(workers_chat.reserve(other_path, "unrelated"))
                    with self.assertRaises(HTTPException) as guarded:
                        grounded_route.transition(self.path, "key", "binding", "offer_ai")
                    self.assertEqual(guarded.exception.status_code, 429)
                    candidate = SimpleNamespace(path=self.path, account="test", check=AsyncMock())
                    with self.assertRaises(HTTPException) as denied:
                        await grounded_route.infer(candidate)
                    self.assertEqual(denied.exception.status_code, 429)
                    self.provider.assert_not_awaited()
                    with transaction(self.path) as db:
                        self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_cooldown").fetchone()[0], 0)
                finally:
                    release.set()
                    tasks = list(workers_chat._COOLDOWN_TASKS)
                    if tasks:
                        await asyncio.gather(*tasks)
                persist.assert_called_once()
                self.assertFalse(workers_chat.reserve(self.path, "after_commit"))

        asyncio.run(exercise())
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_cooldown").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT count(*) FROM workers_chat_attempts").fetchone()[0], 1)
        # Simulate process-local guard loss AFTER durable commit: the
        # authoritative database still prevents next-provider admission.
        with workers_chat._PENDING_LOCK:
            workers_chat._PENDING_LIMITS.pop(workers_chat._pending_key(self.path, "daily"), None)
        self.assertFalse(workers_chat.reserve(self.path, "restart"))

    def test_cooldown_storage_failure_does_not_open_current_worker(self):
        import asyncio
        error = httpx.HTTPStatusError("private", request=httpx.Request("POST", ORIGIN),
                                       response=httpx.Response(429, json={"success":False,"errors":[{"code":3036}]}))
        with patch.object(workers_chat, "cooldown", side_effect=RuntimeError("private")), self.assertLogs(workers_chat.log, level="WARNING") as captured:
            response = asyncio.run(workers_chat.provider_error(self.path, error))
        self.assertEqual(response.status_code, 429)
        self.assertEqual([r.getMessage() for r in captured.records], ["workers_chat failure=cooldown_storage"])
        self.assertFalse(workers_chat.reserve(self.path, "next"))
        self.provider.assert_not_awaited()

    def test_no_hidden_state_or_private_input(self):
        payload=self.turn()
        for bad in ({"history":[]},{"draft":"private"},{"message":"010-1234-1234"},{"message":"내 이름은 김민수"},{"message":"우리 집은 서울"},{"message":"상대 이름은 박지영"},
                    {"message":"비밀번호를 알려줄게"},{"message":"example@abc.com"},
                    {"message":"https://example.com"},{"message":"osm-n1"},{"message":"semas-A"},{"message":"<script>"},{"message":"hello\nsecret"},
                    {"message":"a"*161},{"message":"지난 일정 사진에 있는 개인정보"}):
            self.assertEqual(self.post({**payload,**bad}).status_code,422)
        self.provider.assert_not_awaited()
        reply=self.post(payload)
        self.assertEqual(reply.status_code,200)
        sent=self.provider.await_args.args[1]
        self.assertEqual(sent,[{"role":"system","content":workers_chat.SYSTEM},
                               {"role":"user","content":payload["message"]}])
        for forbidden in ("private-space","ticket","seat","photo"):
            self.assertNotIn(forbidden,json.dumps(sent,ensure_ascii=False))
    def test_danduri_role_and_neutral_topics(self):
        self.assertIn("이름은 단둘이", workers_chat.SYSTEM)
        self.assertIn("사용자 확인 후 함께 저장", workers_chat.SYSTEM)
        self.assertIn("직접 개인 기록을 보거나 앱을 변경할 수는 없다", workers_chat.SYSTEM)
        for text in ("너 이름이 뭐야", "연인이란 뭐야", "연인과 대화 주제 추천해줘",
                     "데이트 예산은 어떻게 정해?", "데이트 시간은 어떻게 보내면 좋을까?",
                     "기분 전환할 만한 대화 주제 추천해줘", "연인에게 어떤 질문을 하면 좋아?",
                     "오늘 뭐해", "그렇구나 오늘 날씨는어때", "내일 시간 있어?",
                     "리뷰 많은 곳으로 해줘 조용한 곳이면 좋겠어"):
            self.assertTrue(workers_chat.public_chat_input(text), text)
        payload=self.turn()
        for text in ("내 일정 알려줘", "우리 예산은 5만원이야", "여자친구 이름은 테스트야", "데이트 시간은 오후 3시야", "내일 시간은 오후 3시야", "내 일정 내일 시간 있어?"):
            self.assertEqual(self.post({**payload,"message":text}).status_code,422)
        self.provider.assert_not_awaited()
        self.provider.return_value="나는 단둘이 앱의 AI 비서 단둘이야."
        answer=self.post({**payload,"message":"너 이름이 뭐야"})
        self.assertEqual(answer.status_code,200)
        self.assertEqual(answer.json()["reply"], self.provider.return_value)
        self.assertIn("이름은 단둘이",self.provider.await_args.args[1][0]["content"])

    def test_signed_single_prior(self):
        p=self.turn()
        result=self.post(p).json()
        prior={"user":p["message"],**result}
        follow=self.turn(message="다른 느낌으로 부탁해",prior=prior)
        forged={**prior,"reply":"임의로 바꾼 내용"}
        self.assertEqual(self.post({**follow,"prior":forged}).status_code,422)
        self.assertEqual(self.post(follow).status_code,200)
        sent=self.provider.await_args.args[1]
        self.assertEqual([m["role"] for m in sent],["system","user","assistant","user"])
        self.assertEqual(sent[1]["content"],p["message"])
        self.assertEqual(sent[2]["content"],result["reply"])
        self.assertEqual(self.post(self.turn()).status_code,429)
        self.assertEqual(self.provider.await_count,2)
    def test_signed_ordered_history_v2(self):
        nonce = "b"*32
        original = [{"user":"첫 질문","reply":"첫 답변"}]
        with patch.object(workers_chat, "reserve", return_value=True) as reserve:
            self.provider.return_value = original[0]["reply"]
            result = self.post(self.turn(message=original[0]["user"], historyVersion=2, conversation=nonce))
            self.assertEqual(result.status_code, 200)
            proof=result.json()["historyProof"]
            follow = self.turn(message="두 번째 질문", historyVersion=2, conversation=nonce,
                               history={"turns":original,"proof":proof})
            for forged in ({**follow,"conversation":"c"*32},
                           {**follow,"history":{"turns":[{"user":"다른 질문","reply":"첫 답변"}],"proof":proof}},
                           {**follow,"history":{"turns":original*3,"proof":proof}},
                           {**follow,"consent":False}, {**follow,"historyVersion":1},
                           {**follow,"prior":{"user":"옛 질문","reply":"옛 답변","proof":proof}}):
                self.assertEqual(self.post(forged).status_code,422)
            self.assertEqual(reserve.call_count,1)
            self.state["space"]["seat"]=2
            self.assertEqual(self.post({**follow,"ticket":self.ticket()}).status_code,422)
            self.state["space"]["seat"]=1
            self.client.cookies.set(couple.COOKIE,"b"*48)
            self.assertEqual(self.post({**follow,"ticket":self.ticket()}).status_code,422)
            self.client.cookies.set(couple.COOKIE,"a"*48)
            self.provider.return_value="두 번째 답변"
            second=self.post(follow)
            self.assertEqual(second.status_code,200)
            next_pairs=original+[{"user":"두 번째 질문","reply":"두 번째 답변"}]
            third=self.turn(message="세 번째 질문",historyVersion=2,conversation=nonce,
                            history={"turns":next_pairs,"proof":second.json()["historyProof"]})
            rejected={**third,"history":{"turns":list(reversed(next_pairs)),"proof":second.json()["historyProof"]}}
            self.assertEqual(self.post(rejected).status_code,422)
            self.provider.return_value="세 번째 답변"
            valid=self.post(third)
            self.assertEqual(valid.status_code,200)
            sent=self.provider.await_args.args[1]
            self.assertEqual([m["content"] for m in sent[1:]],
                             ["첫 질문","첫 답변","두 번째 질문","두 번째 답변","세 번째 질문"])
            self.assertEqual(reserve.call_count,3)
            newest=next_pairs[1:]+[{"user":"세 번째 질문","reply":"세 번째 답변"}]
            fourth=self.turn(message="네 번째 질문",historyVersion=2,conversation=nonce,
                             history={"turns":newest,"proof":valid.json()["historyProof"]})
            self.assertEqual(self.post(fourth).status_code,200)
            self.assertEqual([m["content"] for m in self.provider.await_args.args[1][1:]],
                             ["두 번째 질문","두 번째 답변","세 번째 질문","세 번째 답변","네 번째 질문"])
            with patch.object(workers_chat.time,"time",return_value=int(proof.split(".")[0])+601):
                self.assertEqual(self.post({**follow,"ticket":self.ticket()}).status_code,422)
            self.assertEqual(reserve.call_count,4)
        # Stateless replay remains quota-limited rather than adding durable history.
        self.assertEqual(self.post(follow).status_code,200)
        self.assertEqual(self.post(follow).status_code,200)
        self.assertEqual(self.post(follow).status_code,429)

    def test_history_byte_limit(self):
        payload=self.turn(historyVersion=2,conversation="a"*32)
        too_large={**payload,"message":"가"*3000}
        self.assertEqual(self.post(too_large).status_code,413)
        self.provider.assert_not_awaited()

    def course_fixture(self):
        # Use the actual production catalog API, not a subscriptable dict.
        index = self.path.parent / "test-osm-index.json"
        index.write_text(json.dumps([
            [key, "PUBLIC_FIXTURE_" + key, "mapo", group, lat, 126.92,
             "", "", "", "", []]
            for key, group, lat in (("osm-n1", "food", 37.55), ("osm-n2", "cafe", 37.551),
                                    ("osm-n3", "culture", 37.56))
        ]), encoding="utf-8")
        catalog = PlaceCatalog(index)
        self.assertFalse(hasattr(catalog, "__getitem__"))
        self.assertEqual(catalog.get("osm-n1")["source"], "OpenStreetMap")
        payload={"ticket":self.ticket(),"kind":"choose_course","intent":"none",
                 "consent":True,"consentVersion":3,
                 "courses":[["osm-n1","osm-n2"],["osm-n1","osm-n3"]]}
        return catalog, payload

    def test_explicit_course_choice_shares_chat_quota(self):
        catalog, payload = self.course_fixture()
        with patch.object(main,"CATALOG",catalog):
            for change in ({"consent":False},{"consentVersion":2},{"message":"private"},
                           {"history":[]},{"courses":[["osm-n1","osm-n2"],["osm-n1","osm-n99"]]}):
                self.assertEqual(self.post({**payload,**change}).status_code,422)
            self.provider.assert_not_awaited()
            self.provider.return_value='{"index":1,"reason":"varied_stops"}'
            result=self.post(payload)
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json(),{"index":1,"reason":"varied_stops"})
            messages=self.provider.await_args.args[1]
            self.assertEqual(len(messages),2)
            model_context=json.loads(messages[1]["content"])
            self.assertEqual(model_context["options"][0]["groups"],["food","cafe"])
            self.assertEqual(model_context["options"][1]["leg_buckets"],[2])
            for forbidden in ("PUBLIC_FIXTURE","osm-n","126.92","37.55","private-space","ticket","history","consent"):
                self.assertNotIn(forbidden,messages[1]["content"])
            self.provider.return_value='{"index":1,"reason":"short_route"}'
            self.assertEqual(self.post(payload).status_code,503)
            self.assertEqual(self.post(self.turn()).status_code,429)
            self.assertEqual(self.provider.await_count,2)

    def test_worker_course_narrative_optional_and_legacy(self):
        index = self.path.parent / "narrative-index.json"
        index.write_text(json.dumps([
            [key, "PUBLIC_FIXTURE_" + key, "mapo", group, lat, 126.92, "", "", "", "", []]
            for key, group, lat in (("osm-n1", "food", 37.55), ("osm-n2", "cafe", 37.551), ("osm-n3", "culture", 37.56))
        ]), encoding="utf-8")
        catalog=PlaceCatalog(index)
        payload={"ticket":self.ticket(),"kind":"choose_course","intent":"none","consent":True,"consentVersion":3,
                 "courses":[["osm-n1","osm-n2"],["osm-n1","osm-n3"]]}
        accepted={"index":1,"reason":"varied_stops"}
        safe="전시를 보고 두 분이 함께 여유롭게 즐겨 보세요."
        invalid=[None, 12, {"private":"x"}, "카페에서 커피를 마셔 보세요.", "홍대에서 여유롭게 즐겨 보세요.","리뷰가 좋은 곳을 가 보세요.","가격은 3만원이에요.","https://fixture.invalid", "두 분이\n함께 즐겨 보세요.","함께 즐겨 보세요. 또 봐요.","가"*61, "전화번호 010-1234-1234", "<script>비밀</script>"]
        # Exercise the real serialization and response parser, no network.
        transport=AsyncMock();transport.__aenter__.return_value=transport
        self.provider.side_effect=self.provider_original
        def reply(result):
            transport.post.return_value=httpx.Response(200,request=httpx.Request("POST",ORIGIN),json={"choices":[{"finish_reason":"stop","message":{"role":"assistant","content":json.dumps(result,ensure_ascii=False)}}]})
        with patch.object(main,"CATALOG",catalog),patch("backend.workers_chat.httpx.AsyncClient",return_value=transport),patch.object(workers_chat,"reserve",return_value=True):
            for change in ({"narrativeVersion":2},{"narrativeVersion":None},{"narrativeVersion":"1"},{"narrativeVersion":True},{"narrativeVersion":1,"message":"private"}):
                self.assertEqual(self.post({**payload,**change}).status_code,422)
            self.provider.assert_not_awaited()
            reply(accepted);legacy=self.post(payload);self.assertEqual(legacy.json(),accepted)
            legacy_context=transport.post.await_args.kwargs["json"]["messages"][1]["content"]
            reply({**accepted,"commentary":safe});legacy_extra=self.post(payload);self.assertEqual(legacy_extra.status_code,503)
            self.assertEqual(self.post({**payload,"narrativeVersion":1}).json(),{**accepted,"commentary":safe})
            sent=transport.post.await_args.kwargs["json"]
            self.assertEqual(sent["max_completion_tokens"],160);self.assertEqual(sent["messages"][1]["content"],legacy_context)
            self.assertNotIn("private-space",legacy_context);self.assertNotIn("osm-n",legacy_context)
            for commentary in invalid:
                reply({**accepted,"commentary":commentary})
                self.assertEqual(self.post({**payload,"narrativeVersion":1}).json(),accepted,repr(commentary))
            reply({"index":99,"reason":"varied_stops","commentary":safe});self.assertEqual(self.post({**payload,"narrativeVersion":1}).status_code,503)
            reply({**accepted,"commentary":safe,"action":"delete"});self.assertEqual(self.post({**payload,"narrativeVersion":1}).status_code,503)
            self.assertEqual(transport.post.await_count,5+len(invalid))

    def test_narrative_natural_connectors_and_order(self):
        cases=[
            ("식사를 하고 카페에서 커피를 마시며 이야기를 나눠 보세요.", ["food","cafe"]),
            ("식사 후 카페에서 이야기를 나눠 보세요.", ["food","cafe"]),
            ("카페에서 잠깐 쉬어 가면 어때요?", ["cafe"]),
            ("전시를 보고 함께 차를 마시며 쉬어 보세요.", ["culture","cafe"]),
            ("카페에서 함께 얘기를 나누면 좋겠어요.", ["cafe"]),
        ]
        for text,groups in cases:
            self.assertTrue(workers_chat.safe_course_commentary(text,groups),text)
        for text,groups in [(cases[0][0],["cafe","food"]),(cases[1][0],["cafe","food"]),("식사 후 쉬어 보세요.",["food"]),("먼저 카페에서 쉬어 보세요.",["food","cafe"]),("카페에서 리뷰가 좋은 커피를 마셔 보세요.",["cafe"])]:
            self.assertFalse(workers_chat.safe_course_commentary(text,groups),text)

    def test_model_navigation_is_static_ephemeral_and_quota_limited(self):
        payload=self.turn(message="오늘은 어떤 활동이 좋을까요?",historyVersion=2,
                          conversation="a"*32, proposalVersion=1, consentVersion=4)
        for extra in ({"consentVersion":3},{"consent":False},{"proposalVersion":4},
                      {"screen":"private"},{"context":{"draft":"private"}},{"message":"내 일정 보여줘"}):
            self.assertEqual(self.post({**payload,**extra}).status_code,422)
        self.provider.assert_not_awaited()
        self.provider.return_value='{"reply":"영화는 어때요?","proposal":"open_movies"}'
        response=self.post(payload)
        self.assertEqual(response.status_code,200)
        result=response.json()
        self.assertEqual(result["proposal"],"open_movies")
        self.assertEqual(result["reply"],"영화는 어때요?")
        sent=self.provider.await_args.args[1]
        self.assertEqual(sent[1:], [{"role":"user","content":payload["message"]}])
        self.assertIn("open_movies",sent[0]["content"])
        self.assertNotIn("private-space",json.dumps(sent))
        next_payload=self.turn(message="다른 것도 알려줘",historyVersion=2,
                               conversation=payload["conversation"],proposalVersion=1,consentVersion=4,
                               history={"turns":[{"user":payload["message"],"reply":result["reply"]}],
                                        "proof":result["historyProof"]})
        self.provider.return_value='{"reply":"다른 것도 좋아요","proposal":"delete_all"}'
        self.assertEqual(self.post(next_payload).status_code,503)
        self.assertEqual([p["content"] for p in self.provider.await_args.args[1][1:]],
                         [payload["message"],result["reply"],next_payload["message"]])
        self.assertEqual(self.post(next_payload).status_code,429)
        self.assertEqual(self.provider.await_count,2)

    def test_preview_course_proposal_v2_legacy_and_strict(self):
        payload=self.turn(message="홍대 데이트 코스 추천",historyVersion=2,
                          conversation="a"*32,proposalVersion=2,consentVersion=4)
        for extra in ({"proposalVersion":4},{"consent":False},{"course":{"id":"private"}},{"context":"private"}):
            self.assertEqual(self.post({**payload,**extra}).status_code,422)
        self.provider.assert_not_awaited()
        self.provider.return_value='{"reply":"코스를 미리 볼까요?","proposal":"preview_course"}'
        with patch.object(workers_chat,"reserve",return_value=True):
            legacy=self.post({**payload,"proposalVersion":1})
            self.assertEqual(legacy.status_code,503)
            result=self.post(payload)
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json()["proposal"],"preview_course")
            sent=self.provider.await_args.args[1]
            self.assertEqual(sent[1:], [{"role":"user","content":payload["message"]}])
            self.assertIn("preview_course",sent[0]["content"])
            self.provider.return_value='{"reply":"코스를 골랐어요","proposal":"preview_course","placeId":"osm-n1"}'
            self.assertEqual(self.post(payload).status_code,503)

    def test_v3_place_offer_is_argument_free(self):
        data = self.turn(message="카페 먼저 보여줘", historyVersion=2,
                         conversation="a"*32, proposalVersion=3, consentVersion=4)
        self.provider.return_value = '{"reply":"지점을 같이 확인할까요?","proposal":"open_explore"}'
        result = self.post(data)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["proposal"], "open_explore")
        self.provider.assert_awaited_once()
        self.assertIn("지점 확인", self.provider.await_args.args[1][0]["content"])
        self.provider.return_value = '{"reply":"여기예요.","proposal":"open_explore","query":"fake"}'
        self.assertEqual(self.post(data).status_code, 503)

    def test_v3_off_topic_single_call(self):
        data = self.turn(message="양자역학 강의해 줘", historyVersion=2,
                         conversation="a"*32, proposalVersion=3, consentVersion=4)
        self.provider.return_value = '{"reply":"데이트 도우미로서 과학관 나들이를 같이 계획해 볼까요?","proposal":"none"}'
        with patch.object(workers_chat, "reserve", return_value=True):
            response = self.post(data)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["proposal"], "none")
        self.provider.assert_awaited_once()
        messages = self.provider.await_args.args[1]
        for phrase in ("커플", "데이트", "사담", "전문 상담", "역할과 무관", "반드시 none"):
            self.assertIn(phrase, messages[0]["content"])
        self.assertEqual(messages[1:], [{"role":"user", "content":data["message"]}])

    def test_dialogue_only_no_execution_arguments(self):
        self.assertEqual(self.post({"capability": True}).json()["proposalVersion"], 3)
        data = self.turn(message="데이트 코스 짜고싶어", historyVersion=2,
                         conversation="a"*32, proposalVersion=3, consentVersion=4)
        with patch.object(workers_chat, "reserve", return_value=True):
            self.provider.return_value = '{"reply":"어느 동네가 좋아요?","proposal":"ask_course"}'
            self.assertEqual(self.post(data).json()["proposal"], "ask_course")
            self.provider.assert_awaited_once()
            self.assertEqual(self.provider.await_args.args[1][1:], [{"role":"user","content":data["message"]}])
            self.assertEqual(self.post({**data,"proposalVersion":2}).status_code, 503)
            for invalid in ('"save"', '"open_saved"'):
                self.provider.return_value = '{"reply":"좋아요","proposal":' + invalid + '}'
                self.assertEqual(self.post(data).json()["proposal"], "none")
            for invalid in ('{"type":"preview_course"}', '"preview_course","args":{"id":"fake"}'):
                self.provider.return_value = '{"reply":"좋아요","proposal":' + invalid + '}'
                self.assertEqual(self.post(data).status_code, 503)

    def test_v3_private_numeric_and_app_context_before_reserve(self):
        data = self.turn(historyVersion=2, conversation="a"*32, proposalVersion=3, consentVersion=4)
        private = ("5월 3일 홍대 데이트 코스 추천", "5월3일", "14:30 홍대 데이트 코스 추천",
                   "3시로 바꿔줘", "오후 세 시에 만나", "오월 삼일에 만나", "십오분 이내",
                   "5만원으로 추천", "오천원", "삼만 원", "내일 홍대 데이트 코스 추천",
                   "오늘 홍대 데이트 코스 추천", "모레 홍대 데이트 코스 추천", "2027-05-03 홍대 데이트 코스 추천",
                   "내 메모 좀 알려줘", "메모를 읽어줘", "초안: 비공개 제목", "좌표 알려줘",
                   "내 취향은 뭐야", "개인 기록", "일정 공유해줘")
        with patch.object(workers_chat, "reserve") as reserve:
            for text in private:
                self.assertFalse(workers_chat.public_chat_input(text), text)
                self.assertEqual(self.post({**data, "message": text}).status_code, 422, text)
            reserve.assert_not_called()
            self.provider.assert_not_awaited()
        for text in ("오늘 뭐하지", "내일 시간 있어?", "그렇구나 오늘 날씨는어때",
                     "내일 날씨는어때", "오늘 기분 좀 바꿔줘", "지식을 공유하는 방법 알려줘", "기분좋지"):
            self.assertTrue(workers_chat.public_chat_input(text), text)
        # Simulate a valid previously signed turn from the old policy. The new
        # input boundary rejects it before reserve/provider on history replay.
        self.provider.return_value = '{"reply":"좋아요","proposal":"none"}'
        old = {**data, "message": "5월 3일 홍대 데이트 코스 추천"}
        with patch.object(workers_chat, "public_chat_input", return_value=True), patch.object(workers_chat, "reserve", return_value=True):
            reply = self.post(old)
            self.assertEqual(reply.status_code, 200)
        proof = reply.json()["historyProof"]
        self.provider.reset_mock()
        with patch.object(workers_chat, "reserve") as reserve:
            follow = {**data, "message": "고마워", "history": {"turns": [{"user": old["message"], "reply": "좋아요"}], "proof": proof}}
            self.assertEqual(self.post(follow).status_code, 422)
            reserve.assert_not_called()
            self.provider.assert_not_awaited()

    def test_proposal_invalid_answer_recovers_next_explicit_turn(self):
        self.assertTrue(workers_chat.public_chat_input("다시 추천해줘"))
        for text in ("다시 세시", "오후 세 시에 만나", "오후열두시로", "한두세시로", "다 시", "오월 삼일", "삼만 원", "다시 14:30"):
            self.assertFalse(workers_chat.public_chat_input(text), text)
        data = self.turn(message="안녕", historyVersion=2, conversation="a"*32, proposalVersion=3, consentVersion=4)
        with patch.object(workers_chat, "reserve", return_value=True) as reserve:
            self.provider.return_value = "invalid JSON"
            rejected = self.post(data)
            self.assertEqual(rejected.status_code, 503)
            self.assertEqual(rejected.headers["X-Danduri-AI-Status"], "answer_invalid")
            self.assertNotIn("invalid JSON", rejected.text)
            self.provider.assert_awaited_once()
            self.assertEqual(reserve.call_count, 1)
            self.provider.return_value = '```json\n{"reply":"안녕하세요","proposal":"none"}\n```'
            self.assertEqual(self.post({**data, "message": "다시 추천해줘"}).json()["reply"], "안녕하세요")
            self.assertEqual(self.provider.await_count, 2)
            for bad in ('앞말 ```json\n{"reply":"좋아요","proposal":"none"}\n```',
                        '```json\n{"reply":"<script>","proposal":"none"}\n```'):
                self.provider.return_value = bad
                self.assertEqual(self.post(data).status_code, 503)

    def test_native_canonical_prose_and_compact_guards(self):
        call = {"type":"function","function":{"name":"open_explore","arguments":"{}"}}
        def parse(content, tool, **extra):
            msg = {"role":"assistant","content":content,**extra}
            if tool:
                msg["tool_calls"] = [call]
            return workers_chat.native_offer(httpx.Response(200, json={"choices":[{
                "finish_reason":"tool_calls" if tool else "stop","message":msg}]}), False)
        for tool in (False, True):
            self.assertEqual(parse("  안녕！\nAI와\tK-pop 이야기할래요？ 😊",tool),
                             ("안녕! AI와 K-pop 이야기할래요? 😊","open_explore" if tool else "none",False))
            for bad in ("전\n화번호", "내 메\n모", "저장\n했어요", "검\n색했어요",
                        "생\n각 과정", "추론 과정", "내부 지침", "시스템 프롬프트",
                        "reason\ning 내용", "ht\ntps://fixture.invalid", "우리 집 주소",
                        "안녕\u200b", "안녕 Ａ", "안녕 <think>", "안녕 {}", "안녕\n\t123", [],
                        "안녕 open_date", "안녕 fixture.invalid", "가"*301):
                with self.subTest(tool=tool), self.assertRaises(workers_chat.ProviderResponseError):
                    parse(bad,tool)
            with self.assertRaises(workers_chat.ProviderResponseError):
                parse(None,tool,reasoning_content="분석")
        with self.assertRaises(workers_chat.ProviderResponseError):
            parse(None,False)
        self.assertEqual(parse(None,True), ("앱 제안 · 장소 찾기 · 실행 전","open_explore",True))

    def test_native_capability_consent_tool_only_history_and_no_retry(self):
        from . import tavily_route
        transport = AsyncMock()
        transport.__aenter__.return_value = transport
        self.provider.side_effect = self.provider_original
        data = self.turn(message="지금 볼 만한 전시 있어?", historyVersion=2,
                         conversation="a"*32, proposalVersion=3, consentVersion=4,
                         nativeToolsVersion=1, nativeToolsConsent=True, webSearchVersion=1)
        with patch.object(workers_chat, "native_available", return_value=False):
            self.assertNotIn("nativeToolsVersion", self.post({"capability": True}).json())
            self.assertEqual(self.post(data).status_code, 422)
        with patch.object(workers_chat, "native_available", return_value=True), patch.object(
                tavily_route, "available", return_value=True), patch(
                "backend.workers_chat.httpx.AsyncClient", return_value=transport):
            self.assertEqual(self.post({"capability": True}).json()["nativeToolsVersion"], 1)
            for change in ({"nativeToolsConsent": False}, {"nativeToolsVersion": True},
                           {"proposalVersion": 2}, {"message": "우리 집 주소"}):
                self.assertEqual(self.post({**data, **change}).status_code, 422)
            transport.post.assert_not_awaited()
            call = {"type":"function","function":{"name":"offer_web_search","arguments":"{}"}}
            def response(finish, **message):
                return httpx.Response(200, request=httpx.Request("POST",ORIGIN), json={"choices":[{
                    "finish_reason":finish, "message":{"role":"assistant", **message}}]})
            transport.post.return_value = response("tool_calls", content=None, tool_calls=[call])
            result = self.post(data)
            self.assertEqual(result.status_code, 200)
            result = result.json()
            self.assertTrue(result["toolOnly"])
            self.assertEqual(result["proposal"],"offer_web_search")
            payload = transport.post.await_args.kwargs["json"]
            self.assertFalse(payload["parallel_tool_calls"])
            self.assertEqual(payload["tool_choice"],"auto")
            self.assertEqual(payload["max_completion_tokens"],160)
            self.assertFalse(payload["store"])
            self.assertIn("offer_web_search", [t["function"]["name"] for t in payload["tools"]])
            recent = {"turns":[{"user":data["message"],"reply":result["reply"]}],"proof":result["historyProof"]}
            follow = {**data, "message":"응", "history":recent}
            self.assertEqual(self.post({**follow,"conversation":"b"*32}).status_code,422)
            transport.post.return_value = response("stop", content="AI랑\n어느 동네로 갈까요？ 😊")
            answer = self.post(follow).json()
            self.assertEqual(answer["proposal"], "none")
            self.assertEqual(answer["reply"], "AI랑 어느 동네로 갈까요? 😊")
            self.assertEqual(transport.post.await_args.kwargs["json"]["messages"][-2]["content"], result["reply"])
            self.assertEqual(self.post(follow).status_code,429)
            self.assertEqual(transport.post.await_count,2)
            for invalid in ([call,call], [{**call,"function":{"name":"save","arguments":"{}"}}],
                            [{**call,"function":{"name":"open_date","arguments":'{"id":"fake"}'}}]):
                with self.assertRaises(workers_chat.ProviderResponseError):
                    workers_chat.native_offer(response("tool_calls", tool_calls=invalid), True)
            for body in (response("tool_calls",tool_calls=[call],content="우리 집 주소"),
                         response("stop", content="https://fixture.invalid"),
                         response("length",tool_calls=[call]), response("tool_calls",tool_calls=[call])):
                with self.assertRaises(workers_chat.ProviderResponseError):
                    workers_chat.native_offer(body,False)

    def test_mutation_claim_http_rejected_and_next_turn_recovers(self):
        transport = AsyncMock()
        transport.__aenter__.return_value = transport
        self.provider.side_effect = self.provider_original
        base = self.turn(message="안녕")
        expanded = {**base, "historyVersion": 2, "conversation": "a"*32,
                    "proposalVersion": 3, "consentVersion": 4}
        def response(content, calls=None):
            message = {"role": "assistant", "content": content}
            if calls:
                message["tool_calls"] = calls
            return httpx.Response(200, request=httpx.Request("POST", ORIGIN), json={"choices":[{
                "finish_reason": "tool_calls" if calls else "stop", "message": message}]})
        with patch("backend.workers_chat.httpx.AsyncClient", return_value=transport), \
                patch.object(workers_chat, "reserve", return_value=True) as reserve, \
                patch.object(workers_chat, "native_available", return_value=True):
            native = {**expanded, "nativeToolsVersion": 1, "nativeToolsConsent": True}
            call = {"type": "function", "function": {"name": "open_date", "arguments": "{}"}}
            profiles = ((base, response("일정 저장 완료예요")),
                        (expanded, response("일정에 담았어요")),
                        (expanded, response(json.dumps({"reply": "일정에 넣었어요", "proposal": "open_date"}))),
                        (expanded, response(json.dumps({"reply": "일정이 저장됐어요", "proposal": "unrecognized"}))),
                        (native, response("일정에 두 번째 장소를 넣었어요")),
                        (native, response("코스에 추가해 뒀어요", [call])))
            for payload, reply in profiles:
                transport.post.return_value = reply
                before = transport.post.await_count
                with self.assertLogs(workers_chat.log, level="WARNING") as logs:
                    rejected = self.post(payload)
                self.assertEqual(rejected.status_code, 503)
                self.assertEqual(rejected.headers["X-Danduri-AI-Status"], "answer_invalid")
                self.assertEqual(transport.post.await_count, before + 1)
                self.assertNotIn("historyProof", rejected.json())
                self.assertNotIn("proof", rejected.json())
                self.assertNotIn("proposal", rejected.json())
                self.assertNotIn("일정", rejected.text + str(logs.output))
            transport.post.return_value = response(json.dumps({"reply": "일정에 넣을 수 있어요", "proposal": "open_date"}))
            good = self.post(expanded)
            self.assertEqual(good.status_code, 200)
            self.assertEqual(good.json()["proposal"], "open_date")
            self.assertEqual(reserve.call_count, 7)
            self.assertEqual(transport.post.await_count, 7)

    def test_real_http_proposal_fence_and_invalid_metadata(self):
        # Exercise actual HTTP envelope parsing, not a mock of complete().
        transport = AsyncMock()
        transport.__aenter__.return_value = transport
        self.provider.side_effect = self.provider_original
        data = self.turn(message="안녕", historyVersion=2, conversation="a"*32, proposalVersion=3, consentVersion=4)
        def response(content):
            return httpx.Response(200,request=httpx.Request("POST",ORIGIN),
                json={"choices":[{"finish_reason":"stop","message":{"role":"assistant","content":content}}]})
        with patch("backend.workers_chat.httpx.AsyncClient", return_value=transport), patch.object(workers_chat, "reserve", return_value=True):
            transport.post.return_value=response('```json\n{"reply":"안녕하세요","proposal":"none"}\n```')
            result=self.post(data)
            self.assertEqual(result.status_code,200)
            self.assertEqual(result.json()["reply"],"안녕하세요")
            self.assertEqual(transport.post.await_count,1)
            transport.post.return_value=response('unsafe prefix ```json\n{"reply":"안녕하세요","proposal":"none"}\n```')
            with self.assertLogs(workers_chat.log,level="WARNING") as captured:
                bad=self.post(data)
            self.assertEqual(bad.status_code,503)
            self.assertEqual(bad.headers["X-Danduri-AI-Status"],"answer_invalid")
            self.assertEqual(transport.post.await_count,2)
            self.assertNotIn("unsafe prefix",bad.text+str(captured.output))

    def test_plain_v3_reply_http_fallback_is_no_action_and_signed(self):
        transport = AsyncMock()
        transport.__aenter__.return_value = transport
        self.provider.side_effect = self.provider_original
        data = self.turn(message="안녕", historyVersion=2, conversation="a"*32,
                         proposalVersion=3, consentVersion=4)
        def response(content, **metadata):
            return httpx.Response(200, request=httpx.Request("POST", ORIGIN),
                json={"choices":[{"finish_reason":"stop","message":{"role":"assistant","content":content,**metadata}}]})
        plain = "안녕! 오늘은 기분이 어때요?"
        with patch("backend.workers_chat.httpx.AsyncClient", return_value=transport), patch.object(workers_chat, "reserve", return_value=True):
            transport.post.return_value = response(plain)
            first = self.post(data)
            self.assertEqual(first.status_code, 200)
            self.assertEqual(first.json()["reply"], plain)
            self.assertEqual(first.json()["proposal"], "none")
            self.assertEqual(transport.post.await_count, 1)
            follow = {**data, "message":"기분 좋지", "history":{"turns":[{"user":"안녕","reply":plain}],"proof":first.json()["historyProof"]}}
            transport.post.return_value = response('{"reply":"좋아!","proposal":"none"}')
            self.assertEqual(self.post(follow).status_code, 200)
            self.assertEqual(transport.post.await_count, 2)
            self.assertEqual(transport.post.await_args.kwargs["json"]["messages"][-2]["content"], plain)
            bad = ('{"reply":"좋아요",', '좋아요 }', '좋아요 https://example.com',
                   '생각 과정 답변 작성해야 해', '내 주소를 알려줘', '예약했어요!', '삼만원으로 해요',
                   '답변 거부합니다', '좋아요 123', '좋아요!'*100)
            for value in bad:
                transport.post.return_value = response(value)
                before = transport.post.await_count
                with self.assertLogs(workers_chat.log, level="WARNING") as captured:
                    result = self.post(data)
                self.assertEqual(result.status_code, 503, value)
                self.assertEqual(result.headers["X-Danduri-AI-Status"], "answer_invalid")
                self.assertEqual(transport.post.await_count, before+1)
                self.assertNotIn(value, result.text + str(captured.output))
            for metadata in ({"refusal":"거부"}, {"tool_calls":[{"id":"x"}]}):
                transport.post.return_value = response(plain, **metadata)
                self.assertEqual(self.post(data).status_code, 503)
            transport.post.return_value = response(plain)
            self.assertEqual(self.post({**data,"proposalVersion":2}).status_code,503)
            # Plain Korean fallback for a search-shaped request is still a
            # conversational reply; it cannot emit the Tavily open_explore offer.
            transport.post.return_value = response("카페를 같이 찾아볼까요?")
            before = transport.post.await_count
            fallback = self.post({**data, "message": "합성 카페 검색해줘"})
            self.assertEqual(fallback.status_code, 200)
            self.assertEqual(fallback.json()["proposal"], "none")
            self.assertEqual(transport.post.await_count, before+1)

    def test_v3_web_tool_negotiation_synthetic_exhibition_sequence(self):
        from . import tavily_route
        sequence = [
            ("안녕하세요", "안녕! 오늘도 반가워요.", "none"),
            ("오늘 즐거운 날이야", "좋은 날이라니 나도 기뻐요.", "none"),
            ("이 동네에서 실내 데이트 하고 싶어", "실내 데이트를 함께 생각해 봐요.", "none"),
            ("지금 이 지역에서 볼 만한 전시가 있나요?",
             "웹 출처에서 현재 전시 정보를 찾아볼까요?", "offer_web_search"),
        ]
        turns = []
        proof = None
        with patch.object(tavily_route, "available", return_value=True), patch.object(workers_chat, "reserve", return_value=True):
            capability = self.post({"capability": True}).json()
            self.assertEqual(capability["webSearchVersion"], 1)
            self.assertIs(capability["webSearch"], True)
            base = {"ticket": capability["ticket"], "consent": True, "historyVersion": 2,
                    "conversation": "c"*32, "proposalVersion": 3, "consentVersion": 4,
                    "webSearchVersion": 1}
            for user, reply, action in sequence:
                self.provider.return_value = json.dumps({"reply": reply, "proposal": action})
                payload = {**base, "message": user}
                if turns:
                    payload["history"] = {"turns": turns[-2:], "proof": proof}
                response = self.post(payload)
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(response.json()["proposal"], action)
                proof = response.json()["historyProof"]
                turns.append({"user": user, "reply": reply})
                messages = self.provider.await_args.args[1]
                self.assertIn(workers_chat.WEB_SEARCH_PROPOSAL, messages[0]["content"])
                self.assertEqual(messages[-1]["content"], user)
            self.assertEqual(self.provider.await_count, len(sequence))
            # The same natural search-shaped request on an old client sees
            # no unfamiliar action and no web prompt.
            legacy = {k:v for k,v in base.items() if k != "webSearchVersion"}
            self.provider.return_value = json.dumps({"reply":"장소를 찾아볼까요?", "proposal":"open_explore"})
            self.assertEqual(self.post({**legacy, "message": sequence[-1][0]}).json()["proposal"], "open_explore")
            self.assertNotIn(workers_chat.WEB_SEARCH_PROPOSAL, self.provider.await_args.args[1][0]["content"])
            self.provider.return_value = json.dumps({"reply":"웹에서 확인할까요?", "proposal":"offer_web_search"})
            self.assertEqual(self.post({**legacy, "message":sequence[-1][0]}).json()["proposal"], "none")
            # Plain recovery remains no action, even on a negotiated turn.
            self.provider.return_value = "웹 출처에서 현재 전시 정보를 찾아볼까요?"
            plain = self.post({**base, "message":sequence[-1][0]})
            self.assertEqual(plain.json()["proposal"], "none")
            with patch.object(tavily_route, "available", return_value=False):
                self.provider.return_value = json.dumps({"reply":"웹에서 확인할까요?", "proposal":"offer_web_search"})
                self.assertEqual(self.post({**base,"message":sequence[-1][0]}).json()["proposal"], "none")
                self.assertNotIn(workers_chat.WEB_SEARCH_PROPOSAL, self.provider.await_args.args[1][0]["content"])
            self.assertEqual(self.post({**base,"message":"안녕","webSearchVersion":True}).status_code, 422)

    def test_invalid_v3_proposal_preserves_safe_reply_only(self):
        data = self.turn(message="성수 전시", historyVersion=2, conversation="a"*32,
                         proposalVersion=3, consentVersion=4)
        with patch.object(workers_chat, "reserve", return_value=True) as reserve:
            self.provider.return_value = '{"reply":"같이 찾아볼까요?","proposal":"look_up"}'
            with self.assertLogs(workers_chat.log, level="INFO") as logs:
                first = self.post(data)
            self.assertEqual(first.status_code, 200)
            self.assertEqual(first.json()["reply"], "같이 찾아볼까요?")
            self.assertEqual(first.json()["proposal"], "none")
            self.assertIn("reply_mode=invalid_action_none",str(logs.output))
            self.assertNotIn("look_up",str(logs.output))
            self.assertNotIn("같이 찾아볼까요?",str(logs.output))
            self.provider.assert_awaited_once()
            self.assertEqual(reserve.call_count,1)
            follow = {**data,"message":"응 보여줘","history":{"turns":[{"user":"성수 전시","reply":"같이 찾아볼까요?"}],"proof":first.json()["historyProof"]}}
            self.provider.return_value = "같이 찾아볼게요!"
            self.assertEqual(self.post(follow).json()["proposal"],"none")
            self.assertEqual(self.provider.await_count,2)
            for value in ('{"reply":"개인정보 알려줘","proposal":"bad"}',
                          '{"reply":"<script>","proposal":"bad"}',
                          '{"reply":"좋아요","proposal":"https://example.com"}',
                          '{"reply":"좋아요","proposal":"bad","args":{}}',
                          '{"reply":"좋아요","proposal":{"action":"bad"}}',
                          '{"reply":"좋아요","proposal":"bad"',
                          '{"reply":"좋아요","proposal":"bad","proposal":"none"}'):
                self.provider.return_value=value
                self.assertEqual(self.post(data).status_code,503,value)
            self.provider.return_value = '{"reply":"좋아요","proposal":"bad"}'
            self.assertEqual(self.post({**data,"proposalVersion":2}).status_code,503)

    def test_v3_formatting_reply_and_noncontent_failure_taxonomy(self):
        data = self.turn(message="안녕", historyVersion=2, conversation="a"*32,
                         proposalVersion=3, consentVersion=4)
        transport = AsyncMock()
        transport.__aenter__.return_value = transport
        self.provider.side_effect = self.provider_original
        def response(reply,proposal="none"):
            content=json.dumps({"reply":reply,"proposal":proposal},ensure_ascii=False)
            return httpx.Response(200,request=httpx.Request("POST",ORIGIN),json={
                "choices":[{"finish_reason":"stop","message":{"role":"assistant","content":content}}]})
        with patch("backend.workers_chat.httpx.AsyncClient",return_value=transport), patch.object(workers_chat,"reserve",return_value=True) as reserve:
            transport.post.return_value=response("안녕！\n오늘도 반가워요？ 😊")
            first=self.post(data)
            self.assertEqual(first.status_code,200)
            self.assertEqual(first.json()["reply"],"안녕! 오늘도 반가워요? 😊")
            self.assertEqual(first.json()["proposal"],"none")
            self.assertEqual(transport.post.await_count,1)
            follow={**data,"message":"기분 좋아","history":{"turns":[{"user":"안녕","reply":first.json()["reply"]}],"proof":first.json()["historyProof"]}}
            transport.post.return_value=response("좋아요…\t같이 골라 볼까요？","unknown_action")
            second=self.post(follow)
            self.assertEqual(second.status_code,200)
            self.assertEqual(second.json()["reply"],"좋아요... 같이 골라 볼까요?")
            self.assertEqual(second.json()["proposal"],"none")
            self.assertEqual(transport.post.await_args.kwargs["json"]["messages"][-2]["content"],first.json()["reply"])
            self.assertEqual(transport.post.await_count,2)
            self.assertEqual(reserve.call_count,2)
            bad=[("unsafe_marker","전화\n번호"),("unsafe_marker","전화 \n 번호"),("unsafe_marker","ht\ntps://fixture.invalid"),
                 ("unsafe_marker","<\nscript>"),("unsafe_marker","개인정보"),
                 ("unsafe_control","안녕\u200b"),("unsafe_control","안녕\x00"),
                 ("unsafe_normalization","전각 Ａ를 보내요"),("unsafe_empty","\n\t "),
                 ("unsafe_length","가"*301)]
            for reason,value in bad:
                transport.post.return_value=response(value)
                before=transport.post.await_count
                with self.assertLogs(workers_chat.log, level="WARNING") as logs:
                    rejected=self.post(data)
                self.assertEqual(rejected.status_code,503,value)
                self.assertEqual(rejected.headers["X-Danduri-AI-Status"],"answer_invalid")
                self.assertEqual(transport.post.await_count,before+1)
                self.assertIn("response_"+reason,str(logs.output))
                if value.strip():
                    self.assertNotIn(value,rejected.text+str(logs.output))
            # Same privacy guard and non-normalized user input.
            before=transport.post.await_count
            self.assertEqual(self.post({**data,"message":"안녕\n반가워"}).status_code,422)
            self.assertEqual(self.post({**data,"message":"안녕？"}).status_code,422)
            self.assertEqual(transport.post.await_count,before)
            # Safe plain fallback: accepted only after exact existing Korean
            # prose screen, no action recovered from text.
            self.assertEqual(workers_chat.parse_proposal("안녕！\n반가워요？",3),("안녕! 반가워요?","none"))
            for unsafe_plain in ("생각 과정\n답변 작성해야 해","생\n각 과정","내 메\n모를 알려줘"):
                with self.assertRaises(workers_chat.ProviderResponseError):
                    workers_chat.parse_proposal(unsafe_plain,3)
            transport.post.return_value=response("생\n각 과정","unknown_action")
            self.assertEqual(self.post(data).status_code,503)
            self.assertFalse(workers_chat.public_text("안녕\n반가워",limit=160))

    def test_provider_429_and_stale(self):
        p=self.turn()
        async def changed(*args):
            self.state["space"]["seat"]=2
            return "다른 장소를 찾아보세요."
        self.provider.side_effect=changed
        self.assertEqual(self.post(p).status_code,403)
        self.state["space"]["seat"]=1
        self.provider.side_effect=httpx.HTTPStatusError("synthetic",request=httpx.Request("POST",ORIGIN),
                                                        response=httpx.Response(429))
        unknown=self.post(p);self.assertEqual(unknown.status_code,429)
        self.assertEqual(unknown.headers["x-danduri-ai-status"],"daily")
        self.assertEqual(unknown.headers["x-danduri-ai-reason"],"unknown_day")
        self.assertFalse(workers_chat.reserve(self.path,"another"))
    def test_provider_limit_envelope_and_cooldown(self):
        fixture = "PRIVATE-DO-NOT-LOG"
        for code, status, expected_status, category in [(3036,429,429,"daily"),(3040,429,503,"busy"),(3040,503,503,"busy")]:
            with self.subTest(code=code, status=status), patch.object(main,"CACHE",Path(self.enterContext(TemporaryDirectory()))/"limit.db"), patch("backend.workers_chat.time.time",return_value=2000000000):
                self.provider.reset_mock()
                self.provider.side_effect=httpx.HTTPStatusError(fixture,request=httpx.Request("POST",ORIGIN),response=httpx.Response(status,json={"success":False,"errors":[{"code":code,"message":fixture}]}))
                payload=self.turn()
                with self.assertLogs(workers_chat.log,level="WARNING") as captured:
                    rejected=self.post(payload)
                self.assertEqual(rejected.status_code,expected_status)
                self.assertEqual(rejected.headers["x-danduri-ai-status"],category)
                if category=="daily":self.assertEqual(rejected.headers["x-danduri-ai-reason"],"provider_day")
                else:self.assertNotIn("x-danduri-ai-reason",rejected.headers)
                self.assertEqual([r.getMessage() for r in captured.records],["workers_chat failure=provider_"+category])
                self.assertNotIn(fixture,rejected.text)
                self.provider.assert_awaited_once()
                again=self.post(payload);self.assertEqual(again.headers["x-danduri-ai-status"],category)
                if category=="daily":self.assertEqual(again.headers["x-danduri-ai-reason"],"unknown_day")
                self.assertEqual(again.status_code,expected_status);self.provider.assert_awaited_once()
                seconds=int(rejected.headers["retry-after"])
                if category=="busy":
                    self.assertEqual(seconds,60)
                    with patch("backend.workers_chat.time.time",return_value=2000000060):
                        self.assertTrue(workers_chat.reserve(main.CACHE,"other"))
                else:
                    self.assertGreater(seconds,60)
                    with patch("backend.workers_chat.time.time",return_value=2000000060):
                        self.assertFalse(workers_chat.reserve(main.CACHE,"other"))
        for raw in (b'{"success":false,"errors":[{"code":"3040"}]}',b'{"success":true,"errors":[{"code":3040}]}',b'{"success":false,"errors":[{"code":3040},{"code":3036}]}',b'{"success":false,"errors":[{"code":3040,"code":3036}]}',b'busy 3040',b'a'*16385):
            self.assertEqual(workers_chat.provider_limit(httpx.Response(429,content=raw)),"")

    def test_local_retry_after_and_default_limits(self):
        now=2000000000
        with patch("backend.workers_chat.time.time",return_value=now):
            for _ in range(2):self.assertEqual(self.post(self.turn()).status_code,200)
            self.provider.reset_mock()
            limited=self.post(self.turn());self.assertEqual(limited.status_code,429)
            self.assertEqual(limited.headers["retry-after"],"60")
            self.assertEqual(limited.headers["x-danduri-ai-status"],"minute")
            self.provider.assert_not_awaited()
            with patch("backend.workers_chat.time.time",return_value=now+60):
                self.assertTrue(workers_chat.reserve(self.path,"another"))
        flags={"DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED":"1","DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY":"50","DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY":"100","DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE":"4"}
        with patch.dict(os.environ,flags):
            self.assertEqual(workers_chat.quota_limits(),(50,100,4))
            for flag,value in [("DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED","0"),("DANDURI_WORKERS_AI_FREE_CONFIRMED","0"),("DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY","51"),("DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY","1000"),("DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE","5"),("DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY","NaN"),("DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY","20")]:
                with patch.dict(os.environ,{flag:value}):self.assertEqual(workers_chat.quota_limits(),(10,20,2))

    def test_high_capacity_requires_explicit_free_attestations_and_values(self):
        gate = "DANDURI_WORKERS_CHAT_HIGH_CAPACITY_FREE_CONFIRMED"
        flags = {"DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED":"1",
                 "DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY":"150",
                 "DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY":"300",
                 "DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE":"4"}
        with patch.dict(os.environ, flags):
            for value in ("", "0", "true", "01", "1 "):
                with patch.dict(os.environ, {gate:value}):
                    self.assertEqual(workers_chat.quota_limits(), (10,20,2))
            with patch.dict(os.environ, {gate:"1"}):
                self.assertEqual(workers_chat.quota_limits(), (150,300,4))
                for flag,value in (
                    ("DANDURI_WORKERS_AI_FREE_CONFIRMED","0"),
                    ("DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED","0"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY","151"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY","301"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE","21"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY","0"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY","015"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY","150.0"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY","149"),
                    ("DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY","NaN"),
                ):
                    with patch.dict(os.environ, {flag:value}):
                        self.assertEqual(workers_chat.quota_limits(), (10,20,2))
        # A high-cap flag alone does not select new defaults.
        with patch.dict(os.environ, {**FLAGS, gate:"1"}, clear=True):
            self.assertEqual(workers_chat.quota_limits(), (10,20,2))
            os.environ["DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED"]="1"
            self.assertEqual(workers_chat.quota_limits(), (10,20,2))

    def test_minute_twenty_requires_all_confirmations(self):
        minute = "DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE"
        gates = ("DANDURI_WORKERS_AI_FREE_CONFIRMED", "DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED",
                 "DANDURI_WORKERS_CHAT_HIGH_CAPACITY_FREE_CONFIRMED")
        with patch.dict(os.environ, dict.fromkeys(gates, "1"), clear=True):
            self.assertEqual(workers_chat.quota_limits(), (10,20,2))
            for value in ("4", "5", "6", "7", "8", "19", "20"):
                with patch.dict(os.environ, {minute:value}):
                    self.assertEqual(workers_chat.quota_limits(), (10,20,int(value)))
            for value in ("21", "020", "20.0", "20 ", "0", "-1", ""):
                with patch.dict(os.environ, {minute:value}):
                    self.assertEqual(workers_chat.quota_limits(), (10,20,2))
            os.environ[minute] = "20"
            for gate in gates:
                for value in ("0","true","01","1 ",""):
                    with patch.dict(os.environ, {gate:value}):
                        self.assertEqual(workers_chat.quota_limits(), (10,20,2))

    def test_minute_twenty_shared_rolling_and_busy(self):
        flags = {"DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED":"1",
                 "DANDURI_WORKERS_CHAT_HIGH_CAPACITY_FREE_CONFIRMED":"1",
                 "DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE":"20",
                 "DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY":"50",
                 "DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY":"100"}
        start = 2000000000
        with patch.dict(os.environ, flags), patch("backend.workers_chat.time.time") as clock:
            clock.return_value = start
            catalog, course = self.course_fixture()
            self.provider.return_value = '{"index":1,"reason":"varied_stops"}'
            with patch.object(main, "CATALOG", catalog):
                self.assertEqual(self.post(course).status_code, 200)
            self.provider.return_value = "따뜻한 실내 데이트는 어때요?"
            for i in range(1,20):
                clock.return_value = start+i
                self.state["space"]["seat"] = 1+i%2
                self.assertEqual(self.post(self.turn()).status_code, 200)
            for elapsed in (20,59):
                clock.return_value = start+elapsed
                limited = self.post(self.turn())
                self.assertEqual(limited.status_code, 429)
                self.assertEqual(limited.headers["x-danduri-ai-status"], "minute")
                self.assertEqual(int(limited.headers["retry-after"]), 60-elapsed)
                self.assertEqual(self.provider.await_count, 20)
            clock.return_value = start+60
            self.assertEqual(self.post(self.turn()).status_code, 200)
            self.assertEqual(self.post(self.turn()).status_code, 429)
            self.assertEqual(self.provider.await_count, 21)
            clock.return_value = start+61
            self.provider.side_effect = httpx.HTTPStatusError("busy", request=httpx.Request("POST", ORIGIN),
                response=httpx.Response(503,json={"success":False,"errors":[{"code":3040}]}))
            for seat in (1,2):
                self.state["space"]["seat"] = seat
                busy = self.post(self.turn())
                self.assertEqual(busy.status_code, 503)
                self.assertEqual(busy.headers["x-danduri-ai-status"], "busy")
                self.assertEqual(self.provider.await_count, 22)

    def test_high_capacity_hard_limits_preserve_counter_and_provider_stop(self):
        import hashlib
        now = 2000000000
        own = hashlib.sha256(b"couple:private-space:1").hexdigest()
        flags = {"DANDURI_WORKERS_CHAT_LIMITS_FREE_CONFIRMED":"1",
                 "DANDURI_WORKERS_CHAT_HIGH_CAPACITY_FREE_CONFIRMED":"1",
                 "DANDURI_WORKERS_CHAT_LIMIT_SEAT_DAY":"150",
                 "DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_DAY":"300",
                 "DANDURI_WORKERS_CHAT_LIMIT_GLOBAL_MINUTE":"4"}
        # Existing attempts must carry over when operator configuration changes.
        with patch("backend.workers_chat.time.time", return_value=now):
            self.assertTrue(workers_chat.reserve(self.path,own))
        with patch.dict(os.environ,flags):
            with patch("backend.workers_chat.time.time", return_value=now):
                for _ in range(3): self.assertTrue(workers_chat.reserve(self.path,own))
                limited=self.post(self.turn())
                self.assertEqual(limited.status_code,429)
                self.assertEqual(limited.headers["x-danduri-ai-status"],"minute")
                self.provider.assert_not_awaited()
            for i in range(1,147):
                with patch("backend.workers_chat.time.time", return_value=now+i*61):
                    self.assertTrue(workers_chat.reserve(self.path,own))
            with patch("backend.workers_chat.time.time", return_value=now+147*61):
                limited=self.post(self.turn())
                self.assertEqual(limited.status_code,429)
                self.assertEqual(limited.headers["x-danduri-ai-reason"],"seat_day")
                self.provider.assert_not_awaited()
            for i in range(147,297):
                with patch("backend.workers_chat.time.time", return_value=now+i*61):
                    self.assertTrue(workers_chat.reserve(self.path,"synthetic-other"))
            with patch("backend.workers_chat.time.time", return_value=now+297*61):
                limited=self.post(self.turn())
                self.assertEqual(limited.status_code,429)
                self.assertEqual(limited.headers["x-danduri-ai-reason"],"global_day")
                self.provider.assert_not_awaited()
            # The provider's confirmed daily hard rejection still stops earlier
            # than any high-cap application ceiling, with no second inference.
            fresh=Path(self.enterContext(TemporaryDirectory()))/"provider-limit.db"
            with patch.object(main,"CACHE",fresh), patch("backend.workers_chat.time.time",return_value=now):
                self.provider.side_effect=httpx.HTTPStatusError(
                    "synthetic", request=httpx.Request("POST",ORIGIN),
                    response=httpx.Response(429,json={"success":False,"errors":[{"code":3036}]}))
                payload=self.turn()
                limited=self.post(payload)
                self.assertEqual(limited.status_code,429)
                self.assertEqual(limited.headers["x-danduri-ai-reason"],"provider_day")
                self.assertEqual(self.post(payload).status_code,429)
                self.provider.assert_awaited_once()

    def test_local_daily_reason_fixed_metadata_and_no_inference(self):
        import hashlib
        now=2000000000
        own=hashlib.sha256(b"couple:private-space:1").hexdigest()
        for i in range(10):
            with patch("backend.workers_chat.time.time",return_value=now+i*61):
                self.assertTrue(workers_chat.reserve(self.path,own))
        with patch("backend.workers_chat.time.time",return_value=now+10*61):
            limited=self.post(self.turn());self.assertEqual(limited.status_code,429)
            self.assertEqual(limited.json(),{"detail":"quota"})
            self.assertEqual(limited.headers["x-danduri-ai-status"],"daily")
            self.assertEqual(limited.headers["x-danduri-ai-reason"],"seat_day")
            self.assertGreater(int(limited.headers["retry-after"]),0)
            self.assertLessEqual(int(limited.headers["retry-after"]),86400)
        for i in range(10,20):
            with patch("backend.workers_chat.time.time",return_value=now+i*61):
                self.assertTrue(workers_chat.reserve(self.path,"synthetic-other"))
        with patch("backend.workers_chat.time.time",return_value=now+20*61):
            limited=self.post(self.turn());self.assertEqual(limited.status_code,429)
            self.assertEqual(limited.headers["x-danduri-ai-reason"],"global_day")
            self.assertNotIn(own,str(limited.headers));self.assertNotIn("private-space",limited.text)
            self.provider.assert_not_awaited()
        self.assertEqual(workers_chat.quota_limits(),(10,20,2))

    def test_quota_independent_and_output_guard(self):
        now=2000000000
        with patch("backend.workers_chat.time.time",return_value=now):
            for i in range(10):
                with patch("backend.workers_chat.time.time",return_value=now+i*61):
                    self.assertTrue(workers_chat.reserve(self.path,"seat-a"))
            with patch("backend.workers_chat.time.time",return_value=now+10*61):
                self.assertFalse(workers_chat.reserve(self.path,"seat-a"))
            for i in range(10,20):
                with patch("backend.workers_chat.time.time",return_value=now+i*61):
                    self.assertTrue(workers_chat.reserve(self.path,"seat-b"))
            with patch("backend.workers_chat.time.time",return_value=now+20*61):
                self.assertFalse(workers_chat.reserve(self.path,"seat-c"))
        p=self.turn()
        self.provider.return_value="<script>"
        # Use independent quota DB for malformed response validation.
        extra=Path(self.enterContext(TemporaryDirectory())) / "fresh.db"
        with patch.object(main,"CACHE",extra):
            self.assertEqual(self.post(p).status_code,503)

    def test_failure_categories_never_include_request_or_text(self):
        with patch.object(workers_chat, "reserve", side_effect=RuntimeError("private")):
            with self.assertLogs(workers_chat.log, level="WARNING") as captured:
                self.assertEqual(self.post(self.turn()).status_code, 503)
            self.assertEqual([r.getMessage() for r in captured.records],
                             ["workers_chat failure=quota_storage"])
        with patch.object(workers_chat, "reserve", return_value=True):
            for failure, category in [
                (httpx.HTTPStatusError("private", request=httpx.Request("POST", ORIGIN),
                                      response=httpx.Response(403)), "http_403"),
                (httpx.ReadTimeout("private"), "timeout"),
                (httpx.ConnectError("private"), "transport"),
                (KeyError("private"), "invalid_response"),
            ]:
                self.provider.side_effect = failure
                with self.assertLogs(workers_chat.log, level="WARNING") as captured:
                    self.assertEqual(self.post(self.turn()).status_code, 503)
                self.assertEqual([r.getMessage() for r in captured.records],
                                 ["workers_chat failure=" + category])

    def test_http_serializer(self):
        transport=AsyncMock()
        transport.__aenter__.return_value=transport
        transport.post.return_value=httpx.Response(200,request=httpx.Request("POST",ORIGIN),
              json={"object":"chat.completion","choices":[{"index":0,"finish_reason":"stop","message":{"role":"assistant","content":"따뜻한 차를 마셔 보세요.","reasoning_content":None}}],"usage":{"prompt_tokens":38,"completion_tokens":12}})
        import asyncio
        with patch("backend.workers_chat.httpx.AsyncClient",return_value=transport):
            settings=("a"*32,"synthetic")
            messages=[{"role":"user","content":"차를 마실까요?"}]
            self.assertEqual(asyncio.run(self.provider_original(settings,messages)),"따뜻한 차를 마셔 보세요.")
        sent=transport.post.await_args
        self.assertEqual(sent.args[0],"https://api.cloudflare.com/client/v4/accounts/"+"a"*32+"/ai/v1/chat/completions")
        self.assertFalse(sent.kwargs["json"]["store"])
        self.assertEqual(sent.kwargs["json"]["max_completion_tokens"],160)
        self.assertEqual(sent.kwargs["json"]["messages"],messages)
        self.assertEqual(sent.kwargs["json"]["chat_template_kwargs"], {"enable_thinking": False})
        self.assertEqual(sent.kwargs["json"]["model"], workers_chat.MODEL)
        self.assertEqual(sent.kwargs["json"]["tool_choice"], "none")
        self.assertEqual(sent.kwargs["json"]["options"], {"rejectIfBusy": True})
        transport.post.assert_awaited_once()

    def test_provider_response_classes_and_no_reasoning_or_private_leak(self):
        # Actual provider serialization/parser + endpoint, with no network.
        def standard(message, finish="stop"):
            return {"object": "chat.completion", "choices": [{"index": 0,
                    "finish_reason": finish, "message": {"role": "assistant", **message}}]}
        transport = AsyncMock()
        transport.__aenter__.return_value = transport
        self.provider.side_effect = self.provider_original
        private = "PRIVATE-DO-NOT-LOG"
        raw_cases = [
            ("oversized", b"a" * 65537),
            ("envelope_json", ("bad json " + private).encode()),
            ("envelope_json", b'{"choices":[],"choices":[]}'),
        ]
        json_cases = [
            ("shape", {"result": {"response": private}}),
            ("shape", standard({"content": [{"text": private}]})),
            ("shape", standard({"role": "tool", "content": private})),
            ("finish_length", standard({"content": "짧은 답변", "reasoning_content": private}, "length")),
            ("finish_other", standard({"content": "짧은 답변"}, "unexpected")),
            ("tool_calls", standard({"content": "짧은 답변", "tool_calls": [{"id": private}]})),
            ("tool_calls", standard({"content": "짧은 답변"}, "function_call")),
            ("tool_calls", standard({"content": "짧은 답변", "function_call": {"name": private}})),
            ("refusal", standard({"content": "짧은 답변", "refusal": private})),
            ("refusal", standard({"content": "짧은 답변"}, "content_filter")),
            ("reasoning_only", standard({"content": None, "reasoning_content": private})),
            ("reasoning_only", standard({"content": "", "reasoning": private})),
            ("empty", standard({"content": " \n\t "})),
            ("unsafe_marker", standard({"content": "<think>" + private + "</think>"})),
            ("unsafe_marker", standard({"content": "<script>" + private + "</script>"})),
            ("unsafe_marker", standard({"content": "전화번호 010-1234-1234"})),
            ("unsafe_marker", standard({"content": "https://fixture.invalid/" + private})),
            ("unsafe_length", standard({"content": "가" * 401})),
            ("unsafe_normalization", standard({"content": "전각 Ａ를 보내요"})),
        ]
        raw_cases += [(category, json.dumps(payload, ensure_ascii=False).encode())
                      for category, payload in json_cases]
        with patch("backend.workers_chat.httpx.AsyncClient", return_value=transport), \
                patch.object(workers_chat, "reserve", return_value=True):
            for category, raw in raw_cases:
                with self.subTest(category=category):
                    transport.post.return_value = httpx.Response(
                        200, request=httpx.Request("POST", ORIGIN), content=raw)
                    with self.assertLogs(workers_chat.log, level="WARNING") as captured:
                        rejected = self.post(self.turn())
                    self.assertEqual(rejected.status_code, 503)
                    self.assertEqual(rejected.json(), {"detail": "unavailable"})
                    self.assertEqual([r.getMessage() for r in captured.records],
                                     ["workers_chat failure=response_" + category +
                                  (" path=prose check=secret" if category == "unsafe_marker" else "")])
            # Only final content is returned/signed. Reasoning and usage are
            # never exposed or copied to subsequent provider requests.
            transport.post.return_value = httpx.Response(200,
                request=httpx.Request("POST", ORIGIN),
                json=standard({"content": "따뜻하게\n차 한 잔 어때요?", "reasoning_content": private}))
            accepted = self.post(self.turn())
            self.assertEqual(accepted.status_code, 200)
            self.assertEqual(accepted.json()["reply"], "따뜻하게 차 한 잔 어때요?")
            self.assertEqual(set(accepted.json()), {"reply", "proof"})
            self.assertNotIn(private, accepted.text)
        self.assertEqual(transport.post.await_count, len(raw_cases) + 1, "no hidden retry")

    # Capture production function before the setUp mock.
    provider_original = staticmethod(workers_chat.complete)
