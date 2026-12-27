"""Run the shared mobile UI against isolated HTTP fixtures with Playwright."""

import argparse
import os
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
from threading import Thread
from time import sleep
from time import time
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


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
            b'[".onrender.com", ".trycloudflare.com"].some((suffix) => location.hostname.endsWith(suffix))',
            b'(location.hostname === "127.0.0.1")')

    @staticmethod
    def updated_compat():
        return (ROOT / "shared/together/compat.js").read_bytes() + b"\nwindow.fixtureShellUpdated = true; document.documentElement.dataset.fixtureShellUpdated = 1;"

    def do_GET(self):
        path = urlparse(self.path).path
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
            if mode in {"paired", "paired2", "slow", "cold"}:
                return self.respond({"signed": True, "nickname": "하나", "personal": self.server.personal,
                    "courseStopLimit": 6, "profilePhotoUpload": True,
                    "space": {"id": "test-space", "seat": 2 if mode == "paired2" else 1,
                              "planDeletion": True, "dateExperience": True, "profilePhotos": True, "placeProposals": True,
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
            today = self.server.journey_day or today_seoul()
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
        if self.path == "/v1/courses/recommend":
            self.server.course_attempts.append(payload)
            if len(self.server.course_attempts) == 1:
                return self.respond({"detail": "couple_not_enabled"}, 403)
            stops = [{**SEARCH_CAFE, "id": f"semas-courseTest{i}", "name": f"검증용 방문지 {i}"}
                     for i in range(1, 6)]
            return self.respond({"status": "ok", "method": "cloudflare", "reason": "검증용 추천",
                                 "ids": [payload["anchor"], *(stop["id"] for stop in stops)], "places": stops})
        if self.path == "/v1/social/finish":
            assert payload["consent"] == "2026-12-social-v1"
            self.server.mode = "solo"
        if self.path == "/v1/social/couple-invitation":
            return self.respond({"ok": True}, cookie=f"test_invite={payload['invite']}; Path=/; HttpOnly; SameSite=Lax")
        if self.path == "/v1/imports/analyze":
            if payload.get("caption") == DISCOVERY["name"]:
                return self.respond({"status": "ok", "candidates": [DISCOVERY]})
            return self.respond({"status": "unavailable", "reason": "provider_disabled"})
        if payload.get("action") == "socialOptions":
            return self.respond({"providers": ["kakao"]})
        if payload.get("action") == "sendProposal":
            seat = 2 if self.cookie("test_session") == "paired2" else 1
            place = payload["place"]
            key = sha256(place["id"].encode()).hexdigest()
            existing = next((item for item in self.server.items if item["id"] == key), None)
            if not existing:
                self.server.items.append({"kind": "proposal", "id": key, "revision": 1,
                    "updated": 1796266800000, "body": {"place": place, "status": "pending",
                    "message": payload.get("message", ""), "created": 1796266800000, "from": seat, "to": 3 - seat}})
            return self.respond({"ok": True, "id": key, "duplicate": bool(existing)})
        if payload.get("action") == "respondProposal":
            item = next(item for item in self.server.items if item["id"] == payload["id"])
            item["body"]["status"] = payload["status"]
            item["revision"] += 1
            if payload["status"] == "accepted":
                place = item["body"]["place"]
                for seat in (1, 2):
                    key = f"{place['id']}~{seat}"
                    if not any(row["id"] == key for row in self.server.items):
                        self.server.items.append({"kind": "heart", "id": key, "revision": 1, "updated": item["updated"],
                            "body": {"place": place, "seat": seat, "savedAt": item["updated"], "proposal": item["id"]}})
            return self.respond({"ok": True})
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
        if payload.get("action") == "searchCatalog":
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
        if payload.get("action") == "saveInstagramPost":
            url = payload["url"]
            post = next((item for item in self.server.posts if item["url"] == url), None)
            if post is None:
                post = {"url": url, "places": []}
                self.server.posts.append(post)
            places = {place["id"]: place for place in (PLACE, PRIVATE, DISCOVERY, SEARCH_CAFE)}
            post["places"] = [places[place_id] for place_id in payload.get("placeIds", [])]
            return self.respond({"ok": True})
        if payload.get("action") == "listInstagramPosts":
            return self.respond({"ok": True, "posts": self.server.posts})
        if payload.get("action") == "plan":
            if hasattr(self.server, "plan_attempts"):
                self.server.plan_attempts.append(payload)
            assert payload["space"] == "test-space"
            plan = next((item for item in self.server.items if item["kind"] == "plan" and item["id"] == payload["id"]), None)
            if (plan["revision"] if plan else 0) != payload["revision"]:
                return self.respond({"error": "상대가 일정을 바꿨어요.", "conflict": True}, 409)
            body = {key: payload[key] for key in ("title", "date", "start", "stops", "note")}
            body["editedBy"] = 2 if self.cookie("test_session") == "paired2" else 1
            if plan:
                plan["body"].update(body)
                plan["revision"] += 1
                plan["updated"] = int(time() * 1000)
            else:
                self.server.items.append({"kind": "plan", "id": payload["id"], "revision": 1,
                                          "updated": int(time() * 1000), "body": body})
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
        if payload.get("action") == "setProfilePhoto":
            assert payload["space"] == "test-space" and payload["seat"] == 2
            prior = next((row for row in self.server.items if row["kind"] == "profile-photo"), None)
            revision = prior["revision"] if prior else 0
            if payload["revision"] != revision:
                return self.respond({"conflict": True}, 409)
            if prior:
                self.server.items.remove(prior)
            self.server.profile_photo = payload["photo"]
            self.server.items.append({"kind": "profile-photo", "id": "2", "revision": revision + 1,
                                      "updated": int(time() * 1000), "body": {"seat": 2, "by": 1, "hasPhoto": True}})
            return self.respond({"ok": True})
        if payload.get("action") == "readProfilePhoto":
            return self.respond({"ok": True, "image": self.server.profile_photo})
        if payload.get("action") == "resetProfilePhoto":
            assert self.cookie("test_session") == "paired2" and payload["seat"] == 2
            self.server.profile_photo = ""
            self.server.items = [row for row in self.server.items if row["kind"] != "profile-photo"]
            return self.respond({"ok": True})
        self.respond({"ok": True, "items": [], "posts": []})

    def do_DELETE(self):
        if self.path == "/v1/social/couple-invitation":
            return self.respond({"ok": True}, cookie="test_invite=; Path=/; Max-Age=0; HttpOnly")
        self.respond({}, 404)


def verify_course_flow(page, server):
    server.course_attempts = []
    server.plan_attempts = []
    page.locator('#tabs [data-act="plans"]').click()
    page.get_by_role("button", name="AI 코스 추천받기").click()
    expect(page.get_by_role("heading", name="출발 장소 고르기")).to_be_visible()
    page.locator("#place-search").fill("황생가칼국수")
    page.locator('#search-results [data-id="osm-w313919898"]').click()
    expect(page.locator('#ai-course [name="stop_count"]')).to_have_value("4")
    page.locator('#ai-course [name="stop_count"]').select_option("6")
    page.locator('#ai-course [name="minutes"]').fill("360")
    page.get_by_role("button", name="코스 추천받기", exact=True).click()
    expect(page.locator('#ai-course [role="status"]')).to_contain_text("이 커플 공간에서는 AI 추천을 사용할 수 없어요")
    page.get_by_role("button", name="코스 추천받기", exact=True).click()
    expect(page.get_by_role("heading", name="AI 추천 코스")).to_be_visible()
    expect(page.locator("#sheet .ai-stop")).to_have_count(5)
    page.get_by_role("button", name="공동 일정에 추가").click()
    expect(page.locator("#couple-stops li")).to_have_count(6)
    assert len(server.course_attempts) == 2
    assert all(request["stop_count"] == 6 for request in server.course_attempts)
    editor = page.locator("#couple-form")
    editor.locator('input[name="title"]').fill("코스 저장 검증")
    page.evaluate("Object.defineProperty(navigator, 'onLine', {configurable: true, value: false})")
    page.locator('[name="savePlan"]').click()
    expect(page.locator(".plan-footer [role=status]")).to_contain_text("오프라인이에요")
    assert not server.plan_attempts
    page.evaluate("delete navigator.onLine")
    editor.evaluate("""form => {
        form.requestSubmit();
        form.requestSubmit();
    }""")
    expect(page.get_by_role("dialog", name="우리 캘린더")).to_be_visible()
    assert len(server.plan_attempts) == 1
    saved = next(item for item in server.items if item["id"] == server.plan_attempts[0]["id"])
    assert saved["body"]["title"] == "코스 저장 검증"
    assert len(saved["body"]["stops"]) == 6
    server.items.remove(saved)
    page.reload()
    page.locator('#tabs [data-act="home"]').click()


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
                     "body": {"title": "우리 일정", "date": day, "start": "14:00", "editedBy": 2, "note": "입구에서 만나기",
                              "stops": [{**PLACE, "minutes": 30, "cost": -1}]}}]

    def shot(name):
        if shots:
            page.screenshot(path=shots / f"{name}.png", animations="disabled")

    server.mode = "paired"
    page.goto(home, wait_until="domcontentloaded")
    expect(page.locator("#welcome h1")).to_be_visible()
    expect(page.locator("#welcome-login")).to_be_hidden()
    expect(page.locator("#welcome")).to_be_hidden()
    expect(page.locator(".home-couple-profiles")).to_be_visible()
    for mode in (("cold", "slow", "error", "guest") if shots else ("slow", "error", "guest")):
        server.mode = mode
        page.goto(home, wait_until="domcontentloaded")
        if mode == "cold":
            page.wait_for_timeout(4200)
            expect(page.locator("#welcome h1")).to_be_visible()
            expect(page.locator("#session-startup [role=status]")).to_be_empty()
            expect(page.locator("#welcome-login")).to_be_hidden()
            expect(page.get_by_role("button", name="일단 둘러보기", exact=True)).to_have_count(0)
            expect(page.locator("#session-startup")).to_be_hidden()
            expect(page.get_by_role("heading", name="홈")).to_be_visible()
        elif mode == "slow":
            expect(page.locator("#welcome h1")).to_be_visible()
            expect(page.locator("#welcome-login")).to_be_hidden()
            expect(page.locator("#session-browse")).to_have_count(0)
            expect(page.locator("#session-retry")).to_be_hidden()
            shot("00-session")
            expect(page.get_by_role("heading", name="홈")).to_be_visible()
            expect(page.locator("#session-startup")).to_be_hidden()
        elif mode == "error":
            expect(page.get_by_text("연결을 확인해 주세요.", exact=True)).to_be_visible()
            expect(page.locator("#welcome-login")).to_be_hidden()
            server.mode = "paired"
            page.locator("#session-retry").click()
            expect(page.locator(".home-couple-profiles")).to_contain_text(re.compile("하나.*두리|두리.*하나"))
        else:
            expect(page.locator("#welcome-login")).to_be_visible()
            kakao = page.locator("#welcome").get_by_role("button", name="카카오 로그인")
            expect(kakao).to_be_visible()
            expect(page.get_by_role("button", name="일단 둘러보기", exact=True)).to_have_count(0)
            assert kakao.bounding_box()["height"] >= 44
            shot("01-welcome")
            page.locator("#welcome-login").click()
            expect(page.get_by_label("비밀번호")).to_be_visible()
            expect(page.locator(".phone")).to_be_hidden()
            shot("02-login")
            page.evaluate("window.danduriBack()")
            kakao.click()
            expect(page.get_by_label("닉네임")).to_be_visible()
            expect(page.locator(".phone")).to_be_hidden()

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
    server.mode = "guest"
    page.goto(home + "#invite=" + CODE)
    expect(page.get_by_role("heading", name="단둘이 커플 초대")).to_be_visible()
    expect(page.locator("#incoming-couple-code")).to_have_value(CODE)
    server.mode = "solo"
    server.invite = ""
    page.evaluate("sessionStorage.removeItem('danduri:couple-invite')")
    context.clear_cookies(name="test_invite")
    page.goto(home)
    expect(page.locator(".home-solo-profile")).to_be_visible()
    expect(page.locator(".home-couple-profiles")).to_have_count(0)
    page.get_by_role("button", name="상대방 초대", exact=False).click()
    page.locator("#couple-invite").click()
    expect(page.get_by_role("button", name="초대 코드만 복사")).to_be_visible()
    expect(page.locator("#couple-code")).to_have_value(CODE)
    page.evaluate("""Object.defineProperty(navigator,'share',{configurable:true,value:async value=>window.inviteTest=value.text});
                     Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})""")
    page.get_by_role("button", name="링크와 코드 보내기").click()
    message = page.evaluate("window.inviteTest")
    assert "초대 코드: " + CODE in message and "#invite=" + CODE in message
    shot("17-share-invite")
    field = page.get_by_label("초대 코드 또는 링크")
    expect(field).to_be_visible()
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
    expect(page.locator(".home-couple-profiles")).to_contain_text(re.compile("하나.*두리|두리.*하나"))
    expect(page.locator(".home-solo-profile")).to_have_count(0)
    server.mode = "paired"
    page.goto(home)
    expect(page.get_by_role("heading", name="홈")).to_be_visible()
    expect(page.locator(".home-together-days b")).to_have_text("1일")
    expect(page.locator(".home-day-unit")).to_have_text("일")
    anniversary = page.locator(".home-anniversary-row")
    expect(anniversary).to_have_count(1)
    expect(anniversary.locator("time")).to_be_visible()
    expect(page.get_by_role("button", name="인스타 가져오기", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="장소 찾기", exact=True)).to_have_count(0)
    expect(page.get_by_text("이번 주 가볼 만한 곳", exact=True)).to_have_count(0)
    expect(page.get_by_text("진행 중인 검증 행사")).to_have_count(0)
    shot("05-home")
    anniversary.click()
    expect(page.get_by_role("heading", name="기념일 관리")).to_be_visible()
    page.get_by_role("button", name="닫기", exact=True).click()
    page.locator("#tabs [data-act=events]").click()
    page.get_by_text("진행 중인 검증 행사").click()
    expect(page.get_by_role("img", name="진행 중인 검증 행사 포스터")).to_be_visible()
    page.wait_for_function("document.querySelector('#event-poster')?.naturalWidth > 0")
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
    page.locator("#tabs [data-act=events]").click()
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
    page.get_by_role("button", name="영화", exact=True).click()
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
    page.get_by_role("button", name="행사", exact=True).click()
    page.locator("#tabs [data-act=saved]").click()
    expect(page.get_by_role("heading", name="내 장소")).to_be_visible()
    expect(page.get_by_role("button", name="인스타에서 장소 가져오기")).to_be_visible()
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
    if shots or browser.browser_type.name == "webkit":
        verify_course_flow(page, server)
    page.locator("#tabs [data-act=plans]").click()
    expect(page.get_by_role("button", name="둘만의 공간", exact=True)).to_have_count(0)
    page.locator("#tabs [data-act=saved]").click()
    page.get_by_role("button", name="함께 갈 곳", exact=True).click()
    expect(page.locator("#shared-place-list").get_by_text(PRIVATE["name"])).to_be_visible()
    shot("20-shared-saved")
    page.locator("[data-visit=planned]").click()
    expect(page.locator("#shared-place-list").get_by_text(PLACE["name"])).to_be_visible()
    expect(page.locator("#shared-place-list").get_by_text(PRIVATE["name"])).to_have_count(0)
    page.locator("#saved-map").click()
    expect(page.get_by_role("heading", name="공동 지도")).to_be_visible()
    expect(page.locator("#saved-map-view")).to_be_visible()
    shot("15-map")
    page.get_by_role("button", name="함께 갈 곳으로").click()
    page.locator('#shared-place-list [data-act="couplePlace"]').first.click()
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
    page.locator('#shared-place-list [data-act="couplePlace"]').filter(has_text=PRIVATE["name"]).click()
    page.locator("#place-to-plan").click()
    page.locator("[data-add-plan=test-plan]").click()
    expect(page.locator("#couple-stops li")).to_have_count(2)
    page.get_by_role("button", name="일정 보기로").click()
    page.get_by_role("button", name="캘린더로").click()
    expect(page.get_by_role("dialog", name="우리 캘린더")).to_be_visible()
    shot("08-dates")
    today_button = page.locator(f'[data-act="coupleCalendarDay"][data-id="{day}"]')
    expect(today_button).to_have_attribute("aria-current", "date")
    today_button.click()
    expect(today_button).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="이날 일정 만들기").click()
    expect(page.get_by_label("날짜", exact=True)).to_have_value(day)
    page.get_by_role("button", name="우리 캘린더로").click()
    page.locator("#sheet").get_by_text("우리 일정", exact=True).click()
    expect(page.get_by_role("dialog", name="우리 일정")).to_be_visible()
    expect(page.locator('input[name="start"]')).to_have_count(0)
    page.get_by_role("button", name="일정 수정", exact=True).click()
    expect(page.locator('input[name="start"]')).to_have_value("14:00")
    shot("09-edit-date")
    page.locator('#sheet [data-act="close"]').click()
    page.locator("#tabs [data-act=plans]").click()
    expect(page.locator("#page")).not_to_contain_text("다음 데이트 · 우리 일정")
    expect(page.locator("#page")).not_to_contain_text("우리 일정")
    expect(page.locator("#page").get_by_text("다가오는 데이트가 없어요.", exact=False)).to_be_visible()
    page.locator("#page").get_by_role("button", name="우리 캘린더", exact=False).click()
    page.locator("#sheet [data-act=dateDay]").click()
    expect(page.get_by_role("dialog", name="우리 일정")).to_be_visible()
    expect(page.locator(".date-visit-list li").first).to_contain_text(PLACE["name"])
    expect(page.get_by_role("link", name="이 장소 길찾기").first).to_have_attribute("href", re.compile("https://map.kakao.com/link/to/"))
    expect(page.get_by_role("link", name="영업시간·휴무 확인")).to_be_visible()
    expect(page.locator(".date-budget-summary")).to_have_text("비용 미정")
    page.get_by_role("button", name="메모 보기", exact=True).click()
    expect(page.locator("#date-day-note")).to_be_focused()
    page.wait_for_load_state("networkidle")
    plan = next(row for row in server.items if row["id"] == "test-plan")
    plan["body"]["start"] = "15:30"
    plan["revision"] += 1
    page.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, value: false})")
    page.clock.fast_forward(31_000)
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
    expect(page.locator('input[name="start"]')).to_have_value("15:30")
    page.locator('#sheet [data-act="close"]').click()
    page.locator("#page").get_by_role("button", name="우리 캘린더", exact=False).click()
    page.locator("#sheet [data-act=dateDay]").click()
    page.locator("#date-day-complete").click()
    page.locator("#date-day-memory").click()
    expect(page.get_by_role("heading", name="추억 기록")).to_be_visible()
    shot("16-memory")
    page.get_by_label("오늘의 기록").fill("정말 즐거웠어")
    page.locator('input[name="photo"]').set_input_files({"name": "test.jpg", "mimeType": "image/jpeg",
                                                         "buffer": base64.b64decode(TEST_PHOTO.split(",", 1)[1])})
    page.get_by_role("button", name="추억 저장").click()
    expect(page.get_by_role("dialog", name="추억 기록")).to_be_visible()
    expect(page.get_by_role("img", name="공동 추억 사진")).to_be_visible()
    expect(page.get_by_text("정말 즐거웠어", exact=True).first).to_be_visible()
    shot("21-shared-diary")
    page.locator("#memory-view-date").click()
    expect(page.get_by_role("dialog", name="우리 일정")).to_be_visible()
    page.evaluate("window.danduriBack()")
    page.locator("#tabs [data-act=plans]").click()
    expect(page.locator("#page .personal-page > button").first).to_have_text("데이트 일정 만들기")
    expect(page.get_by_role("heading", name="오늘의 데이트", exact=True)).to_have_count(0)
    page.locator("#page").get_by_role("button", name="우리 캘린더", exact=False).click()
    page.get_by_role("button", name="추억 보기", exact=True).click()
    expect(page.get_by_role("img", name="공동 추억 사진")).to_be_visible()
    expect(page.locator(".shared-note").get_by_text("정말 즐거웠어", exact=True)).to_be_visible()
    expect(page.get_by_text("내 기록 수정", exact=True)).to_be_visible()
    shot("25-memory-from-calendar")
    page.evaluate("window.danduriBack()")
    page.get_by_role("button", name="데이트 일정 만들기", exact=True).click()
    proposal = page.get_by_role("dialog", name="새 데이트 일정")
    expect(proposal).to_be_visible()
    proposal.get_by_label("일정 이름").fill("산책 데이트")
    proposal.get_by_label("출발 시간").fill("16:30")
    proposal.get_by_label("일정 메모").fill("창가 자리")
    proposal.get_by_label("장소 검색").fill("없는테스트가게")
    proposal.get_by_role("button", name="검색", exact=True).click()
    expect(proposal.get_by_text("검색 결과가 없어요.", exact=False)).to_be_visible()
    expect(proposal.get_by_role("link", name="네이버 지도에서 검색")).to_be_visible()
    search = proposal.get_by_label("장소 검색")
    search.fill("연남동 카페")
    search.press("Enter")
    expect(proposal.get_by_text(SEARCH_CAFE["address"], exact=False)).to_be_visible()
    proposal.get_by_text("결과 지도 보기", exact=True).click()
    expect(proposal.locator("#date-map-view")).to_be_visible()
    shot("23-date-place-map")
    proposal.get_by_text("결과 지도 보기", exact=True).click()
    add = proposal.get_by_role("button", name=SEARCH_CAFE["name"] + " 일정에 추가")
    add.click()
    expect(add).to_be_disabled()
    expect(proposal.get_by_label("저장한 장소에서 추가")).to_be_visible()
    proposal.locator("#couple-stop-select").select_option(PRIVATE["id"])
    expect(proposal.locator("#couple-stops li")).to_have_count(2)
    proposal.get_by_text("방문 정보·길찾기", exact=True).click()
    route = proposal.get_by_role("link", name="이전 장소에서 길찾기")
    expect(route).to_have_attribute("href", re.compile(r"^https://map\.kakao\.com/link/from/.+/to/.+"))
    expect(proposal.get_by_text("이전 장소에서 직선", exact=False)).to_be_visible()
    expect(proposal.get_by_role("link", name="영업시간·휴무 확인")).to_have_count(2)
    shot("27-visit-info")
    proposal.get_by_text("두 사람 예상 비용", exact=True).click()
    expect(proposal.locator("#date-budget-total")).to_have_text("비용 미정")
    proposal.locator("[data-stop-cost='0']").fill("16000")
    expect(proposal.locator("#date-budget-total")).to_have_text("입력한 금액 합계 16,000원 · 미정 1곳")
    proposal.locator("[data-stop-cost='1']").fill("0")
    expect(proposal.locator("#date-budget-total")).to_have_text("두 사람 예상 합계 16,000원")
    shot("28-date-budget")
    proposal.get_by_role("button", name=SEARCH_CAFE["name"] + " 빼기").click()
    expect(add).to_be_enabled()
    add.click()
    proposal.get_by_role("button", name=SEARCH_CAFE["name"] + " 위로").click()
    expect(proposal.get_by_label("일정 이름")).to_have_value("산책 데이트")
    expect(proposal.get_by_label("출발 시간")).to_have_value("16:30")
    expect(proposal.get_by_label("일정 메모")).to_have_value("창가 자리")
    shot("22-date-proposal")
    proposal.get_by_role("button", name="우리 캘린더에 추가").click()
    expect(page.get_by_role("dialog", name="우리 캘린더").get_by_text("산책 데이트")).to_be_visible()
    created = next(item["body"] for item in server.items if item["body"].get("title") == "산책 데이트")
    assert [place["id"] for place in created["stops"]] == [SEARCH_CAFE["id"], PRIVATE["id"]]
    assert created["start"] == "16:30" and created["note"] == "창가 자리"
    assert [place["cost"] for place in created["stops"]] == [-1, 0]
    page.goto(home)
    page.locator("#tabs [data-act=saved]").click()
    page.get_by_role("button", name="직접 장소 찾기").click()
    page.locator("#place-search").fill(DISCOVERY["name"])
    page.locator('#sheet [data-act="publicSearch"]').click()
    page.get_by_role("button", name=DISCOVERY["name"], exact=False).click()
    detail = page.get_by_role("dialog", name=DISCOVERY["name"])
    expect(detail.get_by_role("button", name="내 장소에 저장")).to_be_visible()
    expect(detail.get_by_role("button", name="함께 갈 곳에 담기")).to_be_visible()
    shot("26-discovered-place")
    detail.get_by_role("button", name="일정에 추가").click()
    expect(page.get_by_role("dialog", name="일정에 추가")).to_be_visible()
    assert all(row["id"] != DISCOVERY["id"] for row in server.personal)
    page.goto(home)
    page.locator("#tabs [data-act=saved]").click()
    page.get_by_role("button", name="직접 장소 찾기").click()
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
    expect(page.locator("#nearby-status")).to_contain_text("연결하지 못했어요")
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
    page.locator("#tabs [data-act=events]").click()
    page.get_by_role("button", name="내 주변 공원·산책로").click()
    page.evaluate("""() => {
        let requests = 0;
        navigator.geolocation.getCurrentPosition = (ok, fail, options) => {
            window.walkHighAccuracy = options.enableHighAccuracy;
            ok({ coords: { latitude: 37.598043, longitude: 126.919446,
                accuracy: ++requests === 1 ? 150 : 25 } });
        };
    }""")
    page.locator("#nearby-locate").click()
    assert page.evaluate("window.walkHighAccuracy") is True
    expect(page.locator("#nearby-status")).to_contain_text("위치 오차가 약 150m")
    expect(page.locator("[data-nearby-index]")).to_have_count(0)
    page.locator("#nearby-locate").click()
    expect(page.locator("#nearby-status")).to_contain_text("직선거리순")
    expect(page.locator("[data-nearby-index]").first).to_contain_text("역말어린이공원")
    expect(page.locator("[data-nearby-index]").first).to_contain_text("어린이공원 · 50m 미만")
    expect(page.locator("[data-nearby-index]")).to_have_count(24)
    page.locator("#nearby-more").click()
    expect(page.locator("[data-nearby-index]")).to_have_count(48)
    expect(page.locator("[data-nearby-index]").first).to_contain_text("역말어린이공원")
    expect(page.locator("#nearby-filter")).to_be_hidden()
    page.locator("[data-nearby-index]").first.click()
    expect(page.get_by_role("dialog", name="역말어린이공원")).to_be_visible()
    page.evaluate("window.danduriBack()")
    page.goto(home)
    page.locator("#tabs [data-act=saved]").click()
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
    page.locator("#tabs [data-act=saved]").click()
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
    profile = page.locator(".profile-page")
    expect(profile.locator(".profile-heading button")).to_have_count(0)
    partner = profile.locator(".profile-partner-row")
    expect(partner).to_be_visible()
    page.wait_for_function("""() => {
        const row = document.querySelector('.profile-partner-row');
        const photo = row?.querySelector('.profile-avatar')?.getBoundingClientRect();
        const copy = row?.querySelector('.personal-row-copy')?.getBoundingClientRect();
        return photo?.width > 0 && copy?.width > 0 &&
            photo.right <= copy.left && photo.top < copy.bottom && copy.top < photo.bottom;
    }""", timeout=5000)
    expect(profile.get_by_role("heading", name="앱 설정", exact=True)).to_be_visible()
    expect(profile.get_by_role("heading", name="서비스 관리", exact=True)).to_be_visible()
    expect(profile.get_by_role("button", name="계정 관리", exact=True)).to_have_count(1)
    expect(profile.get_by_role("button", name="개인정보 및 공유 범위", exact=True)).to_be_visible()
    shot("10-profile")
    profile.get_by_role("button", name="계정 관리", exact=True).click()
    account = page.get_by_role("dialog", name="계정과 로그인")
    expect(account.get_by_role("button", name="로그아웃", exact=True)).to_have_count(1)
    page.evaluate("window.danduriBack()")
    page.get_by_role("button", name="데이터 동기화 및 백업", exact=True).click()
    page.get_by_role("button", name="이 기기의 이전 기록", exact=True).click()
    page.get_by_role("button", name="이 기기 일기", exact=True).click()
    expect(page.get_by_role("heading", name="이 기기 일기")).to_be_visible()
    expect(page.get_by_role("button", name="둘만의 공간", exact=True)).to_have_count(0)
    page.goto(home)
    page.locator("#tabs [data-act=saved]").click()
    page.evaluate("""localStorage.setItem('danduri-earlier-imports-v1', JSON.stringify([
        {raw: '예전에 찾은 카페', note: '예전에 찾은 카페'}, {raw: '남겨 둘 입력', note: '남겨 둘 입력'}
    ]))""")
    page.locator('#page [data-act="import"]').click()
    expect(page.get_by_role("heading", name="인스타에서 담기")).to_be_visible()
    page.locator("#ig-url").focus()
    shot("11-import")
    page.locator("#ig-note").fill("지금 찾는 장소")
    old_entry = page.get_by_role("button", name="예전에 찾은 카페", exact=True)
    expect(old_entry).to_be_hidden()
    page.get_by_text("이전 입력", exact=True).click()
    expect(old_entry).to_be_visible()
    page.get_by_role("button", name="예전에 찾은 카페 이전 입력 지우기").click()
    expect(old_entry).to_have_count(0)
    expect(page.get_by_role("button", name="남겨 둘 입력", exact=True)).to_be_visible()
    expect(page.locator("#ig-note")).to_have_value("지금 찾는 장소")
    assert page.evaluate("JSON.parse(localStorage.getItem('danduri-earlier-imports-v1')).length") == 1
    page.evaluate("window.danduriBack()")
    expect(page.locator("#sheet")).to_be_hidden()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if shots:
        page.wait_for_function("navigator.serviceWorker.controller !== null")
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
        expect(page.locator("#welcome-login")).to_be_visible()
    assert not errors, errors
    context.close()


