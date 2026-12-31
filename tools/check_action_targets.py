"""Check mobile touch targets, including clipped content inside scroll containers."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright
from check_mobile import discover_route, Fixtures, ROOT, PLACE, PRIVATE, today_seoul


def run(browser, server, output, width, height):
    server.mode, server.personal = "paired", [dict(id=PRIVATE["id"], place=PRIVATE)]
    server.items = [dict(kind="plan", id="today", revision=1, body=dict(
        title="우리 일정", date=str(today_seoul()), start="14:00", stops=[PLACE], note=""))]
    origin = f"http://127.0.0.1:{server.server_port}"
    context = browser.new_context(viewport=dict(width=width, height=height), is_mobile=True,
        has_touch=True, timezone_id="Asia/Seoul", reduced_motion="reduce", service_workers="block")
    context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(origin+"/together/")
    expect(page.locator(".phone")).not_to_have_attribute("inert", "")

    def target(selector, scroll=False):
        item = page.locator(selector)
        expect(item).to_be_visible()
        if scroll:
            item.evaluate("e => e.scrollIntoView({block:'center',behavior:'instant'})")
        box = item.bounding_box()
        assert box and min(box["height"], box["width"]) >= 44, (selector, box)
        assert 0 <= box["x"] <= width-box["width"] and 0 <= box["y"] <= height-box["height"], (selector, box)
        assert item.evaluate("""e => {
            const b=e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
        }"""), selector
        print(width, selector, box)
        return item

    target("#edit-home-since")
    target("#page [data-act=dateDay]").tap()
    target(".date-visit-list .chip", True)
    target("#date-day-refresh", True)
    page.evaluate("window.danduriBack()")
    target("#tabs [data-act=plans]").tap()
    target("#page [data-act=sharedPlans]", True).tap()
    target("#sheet [data-act=pastDates]", True).tap()
    expect(page.locator("#past-date-query")).to_be_visible()
    page.evaluate("window.danduriBack()")
    for tab in ("home", "discover", "assistant", "plans", "memories"):
        target(f"#tabs [data-act={tab}]")
    target("#tabs [data-act=discover]").tap()
    target("#discover-root-search button[type=submit]", True)
    target("#tabs [data-act=assistant]").tap()
    target("#discover-search-form button[type=submit]", True)
    target("#tabs [data-act=discover]").tap()
    discover_route(page, "saved")
    target("[data-act=mapLinkImport]", True).tap()
    expect(page.get_by_role("dialog", name="지도 링크 가져오기")).to_be_visible()
    page.evaluate("window.danduriBack()")
    target("#tabs [data-act=discover]").tap()
    discover_route(page, "explore")
    expect(page.locator(".j-pick").first).to_be_visible()
    for button in page.locator("#j-query button").all():
        expect(button).to_be_in_viewport(ratio=1)
    field = page.locator("#j-query input")
    field.fill("카페")
    target("#j-reset").tap()
    expect(field).to_have_value("")
    expect(field).to_be_focused()
    page.screenshot(path=output/f"map-{width}.png")
    target(".j-filters [data-act=saved]").tap()
    expect(page.locator("#personal-place-list")).to_be_visible()
    assert not errors, errors
    print("PASS", width, "touch targets, footer clearance, reset and saved")
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser-executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Fixtures, directory=ROOT/"shared"))
    server.baseline, server.shell_phase, server.invite, server.posts = {}, "original", "", []
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=args.browser_executable)
            for w, h in ((320, 568), (360, 800), (390, 844)):
                run(browser, server, args.output, w, h)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
