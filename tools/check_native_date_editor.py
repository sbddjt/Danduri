"""Targeted Chromium mobile browser regression for the native date editor.

Uses only the isolated synthetic server and locally bundled UI. No live services.
"""
import argparse
import io
import json
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from check_mobile import Fixtures, ROOT, today_seoul


class RecordingFixtures(Fixtures):
    def do_POST(self):
        raw = self.rfile.read(int(self.headers["Content-Length"]))
        data = json.loads(raw)
        if self.path == "/v1/couple" and data.get("action") == "plan":
            self.server.saves.append(data)
        self.rfile = io.BytesIO(raw)
        super().do_POST()


def plan(count):
    return {"id": f"native-plan-{count}", "kind": "plan", "revision": 1, "body": {
        "title": f"{count}곳 검증 데이트", "date": str(today_seoul()), "start": "14:30", "note": "가상 메모",
        "stops": [{"id": f"semas-native{i}", "name": f"긴 한글 가상 장소 이름 {i} 정말 긴 이름",
                   "address": f"서울 마포구 연남동 테스트용 긴 가상 주소 {i}번길",
                   "area": "mapo", "group": "cafe", "source": "SEMAS", "lat": 37.56 + i * .0001, "lng": 126.92,
                   "minutes": i + 35, "cost": i * 1000} for i in range(count)]}}


def check_view(page, width, count):
    expect(page.locator("#couple-stops li")).to_have_count(count)
    expect(page.locator("#couple-stops .date-stop-copy small").first).to_contain_text("테스트용 긴 가상 주소")
    expect(page.locator("#sheet .date-editor-nav")).to_be_in_viewport()
    expect(page.locator("#sheet .plan-footer [name=savePlan]")).to_be_in_viewport()
    sizes = page.locator("#couple-stops [data-remove]").evaluate_all(
        "els=>els.map(e=>[e.getBoundingClientRect().width,e.getBoundingClientRect().height])")
    assert all(w >= 44 and h >= 44 for w, h in sizes), sizes
    assert page.evaluate("""() => {
        const body=document.querySelector('#sheet-body');
        return document.documentElement.scrollWidth<=innerWidth && body.scrollWidth<=body.clientWidth+1;
    }"""), width
    expect(page.locator("#date-place-add")).not_to_have_attribute("open", "")
    expect(page.get_by_label("장소 검색")).to_be_hidden()
    expect(page.locator("#couple-stops .j-move")).to_have_count(count)


def order(page):
    return page.locator("#couple-stops .date-stop-copy strong").all_text_contents()


def draft(page):
    return page.evaluate("""() => JSON.parse(localStorage.getItem('danduri:date-draft:test-space:1')||
        sessionStorage.getItem('danduri:date-draft:test-space:1')||'null')""")


def show_pair(page):
    page.locator("#couple-stops").scroll_into_view_if_needed()
    return page.locator("#couple-stops .j-grip").first, page.locator("#couple-stops li").nth(1)


def center(locator):
    box = locator.bounding_box()
    assert box, "Missing visible control"
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def touch_drag(session, start, finish, *, cancel=False):
    session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": start[0], "y": start[1]}]})
    for i in range(1, 8):
        p = [start[j] + (finish[j] - start[j]) * i / 7 for j in range(2)]
        session.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": p[0], "y": p[1]}]})
    session.send("Input.dispatchTouchEvent", {"type": "touchCancel" if cancel else "touchEnd", "touchPoints": []})