def invite_contexts(browser, origin, server, shots):
    """Use separate cookie jars to model a messenger tab and installed PWA."""
    server.mode, server.invite = "guest", ""
    home = origin + "/together/"
    def invite_context():
        context = browser.new_context()
        # Shell caching is tested separately. These contexts isolate cookies
        # without concurrent WebKit service workers on the fixture origin.
        context.add_init_script("Object.defineProperty(navigator, 'serviceWorker', { value: undefined })")
        return context

    sender = invite_context()
    messenger = app = None
    try:
        waiting = sender.new_page()
        server.mode = "solo"
        waiting.goto(home)
        # This fixture exercises cookie isolation, not pointer actionability on an
        # inactive WebKit tab. A DOM activation avoids background frame throttling.
        waiting.get_by_role("button", name="상대방 초대", exact=False).evaluate("(button) => button.click()")
        with waiting.expect_response(lambda response: response.url.endswith("/v1/couple")
                                     and response.request.method == "POST"
                                     and response.request.post_data_json.get("action") == "invite", timeout=10000):
            waiting.locator("#couple-invite").evaluate("(button) => button.click()")
        check = waiting.get_by_role("button", name="연결 상태 확인", exact=True)
        expect(check).to_be_visible()
        check.evaluate("(button) => button.click()")
        expect(waiting.get_by_text("상대방의 수락을 기다리고 있어요.")).to_be_visible()
        waiting.set_viewport_size({"width": 390, "height": 844})
        # Windows WebKit can keep its font task suspended across cookie jars.
        # Keep screenshots out of the session assertions on that host.
        if os.name != "nt":
            waiting.screenshot(path=shots / "20-sent-invite.png", animations="disabled")
        waiting.clock.install()
        server.mode = "guest"
        messenger = invite_context()
        outside = messenger.new_page()
        outside.goto(home + "#invite=" + CODE + "&source=messenger")
        expect(outside.get_by_role("heading", name="단둘이 커플 초대")).to_be_visible()
        copied = outside.locator("#incoming-couple-code").input_value()
        assert copied == CODE
        app = invite_context()
        app.add_cookies([{"name": "test_session", "value": "solo", "url": origin}])
        inside = app.new_page()
        inside.goto(home)
        expect(inside.locator("#sheet")).to_be_hidden()
        inside.get_by_role("button", name="상대방 초대", exact=False).dispatch_event("click")
        inside.get_by_label("초대 코드 또는 링크").evaluate("(input, value) => { input.value = value; }", copied)
        server.expire_preview = True
        with inside.expect_response(lambda response: response.url.endswith("/v1/social/couple-invitation")
                                    and response.request.method == "POST"):
            inside.get_by_role("button", name="초대 확인").dispatch_event("click")
        expect(inside.get_by_text("같은 계정으로 로그인하면 이 초대로 돌아와요.")).to_be_visible()
        # The browser-opened callback has the session cookie but no prior tab's sessionStorage.
        reopened = app.new_page()
        reopened.goto(home + "?social=done")
        expect(reopened.get_by_role("heading", name="커플 연결 확인")).to_be_visible()
        expect(reopened.get_by_text("두리님이 초대했어요.")).to_be_visible()
        reopened.close()
        # Ordinary signed startup can recover the same invite from that context's cookie.
        inside.goto(home)
        expect(inside.get_by_role("heading", name="커플 연결 확인")).to_be_visible()
        inside.get_by_role("button", name="연결하기", exact=True).dispatch_event("click")
        expect(inside.get_by_role("heading", name="둘의 공간이 열렸어요")).to_be_visible()
        waiting.clock.fast_forward(3000)
        waiting.evaluate("window.dispatchEvent(new Event('online'))")
        expect(waiting.get_by_role("heading", name="우리 두 사람")).to_be_visible()
        expect(waiting.get_by_role("dialog", name="우리 두 사람").get_by_text("두리", exact=True)).to_be_visible()
        waiting.bring_to_front()
        if os.name != "nt":
            waiting.screenshot(path=shots / "21-invite-confirmed.png", animations="disabled")
        inside.bring_to_front()
        inside.get_by_role("button", name="홈으로 가기").dispatch_event("click")
        expect(inside.locator(".home-couple-profiles")).to_contain_text(re.compile("하나.*두리|두리.*하나"))
        assert outside.locator("#incoming-couple-code").input_value() == CODE
    finally:
        sender.close()
        if app:
            app.close()
        if messenger:
            messenger.close()


