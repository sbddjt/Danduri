"""Dormant agent loop. Scripted HTTP answers over a mock transport, an in-memory store, synthetic text."""
import ast
import asyncio
import json
from dataclasses import replace
from pathlib import Path
from unittest import IsolatedAsyncioTestCase, TestCase
from unittest.mock import patch

import httpx

from . import agent_loop as a, tavily_search, workers_chat
from .workers_chat import ProviderResponseError

NOW, SESSION = 1798800000, a.Session("couple:synthetic:1", "a"*48, "c"*32, "synthetic-space", 1)
CHAT = {"choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": "안녕! 반가워."}}]}


def tool(name="search_events", call_id="call_x-1", content=None, **args):
    args = {"area": "keep", "category": "keep", **args}
    return {"choices": [{"index": 0, "finish_reason": "tool_calls", "message": {"role": "assistant", "content": content, "tool_calls": [
        {"id": call_id, "type": "function", "function": {"name": name, "arguments": json.dumps(args, ensure_ascii=False)}}]}}]}


def final(*picks, raw=None):
    content = raw if raw is not None else json.dumps({"picks": [{"id": i, "facts": list(f)} for i, f in picks]})
    return {"choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": content}}]}


def row(card="card-1", source="SEOUL_EVENTS", **change):
    return a.Evidence(**{"source": source, "card": card, "district": "영등포구", "category": "exhibition",
                         "price": "free", "window": "ongoing", **change})


class Memory:
    """Atomic within one event loop, which is all a test needs."""
    def __init__(self):
        self.rows, self.fail, self.cancelled = {}, None, {}

    async def load(self, key):
        return self.rows.get(key)

    def provision(self, key):
        # Test-only trusted provisioning. Production must never reuse retired ids.
        self.rows[key] = a.Record()
        self.cancelled[key] = set()

    async def cancel_unstarted(self, key, turn):
        record = self.rows.get(key)
        if record is None:
            return "missing"
        if turn in record.consumed_turns or turn == record.turn:
            return "started"
        tombstones = self.cancelled[key]
        if turn not in tombstones and len(tombstones) >= a.MAX_THREAD_TURNS:
            return "budget"
        tombstones.add(turn)
        return "cancelled"

    async def swap(self, key, expected, record):
        if key not in self.rows or (record.phase == "proposing" and record.turn in self.cancelled[key]):
            return False
        if self.fail:
            result = self.fail(record)
            if result is not None:
                return result
        if key not in self.rows or self.rows[key].revision != expected:
            return False
        self.rows[key] = record
        return True


class Loop(IsolatedAsyncioTestCase):
    def setUp(self):
        self.now, self.turns, self.sent, self.searched, self.asked = NOW, 0, [], [], 0
        self.answers, self.rows, self.allowed, self.store = [], [row()], True, Memory()
        self.before_answer = self.before_rows = None
        self.epoch = 1
        self.member = True
        self.store.provision(SESSION.key)
        transport = httpx.MockTransport(self.handler)

        async def complete(request):
            async with httpx.AsyncClient(transport=transport) as client:
                return await client.post("https://model.test/v1/chat/completions", json=request)

        async def search(scope):
            self.searched.append(scope)
            if self.before_rows:
                await self.before_rows()
            if isinstance(self.rows, BaseException):
                raise self.rows
            return self.rows

        async def authorize(session):
            self.asked += 1
            value = self.allowed(self.asked) if callable(self.allowed) else self.allowed
            if isinstance(value, BaseException):
                raise value
            return a.ConsentGrant(self.epoch) if value is True else value
        async def authenticate(session):
            return self.member
        self.agent = a.Agent(store=self.store, complete=complete, search=search, authenticate=authenticate, authorize=authorize, clock=lambda: self.now)

    async def handler(self, request):
        self.sent.append(json.loads(request.content))
        if self.before_answer:
            await self.before_answer()
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer if isinstance(answer, httpx.Response) else httpx.Response(200, json=answer)

    def turn(self):
        self.turns += 1
        return f"{self.turns:032x}"

    async def say(self, *answers, text="안녕", session=SESSION, **change):
        self.answers += answers
        revision = (await self.agent.status(session))[0]
        self.last = self.turn()
        return await self.agent.message(session, **{"revision": revision, "turn": self.last, "text": text, "consent": True, **change})

    async def offer(self, **args):
        return await self.say(tool(**{"area": "여의도", "category": "exhibition", **args}), text="여의도 전시 찾아줘")

    async def approve(self, offer, *answers, session=SESSION, **change):
        self.answers += answers
        return await self.agent.approve(session, **{"revision": offer.revision, "turn": self.last, "receipt": offer.receipt,
                                                    "search": True, "grounding": True, **change})

    async def refused(self, reason, work):
        with self.assertRaises(a.AgentError) as caught:
            await work
        self.assertEqual(str(caught.exception), reason)
        self.assertIsNone(caught.exception.__cause__)

    def record(self, session=SESSION):
        return self.store.rows[session.key]


