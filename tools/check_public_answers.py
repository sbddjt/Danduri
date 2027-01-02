"""Direct public questions in the real bundled web app. Every request is intercepted; all data is synthetic
except the bundled public place index. Screenshots go to .handoff/ux (never committed)."""
import json
import mimetypes
from datetime import datetime, timedelta, timezone
from pathlib import Path
from time import time
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT/"shared"/"together"
OUT = ROOT/".handoff"/"ux"
ORIGIN = "https://synthetic-danduri.onrender.com"


def check(browser, engine, width):
    today = datetime.now(timezone(timedelta(hours=9))).date()
    day, yesterday = today.isoformat(), (today-timedelta(days=1)).isoformat()
    state = {"signed": True, "nickname": "테스트", "space": {"id": "fixture", "seat": 1,
             "people": [{"seat": 1, "nickname": "가"}, {"seat": 2, "nickname": "나"}], "items": []}}
    detail = "https://culture.seoul.go.kr/event/detail?id=123"
    event = dict(id="a"*20, title="합성 빛 전시", venue="합성 전시장", district="성동구", kind="전시",
                 start=day, end=day, lat=37.5449, lng=127.0545, detail_url=detail, url=detail, price="무료")
    feed = dict(status="ok", as_of=day, source="https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do",
                events=[event])
    box = dict(day=yesterday, movies=[dict(id="20260001", title="합성 작품", audience=1234)])
    ctx = browser.new_context(viewport={"width": width, "height": 568 if width == 320 else 844},
                              is_mobile=True, has_touch=True, service_workers="block", timezone_id="Asia/Seoul")
    page = ctx.new_page()
    page.set_default_timeout(8000)
    calls, web, feeds, errors, writes, plans, outside, held = [], [], [], [], [], [], [], []
    mode = {"events": "", "ai": ""}
    script, held_ai = {}, []  # message -> (reply, proposal), or None for a lost reply
    capabilities, held_capabilities = [], []
    page.on("pageerror", lambda e: errors.append(str(e)[:160]))

    def route(r):
        req = r.request
        if not req.url.startswith(ORIGIN+"/"):
            outside.append(urlsplit(req.url).hostname)
            r.abort()
            return
        url = urlsplit(req.url)
        path = url.path
        if path.startswith("/together/"):
            file = (WEB/(path[10:] or "index.html")).resolve()
            if WEB in file.parents and file.is_file():
                mime = {".js": "application/javascript", ".woff2": "font/woff2"}.get(
                    file.suffix, mimetypes.guess_type(file.name)[0])
                r.fulfill(path=file, content_type=mime or "application/octet-stream")
                return
        body = json.loads(req.post_data or "{}")
        proof = str(int(time()))+"."+"a"*64
        if path == "/v1/couple":
            if req.method == "POST" and body.get("action") not in (
                    "personal", "searchCatalog", "venueSearch", "courseOptions"):
                writes.append(body.get("action"))
                if body.get("action") == "plan":
                    plans.append(body)
                    r.fulfill(json={"ok": True})
                    return
            r.fulfill(json=state)
        elif path == "/v1/workers-chat":
            if body.get("capability"):
                capabilities.append(body)
                if mode.get("capability") == "hold":
                    held_capabilities.append(r)
                    return
                r.fulfill(json=dict(ticket=proof, proposalVersion=3, webSearch=True, webSearchVersion=1))
                return
            calls.append(body)
            if mode["ai"] == "hold":
                held_ai.append((r, proof))
            elif body.get("message") in script and script[body["message"]] is None:
                r.fulfill(status=503, headers={"X-Danduri-AI-Status": "answer_invalid"}, json={})
            elif body.get("message") in script:
                reply, proposal = script[body["message"]]
                r.fulfill(json=dict(reply=reply, historyProof=proof, proposal=proposal))
            elif mode["ai"] == "down":
                r.fulfill(status=503, headers={"X-Danduri-AI-Status": "answer_invalid"}, json={})
            elif mode["ai"] == "quota":
                r.fulfill(status=429, json={})
            else:
                r.fulfill(json=dict(reply="좋아요, 둘이 보기 편한 곳부터 볼까요?", historyProof=proof,
                                    proposal="offer_web_search" if body.get("message","").startswith(("성수 전시", "왕십리 전시")) else "none"))
        elif path == "/v1/tavily-search":
            web.append(body)
            query = "서울 "+body["district"]+" 전시"
            if mode.get("web") != "ok":
                r.fulfill(status=404, json={})
            elif body["mode"] == "preview":
                r.fulfill(json=dict(query=query, ticket="1"*10+"."+"b"*32+"."+"c"*64))
            else:
                r.fulfill(json=dict(query=query, status="ok", sources=[dict(
                    title="합성 후기 글", url=mode.get("source") or "https://leads.synthetic-blog.com/post/1",
                    snippet="합성 요약")]))
        elif path == "/v1/events":
            feeds.append((req.method, url.query, req.post_data))
            if mode["events"] == "hold":
                held.append(r)
            elif mode["events"] == "fail":
                r.fulfill(status=503, json={})
            elif url.query == "seoul_only=true":
                r.fulfill(json={**feed, "events": []} if mode["events"] == "empty" else feed)
            else:
                r.fulfill(json={**feed, "box_office": box})
        else:
            r.fulfill(status=404, json={})

    ctx.route("**/*", route)
    loc = page.locator

    def btn(label):
        return page.get_by_role("button", name=label, exact=True)

    def send(text):
        loc("#discover-query").fill(text)
        loc("#discover-search-form button").click()
        expect(loc("#discover-search-form button")).to_be_enabled()

    def visible_action(selector):
        node = loc(selector).first
        node.scroll_into_view_if_needed()
        assert node.evaluate("""n=>{
          const r=n.getBoundingClientRect(), x=r.x+r.width/2;
          return r.height>=44 && r.left>=0 && r.right<=innerWidth+1 &&
            [r.top+3,r.bottom-3].every(y=>n.contains(document.elementFromPoint(x,y)));
        }"""), selector

    def shot(stage):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), stage
        page.screenshot(path=OUT/f"answer-{engine}-{width}-{stage}.png", animations="disabled")

    def open_chat(allow=True):
        page.goto("about:blank")
        page.goto(ORIGIN+"/together/#assistant")
        expect(loc("#welcome")).to_be_hidden()
        if not loc("#discover-query").is_visible():
            loc("#tabs [data-act=assistant]").click()
        if allow:
            loc("#workers-chat-allow").click()
            expect(loc("#workers-chat-consent")).to_be_hidden()

    card = loc(".discover-web-search")
    try:
        open_chat()

        # Ordinary talk and mentions never read public data or show a card.
        for text in ("안녕", "성수 카페가 예뻐", "어제 성수 전시 갔어?"):
            send(text)
            expect(card).to_have_count(0)
        assert not feeds and not web

        # The headline case: a genuine reply plus one official read, no form.
        send("성수 전시회?")
        expect(loc("#discover-conversation")).to_contain_text("둘이 보기 편한 곳부터")
        expect(card.locator(".web-official")).to_contain_text("합성 빛 전시")
        for text in ("합성 전시장 · 성동구", day, "성수 기준점에서 직선", "서울 열린데이터광장"):
            expect(card).to_contain_text(text)
        expect(loc(".web-tool-heading")).to_contain_text("성동구 전시회")
        expect(loc(".discover-web-search select")).to_have_count(0)
        expect(loc(".web-query")).to_have_count(0)
        expect(card.locator(".web-event-footer a")).to_have_attribute("href", detail)
        assert feeds == [("GET", "seoul_only=true", None)] and not web and not writes
        for selector in (".web-event-actions button.primary", ".web-event-actions button.secondary",
                         ".web-event-footer a", ".discover-web-search>button"):
            visible_action(selector)
        card.locator(".web-official").scroll_into_view_if_needed()
        shot("events")

        # Official map, then the editable draft, then one explicit save.
        btn("상세·지도 보기").click()
        expect(loc("#event-nearby a")).to_have_attribute(
            "href", "https://map.kakao.com/link/map/"+"%ED%95%A9%EC%84%B1%20%EC%A0%84%EC%8B%9C%EC%9E%A5,37.5449,127.0545")
        shot("event-map")
        loc("#event-plan").click()
        expect(loc("#couple-form input[name=title]")).to_have_value("합성 빛 전시")
        assert not writes
        shot("event-draft")
        with page.expect_response(lambda res: res.url == ORIGIN+"/v1/couple" and res.request.method == "POST"):
            loc('button[name="savePlan"]').click()
        expect(loc("#couple-form")).to_be_hidden()
        assert writes == ["plan"] and plans[0]["stops"][0]["id"] == "pin-event-"+event["id"]
        page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('danduri:date-draft:')).forEach(k=>localStorage.removeItem(k))")
        writes.clear()

        open_chat()
        # Region follow-up and bundled places: no server read at all.
        send("카페 추천해줘")
        expect(card).to_contain_text("어느 동네에서 볼까요?")
        shot("ask-area")
        feeds.clear()
        send("성수")
        expect(card.locator(".web-official")).to_have_count(3)
        expect(loc(".web-tool-heading")).to_contain_text("성수 카페")
        expect(card).to_contain_text("성수 기준점에서 직선")
        expect(card).to_contain_text("방문 전 영업 여부를 확인해 주세요")
        maps = card.get_by_role("link", name="지도 보기")
        expect(maps).to_have_count(3)
        assert maps.first.get_attribute("href").startswith("https://map.kakao.com/link/map/")
        assert maps.first.get_attribute("rel") == "noopener noreferrer"
        assert card.locator(".web-event-footer a").first.get_attribute("href").startswith("https://www.openstreetmap.org/")
        assert not feeds and not web and not writes
        for selector in (".web-event-actions a", ".web-event-actions button", ".web-event-footer a"):
            visible_action(selector)
        card.locator(".web-official").first.scroll_into_view_if_needed()
        shot("places")
        card.get_by_role("button", name="일정에 담기").first.click()
        page.wait_for_function("Object.keys(localStorage).some(k=>k.startsWith('danduri:date-draft:'))")
        assert not writes, "adding to a draft is not a shared save"
        shot("place-draft")

        open_chat()
        # Unnarrowable neighbourhood is stated, not invented.
        send("건대 맛집?")
        expect(card).to_contain_text("광진구 전체 목록에서 골랐어요")
        expect(card).not_to_contain_text("기준점")
        expect(loc(".web-tool-heading")).to_contain_text("광진구 음식점")
        shot("wide")

        # National movie figures are separated from neighbourhood screenings.
        send("성수 영화 추천해줘")
        expect(card.locator(".web-official")).to_contain_text("합성 작품")
        expect(card).to_contain_text("성수 영화관별 상영 정보는 확인하지 못해")
        expect(card).to_contain_text("전국 관객 1,234명")
        assert feeds[-1] == ("GET", "", None)
        shot("movies")
        card.get_by_role("button", name="영화 데이트 초안 만들기").click()
        # The unsaved place draft is protected until it is explicitly replaced.
        expect(loc("#sheet")).to_contain_text("작성 중인 일정이 있어요")
        shot("draft-protected")
        loc("#replace-date-draft").click()
        expect(loc("#couple-form input[name=title]")).to_have_value("합성 작품 영화 데이트")
        assert not writes

        open_chat()
        # Empty, failed and cancelled lookups keep the reply and stay honest.
        for fault, message in (("empty", "조건에 맞는 서울시 행사를 찾지 못했어요"),
                               ("fail", "서울시 행사 정보를 확인하지 못했어요")):
            mode["events"] = fault
            feeds.clear()
            send("성수 전시 뭐 있어?")
            expect(card).to_contain_text(message)
            expect(card.locator(".web-official")).to_have_count(0)
            assert len(feeds) == 1 and not web, "no automatic retry or fallback search"
            shot(fault)
        mode["events"] = "hold"
        feeds.clear()
        send("성수 전시?")
        expect(card).to_contain_text("서울시 행사 정보를 확인하고 있어요")
        shot("loading")
        card.get_by_role("button", name="취소", exact=True).click()
        expect(card).to_have_count(0)
        held.pop().fulfill(json=feed)
        page.wait_for_timeout(150)
        expect(card).to_have_count(0)
        assert len(feeds) == 1
        mode["events"] = ""

        # A passing AI failure shows app data without a second AI request.
        mode["ai"] = "down"
        calls.clear()
        send("홍대 카페 추천")
        expect(card.locator(".web-official")).to_have_count(3)
        expect(loc(".discover-turn-notice")).to_be_visible()
        expect(loc(".discover-turn-notice")).to_contain_text("앱에서 확인한 정보만")
        expect(loc("#workers-chat-status")).not_to_contain_text("앱에서 확인한 정보만")
        assert len(calls) == 1 and not web
        shot("ai-failed")
        mode["ai"] = ""

        # Private text is neither sent nor looked up.
        calls.clear()
        feeds.clear()
        send("우리 집 근처 성수동 123-45 카페?")
        assert not calls and not feeds
        expect(card).to_have_count(0)

        # New chat, account change and consent withdrawal drop cards and late results.
        for leave in ("new", "scope", "revoke"):
            open_chat()
            mode["events"] = "hold"
            send("성수 전시?")
            expect(card).to_contain_text("확인하고 있어요")
            if leave == "new":
                loc("#discover-new-chat").click()
            elif leave == "scope":
                state.update(signed=False, space=None)
                page.reload()
                expect(loc("#discover-query")).to_have_count(1)
            else:
                loc("#workers-chat-toggle").click()
                loc("#workers-chat-revoke").click()
            expect(card).to_have_count(0)
            if held:
                try:
                    held.pop().fulfill(json=feed)
                except Exception:  # the reload already discarded the request
                    pass
            page.wait_for_timeout(150)
            expect(card).to_have_count(0)
            expect(page.get_by_text("합성 빛 전시")).to_have_count(0)
            state.update(signed=True, space={"id": "fixture", "seat": 1, "items": [],
                         "people": [{"seat": 1, "nickname": "가"}, {"seat": 2, "nickname": "나"}]})
        mode["events"] = ""

        # Explicit cancel/close removes the focused button with the card. Keyboard
        # focus returns to the composer; a tap must not open the soft keyboard.
        open_chat()
        query, submit = loc("#discover-query"), loc("#discover-search-form button[type=submit]")
        lost = []

        def dismiss(stage, label, key=None):
            node = card.get_by_role("button", name=label, exact=True)
            if key:
                node.focus()
                page.keyboard.press(key)
            else:
                node.tap()
            expect(card).to_have_count(0)
            if not (query if key else submit).evaluate("n=>n===document.activeElement"):
                lost.append(stage+":"+(key or "tap"))

        for key in ("Enter", "Space", None):
            send("카페 추천해줘")
            dismiss("ask", "닫기", key)
            mode["events"] = "hold"
            send("성수 전시?")
            dismiss("loading", "취소", key)
            held.pop().fulfill(json=feed)
            mode["events"] = ""
            send("성수 카페 추천")
            dismiss("results", "닫기", key)
            send("성수 카페 추천")
            card.get_by_role("button", name="웹에서도 찾아보기").click()
            dismiss("web-offer", "취소", key)
        assert not lost, "focus lost after "+", ".join(lost)

        # Replies and late results never move focus on their own.
        mode["events"] = "hold"
        send("성수 전시?")
        query.focus()
        page.keyboard.type("다음 질문")
        held.pop().fulfill(json=feed)
        expect(card.locator(".web-official")).to_have_count(1)
        expect(query).to_be_focused()
        expect(query).to_have_value("다음 질문")
        send("성수 전시?")
        page.evaluate("document.activeElement.blur()")
        held.pop().fulfill(json=feed)
        expect(card.locator(".web-official")).to_have_count(1)
        assert page.evaluate("document.activeElement===document.body")
        mode["events"] = ""
        assert not web and not writes

        # Fictional regression: a prior area choice and an exhibition wish
        # should reach official events, not a guessed venue.
        original_events = feed["events"]
        feed["events"] = [dict(event, district="마포구", lat=37.556, lng=126.923)]
        promise = "홍대 인근의 전시 일정을 찾아볼까요?"
        script.update({"안녕하세요": ("반가워요.", "none"), "날씨가 쌀쌀해서 실내 데이트를 하고 싶어요": ("따뜻한 실내가 좋겠네요.", "ask_course"),
                       "그럼 홍대에 가보고 싶었어요": None, "홍대": ("홍대도 괜찮겠어요.", "none"),
                       "전시회를 보고 싶어요": (promise, "open_explore")})

        def fixture_turns(*texts):
            open_chat()
            calls.clear()
            feeds.clear()
            web.clear()
            for text in texts:
                send(text)

        pending_place = loc("#discover-context-apply")
        # Fictional conversations. Exercise stale UI nodes as well as the latest reply.
        area, broad = "북촌", "식당 갈래"
        cases = ("금속공방에 가 볼래", "키즈 카페 추천해 주세요", "방탈출카페 갈래",
                 "보드 게임 카페 가자", "북촌 애견카페 보여줘", "향수 공방에 가고 싶어")
        answer = "어떤 분위기를 좋아해?"
        script.update({area: ("동네를 정했구나.", "none"), broad: ("식사를 생각 중이구나.", "open_explore")})
        for index, text in enumerate(cases):
            script[text] = (answer, "offer_web_search" if index == 4 else "open_explore")
            fixture_turns(area, broad)
            expect(pending_place).to_be_visible()
            old = pending_place.element_handle()
            send(text)
            expect(loc(".discover-reply-row.latest .assistant-message.reply")).to_have_text(answer)
            expect(pending_place).to_have_count(0)
            expect(card).to_have_count(0)
            old.evaluate("button => button.click()")
            expect(loc('[id^="near-add-"]')).to_have_count(0)
            expect(loc("#discover-conversation")).not_to_contain_text("지역 기준점에서 직선거리순")
            assert [row["message"] for row in calls] == [area, broad, text]
            assert not feeds and not web and not writes
            if index == 0:
                shot("qualified-place")
        generic = "북촌 카페 갈래"
        script[generic] = ("쉬어 가고 싶구나.", "open_explore")
        send(generic)
        expect(pending_place).to_be_visible()
        pending_place.click()
        expect(loc("#discover-conversation")).to_contain_text("주변 카페 · 지역 기준점에서 직선거리순")
        assert not feeds and not web and not writes
        for text in (*cases, area, broad, generic):
            del script[text]

        venue = loc("#discover-context-apply")
        fixture_turns("안녕하세요", "날씨가 쌀쌀해서 실내 데이트를 하고 싶어요", "그럼 홍대에 가보고 싶었어요", "홍대", "전시회를 보고 싶어요")
        shot("synthetic-event-flow")
        expect(card.locator(".web-official")).to_contain_text("합성 빛 전시")
        expect(venue).to_have_count(0)
        for text in (promise, "합성 전시장 · 마포구", day, "서울 열린데이터광장", "확인한 행사는 1건뿐",
                     "후기 수·평점·인기는 확인하지 못했어요"):
            expect(loc("#discover-conversation")).to_contain_text(text)
        expect(loc(".web-tool-heading")).to_contain_text("마포구 전시회")
        assert len(calls) == 5 and len(feeds) == 1 and not web and not writes, (len(calls), len(feeds), len(web), len(writes), [row.get('message') in script for row in calls])

        # Not enough official rows: the same area and kind, confirmed in one step.
        mode["web"] = "ok"
        card.get_by_role("button", name="웹에서도 찾아보기").click()
        expect(card.locator(".web-query")).to_have_text("서울 마포구 전시")
        expect(card.locator("select")).to_have_count(0)
        confirm = card.get_by_role("button", name="웹 검색과 서울시 행사 확인")
        expect(confirm).to_be_disabled()
        assert not web
        card.locator("input[type=checkbox]").check()
        confirm.click()
        expect(card).to_contain_text("웹에서 찾은 링크 · 공식 행사 미확인")
        expect(card.locator(".web-official")).to_contain_text("합성 빛 전시")
        assert [row["mode"] for row in web] == ["preview", "search"] and len(calls) == 5 and not writes
        shot("synthetic-event-web")
        mode["web"] = ""

        # One sentence, and a lost AI reply, reach the same official card.
        for text, reply in (("홍대에서 지금 하는 전시회 추천", ("찾아볼게.", "open_explore")),
                            ("홍대 전시회 보러 가고 싶어", None)):
            script[text] = reply
            fixture_turns(text)
            expect(card.locator(".web-official")).to_contain_text("합성 빛 전시")
            expect(venue).to_have_count(0)
            assert len(calls) == 1 and len(feeds) == 1 and not web

        # Looser wording gets no invented hall either.
        script["전시회 보고 싶은데 어디가 괜찮을지 모르겠어"] = ("같이 골라 보자.", "open_explore")
        fixture_turns("홍대", "전시회 보고 싶은데 어디가 괜찮을지 모르겠어")
        expect(venue).to_have_count(0)
        assert not feeds and not web

        # A withdrawn, replaced or forgotten area is never reused.
        for before in (("홍대", "홍대 말고"), ("홍대", "어제 홍대 전시 갔어"), ("홍대", "우리 집은 홍대입구이야")):
            fixture_turns(*before, "전시회를 보고 싶어요")
            expect(card).to_contain_text("어느 동네에서 볼까요?")
            assert not feeds and not web
        fixture_turns("홍대")
        loc("#discover-new-chat").click()
        send("전시회를 보고 싶어요")
        expect(card).to_contain_text("어느 동네에서 볼까요?")
        assert not feeds
        send("그럼 홍대에 가보고 싶었어요")
        # Answering "which area?" resumes the lookup, even when that AI reply is lost.
        expect(card.locator(".web-official")).to_contain_text("합성 빛 전시")
        assert len(feeds) == 1 and not web
        for text in ("어제 홍대에서 전시회 봤어", "전시회는 안 보고 싶어"):
            fixture_turns("홍대", text)
            expect(card).to_have_count(0)
            assert not feeds and not web

        # A looser question still offers the remembered area for one confirmation.
        fixture_turns("홍대", "요즘 볼만한 전시 있어")
        expect(card.locator(".web-query")).to_have_text("서울 마포구 전시")
        expect(venue).to_have_count(0)
        assert not feeds and not web

        # Withdrawing consent forgets the area along with the card.
        fixture_turns("홍대")
        loc("#workers-chat-toggle").click()
        loc("#workers-chat-revoke").click()
        send("전시회를 보고 싶어요")
        expect(card).to_have_count(0)
        expect(venue).to_have_count(0)
        assert len(calls) == 1 and not feeds and not web

        # A reply arriving after "new chat" attaches nothing.
        fixture_turns("홍대")
        mode["ai"] = "hold"
        loc("#discover-query").fill("전시회를 보고 싶어요")
        loc("#discover-search-form button").click()
        page.wait_for_timeout(200)
        loc("#discover-new-chat").click()
        late, proof = held_ai.pop()
        try:
            late.fulfill(json=dict(reply=promise, historyProof=proof, proposal="open_explore"))
        except Exception:  # the aborted request is already gone
            pass
        page.wait_for_timeout(200)
        expect(card).to_have_count(0)
        expect(venue).to_have_count(0)
        assert not feeds and not web and not writes
        mode["ai"] = ""
        script.clear()
        feed["events"] = original_events

        # A connected AI that is deliberately not sent a message says so.
        fixture_turns()
        notice = "외부 AI로 보내지 않았어요"
        blocked = ("지난 주말은 잘 지냈어요?", "내일 바람이 분대요", "여자친구랑 의견이 달랐어요", "다음 달은 우리 기념일이에요")
        for text in blocked:
            send(text)
            expect(loc("#discover-conversation")).not_to_contain_text("연결되지 않아요")
            expect(loc(".assistant-message.reply").last).to_contain_text(notice)
        assert not calls and not feeds
        send("안녕")
        assert [c["message"] for c in calls] == ["안녕"]
        assert not any(text in json.dumps(calls, ensure_ascii=False) for text in blocked)

        # Dated event questions: filtered on the device, never sent to the AI.
        base = today-timedelta(days=today.weekday())
        weekend = (max(today, base+timedelta(5)), base+timedelta(6))
        tomorrow = (today+timedelta(1), today+timedelta(1))

        def row(number, title, start, end):
            url = "https://culture.seoul.go.kr/event/detail?id="+str(number)
            return dict(event, id=format(number, "020x"), title=title, start=start.isoformat(),
                        end=end.isoformat(), detail_url=url, url=url)

        rows = [row(1001, "합성 먼 전시", today+timedelta(20), today+timedelta(21)),
                row(1002, "합성 오늘 전시", today, today), row(1003, "합성 내일 전시", *tomorrow),
                row(1004, "합성 긴 전시", today-timedelta(3), today+timedelta(15))]
        original = feed["events"]
        feed["events"] = rows
        titles = card.locator(".web-official .web-event-title")

        def shows(window):
            expected = [r["title"] for r in rows
                        if r["start"] <= window[1].isoformat() and r["end"] >= window[0].isoformat()]
            expect(titles).to_have_count(len(expected))
            assert sorted(titles.all_inner_texts()) == sorted(expected), (window, titles.all_inner_texts())

        for text, window in (("내일 왕십리 전시 뭐 있어?", tomorrow), ("이번 주말 왕십리 전시회 추천해줘", weekend)):
            fixture_turns(text)
            shows(window)
            expect(card.locator(".web-date-note")).to_contain_text(window[0].isoformat())
            expect(card.locator(".web-date-note")).to_contain_text(notice)
            assert not calls and not web and not writes and feeds == [("GET", "seoul_only=true", None)]
        shot("weekend")
        fixture_turns("왕십리 전시?")
        send("내일은?")
        shows(tomorrow)
        assert len(calls) == 1 and len(feeds) == 2

        for text in ("다음 달 왕십리 전시", "1월 3일 왕십리 전시 뭐 있어?"):
            fixture_turns(text)
            expect(card).to_contain_text("아직 행사를 거를 수 없어요")
            assert not calls and not feeds and not web
        for text in ("여자친구랑 내일 왕십리 전시", "내일 왕십리 전시 3만원", "내일 왕십리 전시 말고"):
            fixture_turns(text)
            expect(card).to_have_count(0)
            assert not calls and not feeds and not web
        feed["events"] = rows[:1]
        fixture_turns("내일 왕십리 전시")
        expect(card).to_contain_text("조건에 맞는 서울시 행사를 찾지 못했어요")
        expect(titles).to_have_count(0)

        # A web match outside the asked window cannot take a slot.
        feed["events"] = [rows[0]]+[row(n, "합성 유효 "+str(n), *tomorrow) for n in (2001, 2002, 2003)]
        fixture_turns("내일 왕십리 전시")
        mode.update(web="ok", source=rows[0]["detail_url"])
        card.get_by_role("button", name="웹에서도 찾아보기").click()
        card.locator("input[type=checkbox]").check()
        card.get_by_role("button", name="웹 검색과 서울시 행사 확인").click()
        expect(card).to_contain_text("웹 링크는 날짜를 거르지 않았어요")
        expect(titles).to_have_count(3)
        assert sorted(titles.all_inner_texts()) == ["합성 유효 "+str(n) for n in (2001, 2002, 2003)]
        assert "내일" not in json.dumps(web, ensure_ascii=False) and not calls and not writes
        mode.update(web="", source="")

        # A short reaction keeps the result; words alone add or save nothing.
        feed["events"] = [row(1002, "합성 오늘 전시", today, today), row(1004, "합성 긴 전시", today, today+timedelta(15))]
        script["좋아"] = ("그치!", "offer_web_search")
        fixture_turns("왕십리 전시?", "오 좋다!", "좋아")
        expect(titles).to_have_count(2)
        expect(card.locator(".web-consent, input[type=checkbox]")).to_have_count(0)
        assert len(calls) == 3 and len(feeds) == 1
        send("이거 담아줘")
        expect(loc(".assistant-message.reply").last).to_contain_text("카드가 2개예요")
        expect(titles).to_have_count(2)
        expect(loc("#couple-form")).to_have_count(0)
        assert len(calls) == 3 and not writes
        card.get_by_role("button", name="일정에 담기").nth(1).click()
        expect(loc("#couple-form input[name=title]")).to_have_value(titles.nth(1).inner_text())
        assert not writes
        page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('danduri:date-draft:')).forEach(k=>localStorage.removeItem(k))")

        # A retained card may not open a detail or draft after ten minutes.
        # Test the live expired button and a reference to its replaced DOM.
        for action in ("일정에 담기", "상세·지도 보기"):
            fixture_turns("왕십리 전시?", "좋다")
            expect(titles).to_have_count(2)
            old = card.get_by_role("button", name=action, exact=True).first.element_handle()
            page.evaluate("window.__now=Date.now;Date.now=()=>window.__now()+600001")
            card.get_by_role("button", name=action, exact=True).first.click()
            expect(card).to_contain_text("시간이 지나 앞에서 본 확인 정보를 닫았어요")
            expect(titles).to_have_count(0)
            expect(loc("#sheet")).to_be_hidden()
            old.evaluate("button=>button.click()")
            expect(loc("#sheet")).to_be_hidden()
            expect(loc("#couple-form")).to_have_count(0)
            assert len(feeds) == 1 and not writes and not web
            page.evaluate("Date.now=window.__now")

        # Stale cards do not come back: expiry, region change, new chat, revoke.
        fixture_turns("왕십리 전시?")
        expect(titles).to_have_count(2)
        page.evaluate("window.__now=Date.now;Date.now=()=>window.__now()+121000")
        card.get_by_role("button", name="웹에서도 찾아보기").click()
        expect(card.locator(".web-expired")).to_be_visible()
        page.evaluate("Date.now=()=>window.__now()+600001")
        send("이거 담아줘")
        expect(loc(".assistant-message.reply").last).to_contain_text("시간이 지나 닫았어요")
        expect(card).to_have_count(0)
        page.evaluate("Date.now=window.__now")
        assert not web and not writes
        for leave in ("region", "new", "revoke"):
            fixture_turns("왕십리 전시?")
            expect(titles).to_have_count(2)
            if leave == "region":
                send("왕십리 말고")
            elif leave == "new":
                loc("#discover-new-chat").click()
            else:
                loc("#workers-chat-toggle").click()
                loc("#workers-chat-revoke").click()
            expect(card).to_have_count(0)
            send("좋다")
            expect(card).to_have_count(0)
            assert len(feeds) == 1 and not writes

        # Late replies and late lookups attach nothing to a new chat.
        fixture_turns("왕십리 전시?")
        mode["ai"] = "hold"
        loc("#discover-query").fill("좋다")
        loc("#discover-search-form button").click()
        page.wait_for_timeout(200)
        loc("#discover-new-chat").click()
        late, proof = held_ai.pop()
        try:
            late.fulfill(json=dict(reply="늦은 답", historyProof=proof, proposal="none"))
        except Exception:  # the aborted request is already gone
            pass
        page.wait_for_timeout(200)
        expect(card).to_have_count(0)
        mode.update(ai="", events="hold")
        open_chat()
        loc("#discover-query").fill("내일 왕십리 전시")
        loc("#discover-search-form button").click()
        expect(card).to_contain_text("확인하고 있어요")
        loc("#discover-new-chat").click()
        held.pop().fulfill(json=feed)
        page.wait_for_timeout(200)
        expect(card).to_have_count(0)
        mode["events"] = ""
        feed["events"] = original

        # Cancelling the course confirmation card keeps keyboard focus.
        first, second = "홍대에서 2시간 데이트 코스 추천해줘", "다른 코스 추천해줘"
        script.update({first: ("좋아요.", "preview_course"), second: ("그래요.", "preview_course")})
        cancel = loc("#discover-context-cancel")
        for key in ("Enter", "Space", None):
            fixture_turns(first, second)
            if key:
                cancel.focus()
                page.keyboard.press(key)
            else:
                cancel.tap()
            expect(cancel).to_have_count(0)
            expect(loc("#discover-query" if key else "#discover-search-form button[type=submit]")).to_be_focused()
        script.clear()

        # A previously consented conversation refreshing an expired capability
        # must preserve an explicitly composed message on tap or Enter.
        fixture_turns()
        mode["capability"] = "hold"
        page.evaluate("window.__realNow=Date.now;Date.now=()=>window.__realNow()+241000")
        loc("#tabs [data-act=home]").click()
        with page.expect_request(lambda req: req.url.endswith("/v1/workers-chat") and bool((req.post_data_json or {}).get("capability"))):
            loc("#tabs [data-act=assistant]").click()
        expect(loc("#workers-chat-status")).to_contain_text("확인 중")
        phrase = "가벼운 이야기 하나 해 볼까요?"
        composer = loc("#discover-query")
        submit = loc("#discover-search-form button[type=submit]")
        composer.fill(phrase)
        expect(submit).to_be_disabled()
        before_caps, before_calls = len(capabilities), len(calls)
        composer.press("Enter")
        page.evaluate("document.querySelector('#discover-search-form').dispatchEvent(new Event('submit',{cancelable:true}))")
        expect(composer).to_have_value(phrase)
        assert len(calls) == before_calls and len(capabilities) == before_caps
        assert len(held_capabilities) == 1
        page.evaluate("Date.now=window.__realNow")
        held_capabilities.pop().fulfill(status=503,json={})
        expect(loc("#workers-chat-status")).to_contain_text("응답하지 않아요")
        expect(composer).to_have_value(phrase)
        assert len(calls) == before_calls
        mode["capability"] = ""
        loc("#workers-chat-toggle").click()
        loc("#workers-chat-retry").click()
        expect(submit).to_be_enabled()
        expect(composer).to_have_value(phrase)
        assert len(capabilities) == before_caps+1 and len(calls) == before_calls
        submit.click()
        expect(submit).to_be_enabled()
        expect(composer).to_have_value("")
        assert len(calls) == before_calls+1 and calls[-1]["message"] == phrase

        # The AI daily limit stops the turn: no card, no retry, no other provider.
        open_chat()
        mode["ai"] = "quota"
        calls.clear()
        feeds.clear()
        loc("#discover-query").fill("성수 전시?")
        loc("#discover-search-form button").click()
        expect(loc(".workers-chat-status-row")).to_contain_text("일시 제한")
        page.wait_for_timeout(150)
        expect(card).to_have_count(0)
        assert len(calls) == 1 and not feeds and not web and not writes

        assert not errors, errors
        assert not outside, outside
        print("PASS", engine, width, "cards, follow-up, places, wide area, movies, empty, fail, cancel, AI failure, "
              "privacy, new chat, scope, revoke, focus, event intent, dated events, reactions, stale, quota, map, draft, one explicit mocked save", flush=True)
    except Exception:
        page.screenshot(path=OUT/f"answer-{engine}-{width}-FAILED.png")
        print("errors", errors, "outside", outside, flush=True)
        raise
    finally:
        ctx.close()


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
