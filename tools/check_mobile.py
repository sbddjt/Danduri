"""Run the shared mobile UI against isolated HTTP fixtures with Playwright."""

import argparse
import base64
import json
from hashlib import sha256
import mimetypes
import re
import subprocess
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from pathlib import Path
from threading import Event, Thread
from time import sleep
from time import time, monotonic
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


def wait_for_page_condition(page, predicate, timeout_ms=30000):
    """Poll an explicit browser function without string-eval in injected helpers.

    WebKit can reject Playwright wait_for_function under strict script-src self.
    Keep the same predicate and deadline; a false final value still fails QA.
    """
    deadline = monotonic() + timeout_ms / 1000
    while True:
        if page.evaluate(predicate):
            return
        remaining_ms = (deadline - monotonic()) * 1000
        if remaining_ms <= 0:
            raise AssertionError(f"Browser condition did not become true within {timeout_ms} ms: {predicate}")
        page.wait_for_timeout(min(50, remaining_ms))


def discover_route(page, destination):
    """Navigate through direct Discover actions; AI routes are tested separately."""
    page.locator(f'#page .personal-row[data-act="{destination}"]').click()



ROOT = Path(__file__).resolve().parents[1]
PLACE = {"id": "pin-test-cafe", "name": "검증용 카페", "area": "hongdae", "group": "cafe",
         "lat": 37.55, "lng": 126.92, "address": "검증용 도로 10"}
PRIVATE = {**PLACE, "id": "pin-private", "name": "내가 찾은 식당", "group": "food"}
DISCOVERY = {**PLACE, "id": "semas-testRestaurant", "name": "새로 찾은 식당", "group": "food",
             "source": "SEMAS", "address": "서울 마포구 검증로 18"}
TEST_PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAsICAoIBwsKCQoNDAsNERwSEQ8PESIZGhQcKSQrKigkJyctMkA3LTA9MCcnOEw5PUNFSElIKzZPVU5GVEBHSEX/2wBDAQwNDREPESESEiFFLicuRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUX/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDJooopn0h//9k="

SEARCH_CAFE = {"id": "semas-testCafe", "name": "검증용 연남 카페", "area": "hongdae", "group": "cafe",
               "lat": 37.565, "lng": 126.923, "address": "서울 마포구 검증로 7", "source": "SEMAS"}
CODE = "f" * 48
EVENT_POSTER = "./photos/anguk-craft-museum.webp"
EVENT_BOOKING = "https://yeyak.seoul.go.kr/web/reservation/selectReservView.do?rsv_svc_id=S261020143521956865"


def today_seoul():
    return datetime.now(timezone(timedelta(hours=9))).date()


