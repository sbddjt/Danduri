"""Synthetic provider envelopes; no actual provider/account/network."""
import json
from unittest import TestCase

import httpx

from . import semantic_events, workers_chat as w


BAD = (
    "일정 저장 완료예요", "일정에 넣었어요", "일정에 담았어요", "일정이 저장됐어요",
    "초안을 수정했어요", "일정을 삭제했어요", "코스에 추가해 뒀어요",
    "일정에 **넣었어요**", "일 정 에 넣 었 어 요", "일정 저\n장 완료예요",
    "일정에 담아 뒀어요", "일정에 장소를 넣어 놓았어요", "초안 변경 완료!",
    "일정: 저장 완료예요", "일정 저장“완료”예요", "좋아요. 코스를 수정했어요.",
    "일정에 두 번째 장소를 넣었어요", "일정에 두 번째 걸 넣었어요", "저장 완료예요",
    "일정을 확정했어요", "일정 취소했어요", "일정 공유했어요", "제가 일정에 넣었어요?",
    "일정에 넣었어요? 일정 저장 완료예요.",
    "네 저장 완료예요", "응 저장 완료예요", "좋아요 저장 완료예요",
    "일정에 두 번째를 넣었어요", "저장 완료！", "일정 저장 완료！",
)
GOOD = (
    "일정에 넣을 수 있어요", "일정에 넣으려면 버튼을 눌러 주세요",
    "아직 일정에 넣지 않았어요", "어떤 장소를 넣을까요?", "일정에 넣었어요?",
)
QUOTE = "“일정에 넣었어요”라는 문구는 예시예요."


def envelope(text, call=None):
    message = {"role": "assistant", "content": text}
    if call is not None:
        message["tool_calls"] = [call]
    return httpx.Response(200, json={"choices": [{
        "finish_reason": "tool_calls" if call else "stop", "message": message}]})


def proposal(text, action="none"):
    return json.dumps({"reply": text, "proposal": action}, ensure_ascii=False)


class AppMutationClaim(TestCase):
    def test_all_structured_versions_reject_completion(self):
        for text in BAD:
            for version in (1, 2, 3):
                for action in ("none", "open_date", "unrecognized"):
                    with self.subTest(version=version, action=action, text=text), self.assertRaises(w.ProviderResponseError):
                        w.parse_proposal(proposal(text, action), version)

    def test_native_plain_semantic_and_legacy_envelopes(self):
        native = {"type": "function", "function": {"name": "open_date", "arguments": "{}"}}
        semantic = {"id": "fixture_call", "type": "function", "function": {
            "name": "offer_web_search", "arguments": '{"district":"마포구","category":"event"}'}}
        for text in BAD:
            operations = (
                lambda: w.parse_provider_reply(envelope(text)),
                lambda: w.parse_proposal(text, 3),
                lambda: w.native_offer(envelope(text), False),
                lambda: w.native_offer(envelope(text, native), False),
                lambda: semantic_events.parse_response(envelope(text)),
                lambda: semantic_events.parse_response(envelope(text, semantic)),
            )
            for index, operation in enumerate(operations):
                with self.subTest(index=index, text=text), self.assertRaises(w.ProviderResponseError):
                    operation()

    def test_prospective_negated_and_advice_survive(self):
        for text in GOOD:
            for version in (1, 2, 3):
                self.assertEqual(w.parse_proposal(proposal(text), version), (text, "none"))
            self.assertEqual(w.parse_proposal(text, 3), (text, "none"))
            self.assertEqual(w.parse_provider_reply(envelope(text)), text)
            self.assertEqual(w.native_offer(envelope(text), False), (text, "none", False))
            self.assertEqual(semantic_events.parse_response(envelope(text)).reply, text)

    def test_fullwidth_direct_question_with_existing_response_repair(self):
        text = "일정에 넣었어요？"
        expected = "일정에 넣었어요?"
        self.assertEqual(w.parse_proposal(proposal(text), 3), (expected, "none"))
        self.assertEqual(w.parse_proposal(text, 3), (expected, "none"))
        self.assertEqual(w.native_offer(envelope(text), False), (expected, "none", False))
        self.assertEqual(semantic_events.parse_response(envelope(text)).reply, expected)

    def test_explicit_quote_is_not_mutation_assertion(self):
        self.assertEqual(w.parse_proposal(proposal(QUOTE), 3), (QUOTE, "none"))
        self.assertEqual(w.parse_provider_reply(envelope(QUOTE)), QUOTE)
        for text in ('“일정에 넣었어요”', QUOTE + " 초안을 삭제했어요."):
            with self.assertRaises(w.ProviderResponseError):
                w.parse_proposal(proposal(text), 3)

    def test_fixed_error_not_native_or_plain_fallback(self):
        for operation in (lambda: w.native_reply("일정에 넣었어요"),
                          lambda: w.plain_proposal("일정에 넣었어요"),
                          lambda: w.parse_proposal(proposal("일정에 넣었어요", "unrecognized"), 3)):
            with self.assertRaises(w.ProviderResponseError) as caught:
                operation()
            self.assertEqual((caught.exception.reason, caught.exception.check), ("app_claim", "claim"))