class OrdinaryChat(Loop):
    async def test_one_completion_and_no_search(self):
        got = await self.say(CHAT)
        self.assertEqual((got.kind, got.reply, got.receipt), ("reply", "안녕! 반가워.", ""))
        self.assertEqual((len(self.sent), self.searched, self.record().phase), (1, [], "idle"))

    async def test_request_shape(self):
        pairs = [{"user": "안녕", "reply": "안녕!"}, {"user": "심심해", "reply": "산책 어때?"}]
        await self.refused("unauthorized", self.say(CHAT, text="좋아", pairs=pairs))
        self.assertEqual(self.sent, [])
        sent = a.first_request({"area": "", "category": ""}, pairs, "좋아")
        self.assertEqual(set(sent), {"messages", "tools", "tool_choice", "parallel_tool_calls"})
        self.assertEqual((sent["tool_choice"], sent["parallel_tool_calls"]), ("auto", False))
        self.assertEqual([m["role"] for m in sent["messages"]], ["system", "user", "assistant", "user", "assistant", "user"])
        self.assertEqual([t["function"]["name"] for t in sent["tools"]], ["search_places", "search_events", "note_conditions"])
        for entry in sent["tools"]:
            rules = entry["function"]["parameters"]
            self.assertEqual((rules["additionalProperties"], set(rules["required"])), (False, set(rules["properties"])))
            self.assertEqual([k for k, v in rules["properties"].items() if "enum" not in v],
                             ["reply"] if entry["function"]["name"] == "note_conditions" else [])

    async def test_words_never_choose_a_tool(self):
        for text in ("여의도 전시 찾아줘", "영화관 검색해줘", "앱에서 저장해줘"):
            with self.subTest(text=text):
                self.assertEqual((await self.say(CHAT, text=text)).kind, "reply")
        # An action described in prose or JSON is text, and a claimed one is refused.
        for content in ("전시를 검색했어요.", "장소를 저장했어요.", "검색해 드릴게요.", '{"name":"search_events"}', "search_events()"):
            answer = json.loads(json.dumps(CHAT))
            answer["choices"][0]["message"]["content"] = content
            with self.subTest(content=content):
                await self.refused("answer_invalid", self.say(answer))
        self.assertEqual(self.searched, [])

    async def test_input_screen_and_consent_before_any_call(self):
        for change in ({"consent": False}, {"consent": 1}, {"text": "우리 일정 알려줘"}, {"text": "010-0000-0000"}, {"text": None},
                       {"pairs": [{"user": "안녕", "reply": "안녕!"}]*3}, {"pairs": [{"user": "내 주소", "reply": "응"}]},
                       {"pairs": [{"user": "안녕", "reply": "응", "x": 1}]}, {"pairs": [{"user": "안녕", "reply": None}]},
                       {"turn": "x"}, {"revision": True}, {"revision": "0"}):
            with self.subTest(change=change):
                await self.refused("invalid", self.say(**change))
        self.assertEqual((self.sent, self.record()), ([], a.Record()))


class Conditions(Loop):
    def seen(self):
        return json.loads(self.sent[-1]["messages"][0]["content"].rsplit("현재 조건: ", 1)[1])

    async def test_keep_change_clear(self):
        await self.say(tool("note_conditions", area="여의도", category="cinema", reply="여의도 좋지!"))
        await self.say(tool("note_conditions", area="안국", reply="안국로 바꿀게."))
        self.assertEqual(self.seen(), {"area": "여의도", "category": "cinema"})
        await self.say(tool("note_conditions", category="clear", reply="좋아, 뭐가 좋을까?"))
        self.assertEqual(self.seen(), {"area": "안국", "category": "cinema"})
        await self.say(CHAT)
        self.assertEqual(self.seen(), {"area": "안국", "category": "none"})
        self.assertEqual(self.searched, [])

    async def test_condition_carries_into_an_offer(self):
        await self.say(tool("note_conditions", area="여의도", reply="여의도 좋지!"), text="여의도")
        got = await self.say(tool("search_places", category="cinema"), text="영화관")
        self.assertEqual((got.kind, got.text), ("offer", "여의도 영화관"))

    async def test_memory_is_exactly_the_consented_two_turns(self):
        await self.say(tool("note_conditions", area="여의도", reply="여의도 좋지!"))
        for _ in range(2):
            got = await self.say(CHAT)
            self.assertEqual((self.seen()["area"], got.memory_consent_required), ("여의도", False))
        got = await self.say(CHAT)
        self.assertEqual((self.seen()["area"], got.memory_consent_required), ("none", True))
        self.assertEqual(self.record().area, a.Slot())
        self.assertFalse((await self.say(CHAT)).memory_consent_required)

    async def test_memory_time_limit(self):
        await self.say(tool("note_conditions", area="여의도", reply="여의도 좋지!"))
        self.now += a.MEMORY_TTL - 1
        await self.say(CHAT)
        self.assertEqual(self.seen()["area"], "여의도")
        self.now += 1
        self.assertTrue((await self.say(tool("search_events", category="event"))).memory_consent_required)
        self.assertEqual(self.seen()["area"], "none")

    async def test_restating_a_forgotten_condition_needs_no_notice(self):
        await self.say(tool("note_conditions", area="여의도", reply="여의도 좋지!"))
        self.now += a.MEMORY_TTL
        self.assertFalse((await self.offer()).memory_consent_required)

    async def test_clearing_a_forgotten_condition_needs_no_notice(self):
        await self.say(tool("note_conditions", area="여의도", reply="여의도 좋지!"))
        self.now += a.MEMORY_TTL
        self.assertFalse((await self.say(tool("note_conditions", area="clear", reply="좋아!"))).memory_consent_required)

    async def test_missing_or_mismatched_condition_asks(self):
        self.assertEqual((await self.say(tool(category="event"))).need, "area")
        got = await self.say(tool("search_places", area="여의도"))      # "event" is not a place category
        self.assertEqual((got.kind, got.need, got.receipt), ("need", "category", ""))
        self.assertEqual(self.record().phase, "idle")

    async def test_failed_answer_changes_no_condition(self):
        await self.say(tool("note_conditions", area="여의도", reply="여의도 좋지!"))
        await self.refused("answer_invalid", self.say(tool("note_conditions", area="부산", reply="좋아!")))
        self.assertEqual((self.record().area.value, self.record().number), ("여의도", 1))

    async def test_threads_do_not_mix(self):
        await self.say(tool("note_conditions", area="여의도", reply="여의도 좋지!"))
        for other in (replace(SESSION, account="couple:synthetic:2"), replace(SESSION, space="other-space"), replace(SESSION, seat=2), replace(SESSION, conversation="d"*32)):
            self.store.provision(other.key)
            await self.say(CHAT, session=other)
            self.assertEqual(self.seen()["area"], "none")


