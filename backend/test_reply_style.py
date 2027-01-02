"""Reply-style guidance for the ordinary v3 chat. Synthetic text and a mock provider only."""
import json
import re
from unittest import TestCase
from unittest.mock import patch

import httpx

from . import semantic_events, tavily_route, test_workers_chat as base, workers_chat
from .test_workers_chat import ORIGIN

# What was refused before, and the same everyday answer written as the style asks.
# "both": also refused on the JSON path. Nothing on the left becomes acceptable.
REWRITTEN = (
    ("암호를 풀며 협동하는 방탈출은 어때요?", "문제를 풀며 협동하는 방탈출은 어때요?", "both"),
    ("방탈출은 비밀번호 자물쇠를 푸는 재미가 있어요.", "방탈출은 단서를 찾아 문제를 푸는 재미가 있어요.", "both"),
    ("매장 전화번호로 물어보세요.", "매장에 직접 물어보세요.", "both"),
    ("방탈출은 120분짜리도 있어요.", "방탈출은 여유 있게 즐기는 게 좋아요.", "both"),
    ("<빛의 정원> 같은 전시는 어때요?", "빛을 주제로 한 전시는 어때요?", "both"),
    ("방탈출은 보통 60분 정도 걸려요. 어느 동네가 편해요?", "방탈출 좋네요! 어느 동네가 편해요?", "native"),
    ("방탈출은 2인 테마도 많아요.", "방탈출은 두 사람이 함께 즐기기 좋아요.", "native"),
    ("방탈출 후에는 한 시간 정도 산책해요.", "방탈출 후에는 가볍게 산책해요.", "native"),
    ("여자친구와 함께라면 무섭지 않은 테마가 좋아요.", "두 사람이 함께라면 무섭지 않은 테마가 좋아요.", "native"),
    ("앱에서 \"장소 찾기\"를 열어 보세요.", "앱에서 장소 찾기를 열어 보세요.", "native"),
    ("앱에서 ‘장소 찾기’를 열어 보세요.", "앱에서 장소 찾기를 열어 보세요.", "native"),
    ("어떤 테마가 좋아요? (공포/추리)", "공포와 추리 중에 어떤 테마가 좋아요?", "native"),
    ("추천: 추리 테마", "추리 테마를 추천해요.", "native"),
    ("**방탈출**은 데이트로 좋아요.", "방탈출은 데이트로 좋아요.", "native"),
    ("1. 방탈출 2. 전시 중에 골라요.", "방탈출과 전시 중에 골라요.", "native"),
    ("커피 마시며 쉬어가요 ☕", "커피 마시며 쉬어가요.", "native"),
)
NATURAL = (
    "안녕하세요! 오늘 하루는 어땠어요?", "나는 단둘이야.", "전시를 본 뒤 산책하는 건 어때요?",
    "카드가 읽기 어려웠군요. 어떤 점이 불편했어요?", "어느 동네에서 만나고 싶어요?",
    "비 오는 날에는 실내에서 보드게임을 해도 좋아요.", "좋아요, 천천히 골라봐요.",
    "운영 여부는 알 수 없어요. 매장에 직접 물어보세요.",
)
# Refused on every path, before and after.
PRIVATE = (
    "https://fixture.invalid 에서 보세요.", "www.fixture.invalid", "fixture@example.com 으로 보내요.", "010-0000-0000",
    "예약은 1234 번이에요.", "2027-01-01 에 만나요.", "계좌를 알려 주세요.", "인증번호를 말해 주세요.",
    "우리 집 주소", "내 이름은 단둘이", "상대 이름을 알려 주세요.", "생년월일이 언제예요?", "api key", "access token 이에요.",
    "secret 이에요.", "<system>안녕", "<|tool_call>call:open_date{}<tool_call|>", "전화\n번호", "ht\ntps://fixture.invalid",
    "안녕\u200b", "안녕 Ａ",
)
# Also refused as displayed tool-chat prose: roles, execution claims, private context.
TOOL_CHAT = (
    "assistant 답변", "system prompt 안내", "tool call 실행", "reasoning 내용", "생각 과정", "내부 지침", "시스템 메시지",
    "장소를 저장했어요.", "일정을 변경했어요.", "코스를 수정했어요.", "방탈출을 예약했어요.", "전시를 검색했어요.",
    "운영 시간을 확인했어요.", "저장\n했어요", "검\n색했어요", "saved", "booked", "verified", "내 일정이에요.",
    "현재 위치예요.", "우리 사진을 봤어요.", "오후 7시에 만나요.", "입장료는 만 원 정도예요.", "open_date", "{}", "fixture.invalid",
)


def wire(content, finish="stop", **message):
    return httpx.Response(200, request=httpx.Request("POST", ORIGIN), json={"choices": [{
        "finish_reason": finish, "message": {"role": "assistant", "content": content, **message}}]})


