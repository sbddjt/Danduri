"""Grounded event flow in the real bundled web app (consent v2). Every request is intercepted; no provider
is contacted. Requests are validated by the backend's own parser and results are built by the backend's own
matching, ranking and wording. Screenshots go to .handoff/ux (never committed)."""
import json
import mimetypes
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from time import monotonic
from types import SimpleNamespace
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend import events as seoul, grounded_events, grounded_route, tavily_search, workers_chat  # noqa: E402

WEB = ROOT/"shared"/"together"
OUT = ROOT/".handoff"/"ux"
ORIGIN = "https://synthetic-danduri.onrender.com"


class App:
    def __init__(self, browser, width, grounded=True):
        # A fixed Seoul noon with a running clock keeps fixture dates and
        # signed mock timestamps aligned even if a test crosses real midnight.
        self.anchor = datetime(2027, 2, 3, 12, tzinfo=timezone(timedelta(hours=9)))
        self.clock_started = monotonic()
        self.today = self.anchor.date()
        self.grounded = grounded
        self.calls, self.turns, self.feeds, self.web, self.writes, self.errors, self.outside = [], [], [], [], [], [], []
        self.held, self.mode, self.fault, self.ttl = [], "", None, 180
        self.state = {"signed": True, "nickname": "테스트", "space": {"id": "fixture", "seat": 1,
                      "people": [{"seat": 1, "nickname": "가"}, {"seat": 2, "nickname": "나"}], "items": []}}
        self.rows = [self.row(1001, "합성 빛 전시", 0, 10, True), self.row(1002, "합성 사진 전시", 3, 20, False),
                     self.row(1003, "합성 조각 전시", 0, 0, False)]
        self.sources = [self.rows[0]["detail_url"], self.rows[1]["detail_url"], "https://leads.synthetic-blog.com/post/1"]
        self.ctx = browser.new_context(viewport={"width": width, "height": 568 if width == 320 else 844},
                                       is_mobile=True, has_touch=True, service_workers="block", timezone_id="Asia/Seoul")
        self.page = self.ctx.new_page()
        self.page.clock.install(time=self.anchor + timedelta(seconds=monotonic()-self.clock_started))
        self.page.set_default_timeout(8000)
        self.page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        self.ctx.route("**/*", self.route)

    def now(self):
        return int(self.anchor.timestamp()+monotonic()-self.clock_started)

    def row(self, number, title, start, length, free):
        url = f"https://culture.seoul.go.kr/culture/culture/cultureEvent/view.do?cultcode={number}&menuNo=200008"
        begin = self.today+timedelta(start)
        return dict(id=format(number, "020x"), title=title, venue=title+"장", district="성동구", kind="전시",
                    start=begin.isoformat(), end=(begin+timedelta(length)).isoformat(), lat=37.5449, lng=127.0545,
                    detail_url=url, url=url, price="무료" if free else "요금 확인 필요", free=free)

    def feed(self):
        return dict(status="ok", as_of=self.today.isoformat(), source=seoul.SOURCE, events=self.rows)

    def result(self, intent):
        sources = [SimpleNamespace(url=url) for url in self.sources]
        cards, independent, leads = grounded_events.match(self.rows, sources, intent, self.today)
        ranked = []
        if cards:
            facts = grounded_events.facts_for(cards, self.today)
            raw = json.dumps({"ranking": [{"rank": n, "index": f["index"], "reason": "free" if f["free"] else f["span"]}
                                          for n, f in enumerate(facts, 1)]})
            ranked = grounded_events.ranked_cards(raw, facts, cards)
        return grounded_events.answer(ranked, independent, leads, self.today)

    def grounded_route(self, r):
        data, intent = grounded_route.parse(r.request.post_data_buffer)  # the backend's own contract check
        self.turns.append(data)
        if data["mode"] == "cancel":
            return r.fulfill(json={"status": "cancelled"})
        if self.fault and self.fault[0] == data["mode"]:
            _, status, ai = self.fault
            return r.fulfill(status=status, headers={"X-Danduri-AI-Status": ai} if ai else {}, json={})
        if data["mode"] == "offer":
            reply = dict(query=intent.query(), ticket="a"*64, expiresAt=self.now()+self.ttl,
                         proposal="offer_web_search", reply=workers_chat.native_receipt("offer_web_search"),
                         receipt=f"{self.now()}."+"b"*64)
        else:
            reply = self.result(intent)
            if self.fault == "malformed":
                reply["verified"][0]["district"] = "마포구"
        if self.mode == "hold":
            self.held.append((r, reply))
            return None
        return r.fulfill(json=reply)

    def route(self, r):
        req = r.request
        if not req.url.startswith(ORIGIN+"/"):
            self.outside.append(urlsplit(req.url).hostname)
            return r.abort()
        url = urlsplit(req.url)
        if url.path.startswith("/together/"):
            file = (WEB/(url.path[10:] or "index.html")).resolve()
            if WEB in file.parents and file.is_file():
                mime = {".js": "application/javascript", ".woff2": "font/woff2"}.get(
                    file.suffix, mimetypes.guess_type(file.name)[0])
                return r.fulfill(path=file, content_type=mime or "application/octet-stream")
        if url.path == "/v1/grounded-events":
            return self.grounded_route(r)
        body = json.loads(req.post_data or "{}")
        proof = str(self.now())+"."+"a"*64
        if url.path == "/v1/couple":
            if req.method == "POST" and body.get("action") not in ("personal", "searchCatalog", "venueSearch",
                                                                  "courseOptions"):
                self.writes.append(body.get("action"))
            return r.fulfill(json=self.state)
        if url.path == "/v1/workers-chat":
            if body.get("capability"):
                flags = dict(groundedEventsVersion=1, groundedToolVersion=1) if self.grounded else {}
                return r.fulfill(json=dict(ticket=proof, proposalVersion=3, webSearch=True, webSearchVersion=1,
                                           nativeToolsVersion=1, **flags))
            self.calls.append(body)
            return r.fulfill(json=dict(reply="좋아요.", historyProof=proof, proposal="none"))
        if url.path == "/v1/events":
            self.feeds.append(url.query)
            return r.fulfill(json=self.feed())
        if url.path == "/v1/tavily-search":
            self.web.append(body)
        return r.fulfill(status=404, json={})

    # Helpers
    def loc(self, selector):
        return self.page.locator(selector)

    def btn(self, name, root=None):
        return (root or self.card()).get_by_role("button", name=name, exact=True)

    def card(self):
        return self.loc(".discover-grounded").last

    def open(self):
        self.page.goto("about:blank")
        self.page.goto(ORIGIN+"/together/#assistant")
        expect(self.loc("#welcome")).to_be_hidden()
        if not self.loc("#discover-query").is_visible():
            self.loc("#tabs [data-act=assistant]").click()
        self.loc("#workers-chat-allow").click()
        expect(self.loc("#workers-chat-consent")).to_be_hidden()
        for log in (self.calls, self.turns, self.feeds, self.web, self.writes):
            log.clear()
        self.held.clear()
        self.mode, self.fault, self.ttl = "", None, 180

    def send(self, text):
        self.loc("#discover-query").fill(text)
        self.loc("#discover-search-form button").click()

    def modes(self):
        return [turn["mode"] for turn in self.turns]

    def offered(self, question="성수 전시회?"):
        self.send(question)
        if self.btn("동의하고 검색어 확인").count():
            self.btn("동의하고 검색어 확인").click()
        expect(self.card().locator(".web-query")).to_have_text("서울 성동구 전시")

    def done(self):
        self.offered()
        self.send("응 찾아줘")
        expect(self.card().locator(".web-official").first).to_be_visible()

    def settle(self):
        self.page.wait_for_timeout(200)

    def fulfill_held(self):
        route, reply = self.held.pop()
        try:
            route.fulfill(json=reply)
        except Exception:  # the aborted request is already gone
            pass
        self.settle()


