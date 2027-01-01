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
                r.fulfill(json=dict(ticket=proof, proposalVersion=3, webSearch=True, webSearchVersion=1))
                return
            calls.append(body)
            if mode["ai"] == "down":
                r.fulfill(status=503, headers={"X-Danduri-AI-Status": "answer_invalid"}, json={})
            elif mode["ai"] == "quota":
                r.fulfill(status=429, json={})
            else:
                r.fulfill(json=dict(reply="좋아요, 둘이 보기 편한 곳부터 볼까요?", historyProof=proof,
                                    proposal="offer_web_search" if body["message"].startswith("성수 전시") else "none"))
        elif path == "/v1/tavily-search":
            web.append(body)
            r.fulfill(status=404, json={})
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
        expect(loc(".workers-chat-status-row")).to_contain_text("앱에서 확인한 정보만")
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
              "privacy, new chat, scope, revoke, focus, quota, map, draft, one explicit mocked save", flush=True)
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