class Fixtures(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def cookie(self, key):
        values = SimpleCookie(self.headers.get("Cookie", ""))
        return values[key].value if key in values else ""

    def respond(self, value, status=200, cookie=""):
        raw = json.dumps(value, ensure_ascii=False).encode()
        self.send_payload(raw, "application/json", status, cookie)

    def send_payload(self, raw, content_type, status=200, cookie=""):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(raw)))
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        try:
            self.wfile.write(raw)
        except ConnectionError:
            pass  # Navigating away can cancel a response.

    @staticmethod
    def web_app():
        return (ROOT / "shared/together/web-app.js").read_bytes().replace(
            b'location.hostname.endsWith(".onrender.com")', b'location.hostname === "127.0.0.1"')

    @staticmethod
    def updated_compat():
        return (ROOT / "shared/together/compat.js").read_bytes() + b"\nwindow.fixtureShellUpdated = true; document.documentElement.dataset.fixtureShellUpdated = 1;"

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/fixture-update-hold" and getattr(self.server, "update_hold", None):
            self.server.update_started.set()
            released = self.server.update_hold.wait(20)
            return self.respond({"released": released})
        baseline = self.server.baseline.get(path)
        if baseline is not None:
            return self.send_payload(baseline, mimetypes.guess_type(path)[0] or "text/html")
        if path == "/together/web-app.js":
            self.send_payload(self.web_app(), "text/javascript")
        elif path == "/together/shell-assets.js":
            source = (ROOT / "shared/together/shell-assets.js").read_text(encoding="utf-8")
            manifest = json.loads(source.split("self.DANDURI_SHELL = ",1)[1].strip().removesuffix(";"))
            manifest["assets"]["web-app.js"] = sha256(self.web_app()).hexdigest()
            if self.server.shell_phase in {"mixed", "complete"}:
                manifest["revision"] = "update-fixture"
                manifest["assets"]["compat.js"] = sha256(self.updated_compat()).hexdigest()
            self.send_payload(("self.DANDURI_SHELL = " + json.dumps(manifest) + ";").encode(), "text/javascript")
        elif path == "/together/web-worker.js" and self.server.shell_phase != "original":
            worker = (ROOT / "shared/together/web-worker.js").read_bytes()
            worker = (worker.replace(b"danduri-shell-v70-", b"danduri-shell-v29-")
                      if self.server.shell_phase == "previous" else worker + b"\n// Update fixture")
            self.send_payload(worker, "text/javascript")
        elif path == "/together/compat.js" and self.server.shell_phase in {"mixed", "complete"}:
            payload = self.updated_compat()
            if self.server.shell_phase == "mixed":
                payload += b"\n// Asset from a different release"
            self.send_payload(payload, "text/javascript")
        elif path == "/v1/couple":
            mode = self.cookie("test_session") or self.server.mode
            if mode in {"slow", "cold"}:
                sleep(1 if mode == "slow" else 5)
            if mode == "error":
                return self.respond({"detail": "unavailable"}, 503)
            if mode in {"paired", "slow", "cold"}:
                return self.respond({"signed": True, "nickname": "하나", "personal": self.server.personal,
                    "space": {"id": "test-space", "seat": 1, "planDeletion": True, "dateExperience": True,
                              "people": [{"seat": 1, "nickname": "하나"}, {"seat": 2, "nickname": "두리"}],
                              "items": self.server.items}})
            self.respond({"signed": mode == "solo", "nickname": "하나", "space": None, "personal": []})
        elif path == "/v1/social/kakao/start":
            self.send_response(302)
            self.send_header("Location", "/together/?social=continue")
            self.end_headers()
        elif path == "/v1/social/profile":
            self.respond({"nickname": "하나", "avatar": "", "provider": "kakao", "existing": False})
        elif path == "/v1/social/couple-invitation":
            self.respond({"invite": self.cookie("test_invite") or self.server.invite})
        elif path == "/v1/events":
            today = today_seoul()
            sample = {"venue": "테스트 전시장", "district": "종로구", "kind": "전시", "price": "무료", "free": True,
                      "url": "https://culture.seoul.go.kr/"}
            self.respond({"status": "ok", "box_office": {"day": str(today - timedelta(days=1)), "movies": [
                {"id": "20261807", "title": "검증용 장기 상영작", "audience": 2800, "total": 31000,
                 "image": EVENT_POSTER, "genres": "애니메이션", "runtime": "92", "rank": 4},
                {"id": "20261808", "title": "검증용 포스터 미등록작", "audience": 120, "rank": 5}
            ]} if self.cookie("test_movies") else None, "movies": [
                {"id": 1, "title": "검증용 상영작", "summary": "공식 영화 소개", "image": EVENT_POSTER, "rating": 8.4, "votes": 355,
                 "url": "https://www.themoviedb.org/movie/1?language=ko-KR"}
            ] if self.cookie("test_movies") else [], "events": [
                {**sample, "id": "upcoming", "title": "예정된 검증 행사", "start": str(today + timedelta(days=2)),
                 "end": str(today + timedelta(days=3)), "kind": "공연·기타"},
                {**sample, "id": "running", "title": "진행 중인 검증 행사", "start": str(today), "end": str(today),
                 "image": EVENT_POSTER, "booking_url": EVENT_BOOKING, "hours": "10:00~19:00", "summary": "전시 안내문"},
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
            return self.respond({"ok": True}, cookie=f"test_invite={payload['invite']}; Path=/; HttpOnly; SameSite=Lax")
        if payload.get("action") == "passwordLogin" and self.server.mode == "guest":
            return self.respond({"error": "internal_request_error"}, 503)
        if payload.get("action") == "socialOptions":
            return self.respond({"providers": ["kakao"]})
        if payload.get("action") == "invite":
            return self.respond({"ok": True, "token": CODE})
        if payload.get("action") == "socialInvitePreview":
            if self.server.expire_preview:
                self.server.expire_preview=False
                return self.respond({"error": "unauthorized"})
            return self.respond({"ok": payload["code"] == CODE, "nickname": "두리"})
        if payload.get("action") == "join":
            assert payload["token"] == CODE
            self.server.mode = "paired"
            if self.cookie("test_session"):
                return self.respond({"ok": True}, cookie="test_session=paired; Path=/; HttpOnly")
        if payload.get("action") == "socialManage":
            return self.respond({"ok": True, "partner": {"nickname": "두리"}, "providers": ["kakao"]})
        if payload.get("action") in {"searchCatalog", "venueSearch"}:
            records = {"연남동 카페": [SEARCH_CAFE], DISCOVERY["name"]: [DISCOVERY],
                       f"{DISCOVERY['name']} {DISCOVERY['address']}": [DISCOVERY, SEARCH_CAFE]}
            return self.respond({"candidates": records.get(payload["query"], [])})
        if payload.get("action") == "nearbyCatalog":
            assert (payload["lat"], payload["lng"]) == (37.565, 126.923)
            assert set(payload) == {"action", "lat", "lng", "group", "offset"}
            if payload["offset"]:
                if self.server.fail_nearby_page:
                    self.server.fail_nearby_page = False
                    return self.respond({"detail": "unavailable"}, 503)
                return self.respond({"candidates": [{**SEARCH_CAFE, "id": "semas-extraCafe",
                    "name": "다른 검증 카페", "address": "서울 검증로 18", "distance_m": 310}], "nextOffset": None})
            places = [{**SEARCH_CAFE, "distance_m": 90}, {**DISCOVERY, "distance_m": 200}]
            return self.respond({"candidates": [place for place in places
                                                 if not payload["group"] or place["group"] == payload["group"]],
                                 "nextOffset": 24 if not payload["group"] else None})
        if payload.get("action") == "personal":
            assert payload["place"]["id"] == DISCOVERY["id"]
            if payload["remove"]:
                self.server.personal = [row for row in self.server.personal if row["id"] != DISCOVERY["id"]]
            else:
                self.server.personal.append({"id": DISCOVERY["id"], "place": DISCOVERY, "url": payload.get("url", "")})
        if payload.get("action") == "heart":
            assert payload["space"] == "test-space"
            place = next(place for place in (PLACE, PRIVATE, DISCOVERY) if place["id"] == payload["place"]["id"])
            self.server.items.append({"kind": "heart", "id": place["id"] + "~1", "revision": 1,
                                      "body": {"place": place, "seat": 1}})
        if payload.get("action") == "plan":
            assert payload["space"] == "test-space"
            self.server.items.append({"kind": "plan", "id": payload["id"], "revision": 1,
                                      "body": {key: payload[key] for key in ("title", "date", "start", "stops", "note")}})
        if payload.get("action") == "deletePlan":
            assert payload["space"] == "test-space"
            row = next(item for item in self.server.items if item["id"] == payload["id"])
            assert row["revision"] == payload["revision"]
            self.server.items.remove(row)
        if payload.get("action") == "completePlan":
            plan = next(item for item in self.server.items if item["id"] == payload["id"])
            plan["revision"] += 1
            plan["body"]["completed"] = payload["completed"]
        if payload.get("action") == "planMemory":
            plan = next(item for item in self.server.items if item["id"] == payload["id"])
            self.server.items.append({"kind": "diary", "id": "test-diary", "revision": 1,
                                      "body": {**plan["body"], "from": plan["id"]}})
            return self.respond({"ok": True, "diary": "test-diary"})
        if payload.get("action") == "contribute":
            assert payload["diary"] == "test-diary" and payload["note"] == "정말 즐거웠어"
            assert len(payload["album"]) == 1
            self.server.items.append({"kind": "part", "id": "test-part", "revision": 1,
                                      "body": {"diary": "test-diary", "seat": 1, "note": payload["note"],
                                               "album": ["test-photo"]}})
        if payload.get("action") == "memoryPhoto":
            assert payload["space"] == "test-space" and payload["part"] == "test-photo"
            return self.respond({"ok": True, "image": TEST_PHOTO})
        self.respond({"ok": True, "items": [], "posts": []})

    def do_DELETE(self):
        if self.path == "/v1/social/couple-invitation":
            return self.respond({"ok": True}, cookie="test_invite=; Path=/; Max-Age=0; HttpOnly")
        self.respond({}, 404)


def mobile_flow(browser, origin, server, options, shots=None):
    context = browser.new_context(**options, reduced_motion="reduce", timezone_id="Asia/Seoul")
    page = context.new_page()
    page.clock.install()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    home = origin + "/together/"
    now = round(time() * 1000)
    day = str(today_seoul())
    server.fail_nearby_page = True
    server.personal = [{"id": PRIVATE["id"], "place": PRIVATE}]
    server.items = [{"kind": "relationship", "id": "settings", "revision": 1, "body": {"since": day}},
                    {"kind": "heart", "id": "pin-test-cafe~2", "revision": 1, "updated": now,
                     "body": {"place": PLACE, "seat": 2, "savedAt": now, "note": "다음에 같이 가자"}},
                    {"kind": "plan", "id": "test-plan", "revision": 1, "updated": now,
                     "body": {"title": "우리 일정", "date": day, "start": "14:00", "editedBy": 2,
                              "stops": [{**PLACE, "minutes": 30, "cost": -1}]}}]

    def shot(name):
        if shots:
            page.screenshot(path=shots / f"{name}.png", animations="disabled")

    for mode in (("cold", "slow", "error", "guest") if shots else ("slow", "error", "guest")):
        server.mode = mode
        page.goto(home, wait_until="domcontentloaded")
        if mode in {"cold", "slow"}:
            expect(page.locator(".welcome-art svg")).to_be_visible()
            expect(page.locator(".welcome-actions")).to_be_hidden()
            expect(page.locator("#connection-banner")).to_have_count(0)
            if mode == "cold":
                page.wait_for_timeout(3000)
                expect(page.locator(".welcome-art svg")).to_be_visible()
                expect(page.locator("#welcome button:visible")).to_have_count(0)
                expect(page.locator(".phone")).to_have_attribute("inert", "")
                expect(page.locator("#welcome")).not_to_contain_text("서버")
                expect(page.locator("#welcome-status")).to_have_text("")
            shot("00-startup")
            expect(page.locator("#welcome")).to_be_hidden(timeout=10000)
            expect(page.locator(".phone")).not_to_have_attribute("inert", "")
            expect(page.get_by_role("heading", name="홈", exact=True)).to_be_visible()
            page.locator("#tabs [data-act=discover]").click()
            discover_route(page, "explore")
            expect(page.locator("#j-query input")).to_be_editable()
            page.go_back()
            expect(page.locator("#discover-root-search")).to_be_visible()
            expect(page.locator("#discover-root-query")).to_be_editable()
            expect(page.locator("#tabs [data-act=discover]")).to_have_attribute("aria-current", "page")
            expect(page.locator("#discover-search-form, #discover-companion")).to_have_count(0)
            expect(page).to_have_url(re.compile(r"#discover$"))
            page.go_back()
            expect(page.get_by_text("하나 · 두리", exact=True)).to_be_visible(timeout=10000)
            shot("00-session")
        elif mode == "error":
            expect(page.locator("#connection-banner")).to_contain_text("지금은 함께 저장한 내용을 볼 수 없어요")
            expect(page.locator(".phone")).not_to_have_attribute("inert", "")
            page.locator("#tabs [data-act=discover]").click()
            discover_route(page, "explore")
            expect(page.locator("#j-query input")).to_be_editable()
            page.evaluate("window.danduriBack()")
            server.mode = "paired"
            page.get_by_role("button", name="연결 다시 시도", exact=True).click()
            expect(page.get_by_text("하나 · 두리", exact=True)).to_be_visible()
        else:
            expect(page.locator("#welcome button")).to_have_count(1)
            expect(page.locator("#welcome-login, #welcome-browse, #session-browse")).to_have_count(0)
            kakao = page.locator("#welcome").get_by_role("button", name="카카오 로그인")
            expect(kakao).to_be_visible()
            assert kakao.bounding_box()["height"] >= 44
            shot("01-welcome")
            for selector in (".welcome-wordmark", ".welcome-copy h1", "#welcome .kakao"):
                rect = page.locator(selector).bounding_box()
                assert abs(rect["x"] + rect["width"] / 2 - page.viewport_size["width"] / 2) < 2
                assert rect["y"] >= 0 and rect["y"] + rect["height"] <= page.viewport_size["height"]
            kakao.click()
            expect(page.get_by_label("닉네임")).to_be_visible()
            expect(page.locator(".phone")).to_be_hidden()
            page.locator("#use-existing").click()
            expect(page.get_by_label("비밀번호")).to_be_visible()
            expect(page.locator(".phone")).to_be_hidden()
            shot("02-login")
            page.locator('#couple-form [name="username"]').fill("testuser")
            page.locator('#couple-form [name="password"]').fill("fixture-login")
            page.locator('#couple-form [type="submit"]').click()
            expect(page.locator("#couple-form [role=status]")).to_have_text("로그인하지 못했어요. 다시 시도해 주세요.")

    # The cancellation notice renders before the session and login options
    # finish loading. Do not tear down either request with the next navigation.
    with page.expect_response(lambda r: r.url == origin + "/v1/couple" and r.request.method == "GET") as session:
        page.goto(home + "?social=canceled")
        expect(page.get_by_text("로그인이 취소됐어요.", exact=True)).to_be_visible()
    assert session.value.ok and session.value.finished() is None
    expect(page.locator("#social-list [data-social=kakao]")).to_be_visible()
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
    server.mode = "guest"
    page.goto(home + "#invite=" + CODE)
    expect(page.get_by_role("heading", name="단둘이 커플 초대")).to_be_visible()
    expect(page.locator("#incoming-couple-code")).to_have_value(CODE)
    server.mode = "solo"
    server.invite = ""
    page.evaluate("sessionStorage.removeItem('danduri:couple-invite')")
    context.clear_cookies(name="test_invite")
    page.goto(home)
    page.get_by_role("button", name="상대방 초대", exact=False).click()
    page.get_by_role("button", name="상대방 초대", exact=True).click()
    expect(page.get_by_role("button", name="초대 코드만 복사")).to_be_visible()
    expect(page.locator("#couple-code")).to_have_value(CODE)
    page.evaluate("""Object.defineProperty(navigator,'share',{configurable:true,value:async value=>window.inviteTest=value.text});
                     Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})""")
    page.get_by_role("button", name="링크와 코드 보내기").click()
    message = page.evaluate("window.inviteTest")
    assert "초대 코드: " + CODE in message and "#invite=" + CODE in message
    shot("17-share-invite")
    field = page.get_by_label("초대 코드 또는 링크")
    for invalid, error in (("https://danduri-analysis-beta.onrender.com/together/", "이 주소에는 초대 코드가 없어요."),
                           (message.replace("초대 코드: "+CODE,"초대 코드: "+"a"*48), "초대 코드 48자리")):
        field.fill(invalid)
        page.get_by_role("button", name="초대 확인").click()
        expect(page.get_by_text(error, exact=False)).to_be_visible()
    for accepted in (message, "=" + CODE[:24].upper() + " " + CODE[24:]):
        page.evaluate("window.danduriBack()")
        page.get_by_role("button", name="상대방 초대", exact=False).click()
        field.fill(accepted)
        page.get_by_role("button", name="초대 확인").click()
        expect(page.get_by_role("heading", name="커플 연결 확인")).to_be_visible()
    page.get_by_role("button", name="연결하기", exact=True).click()
    expect(page.get_by_role("heading", name="둘의 공간이 열렸어요")).to_be_visible()
    page.get_by_role("button", name="홈으로 가기").click()
    expect(page.get_by_text("하나 · 두리")).to_be_visible()
    server.mode = "paired"
    page.goto(home)
    expect(page.get_by_role("heading", name="홈")).to_be_visible()
    expect(page.get_by_text("D+1",exact=True)).to_be_visible()
    expect(page.locator("#page [data-act=sharedSpace], #page [data-act=import], #page .event-card")).to_have_count(0)
    expect(page.locator("#page h1")).to_have_css("clip-path", "inset(50%)")
    shot("05-home")
    page.locator("#tabs [data-act=discover]").click()
    expect(page.locator("#j-map")).to_have_count(0)
    expect(page.locator("#page .event-card")).to_have_count(0)
    expect(page.locator("#discover-root-search")).to_be_visible()
    expect(page.locator("#page h1")).to_have_text("둘러보기")
    expect(page.locator("#page h1")).to_have_class("visually-hidden")
    expect(page.locator("#page .personal-page-head")).to_have_count(0)
    expect(page.locator("#tabs button")).to_have_text(["홈", "둘러보기", "AI", "데이트", "추억"])
    expect(page.locator("#page [data-act=explore], #page [data-act=events], #page [data-act=movies], #page [data-act=saved]")).to_have_count(4)
    expect(page.locator("#discover-query")).to_have_count(0)
    page.locator("#tabs [data-act=assistant]").click()
    expect(page.locator("#page h1")).to_have_text("하트 AI")
    expect(page.locator("#page h1")).to_have_class("visually-hidden")
    expect(page.locator("#page .personal-page-head")).to_have_count(0)
    expect(page.locator("#tabs [data-act=assistant]")).to_have_attribute("aria-current", "page")
    expect(page.locator(".discover-heart.idle")).to_be_visible()
    send_button = page.locator("#discover-search-form button[type=submit]")
    assert send_button.bounding_box()["height"] >= 44 and send_button.bounding_box()["width"] >= 44
    # Check all mobile_flow viewport sizes, including landscape, against the
    # same geometry bounds and the formerly negative-left clipped tab bar.
    bounds = page.evaluate("""() => {
      const c=document.querySelector('#discover-search-form').getBoundingClientRect(),t=document.querySelector('#tabs').getBoundingClientRect(),h=document.querySelector('.top').getBoundingClientRect(),p=document.querySelector('.phone').getBoundingClientRect();
      return {c:c.toJSON(),t:t.toJSON(),h:h.toJSON(),p:p.toJSON(),innerWidth,innerHeight,docWidth:document.documentElement.scrollWidth,docHeight:document.documentElement.scrollHeight,
      ok:c.bottom<=t.top+1&&c.top>=h.bottom&&t.top-c.bottom<80&&document.documentElement.scrollWidth<=innerWidth&&t.left>=-1&&t.right<=innerWidth+1&&t.bottom<=innerHeight+1&&t.top>=h.bottom&&Math.abs(t.width-p.width)<=1&&document.documentElement.scrollHeight<=innerHeight+1};
    }""")
    assert bounds["ok"],bounds
    shot("05-assistant")
    page.locator("#tabs [data-act=discover]").click()
    discover_route(page, "events")
    expect(page.get_by_text("진행 중인 검증 행사")).to_be_visible()
    page.get_by_text("진행 중인 검증 행사").click()
    expect(page.get_by_role("img", name="진행 중인 검증 행사 포스터")).to_be_visible()
    wait_for_page_condition(page, "() => document.querySelector('#event-poster')?.naturalWidth > 0")
    expect(page.get_by_text("10:00~19:00", exact=True)).to_be_visible()
    expect(page.get_by_text("전시 안내문")).to_be_visible()
    expect(page.get_by_text("예약 페이지 열기", exact=True)).to_be_visible()
    shot("16-event-detail")
    page.get_by_role("button", name="일정에 추가").click()
    expect(page.locator('#couple-form input[name="title"]')).to_have_value("진행 중인 검증 행사")
    expect(page.locator('#couple-form input[name="date"]')).to_have_value(day)
    expect(page.get_by_text("공식 행사 장소 · 테스트 전시장", exact=False)).to_be_visible()
    expect(page.locator("#couple-stops li")).to_have_count(0)
    shot("19-event-plan")
    page.evaluate("window.danduriBack()")
    page.locator("#notification-toggle").click()
    expect(page.get_by_text("상대가 장소를 저장했어요")).to_be_visible()
    expect(page.get_by_text("상대가 데이트 일정을 만들었어요")).to_be_visible()
    shot("14-notifications")
    page.evaluate("window.danduriBack()")
    expect(page.locator(".notice-dot")).to_be_hidden()
    page.locator("#tabs [data-act=discover]").click()
    discover_route(page, "events")
    expect(page.get_by_role("button", name="맛집", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="카페", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="놀거리", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="영화", exact=True)).to_have_count(0)
    expect(page.get_by_text("진행 중인 검증 행사")).to_be_visible()
    expect(page.locator("#event-list .event-card").first).to_contain_text("오늘 종료")
    expect(page.get_by_text("종료된 검증 행사")).to_have_count(0)
    page.locator("#events-kind").select_option("공연·기타")
    expect(page.get_by_text("예정된 검증 행사")).to_be_visible()
    expect(page.get_by_text("진행 중인 검증 행사")).to_have_count(0)
    page.locator("#events-kind").select_option("")
    page.locator("#events-period").select_option("upcoming")
    expect(page.get_by_text("예정된 검증 행사")).to_be_visible()
    expect(page.get_by_text("진행 중인 검증 행사")).to_have_count(0)
    page.locator("#events-period").select_option("all")
    shot("06-events")
    context.add_cookies([{"name": "test_movies", "value": "1", "url": origin}])
    page.reload()
    expect(page.locator("[data-feed], [data-movie]")).to_have_count(0)
    page.locator("#tabs [data-act=discover]").click()
    discover_route(page, "movies")
    expect(page.get_by_role("heading", name="일별 박스오피스")).to_be_visible()
    expect(page.get_by_text("4위 · 2,800명 관람", exact=True)).to_be_visible()
    missing = page.get_by_role("button", name="검증용 포스터 미등록작", exact=False)
    expect(missing.get_by_text("포스터 미제공")).to_be_visible()
    page.get_by_role("button", name="검증용 장기 상영작", exact=False).click()
    movie_detail = page.get_by_role("dialog", name="검증용 장기 상영작")
    expect(movie_detail.get_by_text("애니메이션")).to_be_visible()
    expect(movie_detail.get_by_text("31,000명", exact=True)).to_be_visible()
    expect(movie_detail.get_by_role("link")).to_have_count(0)
    shot("18-movie-detail")
    page.evaluate("window.danduriBack()")
    expect(page.locator("#event-list, #events-period, [data-feed]")).to_have_count(0)
    page.locator("#tabs [data-act=discover]").click()
    discover_route(page, "saved")
    expect(page.get_by_role("heading", name="내 장소")).to_be_visible()
    expect(page.get_by_text(PLACE["name"], exact=True)).to_have_count(0)
    expect(page.locator("#personal-place-list").get_by_text(PRIVATE["name"], exact=True)).to_be_visible()
    page.get_by_role("button", name="함께 담기").click()
    expect(page.get_by_role("dialog", name="함께 갈 곳에 담기")).to_be_visible()
    assert not any(item["id"] == PRIVATE["id"] + "~1" for item in server.items)
    page.locator("#confirm-place-recommendation").click()
    expect(page.get_by_role("dialog", name="함께 갈 곳에 담기")).to_be_hidden()
    expect(page.get_by_text("함께 담음", exact=True)).to_be_visible()
    expect(page.locator("#personal-place-list").get_by_text(PRIVATE["name"], exact=True)).to_be_visible()
    shot("07-saved")
    page.locator("#tabs [data-act=home]").click()
    expect(page.locator("#page [data-act=recommend]")).to_have_count(0)
    page.locator(".profile-button[data-act=ourHome]").click()
    page.get_by_role("button", name="둘만의 공간", exact=False).click()
    space = page.get_by_role("dialog", name="둘만의 공간")
    expect(space.get_by_text("하나", exact=True)).to_be_visible()
    expect(space.get_by_text("두리", exact=True)).to_be_visible()
    shot("20-couple-space")
    space.locator("[data-act=sharedShelf]").click()
    expect(page.locator("#shared-place-list").get_by_text(PRIVATE["name"])).to_be_visible()
    page.locator("[data-visit=planned]").click()
    expect(page.locator("#shared-place-list").get_by_text(PLACE["name"])).to_be_visible()
    expect(page.locator("#shared-place-list").get_by_text(PRIVATE["name"])).to_have_count(0)
    page.locator("#saved-map").click()
    expect(page.get_by_role("heading", name="공동 지도")).to_be_visible()
    expect(page.locator("#saved-map-view")).to_be_visible()
    shot("15-map")
    page.get_by_role("button", name="함께 갈 곳으로").click()
    page.locator('#sheet [data-act="couplePlace"]').first.click()
    expect(page.locator("#sheet").get_by_text("검증용 도로 10", exact=False).first).to_be_visible()
    page.get_by_role("button", name="나도 가고 싶어요").click()
    expect(page.get_by_text("둘 다 가고 싶어요", exact=True)).to_be_visible()
    shot("12-place")
    page.get_by_role("button", name="함께 갈 곳으로").click()
    page.locator("[data-visit=both]").click()
    expect(page.locator("#shared-place-list").get_by_text(PRIVATE["name"], exact=False)).to_have_count(0)
    expect(page.locator("#shared-place-list").get_by_text(PLACE["name"], exact=True)).to_be_visible()
    shot("24-mutual-places")
    page.locator('[data-visit=""]').click()
    page.locator('#sheet [data-act="couplePlace"]').filter(has_text=PRIVATE["name"]).click()
    page.locator("#place-to-plan").click()
    page.locator("[data-add-plan=test-plan]").click()
    expect(page.locator("#couple-stops li")).to_have_count(2)
    page.get_by_role("button", name="우리 캘린더로").click()
    expect(page.get_by_role("dialog", name="우리 캘린더")).to_be_visible()
    shot("08-dates")
    page.locator("#sheet").get_by_text("우리 일정", exact=True).click()
    expect(page.locator('input[name="start"]')).to_have_value("14:00")
    shot("09-edit-date")
    page.locator('#sheet [data-act="close"]').click()
    page.locator("#tabs [data-act=home]").click()
    expect(page.locator("#page")).not_to_contain_text("다음 데이트 · 우리 일정")
    # A cached dialog can render before its single-flight refresh finishes.
    # A fresh revision makes completion observable without changing the time.
    plan = next(row for row in server.items if row["id"] == "test-plan")
    plan["revision"] += 1

    def couple_get(response):
        return response.url == origin + "/v1/couple" and response.request.method == "GET"

    with page.expect_response(couple_get) as initial:
        page.locator("#page [data-act=dateDay]").click()
    assert initial.value.ok
    status = page.locator("#date-day-status")
    expect(status).to_have_attribute("data-revision", str(plan["revision"]))
    expect(page.get_by_role("dialog", name="우리 일정")).to_contain_text("14:00 출발")
    expect(page.get_by_role("dialog", name="우리 일정")).to_be_visible()
    expect(page.locator(".date-visit-list li").first).to_contain_text(PLACE["name"])
    expect(page.get_by_role("link", name="첫 장소 길찾기")).to_have_attribute("href", re.compile("https://map.kakao.com/link/to/"))
    expect(page.get_by_role("link", name="영업시간·휴무 확인")).to_be_visible()
    expect(page.locator(".date-budget-summary")).to_have_text("비용 미정")
    plan["body"]["start"] = "15:30"
    plan["revision"] += 1
    page.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, value: false})")
    with page.expect_response(couple_get) as poll:
        page.clock.run_for(31_000)
    assert poll.value.ok
    updated = next(row for row in poll.value.json()["space"]["items"] if row["id"] == plan["id"])
    assert updated["revision"] == plan["revision"] and updated["body"]["start"] == "15:30"
    expect(status).to_have_attribute("data-revision", str(plan["revision"]))
    expect(page.get_by_role("dialog", name="우리 일정")).to_contain_text("15:30 출발")
    server.mode = "error"
    page.locator("#date-day-refresh").click()
    expect(page.locator("#date-day-status")).to_contain_text("마지막으로 불러온 일정")
    expect(page.get_by_role("dialog", name="우리 일정")).to_contain_text("15:30 출발")
    server.mode = "paired"
    page.locator("#date-day-refresh").click()
    expect(page.locator("#date-day-status")).to_be_empty()
    shot("29-date-day")
    page.locator("#date-day-edit").click()
    # The earlier place-add draft predates the server revision. Do not silently drop it.
    stale_draft = page.get_by_role("dialog", name="작성 중인 일정이 있어요")
    expect(stale_draft).to_contain_text("우리 일정")
    stale_draft.get_by_role("button", name="임시 작성 지우고 계속하기").click()
    expect(page.locator('input[name="start"]')).to_have_value("15:30")
    page.locator('#sheet [data-act="close"]').click()
    page.locator("#page [data-act=dateDay]").click()
    page.locator("#date-day-complete").click()
    page.locator("#date-day-memory").click()
    expect(page.get_by_role("heading", name="추억 기록")).to_be_visible()
    shot("16-memory")
    page.get_by_label("오늘의 기록").fill("정말 즐거웠어")
    page.locator('input[name="photo"]').set_input_files({"name": "test.jpg", "mimeType": "image/jpeg",
                                                         "buffer": base64.b64decode(TEST_PHOTO.split(",", 1)[1])})
    page.get_by_role("button", name="추억 저장").click()
    expect(page.get_by_role("dialog", name="둘의 일기")).to_be_visible()
    saved_notice = page.get_by_role("dialog", name="둘의 일기").get_by_role("status")
    expect(saved_notice).to_have_text("추억을 저장했어요.")
    expect(saved_notice).to_be_in_viewport(ratio=1)
    shot("21-shared-diary")
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=plans]").click()
    page.locator("#page [data-act=sharedPlans]").click()
    page.get_by_role("button", name="추억 보기", exact=True).click()
    expect(page.get_by_role("img", name="공동 추억 사진")).to_be_visible()
    expect(page.locator(".shared-note").get_by_text("정말 즐거웠어", exact=True)).to_be_visible()
    expect(page.get_by_text("내 기록 수정", exact=True)).to_be_visible()
    page.get_by_role("button", name="내 기록 수정", exact=True).click()
    expect(page.get_by_role("dialog", name="내 기록 수정")).to_be_visible()
    expect(page.get_by_label("오늘의 기록")).to_have_value("정말 즐거웠어")
    page.get_by_label("오늘의 기록").fill("저장하지 않을 메모")
    page.evaluate("window.danduriBack()")
    expect(page.get_by_role("dialog", name="추억 기록")).to_be_visible()
    expect(page.locator(".shared-note").get_by_text("정말 즐거웠어", exact=True)).to_be_visible()
    expect(page.get_by_role("img", name="공동 추억 사진")).to_be_visible()
    shot("25-memory-from-calendar")
    page.evaluate("window.danduriBack()")
    page.locator(".profile-button[data-act=ourHome]").click()
    page.get_by_role("button", name="둘만의 공간", exact=False).click()
    space.get_by_role("button", name="데이트 일정 만들기").click()
    proposal = page.get_by_role("dialog", name="데이트 일정 만들기")
    expect(proposal).to_be_visible()
    proposal.get_by_label("일정 이름").fill("산책 데이트")
    proposal.get_by_label("출발 시간").fill("16:30")
    proposal.get_by_label("일정 메모").fill("창가 자리")
    proposal.get_by_label("장소 검색").fill("없는테스트가게")
    proposal.get_by_role("button", name="검색", exact=True).click()
    expect(proposal.get_by_text("검색 결과가 없어요.", exact=False)).to_be_visible()
    expect(proposal.get_by_role("link", name="네이버 지도에서 검색")).to_have_count(0)
    search = proposal.get_by_label("장소 검색")
    search.fill("연남동 카페")
    search.press("Enter")
    expect(proposal.get_by_text(SEARCH_CAFE["address"], exact=False)).to_be_visible()
    pick = proposal.locator(".date-result-pick").filter(has_text=SEARCH_CAFE["name"])
    pick.click()
    expect(proposal.locator(".date-inline-map")).to_be_visible()
    expect(proposal.locator("#date-map-view")).to_be_visible(timeout=18000)
    shot("23-date-place-map")
    pick.click()
    expect(proposal.locator(".date-inline-map")).to_have_count(0)
    add = proposal.get_by_role("button", name=SEARCH_CAFE["name"] + " 일정에 추가")
    add.click()
    expect(add).to_be_disabled()
    proposal.locator("#couple-stop-select").select_option(PRIVATE["id"])
    expect(proposal.locator("#couple-stops li")).to_have_count(2)
    proposal.get_by_text("방문 정보·길찾기", exact=True).click()
    visit = page.get_by_role("dialog", name="방문 정보·길찾기")
    expect(visit).to_be_visible()
    route = visit.get_by_role("link", name="이 구간 길찾기")
    expect(route).to_have_attribute("href", re.compile(r"^https://map\.kakao\.com/link/from/.+/to/.+"))
    expect(visit.get_by_text("이전 장소에서 직선", exact=False)).to_be_visible()
    expect(visit.get_by_role("link", name="영업시간·휴무 확인")).to_have_count(2)
    shot("27-visit-info")
    page.evaluate("window.danduriBack()")
    expect(proposal.get_by_label("일정 이름")).to_have_value("산책 데이트")
    proposal.get_by_text("두 사람 예상 비용", exact=True).click()
    budget = page.get_by_role("dialog", name="두 사람 예상 비용")
    expect(budget).to_be_visible()
    expect(budget.locator("#date-budget-total")).to_have_text("비용 미정")
    budget.locator("[data-stop-cost='0']").fill("16000")
    expect(budget.locator("#date-budget-total")).to_have_text("입력한 금액 합계 16,000원 · 미정 1곳")
    budget.locator("[data-stop-cost='1']").fill("0")
    expect(budget.locator("#date-budget-total")).to_have_text("두 사람 예상 합계 16,000원")
    shot("28-date-budget")
    budget.get_by_role("button", name="일정 편집으로 돌아가기").click()
    expect(proposal).to_be_visible()
    expect(proposal.locator("#date-budget-preview")).to_have_text("두 사람 예상 합계 16,000원")
    proposal.get_by_role("button", name=SEARCH_CAFE["name"] + " 빼기").click()
    expect(add).to_be_enabled()
    add.click()
    proposal.get_by_role("button", name=SEARCH_CAFE["name"] + " 순서 변경").click()
    proposal.get_by_role("button", name=SEARCH_CAFE["name"] + " 위로").click()
    expect(proposal.get_by_label("일정 이름")).to_have_value("산책 데이트")
    expect(proposal.get_by_label("출발 시간")).to_have_value("16:30")
    expect(proposal.get_by_label("일정 메모")).to_have_value("창가 자리")
    shot("22-date-proposal")
    proposal.get_by_role("button", name="저장하고 함께 보기").click()
    expect(page.get_by_role("dialog", name="우리 캘린더").get_by_text("산책 데이트")).to_be_visible()
    created = next(item["body"] for item in server.items if item["body"].get("title") == "산책 데이트")
    assert [place["id"] for place in created["stops"]] == [SEARCH_CAFE["id"], PRIVATE["id"]]
    assert created["start"] == "16:30" and created["note"] == "창가 자리"
    assert [place["cost"] for place in created["stops"]] == [-1, 0]
    # A different month must never silently create a plan for today.
    calendar = page.get_by_role("dialog", name="우리 캘린더")
    expect(calendar.locator(".calendar-selection")).to_contain_text("저장했어요")
    expect(calendar.locator(".calendar-selection")).to_be_in_viewport()
    calendar.get_by_role("button", name="다음 달").click()
    expect(calendar.locator(".calendar-month-head h2")).to_have_text(re.compile(r"^\d{4}년 \d{1,2}월$"))
    new_plan = calendar.get_by_role("button", name="데이트 일정 만들기")
    expect(new_plan).to_be_disabled()
    expect(calendar.locator(":scope > .calendar-footer [data-act=coupleNewPlan]")).to_have_count(1)
    expect(new_plan).to_be_in_viewport()
    days = calendar.locator("[data-act=calendarDay]")
    selected = days.first.get_attribute("data-id")
    # The grid is full-bleed within the sheet's scroll container, not clipped.
    for cell in (days.first, days.last):
        box = cell.bounding_box()
        assert box and box["width"] >= 44 and box["height"] >= 44, box
    assert calendar.locator("#sheet-body").evaluate("(e) => e.scrollWidth <= e.clientWidth + 1")
    days.first.click()
    expect(days.first).to_have_attribute("aria-pressed", "true")
    expect(new_plan).to_be_enabled()
    expect(new_plan).to_be_in_viewport()
    new_plan.click()
    editor = page.get_by_role("dialog", name="데이트 일정 만들기")
    expect(editor.locator("input[name=date]")).to_have_value(selected)
    expect(editor.locator(":scope > .plan-footer [name=savePlan]")).to_be_in_viewport()
    expect(editor.get_by_role("button", name="우리 캘린더로")).to_be_in_viewport()
    date_box = editor.locator("input[name=date]").bounding_box()
    time_box = editor.locator("input[name=start]").bounding_box()
    assert date_box and time_box and min(date_box["height"], time_box["height"]) >= 48
    if page.viewport_size["width"] <= 359:
        assert time_box["y"] >= date_box["y"] + date_box["height"]
    assert editor.locator("#sheet-body").evaluate("(e) => e.scrollWidth <= e.clientWidth + 1")
    editor.get_by_label("일정 이름").fill("임시 작성 테스트")
    editor.get_by_label("일정 메모").fill("잃어버리면 안 되는 메모")
    plan_count = len([row for row in server.items if row["kind"] == "plan"])
    editor.get_by_role("button", name="저장하고 함께 보기").click()
    expect(editor.get_by_label("장소 검색")).to_be_focused()
    assert len([row for row in server.items if row["kind"] == "plan"]) == plan_count
    # Native Android Back and the explicit calendar header return use the same path.
    assert page.evaluate("window.danduriBack()")
    expect(calendar).to_be_visible()
    expect(days.first).to_have_attribute("aria-pressed", "true")
    expect(new_plan).to_be_in_viewport()
    expect(calendar.get_by_role("button", name="작성 중인 일정 이어 쓰기")).to_be_visible()
    assert len([row for row in server.items if row["kind"] == "plan"]) == plan_count
    days.nth(1).click()
    other_day = days.nth(1).get_attribute("data-id")
    new_plan.click()
    pending = page.get_by_role("dialog", name="작성 중인 일정이 있어요")
    expect(pending).to_contain_text("임시 작성 테스트")
    pending.get_by_role("button", name="작성 중인 일정 이어 쓰기").click()
    expect(editor.locator("input[name=date]")).to_have_value(selected)
    expect(editor.get_by_label("일정 메모")).to_have_value("잃어버리면 안 되는 메모")
    editor.get_by_role("button", name="우리 캘린더로").click()
    new_plan.click()
    pending.get_by_role("button", name="임시 작성 지우고 계속하기").click()
    expect(editor.locator("input[name=date]")).to_have_value(other_day)
    expect(editor.get_by_label("일정 이름")).to_have_value("")
    editor.get_by_role("button", name="우리 캘린더로").click()
    expect(calendar.get_by_role("button", name="작성 중인 일정 이어 쓰기")).to_have_count(0)
    # The sticky submit is associated to the form, though physically outside it.
    # Create a disposable synthetic plan so the earlier date remains for the place-picker tests.
    new_plan.click()
    editor.get_by_label("일정 이름").fill("삭제 검증용 일정")
    editor.locator("#couple-stop-select").select_option(PRIVATE["id"])
    editor.get_by_role("button", name="저장하고 함께 보기").click()
    calendar.get_by_role("button", name="삭제 검증용 일정", exact=False).click()
    edit = page.get_by_role("dialog", name="데이트 일정 수정")
    edit.get_by_role("button", name="일정 삭제", exact=True).click()
    edit.get_by_role("button", name="취소", exact=True).click()
    expect(edit.get_by_role("button", name="일정 삭제 확인", exact=True)).to_be_hidden()
    edit.get_by_role("button", name="일정 삭제", exact=True).click()
    edit.get_by_role("button", name="일정 삭제 확인", exact=True).click()
    expect(edit).to_be_hidden()
    expect(page.locator("#toast")).to_have_text("일정을 삭제했어요.")
    assert not any(row["body"].get("title") == "삭제 검증용 일정" for row in server.items)
    assert any(row.get("body") == created for row in server.items)
    page.goto(home)
    expect(page.locator("#page .home-search, #page .j-memory")).to_have_count(0)
    page.locator("#tabs [data-act=discover]").click()
    discover_route(page, "explore")
    page.locator("#j-more").click()
    page.locator("#place-search").fill(DISCOVERY["name"])
    page.locator("#search-results .search-result").filter(has_text=DISCOVERY["name"]).click()
    detail = page.get_by_role("dialog", name=DISCOVERY["name"])
    expect(detail.get_by_role("button", name="내 장소에 저장")).to_be_visible()
    expect(detail.get_by_role("button", name="함께 갈 곳에 담기")).to_be_visible()
    shot("26-discovered-place")
    detail.get_by_role("button", name="일정에 추가").click()
    expect(page.get_by_role("dialog", name="일정에 추가")).to_be_visible()
    assert all(row["id"] != DISCOVERY["id"] for row in server.personal)
    page.goto(home)
    page.locator("#tabs [data-act=discover]").click()
    discover_route(page, "explore")
    page.locator("#j-more").click()
    page.evaluate("""() => {
        window.locationRequests = 0;
        navigator.geolocation.getCurrentPosition = (ok, fail) => {
            window.locationRequests++;
            if (window.locationRequests === 1) fail({ code: 1 });
            else ok({ coords: { latitude: 37.56503, longitude: 126.92301, accuracy: 640 } });
        };
    }""")
    page.locator('#sheet [data-act="nearbyPlaces"]').click()
    assert page.evaluate("window.locationRequests") == 0
    expect(page.locator("#nearby-use-approximate")).to_be_hidden()
    expect(page.locator("#nearby-more")).to_be_hidden()
    page.locator("#nearby-locate").click()
    expect(page.locator("#nearby-status")).to_contain_text("위치 권한이 꺼져 있어요")
    page.locator("#nearby-region").click()
    expect(page.locator("#place-search")).to_be_visible()
    page.locator('#sheet [data-act="nearbyPlaces"]').click()
    page.locator("#nearby-locate").click()
    items = page.locator("[data-nearby-index]")
    expect(page.locator("#nearby-status")).to_contain_text("대략적으로만")
    expect(items).to_have_count(0)
    page.locator("#nearby-use-approximate").click()
    expect(page.locator("#nearby-use-approximate")).to_be_hidden()
    expect(items).to_have_count(2)
    expect(items.first).to_contain_text("90m")
    page.locator("#nearby-more").click()
    expect(page.locator("#nearby-status")).to_contain_text("주변 장소를 찾지 못했어요")
    expect(items).to_have_count(2)
    page.locator("#nearby-retry").click()
    expect(items).to_have_count(3)
    expect(page.locator("#nearby-retry")).to_be_hidden()
    expect(page.locator("#nearby-more")).to_be_hidden()
    expect(items.last).to_contain_text("다른 검증 카페")
    page.locator("#nearby-group").select_option("food")
    expect(items).to_have_count(1)
    expect(items.first).to_contain_text(DISCOVERY["name"])
    page.locator("#nearby-map summary").click()
    expect(page.locator("#nearby-map-view")).to_be_visible()
    shot("30-nearby")
    items.first.click()
    detail = page.get_by_role("dialog", name=DISCOVERY["name"])
    expect(detail.get_by_role("button", name="내 장소에 저장")).to_be_visible()
    expect(detail.get_by_role("button", name="함께 갈 곳에 담기")).to_be_visible()
    expect(detail.get_by_role("button", name="일정에 추가")).to_be_visible()
    page.evaluate("window.danduriBack()")
    page.goto(home)
    page.locator("#tabs [data-act=discover]").click()
    expect(page.get_by_role("button", name="지도 링크 가져오기")).to_have_count(0)
    discover_route(page, "saved")
    page.get_by_role("button", name="지도 링크 가져오기").click()
    map_form = page.locator("#map-import-form")
    map_form.locator('[name="share"]').fill("https://map.naver.com.example.org/p/entry/place/123")
    map_form.get_by_role("button", name="장소 찾기").click()
    expect(page.locator("#map-import-status")).to_contain_text("링크를 확인")
    expect(map_form.get_by_role("link")).to_have_count(0)
    naver = "https://map.naver.com/p/entry/place/123"
    message = f"[네이버 지도]\n{DISCOVERY['name']}\n{DISCOVERY['address']}\n{naver}"
    map_form.locator('[name="share"]').fill(message)
    expect(map_form.locator('[name="query"]')).to_have_value(f"{DISCOVERY['name']} {DISCOVERY['address']}")
    map_form.get_by_role("button", name="장소 찾기").click()
    candidates = page.locator("[data-map-import-index]")
    expect(candidates).to_have_count(2)
    assert all(row["id"] != DISCOVERY["id"] for row in server.personal)
    shot("31-map-link-import")
    candidates.first.click()
    detail = page.get_by_role("dialog", name=DISCOVERY["name"])
    expect(detail.get_by_role("link", name="네이버 지도 원본 열기")).to_have_attribute("href", naver)
    detail.get_by_role("button", name="내 장소에 저장").click()
    expect(detail.get_by_role("button", name="내 장소에서 빼기")).to_be_visible()
    assert next(row for row in server.personal if row["id"] == DISCOVERY["id"])["url"] == naver
    page.goto(home)
    page.locator("#tabs [data-act=discover]").click()
    discover_route(page, "saved")
    page.locator("#personal-place-list").get_by_role("button", name=re.compile(DISCOVERY["name"])).click()
    expect(page.get_by_role("link", name="네이버 지도 원본 열기")).to_have_attribute("href", naver)
    page.evaluate("""(name) => window.danduriReceive(
        'https://map.kakao.com/link/map/' + encodeURIComponent(name) + ',37.56,126.92')""", DISCOVERY["name"])
    expect(page.locator("#map-import-results")).to_contain_text(DISCOVERY["name"])
    expect(page.locator("#map-import-source").get_by_role("link", name="카카오맵 원본 열기")).to_be_visible()
    page.goto(home + "#incoming=https%3A%2F%2Fnaver.me%2FTt012345")
    expect(page.locator("#map-import-status")).to_contain_text("장소명이나 주소")
    expect(page.locator("#map-import-results")).to_be_empty()
    page.evaluate("window.danduriBack()")
    page.locator(".profile-button").click()
    expect(page.get_by_text("커플 연결됨", exact=False)).to_be_visible()
    shot("10-profile")
    page.get_by_role("button", name="이 기기 기록", exact=False).click()
    page.get_by_role("button", name="이 기기 일기", exact=True).click()
    expect(page.get_by_role("heading", name="이 기기 일기")).to_be_visible()
    expect(page.get_by_role("button", name="둘만의 공간", exact=True)).to_have_count(0)
    page.goto(home)
    page.locator("#tabs [data-act=discover]").click()
    expect(page.locator('#page [data-act="import"]')).to_have_count(0)
    discover_route(page, "saved")
    page.locator("#page [data-act=devicePosts]").click()
    page.get_by_role("button", name="게시물 담기").click()
    expect(page.get_by_role("heading", name="인스타에서 담기")).to_be_visible()
    page.locator("#ig-url").focus()
    shot("11-import")
    page.evaluate("window.danduriBack()")
    expect(page.locator("#sheet")).to_be_hidden()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if shots:
        wait_for_page_condition(page, "() => navigator.serviceWorker.controller !== null")
        keys = page.evaluate("caches.keys()")
        assert len(keys) == 1 and keys[0].startswith("danduri-shell-v70-")
        context.set_offline(True)
        page.goto(home)
        expect(page.get_by_text("오프라인", exact=False).first).to_be_visible()
        expect(page.get_by_role("heading", name="홈")).to_be_visible()
        shot("13-offline")
        context.set_offline(False)
        server.mode = "guest"
        page.goto(home)
        expect(page.locator("#welcome [data-social=kakao]")).to_be_visible()
    assert not errors, errors
    context.close()


