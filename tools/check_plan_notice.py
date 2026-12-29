"""Two isolated paired sessions, loopback-only shared-plan notification regression."""
import argparse
import json
import time
from datetime import timedelta
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Event, Thread
from playwright.sync_api import sync_playwright, expect
from check_mobile import Fixtures, ROOT, PRIVATE, today_seoul


class Pair(Fixtures):
    def do_GET(self):
        if self.path != "/v1/couple":
            return super().do_GET()
        seat = int(self.cookie("seat"))
        people = [{"seat": 1, "nickname": "하나"}, {"seat": 2, "nickname": "두리"}]
        self.respond({"signed": True, "nickname": people[seat-1]["nickname"],
                      "personal": [{"id": PRIVATE["id"], "place": PRIVATE}] if seat == 1 else [],
                      "space": {"id": "test-space", "people": people, "seat": seat,
                                "dateExperience": True, "planDeletion": True, "items": self.server.items}})

    def do_POST(self):
        assert self.path == "/v1/couple"
        s = self.server
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        seat = int(self.cookie("seat"))
        s.actions.append((seat, data["action"]))
        assert seat == 1 and data["space"] == "test-space"
        if data["action"] == "plan":
            assert not s.items and data["revision"] == 0
            if len(s.actions) == 1:
                return self.respond({"error": "연결을 확인해 주세요."}, 503)
            assert s.release.wait(10)
            body = {k: data[k] for k in ("title", "date", "start", "stops", "note")}
            s.items.append({"id": data["id"], "kind": "plan", "revision": 1,
                            "updated": int(time.time()*1000), "body": dict(body, editedBy=seat)})
        else:
            assert data["action"] == "deletePlan" and data["id"] == s.items[0]["id"] and data["revision"] == 1
            s.items.clear()
        self.respond({"ok": True})


def run(browser, s, out, width, height):
    origin = f"http://127.0.0.1:{s.server_port}"
    s.items, s.actions, s.release = [], [], Event()
    errors = []

    def session(seat):
        context = browser.new_context(viewport=dict(width=width, height=height), is_mobile=True,
            has_touch=True, timezone_id="Asia/Seoul", reduced_motion="reduce", service_workers="block")
        context.add_cookies([dict(name="seat", value=str(seat), url=origin)])
        context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(6000)
        page.clock.install()
        page.goto(origin+"/together/")
        expect(page.locator(".phone")).not_to_have_attribute("inert", "")
        return page

    a, b = session(1), session(2)
    def shot(p, name):
        p.screenshot(path=out/f"{width}-{name}.png")

    def tap(p, selector):
        control = p.locator(selector)
        expect(control).to_be_visible()
        box = control.bounding_box()
        print(width, selector, round(box["width"]), round(box["height"]))
        control.tap()

    def sync():
        with b.expect_response(lambda r: r.url == origin+"/v1/couple" and r.request.method == "GET"):
            b.reload()
        expect(b.locator(".phone")).not_to_have_attribute("inert", "")

    tap(a, "#tabs [data-act=plans]")
    tap(a, ".date-start-primary")
    title = "두 사람의 나들이"
    a.get_by_label("일정 이름").fill(title)
    a.locator('[name=date]').fill(str(today_seoul()+timedelta(days=3)))
    a.locator('[name=start]').fill("15:30")
    a.get_by_text("저장한 장소에서 고르기").tap()
    a.locator("#couple-stop-select").select_option(PRIVATE["id"])
    save = "[name=savePlan]"
    tap(a, save)
    expect(a.locator(".plan-footer [role=status]")).not_to_have_text("")
    expect(a.get_by_label("일정 이름")).to_have_value(title)
    assert not s.items
    shot(a, "retry")
    tap(a, save)
    expect(a.locator(save)).to_be_disabled()
    box = a.locator(save).bounding_box()
    a.touchscreen.tap(box["x"]+50, box["y"]+20)
    expect(a.locator(save)).to_have_attribute("aria-busy", "true")
    s.release.set()
    expect(a.locator("#calendar-day-agenda")).to_contain_text(title)
    assert len(s.items) == 1 and s.actions == [(1, "plan")]*2
    shot(a, "saved")
    sync()
    tap(b, "#notification-toggle")
    notice = b.get_by_text("상대가 데이트 일정을 만들었어요", exact=True)
    expect(notice).to_be_visible()
    shot(b, "received")
    notice.tap()
    shot(b, "opened")
    print(width, "opened", b.locator("#sheet").inner_text()[:100])
    expect(b.locator("#date-day-status")).to_be_attached()
    expect(b.locator("#sheet")).to_contain_text("15:30")
    expect(b.locator("#sheet")).to_contain_text(PRIVATE["name"])
    tap(b, "#date-day-edit")
    expect(b.get_by_label("일정 이름")).to_have_value(title)
    b.evaluate("window.danduriBack()")
    expect(b.locator("#couple-form")).to_be_hidden()
    if b.locator("#sheet").is_visible():
        b.evaluate("window.danduriBack()")
    tap(b, "#notification-toggle")
    expect(notice).to_be_visible()
    tap(a, "#calendar-day-agenda [data-act=coupleEditPlan]")
    tap(a, "#plan-delete")
    tap(a, "#plan-delete-apply")
    expect(a.locator("#couple-form")).to_be_hidden()
    assert not s.items
    b.clock.run_for(3000)
    with b.expect_response(lambda r: r.url == origin+"/v1/couple" and r.request.method == "GET"):
        b.evaluate("window.danduriResume()")
    expect(b.locator(".notice-dot")).to_be_hidden()
    notice.tap()
    shot(b, "removed")
    expect(b.locator("#couple-form")).to_have_count(0)
    expect(b.get_by_text("일정을 찾을 수 없어요.", exact=True)).to_be_visible()
    assert s.actions == [(1, "plan"), (1, "plan"), (1, "deletePlan")] and not errors
    print("PASS", width, "retry, double tap, partner view, explicit edit, Back, stale notice", s.actions)
    for p in (a, b):
        p.context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser-executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Pair, directory=ROOT/"shared"))
    server.baseline, server.shell_phase, server.invite = {}, "original", ""
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=args.browser_executable)
            for w, h in ((320, 568), (390, 844)):
                run(browser, server, args.output, w, h)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