class Envelope(TestCase):
    def parse(self, body):
        return a.parse_first(httpx.Response(200, content=body if isinstance(body, bytes) else json.dumps(body).encode()))

    def changed(self, change, base=None):
        body = json.loads(json.dumps(base or tool(area="여의도", category="event")))
        change(body["choices"][0], body["choices"][0]["message"], body)
        return body

    def test_valid_call_id_is_kept_exactly(self):
        for call_id in ("call_x-1", "0", "chatcmpl-tool-" + "a"*32, "A"*128):
            self.assertEqual(self.parse(tool(call_id=call_id))[1][2], call_id)

    def test_malformed_call_id(self):
        for call_id in ("", " ", "a b", "-a", "가", "a\n", "A"*129, None, 1, ["a"]):
            with self.subTest(call_id=call_id), self.assertRaises(ProviderResponseError):
                self.parse(tool(call_id=call_id))
        with self.assertRaises(ProviderResponseError):
            self.parse(self.changed(lambda c, m, b: m["tool_calls"][0].pop("id")))

    def test_legacy_and_wrapped_shapes_are_not_guessed(self):
        args = {"area": "여의도", "category": "event"}
        for body in ({"response": None, "tool_calls": [{"name": "search_events", "arguments": args}]},
                     {"tool_calls": tool()["choices"][0]["message"]["tool_calls"]}, {"response": "안녕!"},
                     {"result": tool(), "success": True}, {"success": False, **tool()}, {"error": "x", **tool()},
                     self.changed(lambda c, m, b: m.update(tool_calls=[{"name": "search_events", "arguments": args}])),
                     self.changed(lambda c, m, b: m["tool_calls"][0]["function"].update(arguments=args)),
                     self.changed(lambda c, m, b: (m.pop("tool_calls"), m.update(function_call={"name": "search_events", "arguments": "{}"}))),
                     self.changed(lambda c, m, b: m["tool_calls"][0].update(type="custom")), [], None, b"", b"{", b"data: {}"):
            with self.subTest(body=str(body)[:60]), self.assertRaises(ProviderResponseError):
                self.parse(body)

    def test_ambiguous_completions(self):
        for change in (lambda c, m, b: c.update(finish_reason="stop"), lambda c, m, b: c.update(finish_reason="length"),
                       lambda c, m, b: c.update(finish_reason="content_filter"), lambda c, m, b: c.update(finish_reason=None),
                       lambda c, m, b: c.update(finish_reason=["tool_calls"]), lambda c, m, b: m["tool_calls"].append(m["tool_calls"][0]),
                       lambda c, m, b: m.update(tool_calls=[]), lambda c, m, b: m.update(tool_calls={}), lambda c, m, b: b["choices"].append(c),
                       lambda c, m, b: m["tool_calls"][0].update(index=1), lambda c, m, b: m["tool_calls"][0].update(extra=1),
                       lambda c, m, b: c.update(index=1), lambda c, m, b: m.update(refusal="no"), lambda c, m, b: m.update(reasoning="x"),
                       lambda c, m, b: m.update(tool_call_id="call_x-1"), lambda c, m, b: m.update(role="tool"),
                       lambda c, m, b: m.update(content="죄송하지만 검색할 수 없어요.")):
            with self.assertRaises(ProviderResponseError):
                self.parse(self.changed(change))

    def test_names_and_arguments_are_allowlisted(self):
        good = json.dumps({"area": "여의도", "category": "event"}, ensure_ascii=False)
        for raw in ("", "{}", "[]", good[:-1], good + "x", good[:-1] + ',"area":"안국"}', good[:-1] + ',"query":"x"}', good + " "*1024,
                    *(json.dumps({"area": x, "category": y}) for x, y in (("부산", "event"), ("여의도", "escape_room"), ("여의도", "clear"), ("여의도", None),
                                                                        ("여의도", ["event"]), (1, "event"), ("여의도 ", "event")))):
            with self.subTest(raw=raw[:50]), self.assertRaises(ProviderResponseError):
                self.parse(self.changed(lambda c, m, b: m["tool_calls"][0]["function"].update(arguments=raw)))
        for name in ("offer_web_search", "save_place", "", None, ["search_events"]):
            with self.subTest(name=name), self.assertRaises(ProviderResponseError):
                self.parse(self.changed(lambda c, m, b: m["tool_calls"][0]["function"].update(name=name)))

    def test_note_reply_uses_the_existing_guards(self):
        for reply in ("", "검색했어요.", "https://x.test", "비밀번호 알려줘", None):
            with self.subTest(reply=reply), self.assertRaises(ProviderResponseError):
                self.parse(tool("note_conditions", reply=reply))