def invite_contexts(browser, origin, server, shots):
    """Use separate cookie jars to model a messenger tab and installed PWA."""
    server.mode, server.invite = "guest", ""
    home = origin + "/together/"
    messenger, app, sender = browser.new_context(), browser.new_context(), browser.new_context()
    try:
        outside = messenger.new_page()
        inside = app.new_page()
        waiting = sender.new_page()
        server.mode = "solo"
        waiting.goto(home)
        waiting.get_by_role("button", name="상대방 초대", exact=False).click()
        waiting.locator("#couple-invite").click()
        waiting.get_by_role("button", name="연결 상태 확인", exact=True).click()
        expect(waiting.get_by_text("상대방의 수락을 기다리고 있어요.")).to_be_visible()
        waiting.set_viewport_size({"width": 390, "height": 844})
        waiting.screenshot(path=shots / "20-sent-invite.png", animations="disabled")
        waiting.clock.install()
        server.mode = "guest"
        outside.goto(home + "#invite=" + CODE + "&source=messenger")
        expect(outside.get_by_role("heading", name="단둘이 커플 초대")).to_be_visible()
        copied = outside.locator("#incoming-couple-code").input_value()
        assert copied == CODE
        app.add_cookies([{"name": "test_session", "value": "solo", "url": origin}])
        inside.goto(home)
        expect(inside.locator("#sheet")).to_be_hidden()
        inside.get_by_role("button", name="상대방 초대", exact=False).click()
        inside.get_by_label("초대 코드 또는 링크").fill(copied)
        server.expire_preview = True
        with inside.expect_response(lambda response: response.url.endswith("/v1/social/couple-invitation")
                                    and response.request.method == "POST"):
            inside.get_by_role("button", name="초대 확인").click()
        expect(inside.get_by_text("같은 계정으로 로그인하면 이 초대로 돌아와요.")).to_be_visible()
        # The browser-opened callback has the session cookie but no prior tab's sessionStorage.
        reopened = app.new_page()
        reopened.goto(home + "?social=done")
        expect(reopened.get_by_role("heading", name="커플 연결 확인")).to_be_visible()
        expect(reopened.get_by_text("두리님이 초대했어요.")).to_be_visible()
        # Ordinary signed startup can recover the same invite from that context's cookie.
        inside.goto(home)
        expect(inside.get_by_role("heading", name="커플 연결 확인")).to_be_visible()
        inside.get_by_role("button", name="연결하기", exact=True).click()
        expect(inside.get_by_role("heading", name="둘의 공간이 열렸어요")).to_be_visible()
        waiting.clock.fast_forward(3000)
        waiting.evaluate("window.dispatchEvent(new Event('online'))")
        expect(waiting.get_by_role("heading", name="우리 두 사람")).to_be_visible()
        expect(waiting.get_by_text("두리", exact=True)).to_be_visible()
        waiting.screenshot(path=shots / "21-invite-confirmed.png", animations="disabled")
        inside.get_by_role("button", name="홈으로 가기").click()
        expect(inside.get_by_text("하나 · 두리")).to_be_visible()
        assert outside.locator("#incoming-couple-code").input_value() == CODE
    finally:
        sender.close()
        app.close()
        messenger.close()


