"""Exercise real mobile DOM flows using only synthetic couple data and no external requests."""

import argparse
import json
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from check_mobile import Fixtures, ROOT, PLACE, today_seoul
from datetime import timedelta
from playwright.sync_api import expect, sync_playwright

PUBLIC = {
    **PLACE,
    "id": "semas-journeyCafe",
    "name": "합성 카페",
    "address": "서울특별시 마포구 합성로 10",
    "area": "mapo",
    "group": "cafe",
    "source": "SEMAS",
    "categoryLabel": "카페",
    "source_date": "2026-09-30",
}
REMOTE = {
    **PUBLIC,
    "id": "kakao-123456",
    "name": "합성 카페 별관",
    "source": "KAKAO",
    "transient": True,
    "sourceUrl": "https://place.map.kakao.com/123456",
    "phone": "02-000-0000",
}


class Journey(Fixtures):
    def respond(self, value, *args, **kwargs):
        if isinstance(value, dict) and value.get("signed") and value.get("space"):
            value.update(profilePhotoUpload=True, feedbackAvailable=True)
            value["space"]["profilePhotos"] = True
        if self.path.startswith("/v1/events"):
            for event in value.get("events", []):
                event.update(lat=37.575, lng=126.98)
        return super().respond(value, *args, **kwargs)

    def do_POST(self):
        if self.path == "/v1/couple":
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length)
            payload = json.loads(raw)
            action = payload.get("action")
            if action == "submitFeedback":
                self.server.feedback = payload["message"]
                return self.respond({"ok": True})
            if action == "venueSearch":
                return self.respond(
                    {
                        "candidates": [PUBLIC],
                        "kakao": [REMOTE],
                        "kakao_status": "ok",
                        "nextPage": None,
                        "source_date": "2026-09-30",
                    }
                )
            if action == "courseOptions":
                return self.respond({"allowed": self.server.allowed})
            if action == "personal" and payload["place"]["id"] == PUBLIC["id"]:
                self.server.personal = (
                    [] if payload["remove"] else [{"id": PUBLIC["id"], "place": PUBLIC, "url": ""}]
                )
                return self.respond({"ok": True})
            # Parent handler expects the stream untouched.
            import io

            self.rfile = io.BytesIO(raw)
        return super().do_POST()