def stationary_edge(page, session, index, direction, *, cancel=False):
    """Real Chromium touch held at an inner viewport's edge without more moves."""
    grip = page.locator("#couple-stops .j-grip").nth(index)
    grip.evaluate("element=>element.scrollIntoView({block:'center'})")
    start = center(grip)
    body = page.locator("#sheet-body")
    box = body.bounding_box()
    assert box and box["y"] <= start[1] <= box["y"]+box["height"]
    finish = (start[0], box["y"] + (box["height"]-5 if direction > 0 else 5))
    before = body.evaluate("element=>element.scrollTop")
    window_scroll = page.evaluate("scrollY")
    original = order(page)
    snapshot = draft(page)
    session.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[{"x":start[0],"y":start[1]}]})
    for step in range(1,8):
        point = [start[j]+(finish[j]-start[j])*step/7 for j in range(2)]
        session.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":[{"x":point[0],"y":point[1]}]})
    # No additional move events. The visible rows must continue scrolling.
    at_edge = body.evaluate("element=>element.scrollTop")
    page.wait_for_function(
        "([before,direction])=>(document.querySelector('#sheet-body').scrollTop-before)*direction>45",
        arg=[at_edge,direction], timeout=3500)
    assert (body.evaluate("element=>element.scrollTop")-before)*direction>45
    assert order(page)==original and draft(page)==snapshot
    assert page.evaluate("scrollY")==window_scroll
    if cancel:
        session.send("Input.dispatchTouchEvent",{"type":"touchCancel","touchPoints":[]})
        stopped=body.evaluate("element=>element.scrollTop")
        page.wait_for_timeout(180)
        assert abs(body.evaluate("element=>element.scrollTop")-stopped)<=1
        assert order(page)==original and draft(page)==snapshot
        return
    # Drop on a fully visible, different stop near the center of the sheet.
    visible = page.locator("#couple-stops li").evaluate_all(
        """(rows,index)=>{
          const b=document.querySelector('#sheet-body').getBoundingClientRect();
          return rows.map((r,i)=>({i,rect:r.getBoundingClientRect()}))
            .filter(({i,rect})=>i!==index && rect.top>=b.top+18 && rect.bottom<=b.bottom-18)
            .map(({i,rect})=>({i,y:(rect.top+rect.bottom)/2}))
            .sort((a,b)=>Math.abs(a.y-(document.querySelector('#sheet-body').getBoundingClientRect().top+
                document.querySelector('#sheet-body').clientHeight/2))-Math.abs(b.y-(document.querySelector('#sheet-body').getBoundingClientRect().top+
                document.querySelector('#sheet-body').clientHeight/2)));
        }""", index)
    assert visible, "No visible target row after scrolling"
    target = visible[0]
    session.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":finish[0],"y":target["y"]}]})
    session.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
    expected=original[:]
    expected.insert(target["i"],expected.pop(index))
    assert order(page)==expected
    assert draft(page)["body"]["stops"]==[
        {p["name"]:p for p in snapshot["body"]["stops"]}[name] for name in expected]
    page.wait_for_timeout(100)
    assert page.evaluate("scrollY")==window_scroll