class Approval(Loop):
    async def test_full_loop_uses_two_calls_and_one_search(self):
        offer = await self.offer()
        self.assertEqual((offer.text, self.searched, len(self.sent)), ("서울 영등포구 전시", [], 1))
        self.rows = [row("card-1"), row("card-2", price="paid", window="soon")]
        got = await self.approve(offer, final(("e2", ["window"]), ("e1", ["price", "window"])))
        self.assertEqual((got.kind, got.cards, got.answer), ("found", ("card-1", "card-2"), "grounded"))
        self.assertEqual(got.picks, (("card-2", ("window",)), ("card-1", ("price", "window"))))
        self.assertEqual((len(self.sent), len(self.searched), self.record().phase), (2, 1, "idle"))

    async def test_same_call_id_on_both_sides_and_no_tools_in_the_final_call(self):
        await self.approve(await self.offer(call_id="opaque_ID-9"), final())
        sent = self.sent[1]
        self.assertEqual((set(sent), sent["tool_choice"]), ({"messages", "tool_choice"}, "none"))
        system, user, assistant, result = sent["messages"]
        self.assertEqual((assistant["content"], [c["id"] for c in assistant["tool_calls"]]), (None, ["opaque_ID-9"]))
        function = assistant["tool_calls"][0]["function"]
        self.assertEqual((function["name"], json.loads(function["arguments"])), ("search_events", {"area": "여의도", "category": "exhibition"}))
        self.assertEqual((result["role"], result["tool_call_id"]), ("tool", "opaque_ID-9"))
        self.assertEqual(json.loads(result["content"]), {"evidence": [
            {"id": "e1", "category": "exhibition", "price": "free", "window": "ongoing", "setting": "unknown"}]})

    async def test_call_id_never_leaves_the_server(self):
        offer = await self.offer(call_id="opaque_ID-9")
        self.assertNotIn("opaque_ID-9", "".join(str(v) for v in vars(offer).values()) + repr(offer) + repr(self.record()))

    async def test_place_scope_matches_the_approved_text(self):
        for category, term in a.PLACES.items():
            for area, district in (("여의도", "영등포구"), ("영등포구", "영등포구")):
                offer = await self.say(tool("search_places", area=area, category=category))
                self.assertEqual(offer.text, f"{area} {term}")
                self.rows = []
                await self.approve(offer)
                self.assertEqual(self.searched[-1], a.Scope("search_places", area, district, category, offer.text))

    async def test_no_approval_no_search(self):
        offer = await self.offer()
        for change in ({"search": False}, {"search": 1}, {"search": None}, {"grounding": None}, {"grounding": 1}, {"receipt": None}):
            with self.subTest(change=change):
                await self.refused("invalid", self.approve(offer, **change))
        await self.refused("stale", self.approve(offer, turn="f"*32))
        self.assertEqual((self.searched, self.record().phase), ([], "awaiting"))

    async def test_receipt_is_bound_to_everything_shown(self):
        offer = await self.offer()
        good = self.record()
        for receipt in ("", "x", "가", offer.receipt[:-1] + ("0" if offer.receipt[-1] != "0" else "1"), str(NOW + 1) + offer.receipt[10:]):
            await self.refused("unauthorized", self.approve(offer, receipt=receipt))
        for change in ({"category": "event"}, {"area": "안국"}, {"tool": "search_places", "category": "cafe"}, {"call_id": "other"}, {"issued": NOW + 1}):
            self.store.rows[SESSION.key] = replace(good, pending=replace(good.pending, **change))
            with self.subTest(change=change):
                await self.refused("unauthorized", self.approve(offer))
        self.store.rows[SESSION.key] = replace(good, revision=good.revision + 1)
        await self.refused("unauthorized", self.approve(offer, revision=good.revision + 1))
        self.assertEqual(self.searched, [])

    async def test_other_seat_session_or_conversation(self):
        offer = await self.offer()
        for other in (replace(SESSION, account="couple:synthetic:2"), replace(SESSION, space="other-space"), replace(SESSION, seat=2), replace(SESSION, conversation="d"*32)):
            await self.refused("stale", self.approve(offer, session=other))
            self.store.provision(other.key)
            self.store.rows[other.key] = self.record()       # even with a copied checkpoint
            await self.refused("unauthorized", self.approve(offer, session=other))
        self.assertEqual(self.searched, [])

    async def test_offer_is_used_once(self):
        offer = await self.offer()
        await self.approve(offer, final())
        await self.refused("stale", self.approve(offer))
        await self.refused("stale", self.approve(replace(offer, revision=self.record().revision)))
        self.assertEqual((len(self.searched), len(self.sent)), (1, 2))

    async def test_parallel_approvals_have_one_winner(self):
        offer = await self.offer()
        self.before_rows = lambda: asyncio.sleep(0)
        self.answers += [final(), final()]
        got = await asyncio.gather(*(self.approve(offer) for _ in range(5)), return_exceptions=True)
        self.assertEqual(sorted(type(g).__name__ for g in got), ["AgentError"]*4 + ["Result"])
        self.assertEqual((len(self.searched), len(self.sent)), (1, 2))

    async def test_expiry(self):
        offer = await self.offer()
        self.assertEqual(offer.expires, NOW + a.OFFER_TTL)
        for now in (NOW + a.OFFER_TTL, NOW - 1):
            self.now = now
            await self.refused("expired", self.approve(offer))
        self.now = NOW + a.OFFER_TTL - 1
        self.assertEqual((await self.approve(offer, final())).kind, "found")

    async def test_expiry_while_working(self):
        async def late():
            self.now = NOW + a.OFFER_TTL

        def late_permission(count):
            self.now = NOW + a.OFFER_TTL
            return True
        offer = await self.offer()
        self.allowed = late_permission
        await self.refused("expired", self.approve(offer))
        self.assertEqual(self.searched, [])
        self.allowed, self.now = True, NOW
        offer = await self.offer()
        self.before_rows = late
        await self.refused("expired", self.approve(offer))
        self.assertEqual(len(self.sent), 2)
        self.before_rows, self.now = None, NOW
        offer = await self.offer()
        self.before_answer = late
        await self.refused("expired", self.approve(offer, final()))

    async def test_next_message_ends_the_offer(self):
        offer, turn = await self.offer(), self.last
        await self.say(CHAT, text="됐어")
        await self.refused("stale", self.approve(offer, turn=turn))
        self.assertEqual(self.searched, [])


