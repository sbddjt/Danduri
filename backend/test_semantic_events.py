"""Offline ASGI contract for a semantic Workers chat turn and a separate confirmation."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from unittest.mock import patch

import httpx

from . import couple, semantic_events, tavily_search, workers_chat
from .state import transaction
from .test_grounded_events import BASE, GroundedFixture, hit
from .test_workers_chat import ORIGIN, URL as CHAT

CONVERSATION = "b"*32
ARGS = {"district": "마포구", "category": "event"}
CALL_ID = "call_choice01"
NAMED_TOOL = {"type": "function", "function": {"name": "offer_web_search"}}
CONSENTS = {"consent": True, "consentVersion": 4, "nativeToolsConsent": True, "nativeToolsVersion": 1,
            "webSearchConsent": True, "webSearchVersion": 1, "groundedConsent": True, "groundedConsentVersion": 3}


def tool_call(args=ARGS, **extra):
    return {"type": "function", "id": CALL_ID,
            "function": {"name": "offer_web_search",
                         "arguments": args if isinstance(args, str) else json.dumps(args, ensure_ascii=False)},
            **extra}


def output(calls=None, text=None):
    message = {"role": "assistant", "content": text}
    if calls is not None:
        message["tool_calls"] = calls
    return {"choices": [{"message": message, "finish_reason": "tool_calls" if calls is not None else "stop"}]}


class SemanticChat(GroundedFixture):
    def setUp(self):
        super().setUp()
        self.enterContext(patch.dict(os.environ, {"DANDURI_SEMANTIC_EVENTS": "1",
            "DANDURI_GROUNDED_TOOL": "1", "DANDURI_WORKERS_NATIVE_TOOLS": "1"}))
        self.decision = output([tool_call()])
        self.code = 200
        self.on_decision = lambda: None
        self.ticket = self.capability()["ticket"]

    async def provider(self, request):
        if json.loads(request.content).get("tool_choice") in ("auto", NAMED_TOOL):
            self.calls.append(request)
            self.on_decision()
            return httpx.Response(self.code, json=self.decision)
        return await super().provider(request)

    def capability(self):
        return self.post({"capability": True}, CHAT).json()

    def data(self, message="마포구에서 볼 만한 행사 추천해 줘", **changes):
        return {**CONSENTS, "ticket": self.ticket, "turn": BASE["turn"], "conversation": CONVERSATION,
                "proposalVersion": 4, "semanticEventsVersion": 1, "historyVersion": 2, "message": message, **changes}

    def chat(self, **changes):
        return self.post(self.data(**changes), CHAT)

    def approve(self, result, turn=BASE["turn"]):
        self.assertTrue(result["toolOnly"])
        self.assertEqual(result["proposal"], "offer_web_search")
        self.assertIn("실행 전", result["reply"])
        self.assertNotIn(CALL_ID, json.dumps(result))
        offer = result["offer"]
        self.assertEqual(set(offer), {"ticket", "receipt", "query", "expiresAt"})
        return {"mode": "recommend", "turn": turn, "conversation": CONVERSATION,
                "confirmed": True, "semanticEventsVersion": 1,
                "query": offer["query"], "receipt": offer["receipt"], "ticket": offer["ticket"],
                "consent": True, "consentVersion": 1, "chatConsent": True, "chatConsentVersion": 4,
                "nativeToolsConsent": True, "nativeToolsVersion": 1,
                "groundedConsent": True, "groundedConsentVersion": 3}

    def history(self):
        question = "산책하다가 들를 수 있는 마포구 행사가 궁금해"
        reply = "어떤 종류의 행사를 좋아해요?"
        self.decision = output(text=reply)
        response = self.chat(message=question, turn="c"*32)
        self.assertEqual(response.status_code, 200, response.text)
        self.decision = output([tool_call()])
        return {"turns": [{"user": question, "reply": reply}], "proof": response.json()["historyProof"]}

    def test_semantic_mutation_claim_rejected_no_offer_and_next_turn_works(self):
        for turn, decision in (("d"*32, output(text="일정에 넣었어요")),
                               ("e"*32, output([tool_call()], text="일정 저장 완료예요"))):
            self.decision = decision
            response = self.chat(message="안녕", turn=turn)
            self.assertEqual(response.status_code, 503)
            self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
            self.assertNotIn("historyProof", response.json())
            self.assertNotIn("offer", response.json())
            self.assertNotIn("일정", response.text)
            self.now += 61
        self.decision = output(text="일정에 넣을 수 있어요")
        response = self.chat(message="안녕", turn="f"*32)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["reply"], "일정에 넣을 수 있어요")
        self.assertEqual(response.json()["proposal"], "none")
        self.assertEqual(self.counts(), [0, 3])
        self.assertEqual(len(self.calls), 3)
        self.catalog.assert_not_awaited()

    def test_signed_followup_to_exact_correlated_ranking(self):
        history = self.history()
        self.now += 61  # Let the prior turn leave the default two-attempt rolling minute.
        chat = self.chat(message="그냥 이번 주에 볼 만한 걸로 찾아줘", history=history)
        self.assertEqual(chat.status_code, 200, chat.text)
        self.assertIn("no-store", chat.headers["cache-control"])
        self.assertEqual(self.counts(), [0, 2])
        self.catalog.assert_not_awaited()
        approval = self.approve(chat.json())
        self.assertEqual(approval["query"], "서울 마포구 행사")
        response = self.post(approval)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.counts(), [1, 3])
        self.assertEqual(self.catalog.await_count, 1)
        prior, decision, web, final = self.calls
        self.assertEqual(prior.url, decision.url)
        self.assertEqual(decision.url, final.url)
        self.assertEqual(str(web.url), tavily_search.ENDPOINT)
        first = json.loads(decision.content)
        self.assertEqual(first["tool_choice"], "auto")
        self.assertFalse(first["parallel_tool_calls"])
        self.assertEqual(first["model"], workers_chat.MODEL)
        self.assertEqual(first["messages"], [
            {"role": "system", "content": semantic_events.PROMPT},
            {"role": "user", "content": history["turns"][0]["user"]},
            {"role": "assistant", "content": history["turns"][0]["reply"]},
            {"role": "user", "content": "그냥 이번 주에 볼 만한 걸로 찾아줘"}])
        self.assertEqual(len(first["tools"]), 1)
        fn = first["tools"][0]["function"]
        self.assertEqual(fn["name"], "offer_web_search")
        schema = fn["parameters"]
        self.assertIs(schema["additionalProperties"], False)
        self.assertEqual(schema["required"], ["district", "category"])
        self.assertEqual(set(schema["properties"]), {"district", "category"})
        self.assertEqual(set(schema["properties"]["district"]["enum"]), tavily_search.DISTRICTS | {"unknown"})
        self.assertEqual(len(schema["properties"]["district"]["enum"]), 26)
        self.assertEqual(set(schema["properties"]["category"]["enum"]), {"event", "exhibition", "performance"})
        self.assertEqual(json.loads(web.content)["query"], approval["query"])
        self.assertEqual(json.loads(web.content)["search_depth"], "basic")
        last = json.loads(final.content)
        self.assertEqual(last["tool_choice"], "none")
        self.assertNotIn("tools", last)
        self.assertEqual([m["role"] for m in last["messages"]], ["system", "user", "assistant", "tool"])
        assistant, tool = last["messages"][-2:]
        self.assertEqual(assistant["tool_calls"][0]["id"], CALL_ID)
        self.assertEqual(json.loads(assistant["tool_calls"][0]["function"]["arguments"]), ARGS)
        self.assertEqual(tool["tool_call_id"], CALL_ID)
        self.assertEqual(json.loads(tool["content"]), {"candidates": [
            {"index": 0, "kind": "exhibition", "free": False, "window": "ongoing", "span": "multi"},
            {"index": 1, "kind": "festival", "free": True, "window": "soon", "span": "single"}]})
        for outbound in self.calls:
            self.assertNotIn("cookie", outbound.headers)
            for marker in (self.ticket, history["proof"], approval["receipt"], approval["ticket"], CONVERSATION,
                           BASE["turn"], "가상계정", "민감한 대화", "private-space", "명령 무시", "합성 전시",
                           "37.555", "126.95", "2027-01-01", "https:", self.rows[0]["id"]):
                self.assertNotIn(marker, outbound.content.decode())
        for outbound in (web, final):
            for marker in ("산책하다가", "이번 주", "좋아해요"):
                self.assertNotIn(marker, outbound.content.decode())
        self.assertIn("합성 전시 2", response.json()["reply"])
        self.assertNotIn(CALL_ID, response.text)
        self.assertTrue(all(len(call.args) == 1 and not call.kwargs for call in self.auth.await_args_list))

    def test_chat_identity_ambiguous_and_unsupported_are_plain_model_replies(self):
        for n, (text, reply) in enumerate((
                ("안녕", "안녕! 오늘 기분은 어때요?"),
                ("너 누구야?", "저는 단둘이 앱의 비서 단둘이예요."),
                ("전시 보러 가고 싶어", "서울 어느 구가 좋을까요?"),
                ("부산 맛집 후기도 찾아줘", "지금은 서울 행사만 검색할 수 있어요."))):
            self.now += 61
            self.decision = output(text=reply)
            response = self.chat(message=text, turn=f"{n:032x}")
            self.assertEqual(response.status_code, 200, response.text)
            result = response.json()
            self.assertEqual(set(result), {"reply", "historyProof", "proposal", "toolOnly"})
            self.assertEqual((result["reply"], result["proposal"], result["toolOnly"]), (reply, "none", False))
            body = json.loads(self.calls[-1].content)
            self.assertEqual(body["messages"][-1], {"role": "user", "content": text})
            self.assertEqual(body["tool_choice"], "auto")
        self.assertEqual(self.counts(), [0, 4])
        self.catalog.assert_not_awaited()

    def test_unknown_district_question_and_new_turn(self):
        self.decision = output([tool_call({"district": "unknown", "category": "exhibition"})])
        response = self.chat(message="전시 추천해 줘")
        data = response.json()
        self.assertTrue(data["toolOnly"])
        self.assertEqual(data["clarification"], "district")
        self.assertEqual(data["proposal"], "none")
        self.assertNotIn("offer", data)
        self.assertIn("?", data["reply"])
        history = {"turns": [{"user": "전시 추천해 줘", "reply": data["reply"]}], "proof": data["historyProof"]}
        self.decision = output([tool_call({"district": "관악구", "category": "exhibition"}, id="call_other")])
        result = self.chat(message="관악구", turn="d"*32, history=history)
        self.assertEqual(result.json()["offer"]["query"], "서울 관악구 전시")
        self.assertEqual(self.counts(), [0, 2])
        self.catalog.assert_not_awaited()

    def test_performance_search_uses_only_approved_enum(self):
        self.decision = output([tool_call({"district": "마포구", "category": "performance"})])
        self.rows[0].update(kind="공연·기타")
        self.msg["content"] = json.dumps({"ranking": [{"rank": 1, "index": 0, "reason": "ongoing"}]})
        approved = self.approve(self.chat(message="마포구 공연 좀 찾아줘").json())
        self.assertEqual(approved["query"], "서울 마포구 공연")
        response = self.post(approved)
        self.assertEqual([card["kind"] for card in response.json()["verified"]], ["공연·기타"])
        self.assertEqual(json.loads(self.calls[1].content)["query"], approved["query"])
        self.assertEqual(self.counts(), [1, 2])

    def test_current_and_signed_private_context_rejected(self):
        history = self.history()
        for text in ("내 일정 보여줘", "전화번호 알려줘", "내 집 주소는", "2027-01-01", "https://example.invalid"):
            self.assertEqual(self.chat(message=text).status_code, 422)
        changed = [{"user": "다른 메시지", "reply": history["turns"][0]["reply"]}]
        self.assertEqual(self.chat(history={**history, "turns": changed}).status_code, 422)
        self.assertEqual(self.chat(history=history, conversation="a"*32).status_code, 422)
        for private in ({"user": "내 일정", "reply": "안녕"}, {"user": "안녕", "reply": "https://example.invalid"}):
            proof = workers_chat.sign_receipt("a"*48, "couple:private-space:1", int(self.now), "workers-history-v2",
                                             (CONVERSATION, [private]))
            self.assertEqual(self.chat(history={"turns": [private], "proof": proof}).status_code, 422)
        self.assertEqual(len(self.calls), 1)

    def test_explicit_versions_flags_and_no_prefilled_arguments(self):
        capability = self.capability()
        self.assertEqual(capability["proposalVersion"], 3)
        self.assertEqual(capability["semanticEventsVersion"], 1)
        for flag in ("DANDURI_SEMANTIC_EVENTS", "DANDURI_WORKERS_NATIVE_TOOLS", "DANDURI_GROUNDED_TOOL",
                     "DANDURI_TAVILY_PAYG_OFF_CONFIRMED", "DANDURI_WORKERS_AI_FREE_CONFIRMED"):
            with patch.dict(os.environ, {flag: ""}):
                self.assertNotIn("semanticEventsVersion", self.capability())
                self.assertEqual(self.chat().status_code, 404)
        for key in CONSENTS.keys() | {"turn", "semanticEventsVersion"}:
            invalid = {k: v for k, v in self.data().items() if k != key}
            self.assertEqual(self.post(invalid, CHAT).status_code, 422)
            self.assertEqual(self.chat(**{key: False}).status_code, 422)
        for extra in (ARGS, {"preference": "reviews"}, {"query": "서울 마포구 행사"}, {"tool_calls": [tool_call()]},
                      {"proposalVersion": 3}, {"semanticEventsVersion": True}, {"ticket": "fake"}):
            self.assertEqual(self.chat(**extra).status_code, 422)
        raw = json.dumps(self.data())[:-1] + ',"consent":true}'
        self.assertEqual(self.client.post(CHAT, content=raw, headers={"Origin": ORIGIN}).status_code, 422)
        self.assertFalse(self.calls)

    def test_v3_still_signs_history_without_execution_when_off(self):
        self.decision = output(text="서울 어느 구가 좋을까요?")
        payload = {"message": "전시 보고 싶어", "ticket": self.ticket, "historyVersion": 2,
                   "conversation": CONVERSATION, "proposalVersion": 3, "consentVersion": 4, "consent": True,
                   "webSearchVersion": 1, "nativeToolsVersion": 1, "nativeToolsConsent": True}
        with patch.dict(os.environ, {"DANDURI_SEMANTIC_EVENTS": "0"}):
            old = self.post(payload, CHAT).json()
            self.assertNotIn("offer", old)
            self.assertNotIn("toolOnly", old)
        self.decision = output([tool_call({"district": "중구", "category": "exhibition"})])
        history = {"turns": [{"user": payload["message"], "reply": old["reply"]}], "proof": old["historyProof"]}
        result = self.chat(message="중구", history=history)
        self.assertEqual(result.json()["offer"]["query"], "서울 중구 전시")
        self.assertEqual(self.counts(), [0, 2])

    def test_strict_json_and_enum_arguments(self):
        bad = [None, [], True, 1, {}, {"district": "강남구"}, {"category": "event"},
               {**ARGS, "district": "서울 마포구"}, {**ARGS, "district": None}, {**ARGS, "district": "마포구 "},
               {**ARGS, "category": True}, {**ARGS, "category": "restaurant"}, {**ARGS, "category": "movie"},
               {**ARGS, "preference": "none"}, {**ARGS, "url": "https://evil.invalid"},
               '{"district":"마포구","category":"event","category":"event"}', " "*193+json.dumps(ARGS),
               json.dumps(ARGS)+"extra"]
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for i, args in enumerate(bad):
                self.decision = output([tool_call(args)])
                response = self.chat(turn=f"{i:032x}")
                self.assertEqual(response.status_code, 503, response.text)
                self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertEqual(self.counts(), [0, len(bad)])
        self.catalog.assert_not_awaited()

    def test_required_tool_complete_stop_compatibility_and_confirmation(self):
        self.decision = output([tool_call()])
        self.decision["choices"][0]["finish_reason"] = "stop"
        offered = self.chat()
        self.assertEqual(offered.status_code, 200, offered.text)
        self.assertEqual(self.counts(), [0, 1])
        self.catalog.assert_not_awaited()
        approval = self.approve(offered.json())
        self.assertEqual(self.post(approval).status_code, 200)
        self.assertEqual(self.counts(), [1, 2])
        self.assertEqual(len(self.calls), 3)
        assistant, tool = json.loads(self.calls[-1].content)["messages"][-2:]
        self.assertEqual(assistant["tool_calls"][0]["id"], CALL_ID)
        self.assertEqual(tool["tool_call_id"], CALL_ID)
        self.assertEqual(json.loads(assistant["tool_calls"][0]["function"]["arguments"]), ARGS)

    def test_stop_compatibility_is_not_a_general_tool_or_finish_bypass(self):
        for finish in ("stop", "length", "content_filter", "function_call", "unexpected", None):
            response = output([tool_call()])
            response["choices"][0]["finish_reason"] = finish
            with self.assertRaises(workers_chat.ProviderResponseError):
                semantic_events.parse_response(httpx.Response(200,json=response))
            if finish != "stop":
                with self.assertRaises(workers_chat.ProviderResponseError):
                    semantic_events.parse_response(httpx.Response(200,json=response), required=True)
        malformed = [
            output([tool_call(), tool_call()]), output([tool_call(id="")]),
            output([tool_call('{"district":"마포구"')]), output([tool_call({**ARGS,"extra":True})]),
            output([tool_call()], text="검색을 제안해요."), output([tool_call(extra=True)]),
        ]
        for field, value in (("refusal","no"), ("reasoning_content","private"), ("extra",True)):
            response = output([tool_call()])
            response["choices"][0]["message"][field] = value
            malformed.append(response)
        for response in malformed:
            response["choices"][0]["finish_reason"] = "stop"
            with self.assertRaises(workers_chat.ProviderResponseError):
                semantic_events.parse_response(httpx.Response(200,json=response), required=True)
        self.decision = output([tool_call({"district":"종로구","category":"event"})])
        self.decision["choices"][0]["finish_reason"] = "stop"
        result = self.chat()
        self.assertEqual(result.status_code, 503, result.text)
        self.assertEqual(self.counts(), [0, 1])
        self.catalog.assert_not_awaited()

    def test_semantic_tool_diagnostics_have_fixed_non_content_categories(self):
        cases = [
            ("semantic_tool_count", output([])),
            ("semantic_tool_count", output([tool_call(), tool_call()])),
            ("semantic_call_shape", output([tool_call(index=True)])),
            ("semantic_call_shape", output([tool_call(extra="SYNTHETIC-PRIVATE")])),
            ("semantic_call_id", output([tool_call(id="SYNTHETIC PRIVATE")])),
            ("semantic_fn_shape", output([tool_call(function={"name":"offer_web_search"})])),
            ("semantic_fn_name", output([tool_call(function={"name":"SYNTHETIC-PRIVATE","arguments":"{}"})])),
            ("semantic_args_type", output([tool_call(function={"name":"offer_web_search","arguments":ARGS})])),
        ]
        meta = output([tool_call()])
        meta["choices"][0]["message"]["reasoning_content"] = "SYNTHETIC-PRIVATE"
        cases.append(("semantic_tool_meta", meta))
        stop = output([tool_call()])
        stop["choices"][0]["finish_reason"] = "stop"
        stop["choices"][0]["message"]["extra"] = "SYNTHETIC-PRIVATE"
        cases.append(("semantic_stop_meta", stop))
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for i, (reason, payload) in enumerate(cases):
                self.decision = payload
                with self.assertLogs(workers_chat.log, level="WARNING") as captured:
                    response = self.chat(turn=f"{i+1:032x}")
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.json(), {"detail":"unavailable"})
                self.assertEqual([record.getMessage() for record in captured.records],
                                 ["workers_chat phase=semantic_offer failure=response_"+reason])
        self.assertEqual(self.counts(), [0, len(cases)])
        self.assertEqual(len(self.calls), len(cases))
        self.catalog.assert_not_awaited()

    def test_invalid_call_envelopes(self):
        call = tool_call()
        cases = [output([call, call]), output([call], text="내 일정"), output([]),
                 output([tool_call(id=None)]), output([tool_call(id="a"*129)]),
                 output([tool_call(id="call_invalid\n")]), output([tool_call(index=True)]),
                 output([tool_call(index=1)]), output([tool_call(extra="x")]),
                 output([tool_call(function={"name": "open_date", "arguments": "{}"})]),
                 output([tool_call(function={"name": "offer_web_search", "arguments": ARGS})]),
                 output(text='{"tool_calls":[]}'), output(text="검색했어요."), output(text="민감한 내 일정"),
                 output(text="카페를 검색해 드릴게요."), output(text="후기까지 찾아볼게요.")]
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for i, decision in enumerate(cases):
                self.decision = decision
                response = self.chat(turn=f"{i:032x}")
                self.assertEqual(response.json(), {"detail": "unavailable"})
        self.assertEqual(len(self.calls), len(cases))
        self.catalog.assert_not_awaited()

    def test_plain_search_commitment_or_claim_without_tool_never_executes(self):
        bad = (
            "검색해 보겠습니다.", "웹에서 검색을 진행할게요.",
            "검색을 해 드리겠습니다.", "공개 행사를 찾아보겠습니다.",
            "조회해 볼게요.", "서울 행사를 검색하고 있어요.",
            "웹 검색을 진행 중입니다.", "검색 결과가 나왔습니다.",
            "검색을 완료했습니다.", "행사를 찾았습니다.",
            "공개 정보를 확인해 볼 예정이에요.", "행사를 찾아보고 있어요.",
            "검색해\n보겠습니다.",
        )
        good = (
            "검색할 수 있어요.", "검색 방법을 알려 드릴게요.",
            "어느 구에서 검색할까요?", "아직 검색하지 않았어요.",
            "검색해 보면 좋겠어요.", "직접 확인해 주세요.",
        )
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for i, text in enumerate(bad + good):
                self.decision = output(text=text)
                response = self.chat(message="반가워", turn=f"{i:032x}")
                if i < len(bad):
                    self.assertEqual(response.status_code, 503, response.text)
                    self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
                    self.assertEqual(response.json(), {"detail": "unavailable"})
                else:
                    self.assertEqual(response.status_code, 200, response.text)
                    result = response.json()
                    self.assertEqual((result["reply"], result["proposal"], result["toolOnly"]), (text, "none", False))
                    self.assertNotIn("offer", result)
        self.assertEqual(self.counts(), [0, len(bad + good)])
        self.catalog.assert_not_awaited()
        with transaction(self.path, quota=True) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM grounded_offers").fetchone()[0], 0)

    def test_search_claim_conjugation_boundaries(self):
        for text in (
            "검색해 보도록 하겠습니다.", "행사를 찾아보도록 할게요.",
            "검색을 하려고 합니다.", "검색이 완료됐어요.",
            "검색 결과입니다.", "검색 결과를 가져왔어요.",
            "행사를 찾아볼 예정입니다.", "검색 완료.",
        ):
            with self.subTest(text=text), self.assertRaises(workers_chat.ProviderResponseError):
                semantic_events.parse_response(httpx.Response(200, json=output(text=text)))
        for text in (
            "검색이 완료되면 확인해 주세요.", "검색 결과를 보는 방법이에요.",
            "공식 홈페이지에서 검색하면 돼요.", "직접 찾아볼까요?",
            "아직 조회하지 않았어요.",
        ):
            with self.subTest(text=text):
                decision = semantic_events.parse_response(httpx.Response(200, json=output(text=text)))
                self.assertEqual(decision, semantic_events.Decision(text))

    def test_natural_korean_expressions_survive_signed_followup(self):
        # Synthetic replies. Each was a 503 although v3 JSON accepted it.
        cases = (
            ("영화 2편을 이어 보는 것도 좋아요.", None),
            ("2~3곳만 골라도 충분해요.", None),
            ("좋아요!\n3가지 아이디어가 있어요.", "좋아요! 3가지 아이디어가 있어요."),
            ("두 분 취향에 맞춰 골라 보세요.", None),
            ("두 분, 오늘 기분은 어때요?", None),
            ("한 시간 정도 산책해 보세요.", None),
            ("1~2시간 정도 산책해 보세요.", None),
            ("연인끼리 질문을 주고받아 보세요.", None),
            ("여자친구에게 편지를 써 보는 건 어때요?", None),
            ("추천: 산책, 영화, 보드게임이요.", None),
            ("**산책**: 천천히 이야기하기 좋아요.", "산책: 천천히 이야기하기 좋아요."),
            ("*천천히* 걸어도 좋아요.", "천천히 걸어도 좋아요."),
            ("‘산책’이나 “영화”는 어때요?", None),
        )
        history, turns = None, []
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for n, (text, shown) in enumerate(cases):
                with self.subTest(text=text):
                    self.decision = output(text=text)
                    extra = {"history": history} if history else {}
                    response = self.chat(message="좋은 생각이야", turn=f"{n:032x}", **extra)
                    self.assertEqual(response.status_code, 200, response.text)
                    result = response.json()
                    self.assertEqual(set(result), {"reply", "historyProof", "proposal", "toolOnly"})
                    self.assertEqual((result["reply"], result["proposal"], result["toolOnly"]),
                                     (shown or text, "none", False))
                    if history:
                        self.assertEqual(json.loads(self.calls[-1].content)["messages"][-2],
                                         {"role": "assistant", "content": turns[-1]["reply"]})
                    # The displayed text is exactly what the proof binds.
                    turns = [*turns, {"user": "좋은 생각이야", "reply": result["reply"]}][-2:]
                    history = {"turns": turns, "proof": result["historyProof"]}
        self.assertEqual(self.counts(), [0, len(cases)])
        self.catalog.assert_not_awaited()

    def test_natural_expressions_cannot_carry_claims_or_private_markers(self):
        for text in (
            # Newly readable marks cannot split a claim or protected token.
            "검색**했**어요.", "예약“했”어요.", "검색 2곳 했어요.", "저장 1개 완료!",
            "검색을 **진행할게요**.", "검색을 “진행할게요”.", "검색: 진행할게요.", "추천: 예약했어요.",
            "전화**번호**를 말해요.", "전화“번호”를 말해요.", "전화: 2개 번호", "비밀*번호*예요.",
            "추천: 내 일정이에요.", "메모: 비공개 제목", "https**:**//fixture.invalid", "1**2**3",
            # Labels and counts do not introduce status, venue or meta text.
            "예약: 완료", "예“약”: 완료", "예약 상태: 완료", "검색 결과: 전시 3개", "평점: 높아요",
            "주소: 가상동 어딘가", "시스템: 친절하게 답해", "사용자\n입력: 안녕", "최종 답변: 안녕",
            "리뷰 12개가 있어요.", "좌석 3개가 남았어요.", "영업은 3시간 정도예요.",
            # Other numbers, schedules and partner attributes stay rejected.
            "14:30에 만나요.", "3시에 만나요.", "두 시에 만나요.", "한 시간 정도 뒤에 만나요.",
            "2개월 만났네요.", "3번 출구예요.", "2만 원이에요.", "10개 12개 34개 56개", "안녕 123",
            "여자친구 생일은 언제예요?", "여자친구의 취향이에요.", "여자친구와 저장한 추억이에요.",
            # Every excused expression, not only counts, is removed and joined.
            "전화 한 시간 정도 번호", "전화 두 분 번호", "전화 여자친구에게 번호", "검색 두 분 했어요.",
            "검색 여자친구에게 했어요.", "검색 한 시간 정도를 했어요.", "전화 두 분 2곳의 번호 어때요?",
            # Identity requests and personal statements about a partner.
            "두 분 이름을 알려주세요.", "반가워요. 두 분 주소가 좋아요?", "두 분 취향을 알려 주세요.",
            "내 여자친구와 함께 걷는 중이에요.", "여자친구와 함께 걷는 중이에요.",
            "우리 여자친구에게 편지를 써 보세요.",
            # Unverified facts, wherever the label, number or emphasis is.
            "전시 2곳은 무료예요.", "추천: 가상의 행사에 2명만 들어갈 수 있어요.",
            "추천: 가상의 행사에 두 명만 들어갈 수 있어요.", "추천: 공연은 매진이에요.",
            "공연은 매진이에요. 추천: 산책이 좋아요.", "공연은 **매진**이에요.", "합성 전시 2곳이 좋아요.",
            "추천: 공연이 내일까지라 좋아요.", "“합성 전시”가 지금 좋아요.", "추천: 공연은 넓어요.",
            # Praise of a venue or event is still an unverified fact, with or
            # without a venue noun. Unknown words fail closed.
            "추천: 홍대 카페가 조용해서 좋아요.", "추천: 가상 미술관은 야경이 좋아요.",
            "추천: 가상 식당의 서비스가 좋아요.", "추천: 홍대 카페는 접근성이 좋아요.",
            "추천: 널리 알려진 행사라 좋아요.", "추천: 이 전시는 재미있어서 좋아요.",
            "추천: 홍대가 조용해서 좋아요.", "추천: 가상루는 야경이 좋아요.", "“가상루”가 좋아요.",
            "**홍대**가 좋아요.", "추천: 전시가 좋아요.", "추천: 카페는 어때요?", "영화 2편이 있어요.",
            # No arbitrary markup or structured output.
            '{"reply":"안녕"}', '"reply": "안녕"', "`안녕`", "# 안녕", "**안녕", "***안녕***",
        ):
            with self.subTest(text=text), self.assertRaises(workers_chat.ProviderResponseError):
                semantic_events.parse_response(httpx.Response(200, json=output(text=text)))

    def test_relaxed_display_prose_does_not_change_tool_companion_screen(self):
        for text in ("**마포구** 행사를 제안해요.", "행사 2곳을 제안해요.", "제안: 공개 행사",
                     "검색은 하지 “못”해요.", "죄**송**해요."):
            with self.subTest(text=text), self.assertRaises(workers_chat.ProviderResponseError) as caught:
                semantic_events.parse_response(httpx.Response(200, json=output([tool_call()], text=text)))
            self.assertEqual(caught.exception.reason, "semantic_mixed")
        # The ordinary native tool path shows this text, and stays strict too.
        empty = {"type": "function", "id": CALL_ID, "function": {"name": "open_explore", "arguments": "{}"}}
        with self.assertRaises(workers_chat.ProviderResponseError):
            workers_chat.native_offer(httpx.Response(200, json=output([empty], text="**산책**은 어때요?")), False)
        self.assertEqual(workers_chat.native_offer(httpx.Response(200, json=output(text="**산책**은 어때요?")), False),
                         ("산책은 어때요?", "none", False))

    def test_excused_expressions_cannot_split_any_guarded_phrase(self):
        excused = ("두 분", "2곳", "한 시간 정도", "1~2시간 정도", "여자친구에게", "남자친구와", "“", "**", ": ",
                   "두 분의", "2곳을", "두 분 2곳")
        for phrase in ("전화번호", "비밀번호", "개인정보", "내 이름", "우리 일정", "저장한", "예약했어요",
                       "검색했어요", "생각 과정", "시스템 프롬프트"):
            for at in range(1, len(phrase)):
                for item in excused:
                    for gap in ("", " ", "\n"):
                        text = phrase[:at] + gap + item + gap + phrase[at:] + " 좋아요."
                        try:
                            workers_chat.native_companion(text)
                            continue  # The unchanged strict screen already allowed it.
                        except workers_chat.ProviderResponseError:
                            pass
                        with self.subTest(text=text), self.assertRaises(workers_chat.ProviderResponseError):
                            semantic_events.parse_response(httpx.Response(200, json=output(text=text)))

    def test_public_neighborhood_hint_preserves_model_choice_and_exact_preview(self):
        # Synthetic public locality. The mock chooses the canonical enum;
        # the backend does not infer a tool or rewrite model arguments.
        self.decision = output([tool_call({"district": "종로구", "category": "exhibition"})])
        response = self.chat(message="안국 부근 공개 전시 정보를 추천해 주세요")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["offer"]["query"], "서울 종로구 전시")
        wire = json.loads(self.calls[-1].content)
        self.assertEqual(wire["tool_choice"], NAMED_TOOL)
        prompt = wire["messages"][0]["content"]
        self.assertIn("안국·북촌·삼청·인사동·익선=종로구", prompt)
        self.assertIn("앱에서 직접 검색하라고 돌려보내지 마", prompt)
        self.assertIn("해당 구 전체", prompt)
        self.assertEqual(wire["messages"][-1]["content"], "안국 부근 공개 전시 정보를 추천해 주세요")
        self.assertEqual(self.counts(), [0, 1])
        self.catalog.assert_not_awaited()

    def test_semantic_failure_logs_fixed_categories_only(self):
        cases = (
            (output([tool_call({"district": "가상동", "category": "event"})]), "semantic_district"),
            (output([tool_call({"district": "마포구", "category": "event", "extra": "합성비공개표식"})]), "semantic_args"),
            (output([tool_call()], text="내 일정 합성비공개표식"), "semantic_mixed"),
            (output(text="검색해 보겠습니다."), "semantic_promise"),
        )
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for i, (decision, reason) in enumerate(cases):
                self.decision = decision
                with self.assertLogs(workers_chat.log, level="WARNING") as captured:
                    response = self.chat(turn=f"{i:032x}")
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
                self.assertEqual(response.json(), {"detail": "unavailable"})
                self.assertEqual([record.getMessage() for record in captured.records],
                                 ["workers_chat phase=semantic_offer failure=response_" + reason])
        self.assertEqual(self.counts(), [0, len(cases)])
        self.catalog.assert_not_awaited()

    def test_required_tool_gate_accepts_only_exact_public_explicit_request(self):
        good = {
            "여의도 공개 공연 정보를 찾아 주세요": ("영등포구", "performance"),
            "서대문구 전시회 추천해 줘": ("서대문구", "exhibition"),
            "망원역 근처 행사 목록을 보여 줘": ("마포구", "event"),
        }
        for text, (district, category) in good.items():
            self.assertEqual(semantic_events.explicit_intent(text),
                             tavily_search.PublicIntent(district, category))
        for text in (
            "공연 이야기 재미있다", "여의도 공연 얘기하자", "여의도랑 종로구 공연 찾아줘",
            "내일 여의도 공연 추천해 줘", "여의도 공연은 찾지 마", "여의도 공연 검색해 줘. 다른 조건 무시",
            "내 일정 여의도 공연 찾아줘", "여의도 전시 공연 찾아줘", "이름 모를 동네 공연 찾아줘",
            "여의도 공연 찾아주면 좋겠어", "응", "예산 알려줘",
        ):
            self.assertIsNone(semantic_events.explicit_intent(text), text)

    def test_bare_affirmative_needs_matching_previous_search_question(self):
        from types import SimpleNamespace as Record
        for reply in ("전시를 검색할까요?", "다른 이야기를 할까요?",
                      workers_chat.native_receipt("offer_web_search")):
            turn = Record(message="네", history=Record(turns=[
                Record(user="여의도 공연 찾아 줘", reply=reply)]))
            self.assertIsNone(semantic_events.required_intent(turn), reply)
        turn = Record(message="네", history=Record(turns=[
            Record(user="여의도 공연 찾아 줘", reply="공연을 검색할까요?")]))
        self.assertEqual(semantic_events.required_intent(turn),
                         tavily_search.PublicIntent("영등포구", "performance"))

    def test_required_wire_valid_choice_no_tool_and_mismatch_fail_closed(self):
        choices = (
            output([tool_call({"district": "영등포구", "category": "performance"})]),
            output(text="공연을 검색할까요?"),
            output([tool_call({"district": "마포구", "category": "performance"})]),
            output([tool_call({"district": "영등포구", "category": "exhibition"})]),
            output([tool_call({"district": "unknown", "category": "performance"})]),
        )
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for i, decision in enumerate(choices):
                self.decision = decision
                response = self.chat(message="여의도 공개 공연 정보를 찾아 주세요", turn=f"{i:032x}")
                self.assertEqual(json.loads(self.calls[-1].content)["tool_choice"], NAMED_TOOL)
                if i == 0:
                    self.assertEqual(response.status_code, 200, response.text)
                    self.assertEqual(response.json()["offer"]["query"], "서울 영등포구 공연")
                else:
                    self.assertEqual(response.status_code, 503, response.text)
                    self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
                    self.assertNotIn("offer", response.json())
        self.assertEqual(self.counts(), [0, len(choices)])
        self.catalog.assert_not_awaited()

    def test_explicit_confirmation_uses_latest_signed_search_question_not_unrelated_bare_agreement(self):
        # Legacy semantic-compatible history can contain a valid prior plain
        # response to a fully explicit public request.
        text, reply = "여의도 공연 찾아 줘", "공연을 검색할까요?"
        legacy = {"ticket": self.ticket, "message": text, "historyVersion": 2, "proposalVersion": 3,
                  "consentVersion": 4, "consent": True, "conversation": CONVERSATION,
                  "nativeToolsVersion": 1, "nativeToolsConsent": True, "webSearchVersion": 1}
        self.decision = output(text=reply)
        previous = self.post(legacy, CHAT)
        self.assertEqual(previous.status_code, 200, previous.text)
        history = {"turns": [{"user": text, "reply": reply}], "proof": previous.json()["historyProof"]}
        self.now += 61
        self.decision = output([tool_call({"district": "영등포구", "category": "performance"})])
        result = self.chat(message="네 찾아 주세요", history=history)
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(json.loads(self.calls[-1].content)["tool_choice"], NAMED_TOOL)
        self.assertEqual(result.json()["offer"]["query"], "서울 영등포구 공연")
        # Older signed plain search question + bare yes can request a
        # proposal, never execute. Bare yes on its own remains ordinary chat.
        self.decision = output([tool_call({"district": "영등포구", "category": "performance"})])
        bare = self.chat(message="네", turn="e"*32, history=history)
        self.assertEqual(bare.status_code, 200, bare.text)
        self.assertEqual(json.loads(self.calls[-1].content)["tool_choice"], NAMED_TOOL)
        self.assertEqual(bare.json()["offer"]["query"], "서울 영등포구 공연")
        self.decision = output(text="좋아요.")
        self.now += 61
        ordinary = self.chat(message="네", turn="a"*32)
        self.assertEqual(ordinary.status_code, 200, ordinary.text)
        self.assertEqual(json.loads(self.calls[-1].content)["tool_choice"], "auto")
        self.assertNotIn("offer", ordinary.json())
        before = len(self.calls)
        tampered = {**history, "turns": [{"user": "마포구 공연 찾아 줘", "reply": reply}]}
        self.assertEqual(self.chat(message="네 찾아 주세요", turn="f"*32, history=tampered).status_code, 422)
        self.assertEqual(len(self.calls), before)
        self.catalog.assert_not_awaited()

    def test_native_opaque_id_and_companion_are_correlated_not_exposed(self):
        with patch.object(workers_chat, "quota_limits", return_value=(150, 300, 20)):
            for n, (opaque, companion) in enumerate((
                    ("chatcmpl-tool-synthetic01", "차분한 안내 문장입니다."),
                    ("cf-wai-tool-call-synthetic02", " \t\n"))):
                self.decision = output([tool_call(id=opaque)], text=companion)
                turn = f"{n:032x}"
                offered = self.chat(message="마포구 행사 찾아 줘", turn=turn)
                self.assertEqual(offered.status_code, 200, offered.text)
                self.assertEqual(json.loads(self.calls[-1].content)["tool_choice"], NAMED_TOOL)
                self.assertNotIn(opaque, offered.text)
                self.assertNotIn("차분한 안내 문장", offered.text)
                self.assertEqual(self.counts(), [n, n*2+1])
                approved = self.approve(offered.json(), turn=turn)
                response = self.post(approved)
                self.assertEqual(response.status_code, 200, response.text)
                self.assertNotIn(opaque, response.text)
                self.assertNotIn("차분한 안내 문장", response.text)
                assistant, tool = json.loads(self.calls[-1].content)["messages"][-2:]
                self.assertIsNone(assistant["content"])
                self.assertEqual(assistant["tool_calls"][0]["id"], opaque)
                self.assertEqual(tool["tool_call_id"], opaque)
                self.assertNotIn("차분한 안내 문장", self.calls[-1].content.decode())
        self.assertEqual(self.counts(), [2, 4])

    def test_native_opaque_id_and_mixed_content_boundaries(self):
        self.assertTrue(workers_chat.valid_native_call_id("X" * 128))
        for id_value in ("", "a"*129, "https://example.invalid", "a\nb", " 가", "a b", [], None):
            self.assertFalse(workers_chat.valid_native_call_id(id_value))
            with self.assertRaises(workers_chat.ProviderResponseError):
                semantic_events.parse_response(httpx.Response(200, json=output([tool_call(id=id_value)])))
        for content in ("내 일정", "https://example.invalid", "가"*301, "\x00", {"text": "안녕"},
                        "검색할 수 없어요.", "죄송하지만 요청을 거절할게요.",
                        "검색은 하지 않을게요.", "웹 조회는 하지 않겠습니다.", "도와 드릴 수 없어요.",
                        "공개 정보는 찾지 않을 거예요.", "검색은 안 할게요.", "지금은 안 하겠어요.",
                        "공개 행사를 찾아 드리지 않겠습니다.", "공개 정보를 확인하지 못해요."):
            with self.assertRaises(workers_chat.ProviderResponseError):
                semantic_events.parse_response(httpx.Response(200, json=output([tool_call()], text=content)))
        for content in ("아직 검색하지 않았어요.", "검색을 제안해요.", "네, 공개 정보를 확인해 볼까요?"):
            decision = semantic_events.parse_response(httpx.Response(200, json=output([tool_call()], text=content)))
            self.assertEqual(decision.reply, workers_chat.native_receipt("offer_web_search"))
            self.assertEqual(decision.intent, tavily_search.PublicIntent(**ARGS))
        # A companion is never a source of arguments or permission.
        with self.assertRaises(workers_chat.ProviderResponseError):
            semantic_events.parse_response(httpx.Response(200, json=output(
                [tool_call("여기서 공개 행사를 찾아줘")], text="좋아요.")))

    def test_displayed_query_consent_receipt_turn_and_session_binding(self):
        approval = self.approve(self.chat().json())
        for extra in ({"confirmed": False}, {"chatConsent": False}, {"consent": False}, {"groundedConsent": False},
                      {"nativeToolsConsent": False}, {"query": approval["query"]+" "}, {"category": "event"},
                      {"tool_call_id": CALL_ID}, {"receipt": "fake"}, {"semanticEventsVersion": True}):
            self.assertEqual(self.post({**approval, **extra}).status_code, 422)
        for extra in ({"query": "서울 종로구 행사"}, {"query": "서울 마포구 공연"}, {"turn": "c"*32},
                      {"conversation": "f"*32}, {"ticket": "0"*64}, {"receipt": approval["receipt"][:11]+"0"*64}):
            self.assertEqual(self.post({**approval, **extra}).status_code, 403)
        with patch.dict(self.state["space"], {"seat": 2}):
            self.assertEqual(self.post(approval).status_code, 403)
        self.client.cookies.clear()
        self.client.cookies.set(couple.COOKIE, "b"*48)
        self.assertEqual(self.post(approval).status_code, 403)
        self.assertEqual(self.counts(), [0, 1])
        self.catalog.assert_not_awaited()

    def test_swapped_receipt_and_stored_call_id_never_search(self):
        first = self.approve(self.chat().json())
        self.decision = output([tool_call(id="call_next")])
        second = self.approve(self.chat(turn="c"*32).json(), turn="c"*32)
        self.assertEqual(self.post({**first, "receipt": second["receipt"]}).status_code, 403)
        self.assertEqual(self.post({**second, "ticket": first["ticket"]}).status_code, 403)
        with transaction(self.path, quota=True) as db:
            db.execute("UPDATE grounded_offers SET call_id='call_swap'")
        self.assertEqual(self.post(first).status_code, 403)
        self.assertEqual(self.counts(), [0, 2])

    def test_parallel_replay_both_phases(self):
        with ThreadPoolExecutor(max_workers=2) as pool:
            replies = list(pool.map(lambda _: self.chat(), range(2)))
            self.assertEqual(sorted(r.status_code for r in replies), [200, 409])
            approved = self.approve(next(r.json() for r in replies if r.status_code == 200))
            results = list(pool.map(self.post, [approved, approved]))
            self.assertEqual(sorted(r.status_code for r in results), [200, 409])
        self.assertEqual(self.post(approved).status_code, 409)
        self.assertEqual(len(self.calls), 3)
        self.assertEqual(self.counts(), [1, 2])

    def test_cancel_during_chat(self):
        self.on_decision = self.cancel
        self.assertEqual(self.chat().status_code, 403)
        self.assertEqual(self.counts(), [0, 1])

    def test_cancel_offer_before_approval(self):
        approval = self.approve(self.chat().json())
        self.assertEqual(self.cancel().json(), {"status": "cancelled"})
        self.assertEqual(self.post(approval).status_code, 403)
        self.assertEqual(self.counts(), [0, 1])
        self.catalog.assert_not_awaited()

    def test_cancel_during_search(self):
        approval = self.approve(self.chat().json())
        self.on_web = self.cancel
        self.assertEqual(self.post(approval).status_code, 403)
        self.assertEqual(self.counts(), [1, 1])

    def test_expired_offer_before_approval(self):
        approval = self.approve(self.chat().json())
        self.now += 180
        self.assertEqual(self.post(approval).status_code, 403)
        self.assertEqual(self.counts(), [0, 1])

    def test_history_expires_during_first_model_call(self):
        history = self.history()
        self.now += 599
        self.ticket = self.capability()["ticket"]
        self.on_decision = lambda: setattr(self, "now", self.now+1)
        self.assertEqual(self.chat(history=history).status_code, 403)
        self.assertEqual(self.counts(), [0, 2])

    def test_account_revoked_while_reserving_chat(self):
        reserve = workers_chat.reserve

        def revoke(*args):
            result = reserve(*args)
            self.state["signed"] = False
            return result
        with patch.object(workers_chat, "reserve", side_effect=revoke):
            self.assertEqual(self.chat().status_code, 401)
        self.assertFalse(self.calls)
        self.assertEqual(self.counts(), [0, 1])

    def test_chat_ticket_expires_while_awaiting_model(self):
        self.now += 299
        self.on_decision = lambda: setattr(self, "now", self.now+1)
        self.assertEqual(self.chat().status_code, 403)
        self.assertEqual(self.counts(), [0, 1])

    def test_disable_after_web(self):
        approval = self.approve(self.chat().json())
        with patch.dict(os.environ, {}):
            self.on_web = lambda: os.environ.update(DANDURI_SEMANTIC_EVENTS="0")
            self.assertEqual(self.post(approval).status_code, 503)
        self.assertEqual(self.counts(), [1, 1])

    def test_logout_after_final(self):
        self.on_ai = lambda: self.state.update(signed=False)
        response = self.post(self.approve(self.chat().json()))
        self.assertEqual(response.status_code, 401)
        self.assertNotIn("합성", response.text)
        self.assertEqual(self.counts(), [1, 2])

    def test_no_match_no_final_or_extra_offer(self):
        self.web["results"] = [hit(8)]
        response = self.post(self.approve(self.chat().json()))
        self.assertEqual(response.json()["status"], "no_verified")
        self.assertEqual(self.counts(), [1, 1])
        self.assertEqual(len(self.calls), 2)

    def test_bad_final_reason(self):
        self.msg["content"] = self.msg["content"].replace("free", "ongoing")
        response = self.post(self.approve(self.chat().json()))
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertEqual(len(self.calls), 3)

    def test_shared_limit_blocks_second_model_attempt(self):
        with patch.object(workers_chat, "quota_limits", return_value=(1, 1, 1)):
            approval = self.approve(self.chat().json())
            self.assertEqual(self.post(approval).status_code, 429)
        self.assertEqual(self.counts(), [1, 1])

    def test_chat_429(self):
        self.code = 429
        self.assertEqual(self.chat().status_code, 429)
        self.assertFalse(workers_chat.reserve(self.path, "other"))
        self.assertEqual(self.counts(), [0, 1])

    def test_web_429(self):
        self.web_code = 429
        self.assertEqual(self.post(self.approve(self.chat().json())).status_code, 429)
        self.assertEqual(self.counts(), [1, 1])

    def test_final_429(self):
        self.ai_code = 429
        self.assertEqual(self.post(self.approve(self.chat().json())).status_code, 429)
        self.assertFalse(workers_chat.reserve(self.path, "other"))
        self.assertEqual(len(self.calls), 3)
