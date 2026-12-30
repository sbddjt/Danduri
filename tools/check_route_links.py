"""Verify actual map CTAs without opening a provider or using a real location."""
import argparse
import json
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import quote

from playwright.sync_api import expect, sync_playwright
from check_mobile import Fixtures, ROOT, PLACE, PRIVATE, today_seoul


def run(browser, server, output, width, height):
    server.mode, server.personal = "paired", [dict(id=PRIVATE["id"], place=PRIVATE)]
    stops = [PLACE]
    server.items = [dict(kind="plan", id="today", revision=1, body=dict(
        title="우리 일정", date=str(today_seoul()), start="14:00", stops=stops, note="창가 자리")),
        dict(kind="heart", id="other", revision=1, body=dict(place=PLACE, seat=2))]
    origin = f"http://127.0.0.1:{server.server_port}"
    ctx = browser.new_context(viewport=dict(width=width, height=height), is_mobile=True,
        has_touch=True, timezone_id="Asia/Seoul", reduced_motion="reduce", service_workers="block")
    blocked, errors, rows = [], [], []

    def local(route):
        if route.request.url.startswith(origin + "/"):
            return route.continue_()
        blocked.append(route.request.resource_type)
        route.abort()

    ctx.route("**/*", local)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    find = page.locator

    def shot(name):
        page.screenshot(path=output/f"{width}-{name}.png")

    def measure(selector, label, url=None):
        item = find(selector)
        expect(item).to_have_text(label)
        if url:
            expect(item).to_have_attribute("href", url)
            assert item.get_attribute("data-ext") is not None
        item.evaluate("e => e.scrollIntoView({block:'center', behavior:'instant'})")
        info = item.evaluate("""e => {
          const s=getComputedStyle(e), b=e.getBoundingClientRect();
          return {width:b.width,height:b.height,font:parseFloat(s.fontSize),fill:s.backgroundColor,
            border:s.borderWidth,href:e.getAttribute('href'),fits:b.left>=0 && b.right<=innerWidth &&
            e.scrollWidth<=e.clientWidth+1,hit:[b.left+5,b.x+b.width/2,b.right-5].every(x=>
              e.contains(document.elementFromPoint(x,b.y+b.height/2)))};
        }""")
        rows.append(dict(label=label, selector=selector, **info))
        print(width, label, round(info["width"]), round(info["height"]), info["font"], info["fill"], info["hit"])

    def point(place):
        return f'{quote(place["name"])},{place["lat"]},{place["lng"]}'

    base = "https://map.kakao.com/link/"
    first = base+"to/"+point(PLACE)
    naver = "https://map.naver.com/p/search/"+quote(PLACE["name"]+" "+PLACE["address"])
    visit = ".date-visit-list li:first-child"
    page.goto(origin+"/together/")
    find("#page [data-act=dateDay]").tap()
    expect(find(visit)).to_be_visible()
    shot("first")
    measure(visit+" a:first-child", "첫 장소 길찾기", first)
    measure(visit+" a:last-child", "영업시간·휴무 확인", naver)
    measure(visit+" .chip", "다음 목적지로 설정")
    find(visit+" .chip").tap()
    measure(".home-route a", "길찾기", first)
    shot("home")
    stops.append(dict(PRIVATE, lat=37.56, lng=126.93))
    page.reload()
    find("#page [data-act=dateDay]").tap()
    segment = base+"from/"+point(PLACE)+"/to/"+point(stops[1])
    measure(".date-visit-list li:nth-child(2) a:first-child", "이 구간 길찾기", segment)
    shot("segment")
    find("#date-day-edit").tap()
    find("#date-visit-open").tap()
    measure("#date-visit-info li:first-child a:first-child", "이 장소 길찾기", first)
    shot("editor")
    page.evaluate("window.danduriBack()")
    for _ in range(2):
        if find("#sheet").is_visible():
            page.evaluate("window.danduriBack()")
    find("#tabs [data-act=discover]").tap()
    find(".discover-search [data-act=saved]").tap()
    measure("#personal-map", "내 지도 보기")
    find(".saved-shared-shortcut button").tap()
    measure("#saved-map", "공동 지도 보기")
    find("#shared-place-list [data-act=couplePlace]").tap()
    measure('#sheet a[href^="https://map.naver.com/"]', "지도에서 보기", naver)
    shot("shared")
    (output/f"{width}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2))
    assert not blocked and not errors, (blocked, errors)
    for row in rows:
        assert row["fits"] and row["hit"], row
        assert row["height"] >= 48 and row["font"] >= 16, row
        assert row["fill"] != "rgba(0, 0, 0, 0)" or row["border"] != "0px", row
        if "길찾기" in row["label"]:
            assert row["height"] >= 52 and row["font"] >= 17, row
            assert row["width"] >= (width / 3 if row["selector"] == ".home-route a" else width * .75), row
    print("PASS", width, len(rows), "navigation controls, URLs, hit areas, no external requests")
    ctx.close()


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