def run(browser, origin, server, width, output):
    context = browser.new_context(
        viewport={"width": width, "height": 844},
        is_mobile=True,
        has_touch=True,
        reduced_motion="reduce",
        service_workers="block",
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # Network allow-list ensures no real accounts or remote provider are contacted.
    context.route(
        "**/*", lambda route: route.continue_() if route.request.url.startswith(origin) else route.abort()
    )
    server.mode = "paired"
    server.allowed = False
    server.items = [
        {
            "kind": "relationship",
            "id": "settings",
            "revision": 1,
            "body": {"since": str(today_seoul() - timedelta(days=97))},
        },
        {
            "kind": "plan",
            "id": "past-plan",
            "revision": 1,
            "body": {
                "date": str(today_seoul() - timedelta(days=100)),
                "title": "지난 가을 소풍",
                "stops": [PLACE],
                "note": "",
                "start": "14:00",
                "completed": True,
            },
        },
    ]
    server.personal = []
    page.goto(origin + "/together/")
    expect(page.locator(".phone")).not_to_have_attribute("inert", "")
    expect(page.locator(".home-polaroid strong")).to_have_text(["하나", "두리"])
    expect(page.locator(".relationship-line")).not_to_contain_text("하나 · 두리")
    page.screenshot(path=output / f"home-{width}.png", full_page=True)
    expect(page.locator("[data-act=homePhoto]")).to_have_count(2)
    with page.expect_file_chooser() as chooser:
        page.locator("[data-act=homePhoto]").first.click()
    chooser.value.set_files({"name":"test.png", "mimeType":"image/png", "buffer":page.screenshot()})
    expect(page.locator("#confirm-couple-photo")).to_be_visible()
    page.evaluate("window.danduriBack()")
    page.locator(".profile-button[data-act=ourHome]").click()
    expect(page.locator("[data-act=feedbackInbox]")).to_have_count(0)
    page.locator("[data-act=profileFeedback]").click()
    page.locator("#profile-feedback textarea").fill("합성 계정 테스트")
    page.locator("#profile-feedback button[value=app]").click()
    expect(page.locator("#profile-feedback [role=status]")).to_contain_text("의견을 보냈어요")
    assert server.feedback == "합성 계정 테스트"
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=home]").click()
    page.locator("#plan-milestone").click()
    expect(page.locator("#couple-form input[name=date]")).to_have_value(
        str(today_seoul() + timedelta(days=2))
    )
    expect(page.locator("#couple-form input[name=title]")).to_have_value("우리 100일 데이트")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=home]").click()
    page.locator(".profile-button[data-act=ourHome]").click()
    page.locator("#page [data-act=sharedSpace]").click()
    expect(page.locator("#sheet [data-act=pastDateMemory]")).to_contain_text("지난 가을 소풍")
    page.locator("#sheet [data-act=pastDateMemory]").click()
    expect(page.locator("#sheet")).to_contain_text("지난 가을 소풍")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=home]").click()
    page.locator("#tabs [data-act=discover]").click()
    page.locator(".discover-search [data-act=explore]").click()
    page.locator("#j-more").click()
    page.locator("#place-search").fill("합성 카페")
    page.locator("#venue-form").get_by_role("button", name="검색", exact=True).click()
    expect(page.get_by_role("button", name="합성 카페 코스에 추가", exact=True)).to_be_visible()
    expect(page.get_by_role("button", name="지도 링크 저장", exact=True)).to_be_visible()
    page.locator("[data-venue-save]").first.click()
    expect(page.locator("[data-venue-save]").first).to_have_text("저장됨")
    assert [p["id"] for p in server.personal] == [PUBLIC["id"]]
    page.get_by_role("button", name="지도 링크 저장", exact=True).click()
    links = page.evaluate("JSON.parse(localStorage.getItem('danduri:kakao-links:v1'))")
    assert links == [{"id": "kakao-123456", "url": "https://place.map.kakao.com/123456"}]
    page.locator("[data-venue-locate]").first.click()
    pin = page.locator("#venue-map-view [data-place=semas-journeyCafe]")
    expect(pin).to_be_visible(timeout=18000)
    pin.click()
    page.screenshot(path=output / f"map-{width}.png")
    box = page.locator("#venue-map-view").bounding_box()
    x, y = box["x"] + 35, box["y"] + 60
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 40, y, steps=5)
    page.mouse.up()
    with page.expect_request(lambda r: r.url.endswith("/v1/couple") and r.method == "POST"
                             and r.post_data_json.get("action") == "venueSearch") as moved:
        page.locator("#venue-map-here").click()
    assert moved.value.post_data_json["lng"] < PUBLIC["lng"]
    assert moved.value.post_data_json["query"] == "합성 카페"
    expect(page.locator("#search-sort")).to_have_value("distance")
    expect(page.locator("#venue-map-view [data-place=semas-journeyCafe]")).to_be_visible(timeout=18000)
    expect(page.locator("#venue-map-card")).to_contain_text(PUBLIC["address"])
    expect(page.locator("#place-search")).to_have_value("합성 카페")
    page.locator("#venue-map-card button").click()
    expect(page.locator(".venue-result [data-venue-add]").first).to_have_text("코스에서 빼기")
    # Basket is the one bottom action bar, not a second overlay at the sticky title.
    basket=page.locator("#sheet > #venue-basket")
    expect(basket).to_be_in_viewport()
    header=page.locator("#sheet .sheet-head")
    header_box=header.bounding_box(); basket_box=basket.bounding_box()
    assert header_box["y"]+header_box["height"]<=basket_box["y"]+1
    page.locator("#sheet-body").evaluate("(e) => { e.scrollTop=e.scrollHeight; }")
    expect(basket).to_be_in_viewport()
    assert abs(basket.bounding_box()["y"]-basket_box["y"])<=1
    assert page.locator("#sheet [data-act=close]").bounding_box()["height"]>=44
    page.locator("#venue-map-toggle").click()
    page.locator("#venue-schedule").click()
    expect(page.locator("#tabs [data-act=plans]")).to_have_attribute("aria-current", "page")
    expect(page.locator("#couple-stops li")).to_have_count(1)
    expect(page.locator("#couple-stops")).to_contain_text(PUBLIC["name"])
    expect(page.locator("#date-suggest button")).to_be_visible()
    page.get_by_label("일정 이름", exact=True).fill("지도에서 시작한 데이트")
    page.get_by_text("두 사람 예상 비용", exact=True).click()
    page.locator('[data-stop-cost="0"]').fill("17500")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=home]").click()
    page.locator("#tabs [data-act=discover]").click()
    page.locator(".discover-search [data-act=explore]").click()
    page.locator("#j-more").click()
    page.locator("#place-search").fill("합성 카페")
    page.locator("#venue-form").get_by_role("button", name="검색", exact=True).click()
    page.get_by_role("button", name="합성 카페 코스에 추가", exact=True).click()
    page.locator("#venue-schedule").click()
    expect(page.locator("#tabs [data-act=plans]")).to_have_attribute("aria-current", "page")
    expect(page.locator("#couple-stops li")).to_have_count(1)
    expect(page.get_by_label("일정 이름", exact=True)).to_have_value("지도에서 시작한 데이트")
    expect(page.locator('[data-stop-cost="0"]')).to_have_value("17500")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=home]").click()
    page.locator("#tabs [data-act=discover]").click()
    page.locator(".discover-search [data-act=explore]").click()
    page.locator("#j-more").click()
    page.locator("#place-search").fill("합성 카페")
    page.locator("#venue-form").get_by_role("button", name="검색", exact=True).click()
    page.get_by_role("button", name="합성 카페 코스에 추가", exact=True).click()
    page.screenshot(path=output / f"search-{width}.png", full_page=True)
    page.locator("#venue-basket-toggle").click()
    expect(page.locator("#venue-basket-options")).to_be_visible()
    page.locator("#venue-create-course").click()
    page.locator("#venue-course-title").fill("둘만의 합성 코스")
    page.locator("#venue-save-course").click()
    expect(page.get_by_role("dialog", name="둘만의 합성 코스", exact=True)).to_be_visible()
    page.locator("[data-act=couplePlan]").click()
    pending = page.get_by_role("dialog", name="작성 중인 일정이 있어요")
    expect(pending).to_contain_text("지도에서 시작한 데이트")
    pending.get_by_role("button", name="작성 중인 일정 이어 쓰기").click()
    expect(page.get_by_label("일정 이름", exact=True)).to_have_value("지도에서 시작한 데이트")
    expect(page.locator('[data-stop-cost="0"]')).to_have_value("17500")
    page.evaluate("window.danduriBack()")
    page.locator("#page [data-act=plan]").filter(has_text="둘만의 합성 코스").click()
    page.locator("#sheet [data-act=couplePlan]").click()
    expect(pending).to_contain_text("지도에서 시작한 데이트")
    pending.get_by_role("button", name="임시 작성 지우고 계속하기").click()
    form = page.locator("#couple-form")
    form.get_by_label("일정 이름", exact=True).fill("사라지면 안 되는 일정")
    form.get_by_label("출발 시간", exact=True).fill("16:30")
    form.get_by_label("일정 메모", exact=True).fill("창가 자리")
    page.get_by_text("두 사람 예상 비용", exact=True).click()
    page.locator('[data-stop-cost="0"]').fill("42000")
    page.locator("#sheet [data-act=sharedPlans]").click()
    page.locator("#sheet").get_by_role("button", name="작성 중인 일정 이어 쓰기", exact=True).click()
    expect(page.get_by_label("일정 이름", exact=True)).to_have_value("사라지면 안 되는 일정")
    expect(page.get_by_label("출발 시간", exact=True)).to_have_value("16:30")
    expect(page.get_by_label("일정 메모", exact=True)).to_have_value("창가 자리")
    expect(page.locator('[data-stop-cost="0"]')).to_have_value("42000")
    page.screenshot(path=output / f"draft-{width}.png", full_page=True)
    url=page.url
    page.close()
    page=context.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    assert page.goto(url)
    assert page.evaluate("sessionStorage.length===0 || !Object.keys(sessionStorage).some(k=>k.startsWith('danduri:date-draft:'))")
    expect(page.get_by_role("heading", name="사라지면 안 되는 일정", exact=True)).to_be_visible()
    expect(page.locator(".j-summary")).to_contain_text("42,000원")
    expect(page.locator(".j-timeline")).to_contain_text(PUBLIC["name"])
    page.locator("#j-plan-save").click()
    expect(page.get_by_label("일정 이름", exact=True)).to_have_value("사라지면 안 되는 일정")
    expect(page.get_by_label("일정 메모", exact=True)).to_have_value("창가 자리")
    expect(page.get_by_label("출발 시간", exact=True)).to_have_value("16:30")
    page.screenshot(path=output / f"restored-{width}.png")
    page.get_by_role("button", name="저장하고 함께 보기", exact=True).click()
    expect(page.get_by_role("dialog", name="우리 캘린더", exact=True)).to_be_visible()
    saved = next(p for p in server.items if p.get("body", {}).get("title") == "사라지면 안 되는 일정")
    assert saved["body"]["stops"][0]["cost"] == 42000
    assert (
        page.evaluate("[...Object.keys(sessionStorage),...Object.keys(localStorage)].filter(k=>k.startsWith('danduri:date-draft:')).length")
        == 0
    )
    page.locator("#sheet [data-act=pastDates]").click()
    page.locator("#past-date-query").fill("없는 일정")
    expect(page.locator("#past-date-results")).to_contain_text("찾은 지난 데이트가 없어요")
    page.locator("#past-date-query").fill(PLACE["name"])
    expect(page.locator("#past-date-results")).to_contain_text("지난 가을 소풍")
    page.locator("[data-act=pastDateMemory]").click()
    expect(page.get_by_role("dialog", name="추억 기록")).to_contain_text("지난 가을 소풍")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=discover]").click()
    page.locator(".discover-search [data-act=saved]").click()

    def saved_detail():
        page.locator("#personal-place-list [data-act=detail]").filter(has_text="합성 카페").first.click()

    saved_detail()
    page.locator("[data-act=placeNote]").click()
    page.get_by_label("장소 메모").fill("창가가 좋아요")
    page.locator("[name=collection]").fill("기념일")
    page.locator("[name=visited]").check()
    page.get_by_role("button", name="기록 저장").click()
    expect(page.locator("#sheet")).to_contain_text("창가가 좋아요")
    page.reload()
    expect(page.locator("#personal-place-list")).to_contain_text("기념일")
    expect(page.locator("#personal-place-list")).to_contain_text("다녀옴")
    saved_detail()
    page.locator("[data-act=placeNote]").click()
    expect(page.get_by_label("장소 메모")).to_have_value("창가가 좋아요")
    page.get_by_label("장소 메모").fill("테라스도 좋아요")
    page.get_by_role("button", name="기록 저장").click()
    expect(page.locator("#sheet")).to_contain_text("테라스도 좋아요")
    page.locator("[data-act=placeNote]").click()
    page.locator("#place-note-delete").click()
    expect(page.locator("#sheet")).not_to_contain_text("테라스도 좋아요")
    page.get_by_text("주변 코스와 보관 관리", exact=True).click()
    page.locator("#sheet [data-act=nearbyCourse]").click()
    expect(page.locator("#sheet")).to_contain_text("이 계정에서는 자동 추천을 사용할 수 없어요")
    expect(page.locator("#ai-course")).to_have_count(0)
    expect(page.locator("#nearby-food")).to_be_visible()
    server.allowed = True
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=discover]").click()
    page.locator(".discover-search [data-act=saved]").click()
    saved_detail()
    page.get_by_text("주변 코스와 보관 관리", exact=True).click()
    page.locator("#sheet [data-act=nearbyCourse]").click()
    page.locator("#ai-course [name=budget]").fill("83500")
    food = page.locator("#nearby-food").select_option(index=2)[0]
    page.locator("#nearby-cafe").select_option(index=0)
    page.locator("[data-act=previewNearby]").click()
    expect(page.locator("#sheet")).to_contain_text("합성 카페")
    page.get_by_role("button", name="다시 고르기").click()
    expect(page.locator("#ai-course [name=budget]")).to_have_value("83500")
    expect(page.locator("#nearby-food")).to_have_value(food)
    expect(page.locator("#nearby-cafe")).to_have_value("")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=home]").click()
    page.locator("#tabs [data-act=discover]").click()
    page.locator("[data-find=events]").click()
    page.get_by_text("진행 중인 검증 행사", exact=True).click()
    page.locator("#event-save").click()
    page.locator("#event-plan").click()
    if page.locator("#add-new-plan").count():
        page.locator("#add-new-plan").click()
    expect(page.locator("#couple-stops")).to_contain_text("테스트 전시장")
    page.evaluate("window.danduriBack()")
    context.add_cookies([{"name": "test_movies", "value": "1", "url": origin}])
    page.locator("#tabs [data-act=discover]").click()
    page.locator("[data-find=movies]").click()
    page.reload()
    expect(page.locator("#events-period, #event-list")).to_have_count(0)
    page.get_by_role("button", name="검증용 장기 상영작", exact=False).click()
    page.locator("#movie-save").click()
    page.locator("#movie-plan").click()
    pending = page.get_by_role("dialog", name="작성 중인 일정이 있어요")
    expect(pending).to_contain_text("진행 중인 검증 행사")
    pending.get_by_role("button", name="임시 작성 지우고 계속하기").click()
    expect(page.locator("#couple-form input[name=title]")).to_have_value("검증용 장기 상영작 영화 데이트")
    expect(page.locator("#sheet")).not_to_contain_text("공식 행사 장소")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=discover]").click()
    page.locator(".discover-search [data-act=saved]").click()
    page.locator("[data-act=discoverySaves]").click()
    expect(page.locator("[data-discovery-remove]")).to_have_count(2)
    page.locator("[data-discovery-remove]").first.click()
    expect(page.locator("[data-discovery-remove]")).to_have_count(1)
    expect(page.locator("#sheet")).to_contain_text("진행 중인 검증 행사")
    page.locator("[data-discovery-plan]").click()
    if page.locator("#add-new-plan").count():
        page.locator("#add-new-plan").click()
    expect(page.locator("#couple-stops")).to_contain_text("테스트 전시장")
    # A failed connection must leave local navigation and search usable.
    server.mode = "error"
    page.goto(origin + "/together/")
    expect(page.locator("#connection-banner")).to_contain_text("지금은 함께 저장한 내용을 볼 수 없어요")
    page.locator("#tabs [data-act=discover]").click()
    page.locator(".discover-search [data-act=explore]").click()
    page.locator("#j-more").click()
    expect(page.locator("#place-search")).to_be_editable()
    page.screenshot(path=output / f"offline-{width}.png", full_page=True)
    assert not errors, errors
    context.close()
    print(
        f"PASS {width}px: anniversary, search, link-only storage, course, draft, reload, past dates, notes CRUD, AI denial, preview restoration, events, movies, offline",
        flush=True,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser-executable", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Journey, directory=ROOT / "shared"))
    server.mode, server.personal, server.items = "paired", [], []
    server.baseline, server.shell_phase, server.invite = {}, "original", ""
    server.posts, server.journey_day = [], None
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=args.browser_executable)
            for width in [320, 390]:
                run(browser, f"http://127.0.0.1:{server.server_port}", server, width, args.output)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
