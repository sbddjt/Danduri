"""Model-chosen event offers (chat v4, event consent v3) in the real bundled web app. Every request is
intercepted and every sentence is invented; no provider is contacted. The mock accepts only the request
shapes of the v4 integration contract. Screenshots go to .handoff/ux (never committed)."""
import json

from playwright.sync_api import expect, sync_playwright

from check_grounded_events import App, OUT, tavily_search

CHAT = {"ticket", "historyVersion", "conversation", "turn", "proposalVersion", "semanticEventsVersion", "consent",
        "consentVersion", "nativeToolsConsent", "nativeToolsVersion", "webSearchConsent", "webSearchVersion",
        "groundedConsent", "groundedConsentVersion", "message"}
CONFIRM = {"mode", "confirmed", "conversation", "turn", "semanticEventsVersion", "query", "ticket", "receipt",
           "consent", "consentVersion", "chatConsent", "chatConsentVersion", "nativeToolsConsent",
           "nativeToolsVersion", "groundedConsent", "groundedConsentVersion"}
PROOF = "1798772400."
IDEA = "비 오는 날 실내에서 가볍게 놀 거리 있을까"
ASK = "성동구에서 볼 만한 전시가 궁금해"


class Semantic(App):
    def route(self, r):
        req = r.request
        if req.url.endswith("/v1/events?seoul_only=true") and self.mode == "hold_event":
            self.feeds.append("seoul_only=true")
            self.held.append((r, self.feed()))
            return None
        if req.url.endswith("/v1/workers-chat"):
            body = json.loads(req.post_data)
            if body.get("capability"):
                return r.fulfill(json=dict(ticket=f"{self.now()}.{'a'*64}", proposalVersion=3, webSearch=True,
                                           webSearchVersion=1, nativeToolsVersion=1, groundedEventsVersion=1,
                                           groundedToolVersion=1, semanticEventsVersion=1))
            self.calls.append(body)
            if self.fault and self.fault[0] == "chat":
                return r.fulfill(status=self.fault[1], headers={"X-Danduri-AI-Status": self.fault[2]}, json={})
            reply = self.model(body)
            if self.mode == "hold":
                self.held.append((r, reply))
                return None
            return r.fulfill(json=reply)
        return super().route(r)

    def model(self, body):
        proof = f"{self.now()}.{'c'*64}"
        if body["proposalVersion"] != 4:
            return dict(reply="좋아요.", historyProof=proof, proposal="none")
        assert set(body)-{"history"} == CHAT and body["groundedConsentVersion"] == 3, sorted(body)
        assert body["semanticEventsVersion"] == 1 and body["webSearchConsent"] is body["groundedConsent"] is True
        text = body["message"]
        base = dict(proposal="none", toolOnly=False, historyProof=proof)
        if "약속" in text:
            return dict(base, reply="검색해 보겠습니다.")
        said = " ".join([pair["user"] for pair in body.get("history", {}).get("turns", [])]+[text])
        if "전시" not in said or not ("전시" in text or "성동구" in text):
            return dict(base, reply="어떤 분위기를 좋아해요?")
        if "성동구" not in said:
            return dict(base, reply="서울 어느 구에서 찾아볼까요?", toolOnly=True, clarification="district")
        return dict(base, reply="앱 제안 · 웹 출처 검색 · 실행 전", proposal="offer_web_search", toolOnly=True,
                    offer=dict(query="서울 성동구 전시", ticket="d"*64, receipt=PROOF+"e"*64,
                               expiresAt=self.now()+self.ttl))

    def grounded_route(self, r):
        data = json.loads(r.request.post_data)
        self.turns.append(data)
        if data["mode"] == "cancel":
            assert set(data) == {"mode", "turn"}
            return r.fulfill(json={"status": "cancelled"})
        assert data["mode"] == "recommend" and set(data) == CONFIRM, sorted(data)
        assert data["groundedConsentVersion"] == 3 and data["semanticEventsVersion"] == 1
        chat = next(call for call in reversed(self.calls) if call.get("turn") == data["turn"])
        assert data["conversation"] == chat["conversation"] and data["query"] == "서울 성동구 전시"
        if self.fault and self.fault[0] == "recommend":
            return r.fulfill(status=self.fault[1], headers={"X-Danduri-AI-Status": self.fault[2]}, json={})
        reply = self.result(tavily_search.PublicIntent("성동구", "exhibition"))
        if self.mode == "hold":
            self.held.append((r, reply))
            return None
        return r.fulfill(json=reply)

    def start(self, consent=True):
        self.open()
        expect(self.loc("#semantic-consent")).to_be_visible()
        assert not self.calls and not self.turns
        self.loc("#semantic-allow" if consent else "#semantic-later").click()
        expect(self.loc("#semantic-consent")).to_be_hidden()

    def say(self, text):
        count = len(self.calls)
        self.send(text)
        expect(self.loc("#discover-query")).to_have_value("")
        for _ in range(100):
            if len(self.calls) > count:
                break
            self.page.wait_for_timeout(20)
        assert len(self.calls) == count+1, (text, len(self.calls))
        self.settle()

    def offer(self):
        self.say(ASK)
        expect(self.card().locator(".web-query")).to_have_text("서울 성동구 전시")