def run(browser, server, origin, width, height, output):
    server.items = [plan(count) for count in (1, 2, 10)]
    server.personal = []
    server.saves = []
    context = browser.new_context(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True,
                                  reduced_motion="reduce", timezone_id="Asia/Seoul", service_workers="block")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    page.goto(origin+"/together/")
    expect(page.locator(".phone")).not_to_have_attribute("inert", "")
    page.locator("#tabs [data-act=plans]").click()
    page.locator("#page [data-act=sharedPlans]").click()

    def edit(count):
        page.locator(f'#sheet [data-act="coupleEditPlan"][data-id="native-plan-{count}"]').click()
        warning = page.get_by_role("dialog", name="작성 중인 일정이 있어요")
        if warning.is_visible():
            warning.get_by_role("button", name="임시 작성 지우고 계속하기").click()
        expect(page.get_by_role("dialog", name="데이트 일정 수정")).to_be_visible()
        check_view(page, width, count)

    edit(1)
    expect(page.locator("#couple-stops .j-grip")).to_be_hidden()
    page.locator("#couple-stops [data-remove]").click()
    expect(page.locator("#date-place-add")).to_have_attribute("open", "")
    expect(page.get_by_label("장소 검색")).to_be_focused()
    expect(page.get_by_role("button", name="되돌리기", exact=True)).to_be_visible()
    page.get_by_role("button", name="되돌리기", exact=True).click()
    expect(page.locator("#couple-stops li")).to_have_count(1)
    assert draft(page)["body"]["stops"][0]["minutes"] == 35
    assert server.saves == []
    page.locator("#sheet .date-editor-nav [data-act=dateCalendarBack]").click()

    edit(2)
    first, second = show_pair(page)
    original = order(page)
    # Persistent controls are hidden; tap opens one explicit reorder row.
    expect(page.locator("#couple-stops .j-move").first).to_be_hidden()
    first.click()
    expect(first).to_have_attribute("aria-expanded", "true")
    expect(page.locator("#couple-stops .j-move").first).to_be_visible()
    page.screenshot(path=output / f"date-editor-{width}-reorder-menu.png", animations="disabled")
    page.locator("#couple-stops .j-move").first.get_by_role("button", name=original[0]+" 아래로").click()
    expect(page.locator("#couple-stops .date-stop-copy strong").first).to_have_text(original[1])
    expect(page.locator("#couple-stops .j-grip").nth(1)).to_be_focused()
    page.locator("#couple-stops .j-grip").nth(1).press("Alt+ArrowUp")
    assert order(page) == original
    # Chromium emits actual touch/pointer events for drag, cancel and out-of-list drop.
    cdp = context.new_cdp_session(page)
    first, second = show_pair(page)
    touch_drag(cdp, center(first), center(second))
    expect(page.locator("#couple-stops .date-stop-copy strong").first).to_have_text(original[1])
    assert draft(page)["body"]["stops"][1]["cost"] == 0
    expected = order(page)
    first, second = show_pair(page)
    touch_drag(cdp, center(first), center(second), cancel=True)
    assert order(page) == expected
    first, second = show_pair(page)
    touch_drag(cdp, center(first), center(page.locator("#sheet-title")))
    assert order(page) == expected
    assert server.saves == []
    page.locator("#sheet .date-editor-nav [data-act=dateCalendarBack]").click()

    edit(10)
    page.screenshot(path=output / f"date-editor-{width}-full.png", animations="disabled")
    # All ten must remain accessible without horizontal clipping. Reorder and
    # preserve every place's budget/visit metadata, then return and resume.
    first, _ = show_pair(page)
    first.press("Alt+ArrowDown")
    data = draft(page)["body"]["stops"]
    assert len(data) == 10
    assert data[0]["id"] == "semas-native1" and data[0]["cost"] == 1000 and data[0]["minutes"] == 36
    assert data[1]["id"] == "semas-native0" and data[1]["cost"] == 0
    if width == 320:
        original_data = {p["id"]:p for p in data}
        stationary_edge(page, cdp, 0, 1)
        stationary_edge(page, cdp, 9, -1)
        stationary_edge(page, cdp, 0, 1, cancel=True)
        data = draft(page)["body"]["stops"]
        assert {p["id"]:p for p in data} == original_data
        assert server.saves == []
    page.locator("#sheet .date-editor-nav [data-act=dateCalendarBack]").click()
    page.get_by_role("button", name="작성 중인 일정 이어 쓰기").click()
    expect(page.locator("#couple-stops li")).to_have_count(10)
    assert draft(page)["body"]["stops"] == data
    page.locator("#date-place-add > summary").click()
    expect(page.get_by_label("장소 검색")).to_be_visible()
    page.locator("#date-place-add > summary").click()
    expect(page.get_by_label("장소 검색")).to_be_hidden()
    assert server.saves == []
    page.get_by_role("button", name="저장하고 함께 보기").click()
    expect(page.get_by_role("dialog", name="우리 캘린더")).to_be_visible()
    assert len(server.saves) == 1
    assert server.saves[0]["stops"] == data
    assert not errors, errors
    context.close()
    print(f"PASS: {width}×{height} native editor layout, 1/2/10 places, keyboard, touch, cancel, scoped draft, save", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser-executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(RecordingFixtures, directory=ROOT/"shared"))
    server.mode, server.invite, server.baseline, server.shell_phase = "paired", "", {}, "original"
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        origin = f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=args.browser_executable)
            for width, height in ((320,568),(360,800),(390,844)):
                run(browser, server, origin, width, height, args.output)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
