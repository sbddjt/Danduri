"""Real mobile DOM fixture for authenticated cold-start feedback.

Hold a synthetic local HTTP session response while advancing the browser clock;
never contact Render, Kakao or a real account. Timings are fixture-only.
"""
import argparse
import json
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Event, Thread
from time import monotonic
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect
from check_mobile import Fixtures, ROOT


class HoldingFixtures(Fixtures):
    def do_GET(self):
        if urlparse(self.path).path == "/v1/couple":
            self.server.received += 1
            self.server.entered.set()
            if not self.server.release.wait(100):
                return self.respond({"detail": "fixture_timeout"}, 503)
            if self.server.mode == "failed":
                return self.respond({"detail": "unavailable"}, 503)
            if self.server.mode == "guest":
                return self.respond({"signed": False})
            return self.respond({
                "signed": True, "nickname": "합성하나", "personal": [],
                "space": {"id": "fixture", "seat": 1, "people": [
                    {"seat": 1, "nickname": "합성하나"}, {"seat": 2, "nickname": "합성두리"}],
                    "items": []},
            })
        return super().do_GET()


def run(browser, server, origin, output, width, height, delay, outcome):
    server.mode = outcome
    server.release.clear()
    server.entered.clear()
    server.received = 0
    context = browser.new_context(viewport={"width": width, "height": height},
                                  is_mobile=True, has_touch=True, service_workers="block",
                                  reduced_motion="reduce")
    context.route("**/*", lambda route: route.continue_()
                  if route.request.url.startswith(origin+"/") else route.abort())
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.install()
    # Subscribe before navigation. Blocking the synchronous Playwright thread
    # with Event.wait prevents the intercepted request from reaching the server.
    with page.expect_request(lambda request: request.url == origin+"/v1/couple" and
                             request.method == "GET", timeout=10000):
        page.goto(origin+"/together/", wait_until="domcontentloaded")
    deadline = monotonic()+5
    while not server.entered.is_set() and monotonic() < deadline:
        # Pump Playwright events while the local fixture acknowledges arrival.
        page.wait_for_timeout(10)
    assert server.entered.is_set(), "No initial session request reached fixture"
    start = page.evaluate("performance.now()")
    welcome = page.locator("#welcome")
    status = page.locator("#welcome-status")
    phone = page.locator(".phone")
    assert server.received == 1
    assert phone.get_attribute("inert") is not None
    expect(page.locator(".welcome-art svg")).to_be_visible()
    expect(page.locator(".welcome-actions")).to_be_hidden()
    expect(welcome.locator("button:visible")).to_have_count(0)
    expect(page.locator("#page")).not_to_contain_text("합성하나")
    expect(page.locator("#connection-banner")).to_have_count(0)
    expect(status).to_have_text("")
    art = page.locator(".welcome-art").bounding_box()
    if delay >= 5000:
        page.clock.run_for(3000)
        expect(status).to_have_text("")
        expect(phone).to_have_attribute("inert", "")
        expect(welcome.locator("button:visible")).to_have_count(0)
        page.clock.run_for(2100)
        expect(status).to_contain_text("연결을 확인하고 있어요")
        expect(status).to_contain_text("오랜만에 열면 조금 더 걸릴 수 있어요")
        expect(status).to_be_visible()
        expect(page.locator(".welcome-actions")).to_be_hidden()
        expect(page.locator("#page")).not_to_contain_text("합성하나")
        expect(page.locator("#connection-banner")).to_have_count(0)
        # The hint shares the reserved login area rather than shifting the art.
        current = page.locator(".welcome-art").bounding_box()
        assert abs(current["y"]-art["y"]) <= 1 and abs(current["height"]-art["height"]) <= 1
        if delay > 5100:
            page.clock.run_for(delay-5100)
        page.screenshot(path=output/f"held-{width}-{delay}-{outcome}.png")
    elif delay:
        page.clock.run_for(delay)
        expect(status).to_have_text("")
    assert server.received == 1
    expect(phone).to_have_attribute("inert", "")
    assert not page.locator("#connection-banner").count()
    released = page.evaluate("performance.now()")
    server.release.set()
    if outcome == "guest":
        expect(welcome.locator("button[data-social=kakao]")).to_be_visible()
        expect(phone).to_have_attribute("inert", "")
        expect(welcome).to_be_visible()
    else:
        expect(welcome).to_be_hidden(timeout=10000)
        expect(phone).not_to_have_attribute("inert", "")
    settled = page.evaluate("performance.now()")
    expect(status).to_have_text("")
    if outcome == "signed":
        expect(page.get_by_text("합성하나 · 합성두리", exact=True)).to_be_visible()
        assert server.received == 1
        page.clock.run_for(3000)
        with page.expect_response(lambda response: urlparse(response.url).path == "/v1/couple" and
                                  response.request.method == "GET"):
            page.evaluate("window.danduriResume()")
        page.wait_for_function("!document.querySelector('.phone').inert")
        # No welcome/late status on ordinary warm refresh.
        expect(welcome).to_be_hidden()
        expect(status).to_have_text("")
        assert server.received == 2
    if outcome == "failed":
        expect(page.locator("#connection-banner")).to_contain_text("지금은 함께 저장한 내용을 볼 수 없어요")
        server.mode = "signed"
        page.get_by_role("button",name="연결 다시 시도",exact=True).click()
        expect(page.get_by_text("합성하나 · 합성두리",exact=True)).to_be_visible()
        expect(status).to_have_text("")
        assert server.received == 2
    assert not errors, errors
    context.close()
    return {"viewport": f"{width}×{height}", "outcome":outcome,
            "target_held_ms":delay,"fixture_held_ms":round(released-start),
            "fixture_settle_ms":round(settled-released),"gets":server.received}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser-executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1",0),partial(HoldingFixtures,directory=ROOT/"shared"))
    server.baseline,server.shell_phase,server.invite = {}, "original", ""
    server.entered,server.release=Event(),Event()
    Thread(target=server.serve_forever,daemon=True).start()
    measurements=[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=args.browser_executable)
            origin=f"http://127.0.0.1:{server.server_port}"
            for delay in (0,1000,5000,30000,60000):
                measurements.append(run(browser,server,origin,args.output,320,568,delay,"signed"))
            for outcome in ("failed","guest"):
                measurements.append(run(browser,server,origin,args.output,390,844,30000,outcome))
            browser.close()
    finally:
        server.release.set()
        server.shutdown();server.server_close()
    print(json.dumps(measurements,ensure_ascii=False,indent=2))
    (args.output/"startup-fixture-metrics.json").write_text(json.dumps(measurements,ensure_ascii=False,indent=2),encoding="utf8")


if __name__=="__main__":
    main()