def check(browser, engine, width):
    app = Semantic(browser, width)
    page, loc = app.page, app.loc

    def shot(stage):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), stage
        page.screenshot(path=OUT/f"semantic-{engine}-{width}-{stage}.png", animations="disabled")

    def quiet():
        assert not app.feeds and not app.web and not app.writes, (app.feeds, app.web, app.writes)
        assert not app.errors and not app.outside, (app.errors, app.outside)

    try:
        # Small talk, an indoor idea, then an undated event request: one chat request each, no lookup.
        app.open()
        expect(loc("#semantic-consent")).to_be_visible()
        expect(loc("#semantic-consent")).to_contain_text("AI가 한 번 더 비교")
        for term in ("다른 검색 서비스 전송", "index", "kind", "free", "window", "span"):
            expect(loc("#semantic-consent")).to_contain_text(term)
        loc("#semantic-allow").scroll_into_view_if_needed()
        shot("consent")
        loc("#semantic-allow").click()
        for text in ("안녕", IDEA):
            app.say(text)
        assert app.calls[1]["history"]["turns"] == [{"user": "안녕", "reply": "어떤 분위기를 좋아해요?"}]
        app.offer()
        assert [call["proposalVersion"] for call in app.calls] == [4, 4, 4]
        assert len({call["turn"] for call in app.calls}) == 3 and len({c["conversation"] for c in app.calls}) == 1
        assert not app.turns, "no offer or preview request before approval"
        expect(app.card()).to_contain_text("AI가 한 번 더 비교해요")
        app.settle()
        assert app.btn("응, 찾아줘").evaluate("""n=>{const r=n.getBoundingClientRect();
          return [r.top+3,r.bottom-3].every(y=>n.contains(document.elementFromPoint(r.x+r.width/2,y)));}"""), "yes button on screen"
        shot("offered")
        quiet()
        app.mode = "hold"
        app.send("좋아")
        expect(app.card()).to_contain_text("서울시 자료 대조")
        app.settle()
        app.fulfill_held()
        app.mode = ""
        expect(app.card().locator(".web-official")).to_have_count(3)
        assert app.modes() == ["recommend"] and len(app.calls) == 3, "the approval is not sent to chat"
        shot("results")
        quiet()
        app.btn("일정에 담기", app.card().locator(".web-official").first).click()
        expect(loc("#couple-form input[name=title]")).to_have_value("합성 빛 전시")
        assert app.feeds == ["seoul_only=true"] and not app.writes

        for word in ("응", "찾아줘", "button"):
            page.goto("about:blank")
            page.evaluate("1")
            app.start()
            app.offer()
            if word == "button":
                app.btn("응, 찾아줘").click()
            else:
                app.send(word)
            expect(app.card().locator(".web-official")).to_have_count(3)
            assert app.modes() == ["recommend"] and len(app.calls) == 1, word
            quiet()

        # Bare agreement cannot confirm an offer that is not visible.
        app.start()
        app.offer()
        app.card().evaluate("node=>node.style.display='none'")
        app.send("응")
        expect(loc("#discover-query")).to_have_value("응")
        expect(loc("#workers-chat-status")).to_contain_text("검색어 카드에서 확인")
        assert not app.turns and len(app.calls)==1
        app.card().evaluate("node=>node.style.display=''")
        app.btn("응, 찾아줘").click()
        expect(app.card().locator(".web-official")).to_have_count(3)
        assert app.modes()==["recommend"] and len(app.calls)==1
        quiet()

        # A missing district is asked by the server; the answer is a new signed turn.
        app.start()
        app.say("전시 보고 싶은 날이야")
        expect(loc(".assistant-message.reply").last).to_have_text("서울 어느 구에서 찾아볼까요?")
        expect(loc(".discover-grounded")).to_have_count(0)
        app.say("성동구")
        expect(app.card().locator(".web-query")).to_have_text("서울 성동구 전시")
        assert app.calls[1]["history"]["turns"][0]["reply"] == "서울 어느 구에서 찾아볼까요?"
        quiet()

        # A promise without a tool call shows nothing as done.
        app.start()
        app.send("약속만 해 줘")
        expect(loc(".discover-turn-notice")).to_contain_text("AI 답변을 확인하지 못했어요")
        app.settle()
        expect(loc(".discover-grounded")).to_have_count(0)
        expect(loc("#discover-conversation")).not_to_contain_text("검색해 보겠습니다")
        expect(loc(".discover-turn-notice")).to_contain_text("검색은 실행하지 않았어요")
        assert app.modes() == ["cancel"] and len(app.calls) == 1
        quiet()

        # Date conditions stay local: never silently send an unfiltered query.
        app.start()
        app.send("내일 성동구 전시 뭐 있어?")
        expect(loc(".web-date-note")).to_contain_text("외부 AI로 보내지 않았어요")
        assert not app.calls and not app.turns and app.feeds == ["seoul_only=true"] and not app.writes
        app.start()
        app.send("이번 주말에 성동구에서 볼 만한 전시가 궁금해")
        app.settle()
        assert not app.calls and not app.turns
        expect(loc("#discover-conversation")).to_contain_text("검색은 아직 하지 않았어요")

        # No verified match: never label independent Seoul candidates as AI-ranked.
        app.start()
        original_sources=app.sources
        app.sources=["https://leads.synthetic-blog.com/post/7"]
        app.offer()
        app.btn("응, 찾아줘").click()
        expect(app.card().locator(".web-official")).to_have_count(3)
        expect(loc(".discover-reply-note").last).to_have_text("웹·서울시 자료 확인 · AI 비교 없음")
        expect(app.card()).not_to_contain_text("AI 추천 ·")
        app.sources=original_sources
        quiet()

        # Retained results expire, and direct or detached stale actions never open a draft.
        app.start()
        app.offer()
        app.btn("응, 찾아줘").click()
        expect(app.card().locator(".web-official")).to_have_count(3)
        old=app.btn("일정에 담기", app.card().locator(".web-official").first).element_handle()
        page.evaluate("window.__realNow=Date.now;Date.now=()=>window.__realNow()+600001")
        old.click()
        expect(app.card().locator(".grounded-note")).to_contain_text("다시 물어봐 주세요")
        expect(loc("#sheet")).to_be_hidden()
        assert not app.feeds and not app.writes
        page.evaluate("Date.now=window.__realNow")
        loc("#discover-new-chat").click()
        old.evaluate("button=>button.click()")
        expect(loc("#sheet")).to_be_hidden()
        assert not app.feeds and not app.writes

        # Revocation during the public-coordinate check discards the delayed row.
        app.start()
        app.offer()
        app.btn("응, 찾아줘").click()
        expect(app.card().locator(".web-official")).to_have_count(3)
        app.mode="hold_event"
        app.btn("상세·지도 보기", app.card().locator(".web-official").first).click()
        expect(app.card().locator(".grounded-note")).to_contain_text("위치를 확인")
        loc("#workers-chat-toggle").click()
        loc("#semantic-accept").uncheck()
        app.fulfill_held()
        expect(loc("#sheet")).to_be_hidden()
        assert app.feeds==["seoul_only=true"] and not app.writes
        app.mode=""

        # A changed condition replaces the offer; only one stays on screen.
        app.start()
        app.offer()
        first = app.calls[0]["turn"]
        app.say("성동구 전시 말고 다른 얘기 하자")
        assert app.turns[0] == {"mode": "cancel", "turn": first}
        expect(page.locator(".discover-grounded button", has_text="응, 찾아줘")).to_have_count(1)
        quiet()

        # Leaving in any way cancels once and ignores the late answer.
        for stage in ("chat", "offered", "running"):
            for leave in ("new", "revoke", "tab") if stage == "chat" else ("button", "typed", "new", "revoke", "tab"):
                app.start()
                if stage == "chat":
                    app.mode = "hold"
                    app.send(ASK)
                    app.settle()
                    # Nothing else can be sent over a turn in flight; the words stay.
                    loc("#discover-query").fill("응 찾아줘")
                    loc("#discover-query").press("Enter")
                    expect(loc("#discover-query")).to_have_value("응 찾아줘")
                else:
                    app.offer()
                    if stage == "running":
                        app.mode = "hold"
                        app.send("응")
                        expect(app.card()).to_contain_text("서울시 자료 대조")
                turn = app.calls[0]["turn"]
                if leave == "button":
                    app.btn("취소").click()
                elif leave == "typed":
                    app.send("취소")
                elif leave == "new":
                    loc("#discover-new-chat").click()
                elif leave == "revoke":
                    loc("#workers-chat-toggle").click()
                    loc("#workers-chat-revoke").click()
                else:
                    loc("#tabs [data-act=home]").click()
                app.settle()
                if app.held:
                    app.fulfill_held()
                if leave == "tab":
                    loc("#tabs [data-act=assistant]").click()
                cancels = [t for t in app.turns if t["mode"] == "cancel"]
                assert cancels == [{"mode": "cancel", "turn": turn}], (stage, leave, app.turns)
                assert app.modes().count("recommend") == (stage == "running") and len(app.calls) == 1, (stage, leave)
                expect(loc(".web-official")).to_have_count(0)
                expect(loc(".discover-grounded button")).to_have_count(0)
                quiet()

        # Turning only this feature off cancels the offer and returns to the older chat contract.
        app.start()
        app.offer()
        loc("#workers-chat-toggle").click()
        loc("#semantic-accept").uncheck()
        app.settle()
        assert app.modes() == ["cancel"]
        expect(loc(".discover-grounded")).to_contain_text("결과 카드는 닫혔어요")
        loc("#workers-chat-toggle").click()
        app.say("안녕")
        assert app.calls[-1]["proposalVersion"] == 3
        quiet()

        # Expired: the yes goes to the model as an ordinary new turn, no search.
        app.start()
        app.ttl = 2
        app.offer()
        expect(app.card()).to_contain_text("확인 시간이 지났", timeout=6000)
        app.say("응")
        assert "recommend" not in app.modes()

        # Errors: once, no fallback lookup, no older protocol.
        for status, ai in ((429, "minute"), (503, "answer_invalid"), (503, "")):
            app.start()
            app.fault = ("chat", status, ai)
            app.send(ASK)
            app.settle()
            if status == 429:
                expect(loc("#workers-chat-status")).to_contain_text("초 뒤에 보낼 수 있어요")
            else:
                message = ("AI 답변은 도착했지만 확인하지 못해" if ai == "answer_invalid"
                           else "AI 답변을 확인하지 못했어요")
                expect(loc(".discover-turn-notice")).to_be_visible()
                expect(loc(".discover-turn-notice")).to_contain_text(message)
                expect(loc("#workers-chat-status")).not_to_contain_text(message)
            app.page.wait_for_timeout(300)
            assert len(app.calls) == 1 and app.calls[0]["proposalVersion"] == 4 and not app.turns, (status, ai)
            expect(loc(".discover-web-search")).to_have_count(0)
            quiet()
        for status, ai, message in ((429, "daily", "한도에 도달"), (503, "answer_invalid", "확인하지 못해"),
                                    (403, "", "확인 시간이 지났"), (409, "", "이미 처리한")):
            app.start()
            app.offer()
            app.fault = ("recommend", status, ai)
            app.send("응")
            expect(app.card()).to_contain_text(message)
            app.settle()
            assert app.modes().count("recommend") == 1 and len(app.calls) == 1, status
            expect(loc(".web-official")).to_have_count(0)
            quiet()

        # Private words never leave the device.
        app.start()
        for text in ("우리 집 근처 전시 알려 줘", "내 일정에 맞는 전시"):
            app.send(text)
            app.settle()
        assert not app.calls and not app.turns

        # Without this consent: the older chat contract, and no front-end offer.
        app.start(consent=False)
        app.say("성수 전시회?")
        app.settle()
        assert app.calls[0]["proposalVersion"] == 3 and not app.turns
        expect(loc(".discover-grounded")).to_have_count(0)
        assert not app.errors and not app.outside
    except Exception:
        page.screenshot(path=OUT/f"semantic-{engine}-{width}-FAILED.png")
        print("errors", app.errors, "chat", [c.get("message") for c in app.calls], "events", app.modes(), flush=True)
        raise
    finally:
        app.ctx.close()
    print("PASS", engine, width, "own consent, dialogue to model offer, plain yes, progress, cards, draft, "
          "clarify, promise, replace, cancel paths, revoke, expiry, errors, privacy, older contract", flush=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as play:
        for engine in ("chromium", "webkit"):
            browser = getattr(play, engine).launch()
            for width in (320, 390):
                check(browser, engine, width)
                # Imported here: the recovery checks build on this module's harness.
                from check_chat_recovery import recovery
                recovery(browser, engine, width)
            browser.close()


if __name__ == "__main__":
    main()
