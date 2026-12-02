"""Run the shared mobile UI against isolated HTTP fixtures with Playwright."""

import argparse
import json
import mimetypes
import subprocess
from datetime import date, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import sleep
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
PLACE = {"id": "pin-test-cafe", "name": "검증용 카페", "area": "hongdae", "group": "cafe",
         "lat": 37.55, "lng": 126.92, "address": "검증용 도로 10"}
CODE = "f" * 48


class Fixtures(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def respond(self, value, status=200):
        raw = json.dumps(value, ensure_ascii=False).encode()
        self.send_payload(raw, "application/json", status)

    def send_payload(self, raw, content_type, status=200):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        try:
            self.wfile.write(raw)
        except ConnectionError:
            pass  # Navigating away can cancel a response.

    def do_GET(self):
        path = urlparse(self.path).path
        baseline = self.server.baseline.get(path)
        if baseline is not None:
            return self.send_payload(baseline, mimetypes.guess_type(path)[0] or "text/html")
        if path == "/together/web-app.js":
            source = (ROOT / "shared/together/web-app.js").read_bytes()
            raw = source.replace(b'location.hostname.endsWith(".onrender.com")', b'location.hostname === "127.0.0.1"')
            self.send_payload(raw, "text/javascript")
        elif path == "/v1/couple":
            mode = self.server.mode
            if mode == "slow":
                sleep(1)
            if mode == "error":
                return self.respond({"detail": "unavailable"}, 503)
            if mode in {"paired", "slow"}:
                return self.respond({"signed": True, "nickname": "하나", "personal": [{"place": PLACE}],
                    "space": {"id": "test-space", "seat": 1, "planDeletion": True,
                              "people": [{"seat": 1, "nickname": "하나"}, {"seat": 2, "nickname": "두리"}],
                              "items": [{"kind": "heart", "id": "pin-test-cafe~1", "revision": 1,
                                         "body": {"place": PLACE, "seat": 1}},
                                        {"kind": "plan", "id": "test-plan", "revision": 1,
                                         "body": {"title": "우리 일정", "date": str(date.today()), "start": "14:00",
                                                  "stops": [{**PLACE, "minutes": 30, "cost": -1}]}}]}})
            self.respond({"signed": mode == "solo", "nickname": "하나", "space": None, "personal": []})
        elif path == "/v1/social/profile":
            self.respond({"nickname": "하나", "avatar": "", "provider": "kakao", "existing": False})
        elif path == "/v1/social/couple-invitation":
            self.respond({"invite": self.server.invite})
        elif path == "/v1/events":
            today = date.today()
            sample = {"venue": "테스트 전시장", "district": "종로구", "kind": "전시", "price": "무료", "free": True,
                      "url": "https://culture.seoul.go.kr/"}
            self.respond({"status": "ok", "events": [
                {**sample, "id": "running", "title": "진행 중인 검증 행사", "start": str(today), "end": str(today)},
                {**sample, "id": "upcoming", "title": "예정된 검증 행사", "start": str(today + timedelta(days=2)),
                 "end": str(today + timedelta(days=3))},
                {**sample, "id": "over", "title": "종료된 검증 행사", "start": "2026-01-01", "end": "2026-01-01"}]})
        else:
            try:
                super().do_GET()
            except ConnectionError:
                pass  # Navigating away can cancel static asset transfers.

    def do_POST(self):
        payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/v1/social/finish":
            assert payload["consent"] == "2026-12-social-v1"
            self.server.mode = "solo"
        if self.path == "/v1/social/couple-invitation":
            self.server.invite = payload["invite"]
        if payload.get("action") == "socialOptions":
            return self.respond({"providers": ["kakao"]})
        if payload.get("action") == "socialInvitePreview":
            return self.respond({"ok": payload["code"] == CODE, "nickname": "두리"})
        if payload.get("action") == "socialManage":
            return self.respond({"ok": True, "partner": {"nickname": "두리"}, "providers": ["kakao"]})
        self.respond({"ok": True, "items": [], "posts": []})


def mobile_flow(browser, origin, server, options, shots=None):
    context = browser.new_context(**options, reduced_motion="reduce")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    home = origin + "/together/"

    def shot(name):
        if shots:
            page.screenshot(path=shots / f"{name}.png", animations="disabled")

    for mode in ("slow", "error", "guest"):
        server.mode = mode
        page.goto(home, wait_until="domcontentloaded")
        if mode == "slow":
            expect(page.locator("#session-startup")).to_be_visible()
            expect(page.locator("#welcome")).to_be_hidden()
            shot("00-session")
            expect(page.get_by_role("heading", name="홈")).to_be_visible()
            expect(page.locator("#session-startup")).to_be_hidden()
        elif mode == "error":
            expect(page.get_by_text("연결을 확인해 주세요.", exact=True)).to_be_visible()
            expect(page.locator("#welcome")).to_be_hidden()
            page.locator("#session-browse").click()
            expect(page.get_by_role("heading", name="홈")).to_be_visible()
        else:
            expect(page.locator("#welcome-login")).to_be_visible()
            assert page.locator("#welcome-login").bounding_box()["height"] >= 44
            shot("01-welcome")
            page.locator("#welcome-login").click()
            expect(page.get_by_role("button", name="카카오 로그인")).to_be_visible()
            shot("02-login")

    page.goto(home + "?social=canceled")
    expect(page.get_by_text("로그인이 취소됐어요.", exact=True)).to_be_visible()
    server.invite = CODE
    page.goto(home + "?social=continue")
    expect(page.get_by_label("닉네임")).to_have_value("하나")
    expect(page.get_by_role("link", name="이용약관")).to_have_attribute("href", "./social-policy.html#terms")
    expect(page.get_by_role("link", name="개인정보 처리방침")).to_be_visible()
    assert "가입 코드" not in page.locator("#sheet").inner_text()
    shot("03-signup")
    page.get_by_role("checkbox").check()
    page.get_by_role("button", name="가입하기", exact=True).click()
    expect(page.locator("#sheet").get_by_text("두리", exact=False).first).to_be_visible()
    shot("04-invite")
    server.invite = ""
    server.mode = "paired"
    page.goto(home)
    expect(page.get_by_role("heading", name="홈")).to_be_visible()
    shot("05-home")
    page.locator("#tabs [data-act=events]").click()
    expect(page.get_by_text("진행 중인 검증 행사")).to_be_visible()
    expect(page.get_by_text("종료된 검증 행사")).to_have_count(0)
    page.locator("#events-period").select_option("upcoming")
    expect(page.get_by_text("예정된 검증 행사")).to_be_visible()
    expect(page.get_by_text("진행 중인 검증 행사")).to_have_count(0)
    page.locator("#events-period").select_option("all")
    shot("06-events")
    page.locator("#tabs [data-act=saved]").click()
    expect(page.get_by_text("내 장소", exact=True)).to_be_visible()
    shot("07-saved")
    page.locator('#page [data-act="couplePlace"]').first.click()
    expect(page.locator("#sheet").get_by_text("검증용 도로 10", exact=False).first).to_be_visible()
    shot("12-place")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=plans]").click()
    expect(page.get_by_text("우리 일정", exact=True)).to_be_visible()
    shot("08-dates")
    page.get_by_text("우리 일정", exact=True).click()
    expect(page.locator('input[name="start"]')).to_have_value("14:00")
    shot("09-edit-date")
    page.goto(home)
    page.locator(".profile-button").click()
    expect(page.get_by_text("커플 연결됨")).to_be_visible()
    shot("10-profile")
    page.goto(home)
    page.locator('#page [data-act="import"]').click()
    expect(page.get_by_role("heading", name="인스타에서 담기")).to_be_visible()
    page.locator("#ig-url").focus()
    shot("11-import")
    page.evaluate("window.danduriBack()")
    expect(page.locator("#sheet")).to_be_hidden()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if shots:
        page.wait_for_function("navigator.serviceWorker.controller !== null")
        assert page.evaluate("caches.keys()") == ["danduri-shell-v10"]
        context.set_offline(True)
        page.goto(home)
        expect(page.get_by_text("오프라인", exact=False).first).to_be_visible()
        expect(page.get_by_role("heading", name="홈")).to_be_visible()
        shot("13-offline")
        context.set_offline(False)
        server.mode = "guest"
        page.goto(home)
        expect(page.locator("#welcome-login")).to_be_visible()
    assert not errors, errors
    context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--compare-ref", help="Git revision used to capture the previous login startup")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    mimetypes.add_type("application/manifest+json", ".webmanifest")
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Fixtures, directory=ROOT / "shared"))
    server.mode, server.invite, server.baseline = "guest", "", {}
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            chromium = playwright.chromium.launch(channel="chrome")
            for name, width, height in (("small", 320, 568), ("phone", 390, 844), ("landscape", 844, 390)):
                mobile_flow(chromium, origin, server, {"viewport": {"width": width, "height": height},
                            "is_mobile": True, "has_touch": True}, args.output if name == "phone" else None)
                print(f"Chromium {width}x{height}: signup, restore, invite, filters and navigation passed.", flush=True)
            if args.compare_ref:
                server.mode = "slow"
                server.baseline = {"/together/" + ("" if name == "index.html" else name): subprocess.check_output(
                    ["git", "show", f"{args.compare_ref}:shared/together/{name}"], cwd=ROOT)
                    for name in ("index.html", "pocket.js", "pocket.css")}
                page = chromium.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                                         has_touch=True, reduced_motion="reduce")
                page.goto(origin + "/together/", wait_until="domcontentloaded")
                expect(page.locator("#welcome-login")).to_be_visible()
                page.screenshot(path=args.output / "before-session.png", animations="disabled")
                page.context.close()
                server.baseline = {}
            chromium.close()
            webkit = playwright.webkit.launch()
            mobile_flow(webkit, origin, server, playwright.devices["iPhone 13"])
            print("WebKit iPhone 13: signup, restore, invite, filters and navigation passed.")
            webkit.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
