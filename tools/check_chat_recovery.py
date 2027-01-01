"""Failed, waiting and cancelled chat turns in the real bundled web app. Every request is intercepted and every
sentence is invented. Runs from check_semantic_events.py; alone it accepts engine names (default chromium)."""
import json
import sys

from playwright.sync_api import expect, sync_playwright

from check_semantic_events import ASK, Semantic

# fault name, response (None: see Recovery.route), row label, status line
FAILURES = (("answer_invalid", ("chat", 503, "answer_invalid"), "답변 확인 실패", "AI 답변은 도착했지만 확인하지 못해"),
            ("unavailable", ("chat", 503, ""), "답변 확인 안 됨", "AI 답변을 확인하지 못했어요"),
            ("network", None, "답변 미수신 · 연결 실패", "연결에 실패해 AI 답변을 받지 못했어요"),
            ("timeout", None, "답변 미수신 · 시간 초과", "기다리는 시간이 지나 AI 답변을 받지 못했어요"))
NEUTRAL = "결과를 확인하지 못해 보여드리지 않았어요"
STOPPED = "답변 기다리기를 멈췄어요"


class Recovery(Semantic):
    network = False

    def route(self, r):
        req = r.request
        if self.network and req.url.endswith("/v1/workers-chat") and not json.loads(req.post_data).get("capability"):
            self.calls.append(json.loads(req.post_data))
            return r.abort()
        if self.network and req.url.endswith("/v1/grounded-events"):
            data = json.loads(req.post_data)
            if data["mode"] == "recommend":
                self.turns.append(data)
                return r.abort()
        return super().route(r)