def verify_shell_update(browser, origin, server):
    server.mode = "paired"
    server.shell_phase = "previous"
    context = browser.new_context()
    context.add_cookies([{"name": "test_session", "value": "paired", "url": origin, "httpOnly": True}])
    home = origin + "/together/"
    page = context.new_page()
    page.goto(home)
    page.evaluate("() => navigator.serviceWorker.ready.then(() => true)")
    page.reload()
    assert page.evaluate("navigator.serviceWorker.controller !== null")
    old_cache, = page.evaluate("caches.keys()")
    assert old_cache.startswith("danduri-shell-v29-")

    def update(phase):
        server.shell_phase = phase
        return page.evaluate("""async () => {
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
          await registration.update();
          return outcome;
        }""")

    try:
        assert update("mixed") == "redundant"
        assert page.evaluate("caches.keys()") == [old_cache]
        assert update("complete") == "installed"
        page.reload()
        expect(page.locator(".home-couple-profiles")).to_contain_text(re.compile("하나.*두리|두리.*하나"))
        assert page.evaluate("Boolean(window.fixtureShellUpdated)") is False
        page.close()
        page = context.new_page()
        page.goto(home)
        expect(page.locator("html")).to_have_attribute("data-fixture-shell-updated", "1")
        expect(page.locator(".home-couple-profiles")).to_contain_text(re.compile("하나.*두리|두리.*하나"))
        assert page.evaluate("caches.keys()") == ["danduri-shell-v70-update-fixture"]
    finally:
        context.close()
        server.shell_phase = "original"