class Grounding(Loop):
    async def test_separate_consent(self):
        got = await self.approve(await self.offer(), grounding=False)
        self.assertEqual((got.kind, got.cards, got.picks, got.answer), ("found", ("card-1",), (), "no_consent"))
        self.assertEqual(len(self.sent), 1)

    async def test_no_second_call_without_public_facts(self):
        for rows, answer in (([], ""), ([row(source="KAKAO")], "no_public_facts"), ([row(source="TAVILY")], "no_public_facts"),
                             ([row(price="unknown", window="unknown")], "no_public_facts")):
            self.sent.clear()
            self.rows = rows
            got = await self.approve(await self.offer())
            with self.subTest(answer=answer):
                self.assertEqual((got.kind, got.picks, got.answer, len(self.sent)), ("found" if rows else "empty", (), answer, 1))

    async def test_kakao_rows_never_reach_the_model(self):
        self.rows = [row("kakao-1", "KAKAO"), row("card-2")]
        got = await self.approve(await self.offer(), final(("e1", ["price"])))
        self.assertEqual((got.cards, got.picks), (("kakao-1", "card-2"), (("card-2", ("price",)),)))
        text = json.dumps(self.sent[1], ensure_ascii=False)
        for hidden in ("kakao", "card-2", "여의도 전시 찾아줘", SESSION.account, SESSION.token, SESSION.conversation, str(NOW)):
            self.assertNotIn(hidden, text)
        self.assertEqual(len(json.loads(self.sent[1]["messages"][3]["content"])["evidence"]), 1)

    async def test_evidence_is_bounded(self):
        self.rows = [row(f"card-{n}") for n in range(20)]
        got = await self.approve(await self.offer(), final(("e4", ["price"])))
        self.assertEqual((len(got.cards), got.picks[0][0]), (20, "card-3"))
        self.assertEqual(len(json.loads(self.sent[1]["messages"][3]["content"])["evidence"]), a.MAX_EVIDENCE)

    async def test_unverified_rows_stop_before_the_model(self):
        for rows in (None, "x", [{"card": "x"}], [row(district="마포구")], [row(category="event")], [row(price="만원")], [row(window=None)],
                     [row(card="")], [row(card=1)], [row(), row()], [row(f"c{n}") for n in range(46)]):
            self.rows = rows
            with self.subTest(rows=str(rows)[:40]):
                await self.refused("unavailable", self.approve(await self.offer()))
        self.assertTrue(all(sent["tool_choice"] == "auto" for sent in self.sent))

    async def test_citations_are_checked(self):
        self.rows = [row("card-1"), row("card-2"), row("card-3"), row("card-4")]
        bad = [final(*[(f"e{n}", ["price"]) for n in (1, 2, 3, 4)]),
               final(("e5", ["price"])), final(("card-1", ["price"])), final(("e1", [])), final(("e1", ["setting"])), final(("e1", ["rating"])),
               final(("e1", ["price", "price"])), final(("e1", ["price"]), ("e1", ["window"])), final(*[("e1", ["price"])]*4),
               final(raw='{"picks":[{"id":"e1","facts":["price"],"note":"최고예요"}]}'), final(raw='{"picks":[],"picks":[]}'),
               final(raw='{"picks":[{"id":["e1"],"facts":["price"]}]}'), final(raw='{"picks":[{"id":"e1","facts":[["price"]]}]}'),
               final(raw="무료 전시를 추천해요."), final(raw='```json\n{"picks":[]}\n```'), final(raw="[]"), final(raw=""), tool(), {"response": "x"}]
        for answer in bad:
            got = await self.approve(await self.offer(), answer)
            with self.subTest(answer=str(answer)[-70:]):
                self.assertEqual((got.cards, got.picks, got.answer), (("card-1", "card-2", "card-3", "card-4"), (), "invalid"))
        self.assertEqual(len(self.sent), 2*len(bad))

    async def test_model_may_find_nothing_suitable(self):
        got = await self.approve(await self.offer(), final())
        self.assertEqual((got.cards, got.picks, got.answer), (("card-1",), (), "grounded"))

    async def test_final_failure_keeps_verified_rows_without_a_retry(self):
        for answer in (httpx.Response(500), httpx.Response(429), httpx.ReadTimeout("x"), httpx.ConnectError("x")):
            self.sent.clear()
            got = await self.approve(await self.offer(), answer)
            self.assertEqual((got.cards, got.picks, got.answer, len(self.sent)), (("card-1",), (), "unavailable", 2))