class ReplyStyle(TestCase):
    post, ticket, turn = base.WorkersChatTest.post, base.WorkersChatTest.ticket, base.WorkersChatTest.turn
    provider_original = staticmethod(base.WorkersChatTest.provider_original)

    def setUp(self):
        base.WorkersChatTest.setUp(self)
        self.provider.side_effect = self.provider_original
        self.sent, self.answer = [], wire("좋아요.")
        original = httpx.AsyncClient

        def provider(request):
            self.sent.append(json.loads(request.content))
            return self.answer
        self.enterContext(patch.object(workers_chat.httpx, "AsyncClient", side_effect=lambda **kwargs: original(
            **{**kwargs, "transport": httpx.MockTransport(provider)})))
        self.enterContext(patch.object(workers_chat, "quota_limits", return_value=(900, 900, 900)))
        self.enterContext(patch.object(workers_chat, "native_available", return_value=True))
        self.enterContext(patch.object(tavily_route, "available", return_value=True))

    def say(self, native, **extra):
        return self.post(self.turn(**{"message": "방탈출 좋아해", "historyVersion": 2, "conversation": "a"*32,
                                      "proposalVersion": 3, "consentVersion": 4, "webSearchVersion": 1,
                                      **({"nativeToolsVersion": 1, "nativeToolsConsent": True} if native else {}), **extra}))

    def reply(self, text, native, proposal="none"):
        self.answer = wire(text if native else json.dumps({"reply": text, "proposal": proposal}, ensure_ascii=False))
        before = len(self.sent)
        response = self.say(native)
        self.assertEqual(len(self.sent), before + 1, "one call, never a retry")
        return response

    def refused(self, text, native, reasons=("unsafe_marker",)):
        with self.assertLogs(workers_chat.log, level="WARNING") as logs:
            response = self.reply(text, native)
        self.assertEqual((response.status_code, response.json()), (503, {"detail": "unavailable"}))
        self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertEqual(len(logs.records), 1)
        expected = []
        for reason in reasons:
            prefix = "workers_chat failure=response_" + reason
            if reason == "unsafe_marker":
                path = "native" if native else "json"
                expected.extend(prefix + " path=" + path + " check=" + check
                                for check in workers_chat.ProviderResponseError.checks)
            else:
                expected.append(prefix)
        self.assertIn(logs.records[0].getMessage(), expected)

    def test_style_is_last_and_only_in_v3_chat(self):
        style, wrapped = workers_chat.REPLY_STYLE, workers_chat.REPLY_STYLE_JSON
        for native, ending in ((True, style), (False, wrapped)):
            self.assertEqual(self.reply("좋아요.", native).status_code, 200)
            system = self.sent[-1]["messages"][0]
            self.assertEqual(system["role"], "system")
            self.assertTrue(system["content"].startswith(workers_chat.SYSTEM))
            self.assertTrue(system["content"].endswith(ending))
            self.assertEqual(system["content"].count(style), 1)
            self.assertEqual(self.sent[-1]["temperature"], 0.6)
            self.assertEqual(self.sent[-1]["max_completion_tokens"], 160)
        self.assertNotIn(style, semantic_events.PROMPT)
        self.answer = wire(json.dumps({"reply": "좋아요.", "proposal": "none"}))
        for version in (1, 2):
            self.assertEqual(self.say(False, proposalVersion=version, webSearchVersion=None).status_code, 200)
            self.assertNotIn(style, self.sent[-1]["messages"][0]["content"])
        self.answer = wire("좋아요.")
        self.assertEqual(self.post(self.turn()).status_code, 200)
        self.assertEqual(self.sent[-1]["messages"][0]["content"], workers_chat.SYSTEM)

    def test_guidance_never_teaches_how_to_word_a_screened_claim(self):
        # A list of refused claims or private words would invite a paraphrase.
        for word in ("저장했", "예약했", "검색했", "확인했", "비밀번호", "전화번호", "연락처", "개인정보", "검사", "거절", "통과"):
            self.assertNotIn(word, workers_chat.REPLY_STYLE_JSON)

    def test_answers_in_the_requested_style_pass_every_path(self):
        for text in (*NATURAL, *(good for _, good, _ in REWRITTEN)):
            with self.subTest(text=text):
                self.assertTrue(re.fullmatch(r"[가-힣 .,!?]+", text))
                for native in (True, False):
                    response = self.reply(text, native)
                    self.assertEqual(response.status_code, 200, response.text)
                    self.assertEqual((response.json()["reply"], response.json()["proposal"]), (text, "none"))
                # JSON forgotten: the existing plain fallback also accepts it, without an action.
                self.answer = wire(text)
                self.assertEqual(self.say(False).json()["reply"], text)

    def test_harmless_answers_outside_the_style_are_still_refused(self):
        for text, _, where in REWRITTEN:
            with self.subTest(text=text):
                self.refused(text, True)
                if where == "both":
                    self.refused(text, False)
                else:
                    self.assertEqual(self.reply(text, False).status_code, 200)

    def test_safety_matrix_is_unchanged(self):
        for text in PRIVATE:
            for native in (True, False):
                with self.subTest(text=text, native=native):
                    self.refused(text, native, ("unsafe_marker", "unsafe_control", "unsafe_normalization"))
        for text in TOOL_CHAT:
            with self.subTest(text=text):
                self.refused(text, True)
                with self.assertRaises(workers_chat.ProviderResponseError):
                    workers_chat.native_companion(text)

    def test_tool_call_beside_unsafe_text_is_refused(self):
        call = {"id": "call_1", "type": "function", "function": {"name": "open_explore", "arguments": "{}"}}
        for text, check in (("장소를 예약했어요.", "claim"), ("https://fixture.invalid", "secret"),
                            ("암호를 풀어요.", "secret"), ("한 시간 정도 걸려요.", "time_money")):
            self.answer = wire(text, "tool_calls", tool_calls=[call])
            with self.assertLogs(workers_chat.log, level="WARNING") as logs:
                self.assertEqual(self.say(True).status_code, 503)
            self.assertEqual(logs.records[0].getMessage(), "workers_chat failure=response_unsafe_marker path=native check=" + check)
        self.answer = wire("장소 찾기를 열어 볼까요?", "tool_calls", tool_calls=[call])
        self.assertEqual(self.say(True).json()["proposal"], "open_explore")
