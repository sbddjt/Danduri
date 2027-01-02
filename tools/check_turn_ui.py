"""/v1/assistant v1 in the real bundled app. The build switch is turned on in the served copy only; the shipped
build is checked last. Every request is intercepted, every reply is invented from the server team's examples, and
no model, search provider or account is contacted, so this says nothing about real model quality.
Optional arguments: widths and parts, to run independent parts side by side. Screenshots go to .handoff/ux."""
import copy
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from check_grounded_events import App, ORIGIN, OUT, WEB

OFF, ON = "const assistantBuild=false;", "const assistantBuild=true;"
EXAMPLES = json.loads(Path(__file__).with_name("assistant_turn_examples.json").read_text(encoding="utf8"))
ACTION = EXAMPLES["responses"]["ready"]["body"]["action"]
LINK = EXAMPLES["responses"]["done_empty_web"]["body"]["result"]["web"]["items"]
IDS = ("chat", "official_auto", "web_auto", "places_auto")


class Turn(App):
    def __init__(self, browser, width, still=False):
        super().__init__(browser, width)
        self.port, self.saved, self.replies, self.down = [], {}, [], set()
        self.waiting, self.offered, self.older = None, True, 0
        if still:
            self.page.emulate_media(reduced_motion="reduce")

    def consent(self):
        rows = self.saved.setdefault(self.state["space"]["id"], {i: dict(granted=False, version=0, epoch=0) for i in IDS})
        return dict(rev=format(sum(row["epoch"] for row in rows.values()), "032x"), purposes=rows)

    def route(self, r):
        url = urlsplit(r.request.url)
        if url.path == "/together/pocket.js":
            code = (WEB/"pocket.js").read_text(encoding="utf8")
            assert code.count(OFF) == 1
            return r.fulfill(body=code.replace(OFF, ON), content_type="application/javascript")
        body = json.loads(r.request.post_data or "{}") if r.request.method == "POST" else {}
        if url.path == "/v1/workers-chat" and body.get("capability"):
            assert body == {"capability": True}
            self.older += 1
            return r.fulfill(json=dict(ticket=f"{self.now()}."+"a"*64, proposalVersion=3, webSearch=True, webSearchVersion=1,
                                       nativeToolsVersion=1, **(dict(assistantVersion=1) if self.offered else {})))
        if url.path == "/v1/couple" and body.get("action") == "plan":
            self.writes.append("plan")
            return r.fulfill(json={"ok": True}) if "plan" not in self.down else r.fulfill(status=503, json={"execution": "saved"})
        if url.path != "/v1/assistant":
            return super().route(r)
        op = body["op"]
        self.port.append(body)
        likely = EXAMPLES["requests"][{"consent": "consent_grant", "message": "message_places"}.get(op, op)]
        assert body["v"] == 1 and set(body)-{"history"} == set(likely)-{"history"}, body
        if op in self.down:
            return r.abort()
        if op in ("message", "run"):
            assert body["consentRev"] == self.consent()["rev"] and self.consent()["purposes"]["chat"]["granted"]
            reply = self.replies.pop(0)
            if reply == "hold":
                self.waiting = (r, body["turn"])
                return None
            return self.reply(r, reply, body["turn"])
        if op == "cancel":
            return self.reply(r, EXAMPLES["responses"]["cancelled"], body["turn"])
        if op == "hello":
            hello = copy.deepcopy(EXAMPLES["responses"]["hello"]["body"])
            return r.fulfill(json=hello | dict(ticket=f"{self.now()}."+"a"*64, consent=self.consent()))
        assert body["noticeVersion"] == 2 and body["consentRev"] == self.consent()["rev"]
        for key, on in body["choices"].items():
            row = self.consent()["purposes"][key]
            assert row["granted"] != on, "only differences are sent"
            row.update(granted=on, version=1, epoch=row["epoch"]+1)
        return r.fulfill(json=dict(v=1, kind="consent", consent=self.consent()))

    @staticmethod
    def reply(r, reply, turn):
        r.fulfill(status=reply["http"], json=reply["body"] | ({} if reply.get("keep") else {"turn": turn}))

    def answer(self, reply):
        r, turn = self.waiting
        self.waiting = None
        try:
            self.reply(r, reply, turn)
        except Exception:  # the cancelled request is already gone
            pass
        self.settle()

    def count(self, op):
        return sum(call["op"] == op for call in self.port)

    def case(self, name, **extra):
        """A documented example with today's dates and signatures."""
        reply = copy.deepcopy(EXAMPLES["responses"][name])
        body = reply["body"]
        if "historyProof" in body:
            body["historyProof"]["proof"] = f"{self.now()}."+"a"*64
        if "action" in body:
            body["action"]["expiresAt"] = self.now()+self.ttl
        if "result" in body:
            if body["result"]["kind"] == "events":
                body["result"]["asOf"] = self.today.isoformat()
            for item, row in zip(body["result"].get("official", {"items": []})["items"], self.rows):
                item.update({key: row[key] for key in ("id", "title", "venue", "start", "end", "price", "free")}, sourceUrl=row["detail_url"])
        body.update(extra)
        return reply

    def enter(self):
        self.page.goto("about:blank")
        self.page.goto(ORIGIN+"/together/#assistant")
        expect(self.loc("#welcome")).to_be_hidden()
        if not self.loc("#discover-query").is_visible():
            self.loc("#tabs [data-act=assistant]").click()
        self.settle()

    def start(self):
        for row in self.consent()["purposes"].values():
            row.update(granted=True, version=1, epoch=max(row["epoch"], 1))
        self.down.clear()
        self.enter()
        expect(self.loc("#turn-consent")).to_be_hidden()
        for log in (self.port, self.replies, self.writes, self.feeds):
            log.clear()

    def say(self, text, *replies):
        self.replies.extend(replies)
        self.send(text)
        self.settle()