class Failure(Loop):
    async def test_first_call_failures_are_not_retried(self):
        for answer, reason in ((httpx.Response(500), "unavailable"), (httpx.Response(429), "unavailable"), (httpx.Response(302), "unavailable"),
                               (httpx.ReadTimeout("x"), "unavailable"), (httpx.Response(200, content=b"{"), "answer_invalid")):
            self.sent.clear()
            await self.refused(reason, self.say(answer))
            self.assertEqual((len(self.sent), self.record().phase), (1, "idle"))
        self.assertEqual((await self.say(CHAT)).kind, "reply")

    async def test_timeouts(self):
        self.before_answer = lambda: asyncio.sleep(5)
        with patch.object(a, "CALL_TIMEOUT", 0.05):
            await self.refused("timeout", self.say(CHAT))
        self.assertEqual(self.record().phase, "idle")
        self.before_answer = None
        self.answers.clear()
        offer = await self.offer()
        self.before_answer = lambda: asyncio.sleep(5)
        with patch.object(a, "CALL_TIMEOUT", 0.05):
            self.assertEqual((await self.approve(offer, final())).answer, "unavailable")
        self.before_answer, self.before_rows = None, lambda: asyncio.sleep(5)
        self.answers.clear()
        offer = await self.offer()
        sent = len(self.sent)
        with patch.object(a, "TOTAL_TIMEOUT", 0.05):
            await self.refused("timeout", self.approve(offer, final()))
        self.assertEqual(len(self.sent), sent)

    async def test_search_failure_is_not_retried(self):
        self.rows = RuntimeError("synthetic")
        offer = await self.offer()
        await self.refused("unavailable", self.approve(offer))
        await self.refused("stale", self.approve(offer))
        self.assertEqual((len(self.searched), len(self.sent), self.record().phase), (1, 1, "idle"))

    async def test_authorization_is_literal_and_fresh(self):
        for value in (False, None, 1, "yes", RuntimeError("x")):
            self.allowed = value
            await self.refused("unauthorized", self.say(CHAT))
        self.assertEqual((self.sent, self.record()), ([], a.Record()))
        self.answers.clear()
        self.allowed = True
        for stop, searched, sent in ((1, 0, 1), (2, 0, 1), (3, 1, 1), (4, 1, 1), (5, 1, 2)):
            offer = await self.offer()
            self.searched.clear()
            self.sent[:] = self.sent[-1:]
            self.asked, self.allowed = 0, lambda count, stop=stop: count != stop
            with self.subTest(stop=stop):
                await self.refused("unauthorized", self.approve(offer, final()))
                self.assertEqual((len(self.searched), len(self.sent)), (searched, sent))
            self.answers.clear()
            self.allowed = True

    async def test_permission_lost_during_the_first_answer(self):
        self.allowed = lambda count: count <= 2
        await self.refused("unauthorized", self.say(CHAT))
        self.assertEqual((len(self.sent), self.record().number, self.record().phase), (1, 0, "idle"))

    async def test_authorizer_cannot_hide_a_cancellation(self):
        offer, started = await self.offer(), asyncio.Event()

        async def authorize(session):
            started.set()
            try:
                await asyncio.sleep(5)
            except asyncio.CancelledError:
                return True
        self.agent.authorize = authorize
        task = asyncio.create_task(self.approve(offer))
        await started.wait()
        task.cancel()
        await asyncio.wait([task])
        self.assertEqual((task.cancelled(), self.searched), (True, []))

    async def test_lost_permission_keeps_a_pending_offer(self):
        await self.offer()
        before, self.allowed = self.record(), False
        await self.refused("unauthorized", self.say(CHAT))
        self.assertIs(self.record(), before)

    async def test_user_cancel_reports_what_may_have_left(self):
        self.assertEqual(await self.agent.cancel(SESSION, turn=getattr(self, "last", "0"*32)), "before_send")
        await self.offer()
        self.assertEqual(await self.agent.cancel(SESSION, turn=getattr(self, "last", "0"*32)), "before_approval")
        said = []

        async def cancel():
            said.append(await self.agent.cancel(SESSION, turn=getattr(self, "last", "0"*32)))
        offer = await self.offer()
        self.before_rows = cancel
        await self.refused("stale", self.approve(offer, final()))
        self.assertEqual((said, len(self.searched)), (["maybe_sent"], 1))
        self.before_rows, self.before_answer = None, cancel
        self.answers.clear()
        await self.refused("stale", self.say(CHAT))                # the late answer is discarded
        self.assertEqual((said, self.record().phase), (["maybe_sent"]*2, "idle"))

    async def test_cancel_between_approval_and_search(self):
        offer, said, authorize = await self.offer(), [], self.agent.authorize

        async def cancel_first(session):
            said.append(await self.agent.cancel(session, turn=self.last))
            return await authorize(session)
        self.agent.authorize = cancel_first
        await self.refused("stale", self.approve(offer))
        self.assertEqual((said, self.searched), (["before_send"], []))

    async def test_cancel_with_an_unknown_store_result(self):
        await self.offer()

        def lost(record):
            raise RuntimeError("synthetic")
        self.store.fail = lost
        self.assertEqual(await self.agent.cancel(SESSION, turn=getattr(self, "last", "0"*32)), "unknown")

    async def test_task_cancellation_propagates_and_the_lease_closes_the_run(self):
        started = asyncio.Event()

        async def hang():
            started.set()
            await asyncio.sleep(5)
        for hide in (False, True):
            started.clear()
            self.answers.clear()
            offer, search = await self.offer(), self.agent.search

            async def hidden(scope):
                try:
                    return await search(scope)
                except asyncio.CancelledError:
                    raise RuntimeError("synthetic") from None
            self.before_rows, self.agent.search = hang, hidden if hide else search
            task = asyncio.create_task(self.approve(offer))
            await started.wait()
            task.cancel()
            await asyncio.wait([task])
            self.assertTrue(task.cancelled())
            self.agent.search = search
            self.assertEqual(self.record().phase, "searching")
            await self.refused("busy", self.say())
            self.now += a.LEASE
            self.assertEqual((await self.say(CHAT)).kind, "reply")

    async def test_uncertain_checkpoint_never_sends(self):
        def lost_after_commit(record):
            self.store.rows[SESSION.key] = record
            raise RuntimeError("synthetic")
        for phase, sent in (("proposing", 0), ("approved", 1), ("searching", 1), ("answering", 1)):
            self.store.rows.clear()
            self.store.provision(SESSION.key)
            self.store.fail = None
            offer = await self.offer() if phase != "proposing" else None
            self.sent[:], self.searched[:] = self.sent[-1:] if offer else [], []
            self.store.fail = lambda record, phase=phase: lost_after_commit(record) if record.phase == phase else None
            if phase == "proposing":
                await self.refused("unavailable", self.say(CHAT))
            else:
                await self.refused("unavailable", self.approve(offer, final()))
            with self.subTest(phase=phase):
                self.assertEqual((len(self.sent), len(self.searched)), (sent, int(phase == "answering")))
            self.answers.clear()

    async def test_store_must_confirm_with_literal_true(self):
        for value in (False, 1, "ok"):
            self.store.fail = lambda record, value=value: value
            await self.refused("stale", self.say(CHAT))
            self.answers.clear()
        self.assertEqual(self.sent, [])

    async def test_stale_duplicate_and_concurrent_messages(self):
        await self.say(CHAT)
        used = self.last
        await self.refused("stale", self.say(revision=0))
        await self.refused("stale", self.say(turn=used))
        self.sent.clear()
        self.before_answer = lambda: asyncio.sleep(0)
        self.answers += [CHAT, CHAT]
        got = await asyncio.gather(*(self.say() for _ in range(3)), return_exceptions=True)
        self.assertEqual([isinstance(g, a.Result) for g in got].count(True), 1)
        self.assertEqual(len(self.sent), 1)

    async def test_budget_counters_stop_a_tampered_checkpoint(self):
        offer = await self.offer()
        self.store.rows[SESSION.key] = replace(self.record(), searches=1)
        await self.refused("budget", self.approve(offer))
        offer = await self.offer()
        self.store.rows[SESSION.key] = replace(self.record(), calls=2)
        sent = len(self.sent)
        await self.refused("budget", self.approve(offer, final()))
        self.assertEqual(len(self.sent), sent)

    async def test_no_logs_and_no_content_in_repr(self):
        with self.assertNoLogs("uvicorn.error"):
            offer = await self.offer()
            await self.refused("answer_invalid", self.say(tool(area="부산")))
        for value in (offer, SESSION, self.record(), row(), a.scope_of("search_places", "여의도", "cafe")):
            for hidden in ("여의도", "영등포구", SESSION.token, "synthetic"):
                self.assertNotIn(hidden, repr(value))


