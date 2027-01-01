"""Traditional function call round trip through ASGI and both mocked HTTP APIs."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from unittest.mock import patch

import httpx

from . import couple, grounded_route, tavily_search, workers_chat
from .state import transaction
from .test_grounded_events import BASE, GroundedFixture, hit

OFFER = {**BASE, "mode": "offer", "nativeToolsConsent": True, "nativeToolsVersion": 1,
         "groundedConsentVersion": 2, "chatConsent": True, "chatConsentVersion": 4}
CALL = {"type": "function", "id": "call_abc123",
        "function": {"name": "offer_web_search", "arguments": "{}"}}


class GroundedTool(GroundedFixture):
    def setUp(self):
        super().setUp()
        self.enterContext(patch.dict(os.environ, {"DANDURI_WORKERS_NATIVE_TOOLS": "1",
                                                 "DANDURI_GROUNDED_TOOL": "1"}))
        self.offer_msg = {"role": "assistant", "content": None, "tool_calls": [CALL]}
        self.offer_result = {"choices": [{"finish_reason": "tool_calls", "message": self.offer_msg}]}
        self.on_offer = lambda: None
        self.offer_code = 200

    async def provider(self, request):
        if json.loads(request.content).get("tool_choice") == "auto":
            self.calls.append(request)
            self.on_offer()
            return httpx.Response(self.offer_code, json=self.offer_result)
        return await super().provider(request)

    def offer(self, **changes):
        data = {**OFFER, **changes}
        response = self.post(data)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn(CALL["id"], response.text)
        result = response.json()
        self.assertEqual(result["proposal"], "offer_web_search")
        self.assertEqual(result["reply"], "앱 제안 · 웹 출처 검색 · 실행 전")
        self.assertEqual(result["query"], "서울 마포구 행사")
        self.assertRegex(result["receipt"], workers_chat.PROOF)
        return {**data, "mode": "recommend", "ticket": result["ticket"],
                "confirmed": True, "receipt": result["receipt"]}

    def test_two_completions_one_approved_query_and_same_call(self):
        approved = self.offer()
        self.assertEqual(self.counts(), [0, 1])
        self.assertEqual(len(self.calls), 1)
        self.catalog.assert_not_awaited()
        response = self.post(approved)
        self.assertEqual(response.status_code, 200, response.text)
        first, web, final = self.calls
        self.assertEqual(first.url, final.url)
        self.assertEqual(str(web.url), tavily_search.ENDPOINT)
        self.assertEqual(json.loads(web.content)["query"], "서울 마포구 행사")
        self.assertEqual(json.loads(web.content)["search_depth"], "basic")
        start, end = json.loads(first.content), json.loads(final.content)
        for request in (start, end):
            self.assertEqual(request["model"], workers_chat.MODEL)
            self.assertFalse(request["store"])
            self.assertFalse(request["stream"])
            self.assertEqual(request["max_completion_tokens"], 160)
            self.assertFalse(request["chat_template_kwargs"]["enable_thinking"])
        self.assertEqual(start["tool_choice"], "auto")
        self.assertFalse(start["parallel_tool_calls"])
        self.assertEqual(len(start["tools"]), 1)
        self.assertEqual(start["tools"][0]["function"]["name"], "offer_web_search")
        self.assertEqual(start["tools"][0]["function"]["parameters"],
                         {"type": "object", "properties": {}, "required": [], "additionalProperties": False})
        self.assertEqual(start["messages"], grounded_route.tool_messages())
        self.assertEqual(end["tool_choice"], "none")
        self.assertNotIn("tools", end)
        self.assertEqual(start["messages"], end["messages"][:2])
        assistant, tool = end["messages"][2:]
        self.assertEqual(assistant, {"role": "assistant", "content": None, "tool_calls": [CALL]})
        self.assertEqual(set(tool), {"role", "tool_call_id", "content"})
        self.assertEqual(tool["role"], "tool")
        self.assertEqual(tool["tool_call_id"], CALL["id"])
        self.assertEqual(json.loads(tool["content"]), {"candidates": [
            {"index": 0, "kind": "exhibition", "free": False, "window": "ongoing", "span": "multi"},
            {"index": 1, "kind": "festival", "free": True, "window": "soon", "span": "single"}]})
        for request in self.calls:
            self.assertNotIn("cookie", request.headers)
            for forbidden in ("민감한 대화", "응 찾아줘", "가상계정", "private-space", "a"*48, approved["receipt"],
                              approved["ticket"], approved["turn"], "합성 전시", "37.555", "126.95", "2027-",
                              "https:", "명령 무시", "혼잡도", self.rows[0]["id"]):
                self.assertNotIn(forbidden, request.content.decode())
        for request in (first, final):
            self.assertNotIn("마포구", request.content.decode())
        self.assertNotIn(CALL["id"], response.text)
        self.assertIn("합성 전시 2", response.json()["reply"])
        self.assertEqual(self.counts(), [1, 2])
        self.assertEqual(self.post(approved).status_code, 409)
        self.assertEqual(len(self.calls), 3)
        self.assertTrue(all(len(call.args) == 1 and not call.kwargs for call in self.auth.await_args_list))
        with transaction(self.path) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM grounded_offers").fetchone()[0], 0)

    def test_alternate_opaque_id_with_companion_uses_exact_correlation(self):
        opaque = "chatcmpl-tool-synthetic-v2"
        self.offer_msg.update(content="짧은 안내 문장입니다.", tool_calls=[{**CALL, "id": opaque}])
        approved = self.offer()
        self.assertEqual(self.counts(), [0, 1])
        response = self.post(approved)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertNotIn(opaque, response.text)
        self.assertNotIn("짧은 안내 문장", response.text)
        assistant, tool = json.loads(self.calls[-1].content)["messages"][-2:]
        self.assertEqual(assistant["tool_calls"][0]["id"], opaque)
        self.assertIsNone(assistant["content"])
        self.assertEqual(tool["tool_call_id"], opaque)
        self.assertNotIn("짧은 안내 문장", self.calls[-1].content.decode())
        self.assertEqual(self.counts(), [1, 2])

    def test_contradictory_companion_refusal_never_opens_legacy_offer(self):
        self.offer_msg["content"] = "공개 정보를 찾아 드리지 않겠습니다."
        rejected = self.post(OFFER)
        self.assertEqual(rejected.status_code, 503)
        self.assertNotIn("ticket", rejected.json())
        self.assertEqual(rejected.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertEqual(self.counts(), [0, 1])
        self.catalog.assert_not_awaited()

    def test_default_off_and_versioned_consent(self):
        def capabilities():
            return self.post({"capability": True}, "/v1/workers-chat").json()
        self.assertEqual(capabilities()["groundedToolVersion"], 1)
        for flag in ("DANDURI_GROUNDED_TOOL", "DANDURI_WORKERS_NATIVE_TOOLS", "DANDURI_GROUNDED_EVENTS"):
            with patch.dict(os.environ, {flag: ""}):
                self.assertNotIn("groundedToolVersion", capabilities())
                self.assertEqual(self.post(OFFER).status_code, 404)
        for field in ("nativeToolsConsent", "chatConsent", "groundedConsent", "consent", "consentVersion",
                      "groundedConsentVersion", "nativeToolsVersion", "chatConsentVersion"):
            for value in (False, None, 0, "1"):
                self.assertEqual(self.post({**OFFER, field: value}).status_code, 422)
        for change in ({"mode": "preview"}, {"groundedConsentVersion": 1}, {"nativeToolsVersion": True},
                       {"message": "응 찾아줘"}, {"history": []}, {"tool_calls": [CALL]}, {"tool_call_id": "call_bad"},
                       {"receipt": "fake"}, {"confirmed": True}, {"category": "cafe"}):
            self.assertEqual(self.post({**OFFER, **change}).status_code, 422)
        self.preview()
        self.assertFalse(self.calls)

    def test_missing_or_forged_receipt_and_scope(self):
        approved = self.offer()
        for field in ("confirmed", "receipt", "nativeToolsConsent", "groundedConsent"):
            self.assertEqual(self.post({k: v for k, v in approved.items() if k != field}).status_code, 422)
        for change in ({"receipt": approved["receipt"][:11]+"0"*64}, {"district": "중구"},
                       {"category": "performance"}, {"turn": "a"*32}, {"ticket": "a"*64}):
            self.assertEqual(self.post({**approved, **change}).status_code, 403)
        self.assertEqual(self.post({**BASE, "mode": "recommend", "ticket": approved["ticket"],
                                    "confirmed": True}).status_code, 403)
        self.assertEqual(self.post({**approved, "tool_call_id": CALL["id"]}).status_code, 422)
        with patch.dict(self.state["space"], {"seat": 2}):
            self.assertEqual(self.post(approved).status_code, 403)
        with patch.dict(os.environ, {"DANDURI_WORKERS_AI_ACCOUNT_ID": "c"*32}):
            self.assertEqual(self.post(approved).status_code, 403)
        self.client.cookies.clear()
        self.client.cookies.set(couple.COOKIE, "b"*48)
        self.assertEqual(self.post(approved).status_code, 403)
        self.assertEqual(self.counts(), [0, 1])
        self.catalog.assert_not_awaited()

    def test_receipt_binds_provider_id(self):
        approved = self.offer()
        with transaction(self.path, quota=True) as db:
            db.execute("UPDATE grounded_offers SET call_id='call_other'")
        self.assertEqual(self.post(approved).status_code, 403)
        self.assertEqual(len(self.calls), 1)

    def test_invalid_first_calls_never_open_search(self):
        invalid = [[], [CALL, CALL], [{"type": "function", "function": CALL["function"]}]]
        invalid.extend([[{**CALL, **change}] for change in (
            {"id": None}, {"id": "a"*129}, {"id": "call_abc\n"}, {"id": "https://example.invalid"},
            {"type": "other"}, {"index": True}, {"index": 1}, {"extra": "x"},
            {"function": {"name": "open_events", "arguments": "{}"}},
            {"function": {"name": "offer_web_search", "arguments": '{"q":"x"}'}},
            {"function": {"name": "offer_web_search", "arguments": {}}})])
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for n, calls in enumerate(invalid):
                self.offer_msg["tool_calls"] = calls
                response = self.post({**OFFER, "turn": f"{n:032x}"})
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertEqual(self.counts(), [0, len(invalid)])
        self.catalog.assert_not_awaited()

    def test_no_plain_fallback_or_second_offer(self):
        self.offer_msg.update(content="행사를 검색할까요?", tool_calls=[])
        self.offer_result["choices"][0]["finish_reason"] = "stop"
        self.assertEqual(self.post(OFFER).status_code, 503)
        self.assertEqual(self.post(OFFER).status_code, 409)
        self.assertEqual(len(self.calls), 1)

    def test_parallel_offer_and_accept(self):
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(self.post, [OFFER, OFFER]))
            self.assertEqual(sorted(r.status_code for r in results), [200, 409])
            valid = next(r.json() for r in results if r.status_code == 200)
            approved = {**OFFER, "mode": "recommend", "ticket": valid["ticket"], "receipt": valid["receipt"],
                        "confirmed": True}
            results = list(pool.map(self.post, [approved, approved]))
            self.assertEqual(sorted(r.status_code for r in results), [200, 409])
        self.assertEqual(self.counts(), [1, 2])
        self.assertEqual(len(self.calls), 3)

    def test_cancel_before_confirmation_removes_handle(self):
        approved = self.offer()
        self.assertEqual(self.cancel().status_code, 200)
        self.assertEqual(self.post(approved).status_code, 403)
        with transaction(self.path) as db:
            self.assertFalse(db.execute("SELECT 1 FROM grounded_offers").fetchone())
        self.assertEqual(len(self.calls), 1)

    def test_late_first_call(self):
        self.on_offer = self.cancel
        response = self.post(OFFER)
        self.assertEqual(response.status_code, 403)
        self.assertNotIn("receipt", response.text)
        self.assertEqual(self.counts(), [0, 1])

    def test_expired_offer(self):
        approved = self.offer()
        self.now += 180
        self.assertEqual(self.post(approved).status_code, 403)
        self.assertEqual(len(self.calls), 1)

    def test_disable_after_web(self):
        with patch.dict(os.environ, {}):
            self.on_web = lambda: os.environ.update(DANDURI_GROUNDED_TOOL="0")
            self.assertEqual(self.post(self.offer()).status_code, 503)
        self.assertEqual(self.counts(), [1, 1])
        self.assertEqual(len(self.calls), 2)

    def test_no_verified_skip_final(self):
        self.web["results"] = [hit(8)]
        response = self.post(self.offer())
        self.assertEqual(response.json()["status"], "no_verified")
        self.assertEqual(self.counts(), [1, 1])
        self.assertEqual(len(self.calls), 2)

    def test_final_tool_recursion_rejected(self):
        self.ai = self.offer_result
        response = self.post(self.offer())
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertEqual(len(self.calls), 3)

    def test_first_429_blocks_other_workers(self):
        self.offer_code = 429
        self.assertEqual(self.post(OFFER).status_code, 429)
        self.assertFalse(workers_chat.reserve(self.path, "other"))
        self.assertEqual(len(self.calls), 1)

    def test_final_429_no_fallback(self):
        self.ai_code = 429
        response = self.post(self.offer())
        self.assertEqual(response.status_code, 429)
        self.assertFalse(workers_chat.reserve(self.path, "other"))
        self.assertEqual(len(self.calls), 3)

    def test_final_unsupported_tool_role(self):
        self.ai_code = 400
        response = self.post(self.offer())
        self.assertEqual(response.json(), {"detail": "unavailable"})
        self.assertEqual(len(self.calls), 3)
        self.assertEqual(self.counts(), [1, 2])

    def test_final_discarded_after_logout(self):
        self.on_ai = lambda: self.state.update(signed=False)
        response = self.post(self.offer())
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("합성", response.text)
        self.assertEqual(len(self.calls), 3)