def verify_shell_update(browser, origin, server, width, height, output):
    saved = server.mode, server.items, server.personal
    server.mode, server.items, server.personal = "guest", [], []  # Only the session cookie signs us in.
    server.shell_phase = "previous"
    context = browser.new_context(viewport=dict(width=width, height=height), is_mobile=True, has_touch=True)
    context.add_cookies([{"name": "test_session", "value": "paired", "url": origin, "httpOnly": True}])
    home = origin + "/together/"
    page = context.new_page()
    page.goto(home)
    page.evaluate("() => navigator.serviceWorker.ready.then(() => true)")
    page.reload()
    assert page.evaluate("navigator.serviceWorker.controller !== null")
    old_cache, = page.evaluate("caches.keys()")
    assert old_cache.startswith("danduri-shell-v29-")

    def update(phase, resume=False):
        if resume:
            page.bring_to_front()
            wait_for_page_condition(page, "() => document.visibilityState === 'visible'")
        server.shell_phase = phase
        return page.evaluate("""async resume => {
          const registration = await navigator.serviceWorker.ready;
          const outcome = new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('worker update timed out')), 12000);
            registration.addEventListener('updatefound', () => {
              const worker = registration.installing;
              worker.addEventListener('statechange', () => {
                if (['installed','redundant'].includes(worker.state)) {
                  clearTimeout(timeout);
                  resolve(worker.state);
                }
              });
            }, {once: true});
          });
          if (resume) {
            // Simulate the already-running app returning after five minutes
            // rather than calling registration.update directly from the test.
            const realNow = Date.now;
            try {
              Date.now = () => realNow() + 6 * 60_000;
              window.dispatchEvent(new Event('pageshow'));
            } finally { Date.now = realNow; }
          } else await registration.update();
          return outcome;
        }""", resume)

    try:
        notice = page.locator("#notification-toggle .notice-dot")
        expect(page.locator("#update-ready")).to_have_count(0)
        expect(notice).to_be_hidden()
        assert update("mixed", resume=True) == "redundant"
        assert page.evaluate("caches.keys()") == [old_cache]
        expect(notice).to_be_hidden()
        editor = context.new_page()
        editor.goto(home)
        editor.locator("#tabs [data-act=plans]").tap()
        editor.locator(".date-start-primary").tap()
        title = editor.locator('[name=title]')
        title.fill("합성 편집 유지")
        # Open the inbox before the provider-independent update is available.
        page.bring_to_front()
        page.locator("#notification-toggle").tap()
        check = page.locator("#app-update-check")
        expect(check).to_be_visible()
        assert check.bounding_box()["height"] >= 44
        expect(page.locator("#app-update-ready-row")).to_be_hidden()
        expect(page.locator("#app-update-status")).to_contain_text("확인하지 못했어요")
        # A pending ordinary request in this tab and an unfinished editor in
        # another tab must both survive the manual service-worker check.
        server.update_started, server.update_hold = Event(), Event()
        page.evaluate("""() => {
          window.fixturePending = fetch('/fixture-update-hold').then(r => r.json());
          window.fixtureNoReload = true;
        }""")
        assert server.update_started.wait(5)
        server.shell_phase = "complete"
        check.tap()
        expect(page.locator("#app-update-ready-row")).to_be_visible(timeout=15000)
        expect(page.locator("#app-update-status")).to_contain_text("적용 방법을 확인해 주세요")
        expect(page.get_by_text("새로운 커플 소식이 없어요.",exact=True)).to_be_visible()
        assert page.evaluate("window.fixtureNoReload") is True
        assert page.evaluate("navigator.serviceWorker.ready.then(r => !!r.waiting)")
        server.update_hold.set()
        assert page.evaluate("window.fixturePending") == {"released": True}
        server.update_hold = None
        expect(notice).to_be_visible()
        expect(title).to_have_value("합성 편집 유지")
        expect(editor.locator("#update-ready")).to_have_count(0)
        expect(page.locator("#page")).not_to_contain_text("새 버전이 준비됐어요")
        page.screenshot(path=output / f"inbox-ready-{width}.png")
        update_row=page.locator('[data-act="appUpdateNotice"]')
        expect(update_row).to_contain_text("새 버전이 준비됐어요")
        update_row.tap()
        expect(page.locator("#sheet")).to_contain_text("작성 중인 내용을 저장한 뒤")
        expect(page.locator("#sheet")).to_contain_text("필요한 내용은 먼저 복사")
        page.screenshot(path=output / f"update-guide-{width}.png")
        expect(title).to_have_value("합성 편집 유지")
        page.locator('#sheet [data-act="close"]').last.tap()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.screenshot(path=output / f"waiting-{width}.png")
        page.reload()
        expect(notice).to_be_visible()
        expect(title).to_have_value("합성 편집 유지")
        editor.close()
        assert page.evaluate("navigator.serviceWorker.ready.then(r=>!!r.waiting)")
        expect(page.get_by_text("하나 · 두리", exact=True)).to_be_visible()
        assert page.evaluate("Boolean(window.fixtureShellUpdated)") is False
        page.close()
        page = context.new_page()
        page.goto(home)
        expect(page.locator("html")).to_have_attribute("data-fixture-shell-updated", "1")
        expect(page.get_by_text("하나 · 두리", exact=True)).to_be_visible()
        assert page.evaluate("caches.keys()") == ["danduri-shell-v70-update-fixture"]
        expect(page.locator("#update-ready")).to_have_count(0)
        expect(page.locator("#notification-toggle .notice-dot")).to_be_hidden()
        page.screenshot(path=output / f"activated-{width}.png")
        page.locator('[data-act="resumeDateDraft"]').first.tap()
        expect(page.locator('[name=title]')).to_have_value("합성 편집 유지")
        page.screenshot(path=output / f"resumed-{width}.png")
        assets=["maps.js","search/seoul-map.js","search/index.json"]
        sizes = "names=>Promise.all(names.map(async n=>(await (await fetch(n)).arrayBuffer()).byteLength))"
        expected=[(ROOT/"shared/together"/name).stat().st_size for name in assets]
        assert page.evaluate(sizes,assets)==expected
        context.set_offline(True)
        assert page.evaluate(sizes,assets)==expected
        assert page.evaluate("async () => (await fetch('./compat.js')).text().then(t=>t.includes('fixtureShellUpdated'))")
        context.set_offline(False)
        print(f"PASS {width}: mixed rejected, pending, draft resumed, cookie, offline map and index cache", flush=True)
    finally:
        if getattr(server, "update_hold", None):
            server.update_hold.set()
            server.update_hold = None
        context.close()
        server.shell_phase = "original"
        server.mode, server.items, server.personal = saved


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--compare-ref", help="Git revision used to capture the previous login startup")
    parser.add_argument("--bundled-chromium", action="store_true")
    parser.add_argument("--browser-executable")
    parser.add_argument("--chromium-only", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    mimetypes.add_type("application/manifest+json", ".webmanifest")
    server = ThreadingHTTPServer(("127.0.0.1", 27862), partial(Fixtures, directory=ROOT / "shared"))
    server.mode, server.invite, server.baseline, server.expire_preview = "guest", "", {}, False
    server.shell_phase = "original"
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            chromium = playwright.chromium.launch(executable_path=args.browser_executable, channel=None if args.browser_executable or args.bundled_chromium else "chrome")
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
                wait_for_page_condition(page, """() => ['#session-startup','#welcome'].some(selector => {
                  const element = document.querySelector(selector);
                  return element && element.getClientRects().length > 0;
                })""")
                page.screenshot(path=args.output / "before-session.png", animations="disabled")
                expect(page.get_by_text("하나 · 두리", exact=True)).to_be_visible()
                page.screenshot(path=args.output / "before-home.png", animations="disabled")
                page.locator("#tabs [data-act=saved]").click()
                expect(page.get_by_role("heading", name="저장", exact=True)).to_be_visible()
                page.screenshot(path=args.output / "before-saved.png", animations="disabled")
                if args.compare_ref == "613944d":
                    page.locator("#personal-place-list").get_by_role("button", name=PRIVATE["name"], exact=False).click()
                    expect(page.get_by_text("보관함 관리", exact=True)).to_be_visible()
                    expect(page.get_by_role("button", name="일정에 추가", exact=True)).to_have_count(0)
                    page.screenshot(path=args.output / "before-place.png", animations="disabled")
                    page.evaluate("window.danduriBack()")
                    page.locator('#tabs [data-act="home"]').click()
                    page.locator(".profile-button[data-act=ourHome]").click()
                    page.get_by_role("button", name="둘만의 공간", exact=False).click()
                    page.get_by_role("button", name="우리 캘린더", exact=False).click()
                    page.get_by_text("우리 일정", exact=True).click()
                    page.locator("#plan-memory").click()
                    expect(page.get_by_role("img", name="공동 추억 사진")).to_have_count(0)
                    page.get_by_role("button", name="사진 1 보기").click()
                    expect(page.get_by_role("img", name="공동 추억 사진")).to_be_visible()
                page.context.close()
                server.baseline = {}
            for w, h in ((320, 568), (390, 844)):
                verify_shell_update(chromium, origin, server, w, h, args.output)
            print("PWA shell: refuses mixed assets, activates coherent update and retains session.", flush=True)
            chromium.close()
            if args.chromium_only: return
            webkit = playwright.webkit.launch()
            mobile_flow(webkit, origin, server, playwright.devices["iPhone 13"])
            print("WebKit iPhone 13: signup, restore, invite, filters and navigation passed.")
            invite_contexts(webkit, origin, server, args.output)
            print("WebKit separate sessions: invite copy, expiry, existing login and cookie recovery passed.")
            webkit.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