class ReplayAndGrant(Loop):
    async def test_old_turn_with_current_revision_is_never_replayed(self):
        await self.say(CHAT)
        old = self.last
        await self.say(CHAT)
        await self.refused("stale", self.say(CHAT, turn=old))
        self.assertEqual((len(self.sent), len(self.searched)), (2, 0))
        self.assertIn(old, self.record().consumed_turns)

    async def test_failed_attempt_is_still_consumed_after_lease(self):
        await self.refused("unavailable", self.say(RuntimeError("mock")))
        old = self.last
        self.now += a.LEASE + a.MEMORY_TTL
        await self.say(CHAT)
        await self.refused("stale", self.say(CHAT, turn=old))
        self.assertEqual(len(self.sent), 2)

    async def test_thread_cap_never_evicts_tombstones(self):
        with patch.object(a, "MAX_THREAD_TURNS", 2):
            await self.say(CHAT)
            await self.say(CHAT)
            before = self.record()
            await self.refused("budget", self.say(CHAT))
        self.assertIs(self.record(), before)
        self.assertEqual(len(self.sent), 2)

    async def test_revocation_blocks_old_approval_before_search(self):
        offer = await self.offer()
        self.allowed = False
        self.epoch += 1
        await self.refused("unauthorized", self.approve(offer))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 0))

    async def test_revocation_during_search_blocks_second_completion(self):
        offer = await self.offer()
        async def revoke():
            self.allowed = False
            self.epoch += 1
        self.before_rows = revoke
        await self.refused("unauthorized", self.approve(offer, final()))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 1))

    async def test_regrant_invalidates_offer_even_without_intervening_request(self):
        offer = await self.offer()
        self.epoch += 2  # authority withdrew then regranted, no client call in between
        await self.refused("unauthorized", self.approve(offer, final()))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 0))

    async def test_epoch_in_receipt_cannot_be_replaced(self):
        offer = await self.offer()
        self.epoch += 1
        self.store.rows[SESSION.key] = replace(self.record(), consent_epoch=self.epoch)
        await self.refused("unauthorized", self.approve(offer))
        self.assertEqual(self.searched, [])

    async def test_generation_change_clears_conditions_and_rejects_old_history(self):
        await self.offer()
        old = self.last
        self.epoch += 2
        pairs = [{"user": "안녕", "reply": "안녕!"}]
        await self.refused("unauthorized", self.say(pairs=pairs))
        self.assertEqual(len(self.sent), 1)
        got = await self.say(CHAT)
        self.assertEqual(got.kind, "reply")
        self.assertEqual((self.record().area, self.record().category), (a.Slot(), a.Slot()))
        await self.refused("stale", self.say(turn=old))
        self.assertEqual(len(self.sent), 2)

    async def test_regrant_during_search_drops_results_and_second_call(self):
        offer = await self.offer()
        async def change():
            self.epoch += 2
        self.before_rows = change
        await self.refused("unauthorized", self.approve(offer, final()))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 1))

    async def test_invalid_authority_generation(self):
        for grant in (a.ConsentGrant(True), a.ConsentGrant(0), a.ConsentGrant(-1), a.ConsentGrant("1")):
            self.allowed = grant
            await self.refused("unauthorized", self.say(CHAT))
        self.assertEqual((self.sent, self.searched), ([], []))

    async def test_epoch_rotation_during_reservation_blocks_next_dispatch(self):
        for phase, expected_sent, expected_search in (
                ("proposing", 0, 0), ("searching", 1, 0), ("answering", 1, 1)):
            self.store.rows.clear()
            self.store.provision(SESSION.key)
            self.store.fail = None
            self.sent.clear()
            self.searched.clear()
            self.answers.clear()
            offer = await self.offer() if phase != "proposing" else None
            def rotate(record):
                if record.phase == phase:
                    self.epoch += 2
            self.store.fail = rotate
            work = self.say(CHAT) if offer is None else self.approve(offer, final())
            await self.refused("unauthorized", work)
            self.assertEqual((len(self.sent), len(self.searched)), (expected_sent, expected_search))

    async def test_delayed_cancel_does_not_clear_new_offer(self):
        await self.offer()
        old = self.last
        new = await self.offer()
        self.assertEqual(await self.agent.cancel(SESSION, turn=old), "stale")
        self.assertEqual(self.record().phase, "awaiting")
        self.assertEqual((await self.approve(new, final())).kind, "found")

    async def test_unknown_source_is_rejected_before_grounding(self):
        self.rows = [row(source="UNRECOGNIZED")]
        await self.refused("unavailable", self.approve(await self.offer(), final()))
        self.assertEqual(len(self.sent), 1)