def check(browser, engine, width, part):
    app = Turn(browser, width)
    page, loc = app.page, app.loc
    chat, query, wait = loc("#discover-conversation"), loc("#discover-query"), loc("#discover-cancel-wait")
    send, panel = loc("#discover-search-form button[type=submit]"), loc("#turn-consent")
    texts = {name: case["body"].get("text", "") for name, case in EXAMPLES["responses"].items()}

    def shot(stage):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), stage
        page.screenshot(path=OUT/f"turn-{engine}-{width}-{stage}.png", animations="disabled")

    def quiet():
        # No older chat or search request, no save, no script error, one character.
        assert not app.calls and not app.turns and not app.web and not app.writes, (app.calls, app.turns, app.web, app.writes)
        assert not app.errors and not app.outside, (app.errors, app.outside)
        expect(loc(".discover-heart")).to_have_count(1)

    def heart(mode):
        expect(loc("#discover-companion")).to_have_attribute("data-state", mode)

    def tappable(node):
        node.scroll_into_view_if_needed()
        assert node.evaluate("""n=>{const r=n.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+1&&
          [r.top+3,r.bottom-3].every(y=>n.contains(document.elementFromPoint(r.x+r.width/2,y)));}"""), node

    def entry():
        # The server's whole notice on one screen, nothing ticked, nothing sent, the typed words kept.
        app.enter()
        expect(panel).to_be_visible()
        expect(loc("#workers-chat-consent")).to_be_hidden()
        for item in EXAMPLES["responses"]["hello"]["body"]["notice"]["purposes"]:
            for key in ("title", "purpose", "data", "recipient"):
                expect(panel).to_contain_text(item[key])
        boxes = panel.locator("input[type=checkbox]")
        assert boxes.evaluate_all("n=>n.map(x=>x.checked)") == [False]*4
        begin = app.btn("선택한 대로 시작", panel)
        expect(begin).to_be_disabled()
        loc("#turn-purpose-official_auto").check()
        expect(begin).to_be_disabled()
        loc("#turn-purpose-chat").check()
        for name in ("나중에", "선택한 대로 시작"):
            tappable(app.btn(name, panel))
        for row in panel.locator("label").all():
            tappable(row)
        loc(".discover-scroll").evaluate("n=>n.scrollTop=0")
        shot("consent")
        app.say("안녕")
        expect(query).to_have_value("안녕")
        assert app.count("message") == app.count("consent") == 0
        app.down.add("consent")
        begin.click()
        expect(panel).to_contain_text("변경을 확인하지 못했어요")
        app.down.clear()
        assert boxes.evaluate_all("n=>n.map(x=>x.checked)") == [True, True, False, False]
        begin.click()
        expect(panel).to_be_hidden()
        assert [c["choices"] for c in app.port if c["op"] == "consent"][-1] == {"chat": True, "official_auto": True}
        expect(query).to_have_value("안녕")
        assert app.count("message") == 0
        app.enter()  # the saved choice is read again, never asked again
        expect(panel).to_be_hidden()
        quiet()

        # Plain talk: the server's sentence, no card, no note under it, no refusal of ordinary words.
        app.start()
        heart("idle")
        for text in ("안녕", "연인이랑 기념일에 뭐 하면 좋을까?", "이번 주말에 비 오면 뭐 하지?", "성수 카페 추천해줘"):
            app.say(text, app.case("answered"))
            expect(query).to_have_value("")
            expect(loc(".assistant-message.reply").last).to_have_text(texts["answered"])
        assert app.count("message") == 4 and app.count("run") == 0, "the server chooses the tool, not a word list here"
        expect(loc(".discover-grounded, .discover-reply-note, .discover-failed-turn")).to_have_count(0)
        heart("answer")
        # A sentence that sounds like a save saves nothing; the standing caption says who saves.
        app.say("두 번째 걸로 일정에 넣어줘", app.case("answered", text="일정에 넣어 두었어요."))
        expect(loc(".discover-chat-warning")).to_contain_text("일정은 직접 저장해야 바뀌어요")
        for text in ("우리 집 주소 근처 전시", "비밀번호 알려줄게", "여자친구 이름은 합성이야"):
            app.say(text)
            expect(query).to_have_value(text)
        assert app.count("message") == 5
        # The app's own commands still work on the device.
        app.say("홍대 데이트 코스 2곳 추천")
        expect(loc("[data-course-turn]")).to_have_count(1, timeout=15000)
        assert app.count("message") == 5
        quiet()

    def search():
        # Question, then a clear search: no tap, one run, the server's values.
        app.start()
        app.say("전시 보고 싶어", app.case("asking"))
        expect(loc(".assistant-message.reply").last).to_have_text(texts["asking"])
        expect(wait).to_have_count(0)
        app.say("성동구", app.case("ready"), "hold")
        expect(loc("#discover-turn-line")).to_have_text("행사를 찾고 있어요…")
        heart("thinking")
        app.answer(app.case("done_official"))
        cards, row = app.card().locator(".web-official"), app.rows[0]
        expect(cards).to_have_count(2)
        expect(loc(".assistant-message.reply").last).to_have_text(texts["done_official"])
        expect(cards.first.locator(".grounded-rank")).to_have_text("1")
        expect(cards.first.locator(".web-event-title")).to_have_text(row["title"])
        expect(cards.first.locator(".grounded-venue")).to_have_text(row["venue"])
        assert cards.first.locator("time").evaluate_all("n=>n.map(x=>x.dateTime)") == [row["start"], row["end"]]
        expect(cards.first.locator(".web-event-footer small")).to_have_text("서울 열린데이터광장")
        expect(app.card()).not_to_contain_text("AI 추천")
        assert [c["op"] for c in app.port] == ["message", "message", "run"] and app.port[1]["turn"] == app.port[2]["turn"]
        shot("results")
        quiet()
        # Words never add or save; the card opens a draft; only the form's own successful submit saves.
        app.say("이거 담아줘")
        expect(loc(".assistant-message.reply").last).to_contain_text("말만으로는 담거나 저장하지 않아요")
        app.btn("일정에 담기", cards.first).click()
        expect(loc("#couple-form input[name=title]")).to_have_value(row["title"])
        assert not app.writes and app.count("message") == 2
        app.down.add("plan")
        loc('button[name="savePlan"]').click()
        expect(loc(".plan-footer [role=status]")).not_to_be_empty()
        page.wait_for_timeout(700)
        assert app.writes == ["plan"], "a failed save is not shown as saved or repeated"
        expect(loc("#couple-form")).to_be_visible()
        app.down.clear()
        loc('button[name="savePlan"]').click()
        expect(loc("#couple-form")).to_be_hidden()
        assert app.writes == ["plan"]*2
        app.writes.clear()

        # Each documented outcome keeps its own words and never offers to save a web link.
        for name, lines, links in (("done_empty_web", ["서울시 자료: 맞는 행사 없음"], 1),
                                   ("done_empty_web_not_allowed", ["서울시 자료: 맞는 행사 없음", "웹: 찾지 않음"], 0),
                                   ("done_empty_web_failed", ["서울시 자료: 맞는 행사 없음", "웹: 확인하지 못함"], 0),
                                   ("done_both_empty", ["서울시 자료: 맞는 행사 없음", "웹: 쓸 만한 링크 없음"], 0)):
            app.start()
            app.say("성동구 전시", app.case("ready"), app.case(name))
            expect(loc(".assistant-message.reply").last).to_have_text(texts[name])
            expect(app.card().locator(".turn-sources")).to_have_text(" · ".join(lines))
            expect(app.card().locator(".web-original-link")).to_have_count(links)
            expect(app.card().locator("button, .web-official")).to_have_count(0)
            shot(name)
            quiet()
        app.start()
        app.say("성동구 전시 후기", app.case("confirm_web_once"))
        need = app.replies
        reply = app.case("done_official_and_web_reviews")
        reply["body"]["result"]["query"]["need"] = "web"
        reply["body"]["result"]["official"].update(status="unavailable", items=[], total=0)
        need.append(reply)
        app.btn("이번 한 번 웹에서도 찾기").click()
        expect(app.card().locator(".turn-sources")).to_have_text("서울시 자료: 확인하지 못함")
        expect(app.card()).to_contain_text("내용은 확인하지 않았어요")
        # The official source failing outright is a failure, never "nothing found".
        app.start()
        app.say("성동구 전시", app.case("ready"), app.case("official_unavailable"))
        expect(loc(".discover-turn-notice")).to_have_text(texts["official_unavailable"])
        heart("rest")
        quiet()

    def places():
        # The same path in ordinary talk: no tap, one run, the list's own values.
        want = "성동구 디저트 카페 찾아줘"
        app.start()
        app.say("안녕", app.case("answered"))
        app.say(want, app.case("ready_places"), "hold")
        expect(loc("#discover-turn-line")).to_have_text("공개 장소 목록에서 찾고 있어요…")
        reply = app.case("done_places_explained")
        items, said = reply["body"]["result"]["list"]["items"], reply["body"]["result"]["explanation"]["text"]
        app.answer(reply)
        card, rows = app.card(), app.card().locator(".web-official")
        assert app.port[-2]["tools"] == ["search_events", "search_places"] and app.count("run") == 1

        def shown():
            expect(rows).to_have_count(2)
            for index, item in enumerate(items):
                row = rows.nth(index)
                expect(row.locator(".grounded-rank")).to_have_text(str(item["n"]))
                expect(row.locator(".web-event-title")).to_have_text(item["name"])
                expect(row.locator(".grounded-venue")).to_have_text(item["address"])
                expect(row.locator(".web-event-footer small")).to_have_text(f"{item['sourceLabel']} · {item['id']}")
                expect(row.locator(f'a[href="{item["sourceUrl"]}"]')).to_have_count(1)
                assert float(row.locator(".web-event-footer small").evaluate("n=>parseFloat(getComputedStyle(n).fontSize)")) >= 11.5
                expect(row.locator("button")).to_have_count(0)
            credit = card.locator('a[href="https://www.openstreetmap.org/copyright"]')
            expect(credit).to_have_text("© OpenStreetMap contributors")
            tappable(credit)
        shown()
        expect(card.locator(".turn-note")).to_have_text("AI 설명"+said)
        expect(card).not_to_contain_text("정보가 바뀌었을 수 있어요")
        shot("places")
        # Talking goes on, and events still work after places.
        app.say("고마워", app.case("answered"))
        app.say("성동구 전시", app.case("ready"), app.case("done_official"))
        expect(app.card().locator("time")).to_have_count(4)
        quiet()

        # Without an explanation the places stay; other candidates are never called a match.
        for status in ("fallback", "limited", "skipped"):
            app.start()
            reply = app.case("done_places_no_explanation")
            reply["body"]["result"]["explanation"]["status"] = status
            reply["body"]["result"]["usage"]["modelCalls"] = int(status == "fallback")
            items = reply["body"]["result"]["list"]["items"]
            app.say(want, app.case("ready_places"), reply)
            shown()
            expect(card.locator(".turn-note")).to_have_count(0)
            quiet()
        app.start()
        reply = app.case("done_places_explained", text="‘디저트’로는 없어 다른 카페를 골랐어요.")
        reply["body"]["result"]["list"].update(relaxed=True, more=True)
        reply["body"]["result"]["list"]["items"][1].update(address="", id="semas-MA01", source="SEMAS", sourceLabel="합성 상가정보", sourceUrl="")
        app.say(want, app.case("ready_places"), reply)
        expect(card.locator(".turn-note").first).to_contain_text("‘디저트’에 맞는 곳은 찾지 못했어요")
        expect(card.locator(".turn-note").first).to_contain_text("다른 후보")
        expect(card.locator(".turn-origin")).to_contain_text("이 밖에도 더 있어요")
        expect(rows.nth(1).locator(".grounded-venue")).to_have_text("등록된 주소 없음")
        expect(rows.nth(1).locator("a")).to_have_count(0)
        shot("places-relaxed")
        quiet()

        # Nothing found, and a list that could not be read, are different sentences.
        app.start()
        app.say(want, app.case("ready_places"), app.case("done_places_empty"))
        expect(loc(".assistant-message.reply").last).to_have_text(texts["done_places_empty"])
        expect(rows).to_have_count(0)
        app.start()
        app.say(want, app.case("ready_places"), app.case("places_unavailable"))
        expect(loc(".discover-turn-notice")).to_have_text(texts["places_unavailable"])
        expect(card).to_have_count(0)
        # Without places_auto it asks; a forged row refuses the card.
        app.start()
        app.say(want, app.case("confirm_places"))
        assert app.count("run") == 0
        reply = app.case("done_places_explained")
        reply["body"]["result"]["list"]["items"][0]["rating"] = 5
        app.replies.append(reply)
        app.btn("찾아보기").click()
        app.settle()
        expect(rows).to_have_count(0)
        assert app.count("run") == 1
        quiet()

    def waiting():
        # Typing stays open, sending is locked, one small cancel after two seconds.
        for step in ("message", "run"):
            for how in ("button", "typed", "new", "tab"):
                app.start()
                app.replies.extend(["hold"] if step == "message" else [app.case("ready"), "hold"])
                query.fill("성동구 전시")
                query.press("Enter")
                app.settle()
                expect(wait).to_be_hidden()
                assert query.evaluate("n=>document.activeElement===n&&!n.disabled"), "keyboard keeps its place"
                query.fill("다음에 물어볼 말")
                expect(send).to_be_disabled()
                query.press("Enter")
                expect(query).to_have_value("다음에 물어볼 말")
                if how == "button":
                    page.wait_for_timeout(1000)
                    expect(wait).to_be_hidden()
                    expect(wait).to_be_visible(timeout=2500)
                    expect(chat.locator("button:visible")).to_have_count(1)
                    tappable(wait)
                    shot(f"waiting-{step}")
                    wait.click()
                    expect(query).to_have_value("다음에 물어볼 말")
                elif how == "typed":
                    query.fill("취소")
                    send.click()
                elif how == "new":
                    loc("#discover-new-chat").click()
                else:
                    loc("#tabs [data-act=home]").click()
                app.settle()
                app.answer(app.case("done_official") if step == "run" else app.case("answered", text="늦은 답이에요."))
                if how == "tab":
                    loc("#tabs [data-act=assistant]").click()
                    app.settle()
                assert [app.count(op) for op in ("cancel", "message", "run")] == [1, 1, step == "run"], (step, how, app.port)
                expect(chat).not_to_contain_text("늦은 답이에요")
                expect(loc(".web-official")).to_have_count(0)
                expect(wait).to_have_count(0)
                if how in ("button", "typed"):
                    heart("rest")
                    app.say("안녕", app.case("answered", text="다시 이야기해요."))
                    expect(chat).to_contain_text("다시 이야기해요")
                quiet()

    def confirm():
        # A tap or a typed yes, each used once.
        for how in ("button", "typed", "decline"):
            app.start()
            app.say("전시 찾아볼까", app.case("confirm_no_auto_consent"))
            expect(app.card().locator(".web-query")).to_have_text(ACTION["label"])
            assert app.count("run") == 0
            tappable(app.btn("찾아보기"))
            if how == "button":
                shot("confirm")
            old = app.btn("찾아보기").element_handle()
            if how == "decline":
                app.btn("안 할래요").click()
                app.settle()
                assert app.count("cancel") == 1 and app.count("run") == 0
                heart("rest")
            else:
                app.replies.append(app.case("done_official"))
                app.btn("찾아보기").click() if how == "button" else app.send("응")
                expect(loc(".web-official")).to_have_count(2)
                old.evaluate("n=>n.click()")
                app.settle()
                assert app.count("run") == 1 and app.count("message") == 1
            quiet()

        # Refused replies show nothing, run nothing and are not resent.
        def bad(name, **extra):
            return app.case(name, **extra)
        forged = bad("ready")
        forged["body"]["action"]["confirmed"] = True
        for reply in (bad("answered", text="저장했어요.", execution="saved"), dict(bad("answered", turn="b"*32), keep=True),
                      bad("answered", confirmed=True), forged, bad("login"), bad("account_unavailable"), bad("ai_minute")):
            app.start()
            app.say("성동구 전시", reply)
            name = reply["body"].get("error", {}).get("code", "")
            expect(loc(".discover-turn-notice")).to_have_text(texts[name] if name else "답변을 확인하지 못해 보여드리지 않았어요.")
            expect(chat).not_to_contain_text("저장했어요.")
            expect(loc("#discover-retry-turn")).to_have_count(int(name != "login"))
            expect(loc("#discover-search-form")).to_be_visible()
            heart("rest")
            assert app.count("message") == 1 and app.count("run") == 0
            quiet()
        app.replies.append(app.case("answered", text="이제 답해요."))
        loc("#discover-retry-turn").click()
        expect(chat).to_contain_text("이제 답해요")
        assert app.count("message") == 2

    def consent():
        # Stopping: this device stops at once, and only the server's 200 is shown as done.
        app.start()
        app.say("성동구 전시", app.case("ready"), app.case("done_official"))
        loc("#workers-chat-toggle").click()
        loc("#turn-purpose-chat").uncheck()
        shot("settings")
        app.down.add("consent")
        app.btn("변경 저장", panel).click()
        expect(panel).to_contain_text("변경을 확인하지 못했어요")
        expect(panel).not_to_contain_text("껐어요")
        expect(loc(".web-official")).to_have_count(0)
        app.say("안녕")
        assert app.count("message") == 1 and app.consent()["purposes"]["chat"]["granted"]
        app.down.clear()
        app.enter()
        expect(panel).to_contain_text("이 기기에서 AI를 멈춰 뒀어요")
        app.say("안녕")
        assert app.count("message") == 1
        loc("#turn-purpose-chat").uncheck()
        app.btn("변경 저장", panel).click()
        expect(loc("#workers-chat-status")).to_contain_text("AI를 껐어요")
        assert not app.consent()["purposes"]["chat"]["granted"]
        app.enter()
        expect(panel).to_be_hidden()
        quiet()

        # Another account on the same phone: its own choice, no late answer, no old words.
        app.start()
        app.replies.append("hold")
        app.send("성동구 전시")
        app.settle()
        app.state["space"] = {**app.state["space"], "id": "other"}
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        app.settle()
        app.answer(app.case("answered", text="이전 계정의 답이에요."))
        app.enter()
        expect(panel).to_be_visible()
        expect(page.locator("body")).not_to_contain_text("이전 계정의 답이에요")
        app.btn("나중에", panel).click()
        expect(panel).to_be_hidden()
        app.enter()
        expect(panel).to_be_hidden()
        assert app.saved["fixture"]["chat"]["granted"] and not app.saved["other"]["chat"]["granted"]
        quiet()

        # Switched off at the server mid-way: the older chat returns, the words are not sent twice.
        app.start()
        disabled = app.case("login", text="지금은 사용할 수 없어요.", error={"code": "disabled"})
        disabled["http"] = 404
        app.say("안녕", disabled)
        expect(panel).to_be_hidden()
        expect(loc("#workers-chat-consent")).to_be_visible()
        assert app.count("message") == 1 and not app.calls

    def off():
        app.start()
        app.page.emulate_media(reduced_motion="reduce")
        app.say("성동구 전시", app.case("ready"), "hold")
        assert page.evaluate("""()=>!document.querySelector('#discover-companion').getAnimations({subtree:true})
          .some(a=>a.playState==='running')"""), "reduced motion"
        app.answer(app.case("done_official"))
        expect(loc(".web-official")).to_have_count(2)
        quiet()
        # A server that does not offer it keeps the older chat, even in a build that could use it.
        app.offered = False
        app.port.clear()
        app.enter()
        expect(loc("#workers-chat-consent")).to_be_visible()
        loc("#workers-chat-allow").click()
        app.send("안녕")
        app.settle()
        assert len(app.calls) == 1 and not app.port

    try:
        dict(entry=entry, search=search, places=places, waiting=waiting, confirm=confirm, consent=consent, off=off)[part]()
    except Exception:
        page.screenshot(path=OUT/f"turn-{engine}-{width}-FAILED.png")
        print("errors", app.errors, "port", [(c["op"], c.get("message")) for c in app.port[-8:]], flush=True)
        raise
    finally:
        app.ctx.close()
    if part == "off":
        shipped = App(browser, width)  # the build as it ships
        try:
            shipped.open()
            expect(shipped.loc("#turn-consent")).to_have_count(0)
            shipped.send("안녕")
            shipped.settle()
            assert len(shipped.calls) == 1 and not shipped.outside and not shipped.errors
        finally:
            shipped.ctx.close()
    print("PASS", engine, width, part, flush=True)


def main():
    widths = [int(a) for a in sys.argv[1:] if a.isdigit()] or [320, 390]
    parts = [a for a in sys.argv[1:] if not a.isdigit()] or ["entry", "search", "places", "waiting", "confirm", "consent", "off"]
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as play:
        for engine in ("chromium", "webkit"):
            browser = getattr(play, engine).launch()
            for width in widths:
                for part in parts:
                    check(browser, engine, width, part)
            browser.close()


if __name__ == "__main__":
    main()