def weekly_journey(chromium, webkit, devices, origin, server, output):
    """Follow one discovery through a shared Saturday trip and its memory."""
    thursday = datetime(2026, 12, 3, 12, tzinfo=timezone(timedelta(hours=9)))
    saturday = thursday + timedelta(days=2)
    day = saturday.date().isoformat()
    server.journey_day = thursday.date()
    server.items, server.personal, server.posts, server.course_attempts = [], [], [], [{}]
    server.items.append({"kind": "relationship", "id": "settings", "revision": 1,
                         "body": {"since": (thursday - timedelta(days=525)).date().isoformat()}})
    android = chromium.new_context(**devices["Pixel 7"], reduced_motion="reduce")
    ios = webkit.new_context(**devices["iPhone 13"], reduced_motion="reduce")
    home = origin + "/together/"
    try:
        android.add_cookies([{"name": "test_session", "value": "paired", "url": origin, "httpOnly": True}])
        ios.add_cookies([{"name": "test_session", "value": "paired2", "url": origin, "httpOnly": True}])
        a, b = android.new_page(), ios.new_page()
        for page in (a, b):
            page.clock.set_fixed_time(thursday)
            page.goto(home)
            expect(page.locator(".home-couple-profiles")).to_contain_text(re.compile("하나.*두리|두리.*하나"))
            expect(page.locator(".home-together-days b")).to_have_text("526일")
            expect(page.locator(".home-anniversary-row")).to_have_count(1)
            expect(page.locator("[data-anniversary=christmas]")).to_contain_text("크리스마스D-22")
            expect(page.get_by_role("heading", name="다가오는 데이트")).to_be_visible()
            expect(page.get_by_role("button", name="일정 만들기", exact=True)).to_be_visible()
            expect(page.get_by_role("heading", name="우리의 추억")).to_have_count(0)
            expect(page.locator(".home-memory")).to_have_count(0)

        a.get_by_role("button", name="일정 만들기", exact=True).click()
        expect(a.get_by_label("일정 이름")).to_be_visible()
        a.evaluate("window.danduriBack()")

        a.locator("#tabs [data-act=saved]").click()
        a.get_by_role("button", name="인스타에서 장소 가져오기").click()
        a.get_by_label("게시물 링크").fill("https://www.instagram.com/p/WeekTest1/")
        a.get_by_role("button", name="원본 링크 함께 담기").click()
        a.get_by_role("button", name="장소 추가·다시 분석").click()
        a.locator("#ig-note").fill(DISCOVERY["name"])
        a.get_by_role("button", name="캡션으로 장소 찾기").click()
        a.locator("#import-analysis .remote-choice").click()
        a.get_by_role("button", name="1곳 함께 담기").click()
        expect(a.get_by_role("button", name=DISCOVERY["name"], exact=False)).to_be_visible()
        a.locator("#sheet").get_by_role("button", name=DISCOVERY["name"], exact=False).click()
        a.get_by_role("button", name="여기 갈래?", exact=True).click()
        expect(a.get_by_role("button", name="제안 보기", exact=True)).to_be_visible()
        b.reload()
        expect(b.get_by_role("heading", name="여기 같이 갈래?")).to_be_visible()
        expect(b.locator(".proposal-card")).to_contain_text(DISCOVERY["name"])
        b.screenshot(path=output / "place-proposal-incoming.png", animations="disabled")
        proposal_id = sha256(DISCOVERY["id"].encode()).hexdigest()
        b.goto(home + "#notification=test-space:" + proposal_id)
        expect(b.get_by_role("dialog", name="여기 같이 갈래?")).to_be_visible()
        expect(b.locator("#sheet .proposal-card")).to_contain_text(DISCOVERY["name"])
        b.evaluate("window.danduriBack()")
        expect(b.locator("#sheet")).to_be_hidden()
        b.locator("#page").get_by_role("button", name="다음에 가자").click()
        expect(b.locator("#page .proposal-card")).to_have_count(0)
        b.locator("#tabs [data-act=saved]").click()
        b.get_by_role("button", name="함께 갈 곳", exact=False).click()
        b.get_by_role("button", name="장소 제안 내역").click()
        b.locator("#sheet").get_by_role("button", name=DISCOVERY["name"], exact=False).click()
        b.get_by_role("button", name="좋아, 가자!").click()
        expect(b.get_by_role("button", name="데이트 일정 잡기")).to_be_visible()
        b.screenshot(path=output / "place-proposal-accepted.png", animations="disabled")
        b.get_by_role("button", name="데이트 일정 잡기").click()
        expect(b.locator("#couple-stops li")).to_contain_text(DISCOVERY["name"])
        b.evaluate("window.danduriBack()")
        a.reload()
        a.get_by_role("button", name="알림", exact=True).click()
        expect(a.get_by_role("button", name="우리 둘 다 가고 싶은 곳이 생겼어요!", exact=False)).to_be_visible()
        a.evaluate("window.danduriBack()")
        a.locator("#tabs [data-act=saved]").click()
        a.get_by_role("button", name="함께 갈 곳", exact=False).click()
        a.locator('[data-visit="both"]').click()
        expect(a.locator("#shared-place-list")).to_contain_text(DISCOVERY["name"])
        a.locator('[data-visit=""]').click()

        b.locator("#tabs [data-act=events]").click()
        b.locator("#events-period").select_option("weekend")
        b.get_by_role("button", name="예정된 검증 행사", exact=False).click()
        b.get_by_role("button", name="일정에 추가").click()
        expect(b.get_by_label("날짜", exact=True)).to_have_value(day)
        expect(b.locator("#date-place-query")).to_have_value("테스트 전시장")
        b.evaluate("window.danduriBack()")

        b.locator("#tabs [data-act=saved]").click()
        b.get_by_role("button", name="게시물", exact=True).click()
        expect(b.locator("#shared-posts-list").get_by_role("button", name=DISCOVERY["name"], exact=False)).to_be_visible()
        b.get_by_role("button", name="함께 갈 곳", exact=False).click()
        b.get_by_role("button", name=DISCOVERY["name"], exact=False).click()
        b.get_by_role("button", name="이곳에서 코스 짜기").click()
        b.locator('#ai-course [name=day]').fill(day)
        b.locator('#ai-course [name=stop_count]').select_option("6")
        b.get_by_role("button", name="코스 추천받기", exact=True).click()
        b.get_by_role("button", name="공동 일정에 추가").click()
        expect(b.locator("#couple-stops li")).to_have_count(6)
        b.get_by_label("일정 이름").fill("토요일에 둘이")
        b.get_by_role("button", name="우리 캘린더에 추가").click()
        expect(b.get_by_role("dialog", name="우리 캘린더")).to_be_visible()

        a.goto(home)
        expect(a.get_by_role("heading", name="다가오는 데이트")).to_be_visible()
        expect(a.locator(".home-date-countdown")).to_have_text("D-2")
        expect(a.locator(".home-date-copy small")).to_contain_text("장소 6곳")
        a.get_by_role("button", name="토요일에 둘이", exact=False).click()
        a.locator("#date-day-edit").click()
        a.get_by_label("출발 시간").fill("13:30")
        a.get_by_label("일정 메모").fill("입구에서 만나자")
        a.get_by_role("button", name="변경 저장").click()
        expect(a.get_by_role("dialog", name="토요일에 둘이")).to_contain_text("13:30 출발")

        for page in (a, b):
            page.clock.set_fixed_time(saturday)
            page.goto(home)
            expect(page.get_by_role("heading", name="오늘의 데이트")).to_be_visible()
            expect(page.locator(".home-date-copy small")).to_have_text("토요일 오후 1시 30분 · 장소 6곳")
            page.get_by_role("button", name="토요일에 둘이", exact=False).click()
            expect(page.get_by_role("dialog", name="토요일에 둘이")).to_contain_text("13:30 출발")
            expect(page.get_by_role("link", name="이 장소 길찾기")).to_have_attribute("href", re.compile("https://map.kakao.com/link/to/"))
        b.screenshot(path=output / "week-date-day.png", animations="disabled")
        a.locator("#date-day-edit").click()
        a.get_by_text("두 사람 예상 비용", exact=True).click()
        a.locator('[data-stop-cost="0"]').fill("16000")
        a.get_by_role("button", name="변경 저장").click()
        expect(a.locator(".date-budget-summary")).to_contain_text("16,000원")
        a.locator("#date-day-complete").click()
        a.locator("#date-day-memory").click()
        a.get_by_label("오늘의 기록").fill("정말 즐거웠어")
        a.locator('input[name="photo"]').set_input_files({"name": "test.jpg", "mimeType": "image/jpeg",
                                                           "buffer": base64.b64decode(TEST_PHOTO.split(",", 1)[1])})
        a.get_by_role("button", name="추억 저장").click()
        expect(a.get_by_role("img", name="공동 추억 사진")).to_be_visible()

        b.clock.set_fixed_time(saturday + timedelta(days=1))
        b.goto(home)
        expect(b.locator(".home-date")).to_have_count(0)
        expect(b.get_by_role("heading", name="우리의 추억")).to_be_visible()
        expect(b.locator(".home-memory img")).to_have_attribute("src", re.compile("^data:image/jpeg;base64,"))
        b.get_by_role("button", name="우리의 추억 전체 보기").click()
        expect(b.get_by_role("dialog")).to_be_visible()
        b.evaluate("window.danduriBack()")
        b.locator("#tabs [data-act=plans]").click()
        b.get_by_role("button", name="우리 캘린더", exact=False).click()
        b.get_by_role("button", name="추억 보기", exact=True).click()
        expect(b.get_by_role("img", name="공동 추억 사진")).to_be_visible()
        expect(b.locator(".shared-note")).to_contain_text("정말 즐거웠어")
        b.screenshot(path=output / "week-partner-memory.png", animations="disabled")

        a.goto(home)
        patterned_photo = a.evaluate("""() => {
            const image = document.createElement('canvas');
            image.width = 540; image.height = 360;
            const context = image.getContext('2d');
            context.fillStyle = 'gold'; context.fillRect(0, 0, 540, 360);
            context.fillStyle = 'teal'; context.fillRect(120, 0, 140, 240);
            context.fillStyle = 'coral'; context.fillRect(310, 90, 80, 240);
            return image.toDataURL('image/jpeg');
        }""")
        with a.expect_file_chooser() as picking:
            a.get_by_role("button", name="상대 사진 골라주기").click()
        picking.value.set_files({"name": "test.jpg", "mimeType": "image/jpeg",
                                 "buffer": base64.b64decode(patterned_photo.split(",", 1)[1])})
        expect(a.get_by_role("img", name="선택한 사진")).to_be_visible()
        preview = a.locator("#couple-photo-preview")
        original_crop = preview.evaluate("element => element.toDataURL()")
        a.get_by_role("slider", name="확대").press("End")
        expect(a.get_by_role("slider", name="확대")).to_have_value("3")
        enlarged = preview.evaluate("element => element.toDataURL()")
        assert enlarged != original_crop
        preview.press("ArrowLeft")
        assert preview.evaluate("element => element.toDataURL()") != enlarged
        a.get_by_role("button", name="이 사진으로 바꾸기").click()
        expect(a.locator("img[data-profile-seat='2']")).to_have_attribute("src", re.compile("^data:image/jpeg;base64,"))
        b.goto(home)
        expect(b.locator("img[data-profile-seat='2']")).to_have_attribute("src", re.compile("^data:image/jpeg;base64,"))
        a.get_by_role("button", name="두리 사진 크게 보기").click()
        expect(a.locator(".home-photo-viewer img")).to_have_attribute("src", re.compile("^data:image/jpeg;base64,"))
        expect(a.get_by_role("button", name="사진 바꾸기", exact=True)).to_be_visible()
        a.get_by_role("button", name="닫기", exact=True).click()
        expect(b.locator(".home-couple-profiles").get_by_text("고른 사진", exact=False)).to_have_count(0)
        expect(b.locator(".notice-dot")).to_be_visible()
        b.screenshot(path=output / "week-couple-profile.png", animations="disabled")
        tablet = webkit.new_context(viewport={"width": 820, "height": 1180}, has_touch=True, is_mobile=True)
        try:
            tablet.add_cookies([{"name": "test_session", "value": "paired2", "url": origin, "httpOnly": True}])
            tablet_page = tablet.new_page()
            tablet_page.goto(home)
            expect(tablet_page.locator("img[data-profile-seat='2']")).to_have_attribute("src", re.compile("^data:image/jpeg;base64,"))
            assert tablet_page.evaluate("""() => {
              const photos = [...document.querySelectorAll('.home-photo-frame')];
              const cards = [...document.querySelectorAll('.home-polaroid')].map(card => card.getBoundingClientRect());
              const counter = document.querySelector('.home-together-days').getBoundingClientRect();
              return photos.length === 2 && photos[0].offsetWidth >= 72 && cards[0].left < cards[1].left && cards[0].top < cards[1].top
                && photos.every(photo => photo.offsetHeight >= photo.offsetWidth * 1.5 && Math.abs(photo.offsetWidth - photos[0].offsetWidth) <= 1)
                && counter.bottom <= cards[0].top && cards[0].right > cards[1].left;
            }""")
            tablet_page.screenshot(path=output / "week-couple-tablet.png", animations="disabled")
            tablet_page.locator("#tabs [data-act=saved]").click()
            tablet_page.get_by_role("button", name="게시물", exact=True).click()
            expect(tablet_page.locator("#shared-posts-list")).to_contain_text(DISCOVERY["name"])
            tablet_page.get_by_role("button", name="함께 갈 곳", exact=True).click()
            expect(tablet_page.locator("#shared-place-list")).to_contain_text(DISCOVERY["name"])
            tablet_page.screenshot(path=output / "saved-tablet.png", animations="disabled")
        finally:
            tablet.close()
        b.get_by_role("button", name="알림", exact=True).click()
        b.get_by_role("button", name="상대가 내 프로필 사진을 골라 줬어요").click()
        b.get_by_role("button", name="편집", exact=True).click()
        reset_photo = b.get_by_role("button", name="기본 사진으로 되돌리기")
        reset_photo.click()
        expect(reset_photo).to_have_count(0)
        for days, kind, label in ((74, "hundred", "600일 기념일오늘"),
                                  (75, "white", "화이트데이D-26"),
                                  (200, "year", "2주년D-5")):
            b.clock.set_fixed_time(thursday + timedelta(days=days))
            b.goto(home)
            expect(b.locator(".home-anniversary-row")).to_have_count(1)
            expect(b.locator(f"[data-anniversary={kind}]")).to_contain_text(label)
    finally:
        server.journey_day = None
        android.close()
        ios.close()