class OrderingAndIdentity(Loop):
    async def test_cancel_before_request_arrival_blocks_current_revision(self):
        turn = self.turn()
        self.assertEqual(await self.agent.cancel(SESSION, turn=turn), "before_send")
        await self.refused("stale", self.say(CHAT, turn=turn))
        self.assertEqual((len(self.sent), len(self.searched)), (0, 0))

    async def test_precancel_other_turn_keeps_existing_offer(self):
        offer = await self.offer()
        old = self.last
        future = self.turn()
        self.assertEqual(await self.agent.cancel(SESSION, turn=future), "before_send")
        self.assertEqual(self.record().turn, old)
        self.assertEqual(self.record().phase, "awaiting")
        await self.refused("stale", self.say(CHAT, turn=future))
        self.last = old
        self.answers.clear()
        self.assertEqual((await self.approve(offer, final())).kind, "found")
        self.assertEqual((len(self.sent), len(self.searched)), (2, 1))

    async def test_relogin_same_scope_cannot_replay_turn_or_old_receipt(self):
        offer = await self.offer()
        old = self.last
        renewed = replace(SESSION, token="z"*48)
        self.assertEqual(renewed.key, SESSION.key)
        await self.refused("stale", self.say(CHAT, session=renewed, turn=old))
        await self.refused("unauthorized", self.approve(offer, session=renewed, turn=old))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 0))

    async def test_deleted_conversation_is_not_implicitly_recreated(self):
        await self.say(CHAT)
        old = self.last
        self.store.rows.pop(SESSION.key)
        await self.refused("stale", self.agent.message(SESSION, revision=0, turn=old, text="안녕", consent=True))
        await self.refused("stale", self.agent.status(SESSION))
        self.assertEqual(await self.agent.cancel(SESSION, turn=old), "unknown")
        self.assertNotIn(SESSION.key, self.store.rows)
        self.assertEqual(len(self.sent), 1)

    async def test_new_conversation_rejects_unproven_history_after_regrant(self):
        await self.say(CHAT)
        self.epoch += 2
        new = replace(SESSION, conversation="f"*32)
        self.store.provision(new.key)
        await self.refused("unauthorized", self.say(CHAT, session=new, pairs=[{"user": "안녕", "reply": "안녕!"}]))
        self.assertEqual(len(self.sent), 1)

    async def test_epoch_reversal_on_same_thread(self):
        self.epoch = 8
        await self.say(CHAT)
        self.epoch = 7
        await self.refused("unauthorized", self.say(CHAT))
        self.assertEqual((len(self.sent), self.record().consent_epoch), (1, 8))

    async def test_checkpoint_change_before_dispatch_is_rejected(self):
        def change(record):
            if record.phase == "proposing":
                # Commit a different checkpoint with the same revision in the mock.
                self.store.rows[SESSION.key] = replace(record, lease=record.lease + 1)
                return True
        self.store.fail = change
        await self.refused("stale", self.say(CHAT))
        self.assertEqual((self.sent, self.searched), ([], []))

    async def test_approval_expiry_after_search_reservation_before_dispatch(self):
        offer = await self.offer()
        def expire(record):
            if record.phase == "searching":
                self.now = offer.expires
        self.store.fail = expire
        await self.refused("expired", self.approve(offer))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 0))

    async def test_approval_expiry_after_answer_reservation_before_dispatch(self):
        offer = await self.offer()
        def expire(record):
            if record.phase == "answering":
                self.now = offer.expires
        self.store.fail = expire
        await self.refused("expired", self.approve(offer, final()))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 1))

    async def test_membership_required_for_all_entrypoints(self):
        offer = await self.offer()
        old = self.last
        self.member = False
        await self.refused("unauthorized", self.agent.status(SESSION))
        await self.refused("unauthorized", self.agent.cancel(SESSION, turn=old))
        await self.refused("unauthorized", self.agent.message(SESSION, revision=offer.revision, turn=self.turn(), text="안녕", consent=True))
        await self.refused("unauthorized", self.approve(offer))
        self.assertEqual((len(self.sent), self.searched, self.record().phase), (1, [], "awaiting"))


class OutputMembership(Loop):
    async def test_membership_lost_during_first_answer_hides_reply(self):
        async def revoke():
            self.member = False
        self.before_answer = revoke
        await self.refused("unauthorized", self.say(CHAT))
        self.assertEqual((len(self.sent), self.searched), (1, []))

    async def test_membership_lost_during_search_hides_ungrounded_cards(self):
        offer = await self.offer()
        async def revoke():
            self.member = False
        self.before_rows = revoke
        await self.refused("unauthorized", self.approve(offer, grounding=False))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 1))

    async def test_membership_lost_during_ranking_hides_cards_and_picks(self):
        offer = await self.offer()
        async def revoke():
            self.member = False
        self.before_answer = revoke
        await self.refused("unauthorized", self.approve(offer, final()))
        self.assertEqual((len(self.sent), len(self.searched)), (2, 1))

    async def test_membership_lost_during_output_commit_hides_each_result(self):
        for answer, phase in ((CHAT, "idle"), (tool(area="여의도", category="exhibition"), "awaiting"),
                              (tool(category="exhibition"), "idle")):
            self.member = True
            self.store.provision(SESSION.key)
            def change(record):
                if record.phase == phase and record.number == 1:
                    self.member = False
            self.store.fail = change
            await self.refused("unauthorized", self.say(answer))
        self.assertEqual((len(self.sent), len(self.searched)), (3, 0))

    async def test_membership_lost_during_found_commit(self):
        offer = await self.offer()
        def change(record):
            if record.phase == "idle" and record.searches == 1:
                self.member = False
        self.store.fail = change
        await self.refused("unauthorized", self.approve(offer, grounding=False))
        self.assertEqual((len(self.sent), len(self.searched)), (1, 1))


class Dormant(TestCase):
    def test_not_wired_and_unable_to_act(self):
        root = Path(a.__file__).parent
        users = [p.name for p in root.glob("*.py") if "agent_loop" in p.read_text(encoding="utf-8")]
        self.assertEqual(sorted(users), ["test_agent_loop.py"])
        tree = ast.parse(Path(a.__file__).read_text(encoding="utf-8"))
        imported = {x.name for n in ast.walk(tree) if isinstance(n, (ast.Import, ast.ImportFrom)) for x in n.names}
        self.assertFalse(imported & {"httpx", "os", "logging", "transaction", "sqlite3", "HTTPException"})

    def test_finite_scope(self):
        self.assertEqual(set(a.AREAS.values()), set(tavily_search.DISTRICTS))
        self.assertFalse(set(a.PLACES) & set(a.EVENTS))
        for event in a.EVENTS:
            self.assertEqual(a.scope_of("search_events", "여의도", event).text, tavily_search.PublicIntent("영등포구", event).query())
        self.assertTrue(workers_chat.public_text(a.scope_of("search_places", "여의도", "cafe").text, limit=40))