def recovery(browser, engine, width):
    app = Recovery(browser, width)
    page, loc = app.page, app.loc
    heart = loc("#discover-companion")
    status = loc(".discover-turn-notice")
    cancel = loc("#discover-cancel-wait")

    def start():
        app.network = False
        app.start()

    def held(text=ASK):
        app.mode = "hold"
        app.send(text)
        for _ in range(100):
            if app.held:
                return
            page.wait_for_timeout(20)
        raise AssertionError("request not held")

    def one_heart(state):
        expect(heart).to_have_count(1)
        expect(heart).to_be_visible()
        expect(heart).to_have_attribute("data-state", state)

    def fail(name, response):
        app.fault, app.network = response, name == "network"
        if name == "timeout":
            held()
            page.clock.fast_forward(21000)
        else:
            app.send(ASK)
        expect(loc(".discover-failed-turn")).to_have_count(1)
        app.settle()

    def reasons():
        for name, response, label, text in FAILURES:
            start()
            fail(name, response)
            expect(loc(".discover-failed-turn small")).to_have_text(label)
            expect(status).to_contain_text(text)
            expect(loc("#workers-chat-status")).not_to_contain_text(text)
            expect(status).to_contain_text("검색은 실행하지 않았어요")
            assert len(app.calls) == 1 and set(app.modes()) <= {"cancel"}, (name, app.turns)

    def neutral_search_failure():
        for response, network in ((("recommend", 503, "answer_invalid"), False), (("recommend", 503, ""), False),
                                  (None, True)):
            start()
            app.offer()
            app.fault, app.network = response, network
            app.btn("응, 찾아줘").click()
            expect(app.card()).to_contain_text(NEUTRAL)
            expect(app.card()).not_to_contain_text("검색과 확인")
            one_heart("rest")
            assert app.modes().count("recommend") == 1

    def first_failure_heart():
        for name, response, _, _ in FAILURES:
            start()
            fail(name, response)
            one_heart("rest")
            box, last = heart.bounding_box(), loc(".discover-failed-turn").bounding_box()
            assert box["y"] >= last["y"] and box["y"]+box["height"] <= page.viewport_size["height"], (box, last)
        start()
        app.say("안녕")
        one_heart("answer")
        fail("answer_invalid", FAILURES[0][1])
        one_heart("rest")

    def grounded_states():
        start()
        app.offer()
        one_heart("answer")
        app.mode = "hold"
        app.btn("응, 찾아줘").click()
        expect(app.card()).to_contain_text("진행하고 있어요")
        one_heart("thinking")
        app.fulfill_held()
        expect(app.card().locator(".web-official").first).to_be_visible()
        one_heart("answer")
        start()
        app.offer()
        app.send("아니")
        app.settle()
        one_heart("rest")

    def motion():
        page.emulate_media(reduced_motion="reduce")
        start()
        held()
        one_heart("thinking")
        page.wait_for_timeout(200)
        running = page.evaluate("""()=>document.getAnimations().filter(a=>a.playState==='running'&&
            a.effect?.target?.closest?.('#discover-companion')).length""")
        assert running == 0, running
        page.emulate_media(reduced_motion="no-preference")
        # Offscreen: the existing observer pauses every animation of the one heart.
        loc("#discover-conversation").evaluate("n=>n.style.marginTop='3000px'")
        loc(".discover-scroll").evaluate("n=>n.scrollTop=0")
        expect(heart).to_have_attribute("data-visible", "false")
        loc("#discover-conversation").evaluate("n=>n.style.marginTop=''")
        app.fulfill_held()

    def explicit_cancel():
        for way in ("tap", "keyboard", "typed"):
            start()
            app.say("안녕")
            held()
            one_heart("thinking")
            expect(cancel).to_be_visible()
            assert cancel.bounding_box()["height"] >= 44
            # Anything else typed while waiting is not sent.
            loc("#discover-query").fill("하나 더")
            loc("#discover-query").press("Enter")
            assert len(app.calls) == 2
            if way == "tap":
                cancel.evaluate("b=>{const e=()=>new MouseEvent('click',{detail:1,bubbles:true});"
                                "b.dispatchEvent(e());b.dispatchEvent(e())}")
                expect(loc("#discover-search-form button")).to_be_focused()
            elif way == "keyboard":
                cancel.focus()
                page.keyboard.press("Enter")
                expect(loc("#discover-query")).to_be_focused()
            else:
                loc("#discover-query").fill("취소")
                loc("#discover-query").press("Enter")
                expect(loc("#discover-query")).to_have_value("")
                expect(loc("#discover-query")).to_be_focused()
            expect(cancel).to_have_count(0)
            expect(status).to_contain_text(STOPPED)
            expect(loc("#workers-chat-status")).not_to_contain_text(STOPPED)
            expect(status).not_to_contain_text("환급")
            expect(status).not_to_contain_text("요청을 취소")
            expect(loc(".discover-failed-turn small")).to_have_text("대기 중단함")
            expect(loc("#discover-retry-turn")).to_have_count(0)
            one_heart("rest")
            app.fulfill_held()
            app.settle()
            expect(loc(".assistant-message.reply")).to_have_count(1)
            expect(loc(".discover-grounded")).to_have_count(0)
            assert len(app.calls) == 2 and app.modes() == ["cancel"], (way, len(app.calls), app.turns)
            # The next message is a new explicit send without the abandoned one.
            app.mode = ""
            app.say("좋아")
            assert len(app.calls) == 3
            assert [pair["user"] for pair in app.calls[2]["history"]["turns"]] == ["안녕"]
            expect(loc(".assistant-message.reply")).to_have_count(2)

    def cancel_older_contract_and_retry():
        # Without the event consent (v3), and while a manual resend is waiting.
        app.network = False
        app.start(consent=False)
        held("오늘 기분이 어때")
        cancel.click()
        app.fulfill_held()
        expect(loc(".assistant-message.reply")).to_have_count(0)
        assert len(app.calls) == 1 and app.calls[0]["proposalVersion"] == 3 and not app.turns
        start()
        fail("answer_invalid", FAILURES[0][1])
        app.fault, app.mode = None, "hold"
        loc("#discover-retry-turn").click()
        expect(cancel).to_be_visible()
        one_heart("thinking")
        cancel.click()
        app.fulfill_held()
        expect(loc(".discover-failed-turn small")).to_have_text("대기 중단함")
        expect(loc("#discover-retry-turn")).to_have_count(0)
        expect(loc(".assistant-message.reply")).to_have_count(0)
        one_heart("rest")
        assert len(app.calls) == 2, len(app.calls)

    failed = []
    for scenario in (reasons, neutral_search_failure, first_failure_heart, grounded_states, motion, explicit_cancel,
                     cancel_older_contract_and_retry):
        try:
            scenario()
            assert not app.errors and not app.outside and not app.writes, (app.errors, app.outside, app.writes)
            print("PASS", engine, width, scenario.__name__, flush=True)
        except Exception as error:
            failed.append(scenario.__name__)
            print("FAIL", engine, width, scenario.__name__, str(error).strip().splitlines()[0][:200], flush=True)
        app.mode, app.fault = "", None
        app.held.clear()
        page.emulate_media(reduced_motion="no-preference")
    app.ctx.close()
    assert not failed, f"{engine} {width}: {', '.join(failed)}"


def main():
    failed = []
    with sync_playwright() as play:
        for engine in sys.argv[1:] or ["chromium"]:
            browser = getattr(play, engine).launch()
            for width in (320, 390):
                try:
                    recovery(browser, engine, width)
                except AssertionError as error:
                    failed.append(str(error))
            browser.close()
    assert not failed, failed


if __name__ == "__main__":
    main()