def theme_accessibility(browser, origin, server, output):
    server.mode, server.items, server.personal, server.posts = "paired", [], [], []
    context = browser.new_context(viewport={"width": 320, "height": 568}, is_mobile=True, has_touch=True,
                                  reduced_motion="reduce", color_scheme="dark", service_workers="block")
    # Model Safari's visual viewport shrinking independently of the layout viewport.
    context.add_init_script("""(() => {
      const viewport = new EventTarget();
      Object.assign(viewport, {height: innerHeight, offsetTop: 0, scale: 1});
      Object.defineProperty(window, "visualViewport", {value: viewport});
      window.setFixtureKeyboard = (height) => {
        viewport.height = innerHeight - height;
        viewport.dispatchEvent(new Event("resize"));
      };
    })()""")
    page = context.new_page()

    def profile_settings_fixture(route):
        response = route.fetch()
        route.fulfill(response=response, json={**response.json(),
            "profileSettings": {"revision": 1, "own": {}, "partner": {}, "media": {}}})

    page.route("**/v1/couple", profile_settings_fixture)
    page.goto(origin + "/together/", wait_until="domcontentloaded")
    photos = page.locator(".home-polaroid")
    expect(photos).to_have_count(2)
    schedule = page.get_by_role("button", name="일정 만들기", exact=True)
    expect(schedule).to_be_visible()
    assert schedule.bounding_box()["y"] + schedule.bounding_box()["height"] < photos.first.bounding_box()["y"]
    assert schedule.bounding_box()["height"] >= 44
    assert photos.first.evaluate("(node) => getComputedStyle(node.parentElement).animationName") == "none"
    expect(page.locator('meta[name="theme-color"]')).to_have_attribute("content", "#f8edee")
    schedule.click()
    editor = page.get_by_role("dialog", name="새 데이트 일정")
    name = editor.get_by_label("일정 이름")
    name.focus()
    assert name.evaluate("(node) => parseFloat(getComputedStyle(node).fontSize)") >= 16
    expect(name).to_be_focused()
    expect(name).to_have_css("outline-color", "rgb(142, 54, 88)")
    assert name.evaluate("(node) => parseFloat(getComputedStyle(node).outlineWidth)") >= 2
    page.evaluate("setFixtureKeyboard(230)")
    expect(page.locator("#sheet")).to_have_css("bottom", "230px")
    assert page.locator("#sheet").evaluate("(node) => node.getBoundingClientRect().bottom <= visualViewport.height + 1")
    expect(editor.get_by_role("button", name="우리 캘린더에 추가")).to_be_visible()
    if output:
        page.screenshot(path=output / "theme-keyboard-viewport.png", animations="disabled")
    page.evaluate("setFixtureKeyboard(0)")
    expect(page.locator("#sheet")).to_have_css("bottom", "0px")
    editor.get_by_role("button", name="닫기").click()

    page.locator("#tabs [data-act=saved]").click()
    active = page.locator('.saved-views [aria-pressed="true"], .shelf-tabs [aria-pressed="true"]').first
    if active.count():
        assert active.evaluate("(node) => getComputedStyle(node).boxShadow") != "none"
    page.get_by_role("button", name="프로필", exact=True).click()
    expect(page.locator(".profile-page")).to_have_css("background-color", "rgb(42, 33, 41)")
    page.get_by_role("button", name="편집", exact=True).click()
    settings = page.get_by_role("dialog", name="프로필 편집")
    expect(settings).to_have_css("background-color", "rgb(42, 33, 41)")
    nickname = settings.get_by_label("이름 또는 닉네임")
    expect(nickname).to_have_css("background-color", "rgb(59, 45, 57)")
    expect(nickname).to_have_css("border-top-color", "rgb(170, 140, 159)")
    nickname.focus()
    expect(nickname).to_have_css("outline-color", "rgb(241, 167, 198)")
    if output:
        page.screenshot(path=output / "theme-dark-settings.png", animations="disabled")
    context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--compare-ref", help="Git revision used to capture the previous login startup")
    parser.add_argument("--bundled-chromium", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    mimetypes.add_type("application/manifest+json", ".webmanifest")
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Fixtures, directory=ROOT / "shared"))
    server.mode, server.invite, server.baseline, server.expire_preview = "guest", "", {}, False
    server.posts, server.journey_day = [], None
    server.shell_phase = "original"
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            chromium = playwright.chromium.launch(channel=None if args.bundled_chromium else "chrome")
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
                page.wait_for_function("""() => ['#session-startup','#welcome'].some(selector => {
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
                    page.get_by_role("button", name="둘만의 공간", exact=False).click()
                    page.get_by_role("button", name="우리 캘린더", exact=False).click()
                    page.get_by_text("우리 일정", exact=True).click()
                    page.locator("#plan-memory").click()
                    expect(page.get_by_role("img", name="공동 추억 사진")).to_have_count(0)
                    page.get_by_role("button", name="사진 1 보기").click()
                    expect(page.get_by_role("img", name="공동 추억 사진")).to_be_visible()
                page.context.close()
                server.baseline = {}
            theme_accessibility(chromium, origin, server, args.output)
            print("Chromium theme: compact home action, reduced motion, focus, dark settings and keyboard viewport passed.", flush=True)
            verify_shell_update(chromium, origin, server)
            print("PWA shell: refuses mixed assets, activates coherent update and retains session.", flush=True)
            webkit = playwright.webkit.launch()
            mobile_flow(webkit, origin, server, playwright.devices["iPhone 13"])
            print("WebKit iPhone 13: signup, restore, invite, filters and navigation passed.")
            invite_contexts(webkit, origin, server, args.output)
            print("WebKit separate sessions: invite copy, expiry, existing login and cookie recovery passed.")
            weekly_journey(chromium, webkit, playwright.devices, origin, server, args.output)
            print("Couple journey: Instagram save, weekend discovery, course, partner edit, costs, and photo archive passed.")
            chromium.close()
            webkit.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
