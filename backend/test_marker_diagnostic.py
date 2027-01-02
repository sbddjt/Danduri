"""Fixed diagnostic fields for a refused ordinary reply. Synthetic text and a mock provider only."""
import json
import os
import re
from unittest import TestCase
from unittest.mock import patch

import httpx

from . import tavily_route, test_workers_chat as base, workers_chat

LINE = re.compile(r"workers_chat failure=response_unsafe_marker path=(native|json|prose) "
                  r"check=(secret|personal|time_money|claim|role|charset|other)")
SECRET = ("https://fixture.invalid/합성표식", "fixture@example.com", "010-0000-0000", "1234 합성표식", "비밀번호 합성표식",
          "암호를 푸는 합성표식", "<합성표식>", "전화\n번호 합성표식", "우리 집 합성표식")
NATIVE = {
    "personal": ("내 일정 합성표식", "여자친구 합성표식", "저장한 합성표식", "우리 취향 합성표식"),
    "claim": ("합성표식 저장했어요.", "합성표식 예약했어요.", "합성표식 saved", "저장\n했어요"),
    "role": ("생각 과정 합성표식", "system prompt 합성표식", "assistant 합성표식", "내부 지침"),
    "time_money": ("합성표식 한 시간 정도 걸려요.", "합성표식 만 원 정도예요."),
    "charset": ("합성표식 ☕", "합성표식: 좋아요", "‘합성표식’", "합성표식 2인 테마", "hello"),
    "other": ("합성표식 fixture.invalid",),
}


class MarkerDiagnostic(TestCase):
    post, ticket, turn = base.WorkersChatTest.post, base.WorkersChatTest.ticket, base.WorkersChatTest.turn
    provider_original = staticmethod(base.WorkersChatTest.provider_original)

    def setUp(self):
        base.WorkersChatTest.setUp(self)
        self.provider.side_effect = self.provider_original
        self.calls, self.content = 0, ""
        original = httpx.AsyncClient

        def provider(_):
            self.calls += 1
            return httpx.Response(200, json={"choices": [{
                "finish_reason": "stop", "message": {"role": "assistant", "content": self.content}}]})
        self.enterContext(patch.object(workers_chat.httpx, "AsyncClient", side_effect=lambda **kwargs: original(
            **{**kwargs, "transport": httpx.MockTransport(provider)})))
        self.enterContext(patch.object(workers_chat, "quota_limits", return_value=(900, 900, 900)))
        self.enterContext(patch.dict(os.environ, {"DANDURI_WORKERS_NATIVE_TOOLS": "1"}))
        self.enterContext(patch.object(tavily_route, "available", return_value=True))

    def refuse(self, text, path):
        self.content = json.dumps({"reply": text, "proposal": "none"}, ensure_ascii=False) if path == "json" else text
        fields = {} if path == "prose" else {"proposalVersion": 3, "consentVersion": 4, **(
            {"nativeToolsVersion": 1, "nativeToolsConsent": True} if path == "native" else {})}
        data, before = self.turn(historyVersion=2, conversation="a"*32, **fields), self.calls
        with self.assertLogs(workers_chat.log, level="DEBUG") as logs:
            response = self.post(data)
        self.assertEqual((response.status_code, response.json()), (503, {"detail": "unavailable"}))
        self.assertEqual(response.headers["X-Danduri-AI-Status"], "answer_invalid")
        self.assertNotIn("check=", str(response.headers))
        self.assertEqual(self.calls, before + 1)
        self.assertEqual(len(logs.records), 1)
        record = logs.records[0]
        self.assertIsNone(record.exc_info)
        self.assertNotIn("합성표식", repr(vars(record)))
        return record.getMessage()

    def test_one_fixed_line_per_refusal(self):
        cases = [(path, "secret", text) for path in ("native", "json", "prose") for text in SECRET
                 # Ordinary chat joins lines with a space and has no compact screen.
                 if (path, text[:3]) != ("prose", "전화\n")]
        cases += [("native", check, text) for check, texts in NATIVE.items() for text in texts]
        for path, check, text in cases:
            with self.subTest(path=path, check=check, text=text):
                self.assertEqual(self.refuse(text, path),
                                 f"workers_chat failure=response_unsafe_marker path={path} check={check}")

    def test_disguised_text_is_named_by_the_screen_that_caught_it(self):
        for text, check in (("전화**번호**", "secret"), ("전화 3가지 번호", "secret"), ("저장**했어요**", "claim"),
                            ("추천: 내 일정", "personal")):
            with self.subTest(text=text):
                self.assertIn("check=" + check, self.refuse(text, "native"))

    def test_other_failures_keep_their_exact_line(self):
        for text, reason in (("가"*301, "unsafe_length"), ("안녕\u200b", "unsafe_control"), ("안녕 Ａ", "unsafe_normalization")):
            self.assertEqual(self.refuse(text, "native"), "workers_chat failure=response_" + reason)

    def test_only_allowlisted_words_can_be_logged(self):
        for path in ("native", "json", "prose", "", "합성표식", "json\n합성표식", None):
            for check in (*workers_chat.ProviderResponseError.checks, "합성표식", "", None, "secret 합성표식"):
                for phase in ("", "semantic_offer", "합성표식"):
                    error = workers_chat.ProviderResponseError("unsafe_marker", check=check)
                    with self.assertLogs(workers_chat.log, level="WARNING") as logs:
                        workers_chat.report_failure(error, phase=phase, path=path)
                    line, = [record.getMessage() for record in logs.records]
                    if phase == "semantic_offer":
                        self.assertEqual(line, "workers_chat phase=semantic_offer failure=response_unsafe_marker")
                    elif path in ("native", "json", "prose"):
                        self.assertTrue(LINE.fullmatch(line), line)
                    else:
                        self.assertEqual(line, "workers_chat failure=response_unsafe_marker")
                    self.assertEqual((str(error), error.args, error.reason), ("unsafe_marker", ("unsafe_marker",), "unsafe_marker"))

    def test_the_label_never_decides(self):
        texts = (*SECRET, *(text for group in NATIVE.values() for text in group), "안녕하세요!", "3가지 산책 아이디어", "**산책** 좋아요")

        def results():
            out = []
            for text in texts:
                for screen in (workers_chat.native_companion, workers_chat.native_reply):
                    try:
                        out.append(screen(text))
                    except workers_chat.ProviderResponseError as error:
                        out.append((error.reason, str(error)))
            return out
        expected = results()
        for label in (*workers_chat.ProviderResponseError.checks, "합성표식"):
            with patch.object(workers_chat, "marker_check", return_value=label):
                self.assertEqual(results(), expected)