def check(browser, engine, width):
    app = App(browser, width)
    page, loc = app.page, app.loc

    def shot(stage):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), stage
        page.screenshot(path=OUT/f"grounded-{engine}-{width}-{stage}.png", animations="disabled")

    def reachable(node):
        node.scroll_into_view_if_needed()
        assert node.evaluate("""n=>{const r=n.getBoundingClientRect(), x=r.x+r.width/2;
          return r.height>=44 && r.left>=0 && r.right<=innerWidth+1 &&
            [r.top+3,r.bottom-3].every(y=>n.contains(document.elementFromPoint(x,y)));}"""), node

    try:
        # One consent, the exact query, a typed confirmation, progress and verified cards.
        app.open()
        app.send("성수 전시회?")
        expect(app.card()).to_contain_text("익명 후보만 AI가 한 번 비교해요")
        expect(app.card()).to_contain_text("Tavily")
        assert not app.turns and not app.calls and not app.feeds and not app.web
        shot("consent")
        app.btn("동의하고 검색어 확인").click()
        expect(app.card().locator(".web-query")).to_have_text("서울 성동구 전시")
        assert app.modes() == ["offer"]
        for name in ("응, 찾아줘", "취소"):
            reachable(app.btn(name))
        shot("offered")
        for word in ("응", "좋아"):  # bare agreement never runs a search; the words stay in the composer
            app.send(word)
            expect(loc("#workers-chat-status")).to_contain_text("응 찾아줘")
            expect(loc("#discover-query")).to_have_value(word)
        assert app.modes() == ["offer"] and not app.calls
        app.mode = "hold"
        app.send("응 찾아줘")
        expect(app.card()).to_contain_text("서울시 자료 대조")
        expect(app.card()).to_have_count(1)
        shot("running")
        expect(loc("#workers-chat-status")).not_to_contain_text("응 찾아줘")
        app.settle()
        app.fulfill_held()
        app.mode = ""
        reply = app.result(grounded_route.parse(json.dumps(app.turns[-1]))[1])["reply"]
        expect(loc(".assistant-message.reply").last).to_have_text(reply)
        assert app.modes() == ["offer", "recommend"] and not app.calls and not app.feeds and not app.web
        offer, run = app.turns
        assert run == {**offer, "mode": "recommend", "confirmed": True, "ticket": "a"*64, "receipt": run["receipt"]}
        cards = app.card().locator(".web-official")
        expect(cards).to_have_count(3)
        expect(cards.nth(0)).to_contain_text("AI 추천 1순위")
        expect(cards.nth(0).locator(".grounded-rank")).to_have_text("AI 추천 1순위")
        expect(cards.nth(0).locator(".grounded-date")).to_be_visible()
        expect(cards.nth(0).locator(".grounded-place")).to_be_visible()
        # Display readable calendar days but retain exact, accessible official ISO dates.
        for example in app.rows:
            event = app.card().locator(f'.web-official[data-event="{example["id"]}"]')
            times = event.locator(".grounded-date time")
            days = [example["start"]] if example["start"] == example["end"] else [example["start"], example["end"]]
            expect(times).to_have_count(len(days))
            for time_index, iso_day in enumerate(days):
                year, month, day = (int(part) for part in iso_day.split("-"))
                expect(times.nth(time_index)).to_have_attribute("datetime", iso_day)
                expect(times.nth(time_index)).to_have_attribute("aria-label", f"{year}년 {month}월 {day}일")
                expect(times.nth(time_index)).to_have_text(f"{month}월 {day}일")
            expect(event.locator(".grounded-price")).to_have_text(example["price"])
            expect(event.locator(".grounded-venue")).to_have_text(example["venue"])
            expect(event.locator(".grounded-location")).to_have_text(example["district"]+" · "+example["kind"])
        expect(cards.nth(2).locator(".grounded-rank")).to_have_count(0)
        for item in (cards.nth(0), cards.nth(2)):
            assert item.evaluate("""n=>{const box=n.getBoundingClientRect();
                return box.width>0 && box.left>=0 && box.right<=innerWidth+1 &&
                    n.scrollWidth<=n.clientWidth+1;}"""), "grounded card overflow"
            reachable(item.locator(".web-event-footer a"))

        expect(cards.nth(2)).to_contain_text("웹 일치·AI 추천 아님")
        expect(app.card()).to_contain_text("서울시 자료에서 따로 찾은 행사")
        expect(app.card()).to_contain_text("미확인 웹 단서 1개")
        assert app.card().locator("details a").get_attribute("href") == app.sources[2]
        expect(app.card().locator("details a")).to_be_hidden()
        for name in ("상세·지도 보기", "일정에 담기"):
            reachable(app.btn(name, cards.nth(0)))
        shot("results")
        # Text enlargement: keep card content and the explicit 44px actions reachable
        # without horizontally scrolling, then restore the original browser font size.
        old_size = page.evaluate("document.documentElement.style.fontSize")
        page.evaluate("document.documentElement.style.fontSize='200%'")
        try:
            for item in (cards.nth(0), cards.nth(2)):
                assert item.evaluate("""n=>{const box=n.getBoundingClientRect();
                    return box.left>=0 && box.right<=innerWidth+1 && n.scrollWidth<=n.clientWidth+1;}""")
                for name in ("상세·지도 보기", "일정에 담기"):
                    reachable(app.btn(name, item))
                reachable(item.locator(".web-event-footer a"))
        finally:
            page.evaluate("size=>document.documentElement.style.fontSize=size", old_size)


        # Explicit draft and map only; the card re-reads the public feed for coordinates.
        app.btn("일정에 담기", cards.nth(1)).click()
        expect(loc("#couple-form input[name=title]")).to_have_value("합성 사진 전시")
        assert app.feeds == ["seoul_only=true"] and not app.writes
        shot("draft")
        page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('danduri:date-draft:')).forEach(k=>localStorage.removeItem(k))")
        page.goto("about:blank")

        app.open()  # a fresh page asks for the consent again
        app.done()
        app.btn("상세·지도 보기", app.card().locator(".web-official").first).click()
        expect(loc("#event-nearby a")).to_be_visible()
        assert not app.writes
        loc("#sheet [data-act=close]").first.click() if loc("#sheet [data-act=close]").count() else page.keyboard.press("Escape")

        # Results stay with their message; words alone add nothing.
        app.open()
        app.done()
        app.send("좋다")
        expect(loc(".assistant-message.reply").last).to_have_text("좋아요.")
        expect(app.card().locator(".web-official")).to_have_count(3)
        app.send("이거 담아줘")
        expect(loc(".assistant-message.reply").last).to_contain_text("카드가 3개예요")
        assert len(app.calls) == 1 and not app.writes
        expect(loc("#couple-form")).to_have_count(0)
        app.offered("성수 전시 추천해줘")  # the consented scope is not asked again
        expect(app.loc(".discover-grounded")).to_have_count(2)

        # A changed official row is not guessed.
        app.open()
        app.done()
        app.rows[0]["venue"] = "바뀐 장소"
        app.btn("일정에 담기", app.card().locator(".web-official").first).click()
        expect(app.card().locator(".grounded-note")).to_contain_text("같은 행사를 확인하지 못했어요")
        expect(loc("#couple-form")).to_have_count(0)
        app.rows[0]["venue"] = "합성 빛 전시장"

        # Keyboard confirm runs once and keeps focus in the composer.
        app.open()
        app.offered()
        app.mode = "hold"
        app.btn("응, 찾아줘").focus()
        page.keyboard.press("Enter")
        page.keyboard.press("Enter")
        expect(loc("#discover-query")).to_be_focused()
        app.settle()
        assert app.modes() == ["offer", "recommend"]
        app.fulfill_held()

        # Every way out aborts, cancels once and ignores the late reply.
        for stage in ("offering", "offered", "running"):
            for leave in ("button", "typed", "question", "new", "revoke", "tab"):
                app.open()
                if stage == "offering":
                    app.mode = "hold"
                    app.send("성수 전시회?")
                    app.btn("동의하고 검색어 확인").click()
                    expect(app.card()).to_contain_text("검색을 제안하는 중")
                else:
                    app.offered()
                    if stage == "running":
                        app.mode = "hold"
                        app.send("응 찾아줘")
                        expect(app.card()).to_contain_text("서울시 자료 대조")
                app.settle()
                turn = app.turns[0]["turn"]
                if leave == "button":
                    app.btn("취소").click()
                elif leave == "typed":
                    app.send("취소")
                elif leave == "question":
                    app.send("안녕")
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
                assert app.turns[-1] == {"mode": "cancel", "turn": turn}, (stage, leave, app.turns)
                assert app.modes().count("cancel") == 1 and not app.writes, (stage, leave)
                assert app.modes().count("recommend") == (1 if stage == "running" else 0), (stage, leave)
                expect(loc(".discover-grounded .web-official")).to_have_count(0)
                expect(loc(".discover-grounded button")).to_have_count(0)
                if leave == "new":
                    expect(loc(".discover-grounded")).to_have_count(0)

        # Revoking also closes finished result cards.
        app.open()
        app.done()
        loc("#workers-chat-toggle").click()
        loc("#workers-chat-revoke").click()
        expect(loc(".discover-grounded .web-official")).to_have_count(0)
        expect(loc(".discover-grounded")).to_contain_text("결과 카드는 닫혔어요")

        # Finished cards survive a tab switch in the same session.
        app.open()
        app.done()
        loc("#tabs [data-act=home]").click()
        loc("#tabs [data-act=assistant]").click()
        expect(app.card().locator(".web-official")).to_have_count(3)
        assert app.modes() == ["offer", "recommend"]

        # Expired offers cannot run.
        app.open()
        app.ttl = 2
        app.offered()
        expect(app.card()).to_contain_text("확인 시간이 지났", timeout=6000)
        app.send("응 찾아줘")
        app.settle()
        assert app.modes() == ["offer", "cancel"] and len(app.calls) == 1, app.turns

        # Failures are stated, never retried and never replaced by local results.
        for step, status, ai, message in (("offer", 429, "daily", "한도에 도달"),
                                          ("offer", 503, "answer_invalid", "확인하지 못해"),
                                          ("recommend", 429, "minute", "요청이 많아"),
                                          ("recommend", 503, "", "확인하지 못해"),
                                          ("recommend", 403, "", "확인 시간이 지났"),
                                          ("recommend", "malformed", "", "확인하지 못해")):
            app.open()
            app.fault = "malformed" if status == "malformed" else (step, status, ai)
            app.send("성수 전시회?")
            app.btn("동의하고 검색어 확인").click()
            if step == "recommend":
                app.btn("응, 찾아줘").click()
            expect(app.card()).to_contain_text(message)
            app.settle()
            assert app.modes().count(step) == 1 and not app.calls and not app.feeds and not app.web, (step, status)
            expect(loc(".web-official")).to_have_count(0)
            expect(loc(".discover-web-search:not(.discover-grounded)")).to_have_count(0)
            shot(f"failed-{step}-{status}")
        # 404 means the feature is off: the next question uses the existing path.
        app.open()
        app.fault = ("offer", 404, "")
        app.send("성수 전시회?")
        app.btn("동의하고 검색어 확인").click()
        expect(app.card()).to_contain_text("기능이 꺼져 있어요")
        app.send("성수 전시회?")
        expect(loc(".discover-web-search:not(.discover-grounded) .web-official")).to_have_count(3)
        assert app.modes() == ["offer", "cancel"]

        # No verified match: the server's sentence, no recommendation.
        app.open()
        kept, app.sources = app.sources, ["https://leads.synthetic-blog.com/post/1"]
        app.offered()
        app.send("응 찾아줘")
        expect(loc(".assistant-message.reply").last).to_contain_text("일치하는 후보를 확인하지 못했어요")
        expect(app.card()).not_to_contain_text("AI 추천 1순위")
        app.sources = kept

        # Declining keeps the app usable and sends nothing to the grounded route.
        app.open()
        app.send("성수 전시회?")
        app.btn("취소").click()
        assert not app.turns
        app.send("성수 전시회?")
        expect(loc(".discover-web-search:not(.discover-grounded) .web-official")).to_have_count(3)
        assert not app.turns

        # Private, dated and ordinary messages never start a grounded turn.
        app.open()
        for text in ("안녕", "응 찾아줘", "내일 성수 전시", "우리 집 근처 성수 전시?", "여자친구랑 성수 전시?"):
            app.send(text)
            app.settle()
        assert not app.turns and not app.writes and not app.errors and not app.outside, (app.turns, app.errors)

        # A fictional remembered district answers an exhibition wish without another form.
        app.open()
        app.send("왕십리")
        expect(loc(".assistant-message.reply").last).to_have_text("좋아요.")
        app.offered("전시회를 보고 싶어요")
        assert app.modes() == ["offer"] and len(app.calls) == 1
        assert not app.errors and not app.outside, (app.errors, app.outside)
    except Exception:
        page.screenshot(path=OUT/f"grounded-{engine}-{width}-FAILED.png")
        print("errors", app.errors, "turns", app.modes(), flush=True)
        raise
    finally:
        app.ctx.close()

    # Server OFF (the default): the existing flow, untouched.
    app = App(browser, width, grounded=False)
    try:
        app.open()
        app.send("성수 전시회?")
        expect(app.loc(".discover-web-search .web-official")).to_have_count(3)
        expect(app.loc(".discover-grounded")).to_have_count(0)
        assert not app.turns and len(app.calls) == 1 and not app.errors
    finally:
        app.ctx.close()
    print("PASS", engine, width, "grounded consent, typed confirm, progress, verified cards, draft, map, cancel "
          "paths, expiry, errors, no match, decline, default off", flush=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as play:
        for engine in ("chromium", "webkit"):
            browser = getattr(play, engine).launch()
            for width in (320, 390):
                check(browser, engine, width)
            browser.close()


if __name__ == "__main__":
    main()
