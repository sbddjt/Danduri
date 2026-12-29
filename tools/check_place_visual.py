"""Mobile browser check for real licensed place photos and compact search actions.

All couple records and writes are fixtures; external requests are blocked.
The two public OSM place rows are exact bundled catalog entries.
"""
import argparse
from functools import partial
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer
import io
import json
from check_mobile import Fixtures, ROOT
from playwright.sync_api import sync_playwright, expect

ROWS = json.loads((ROOT/"shared/together/search/index.json").read_text(encoding="utf-8"))
KEYS = ("id","name","area","group","lat","lng","address","branch","neighborhood","categoryLabel")
HAKRIM, IMUN = (dict(zip(KEYS,next(row for row in ROWS if row[0]==key)))
                for key in ("osm-w357948956","osm-n4459966889"))
OTHER = {**HAKRIM,"id":"semas-unknownPhoto","lat":37.60,"lng":127.03,"address":"합성 주소","name":"학림다방 합성 별관"}
class PhotoFixtures(Fixtures):
    def do_POST(self):
        if self.path == "/v1/couple":
            raw = self.rfile.read(int(self.headers["Content-Length"]))
            request = json.loads(raw)
            action = request.get("action")
            if action == "venueSearch":
                self.server.searches += 1
                query=request.get("query","")
                return self.respond({"candidates":[p for p in (HAKRIM,IMUN,OTHER) if query in p["name"]],"kakao":[]})
            if action == "personal":
                place=request["place"]
                self.server.personal=[row for row in self.server.personal if row["id"]!=place["id"]]
                if not request.get("remove"):
                    self.server.personal.append({"id":place["id"],"place":place})
                self.server.writes.append(action)
                return self.respond({"ok":True})
            if action == "heart":
                place=request["place"]
                self.server.items.append({"kind":"heart","id":place["id"]+"~1","revision":1,
                    "body":{"place":place,"seat":1}})
                self.server.writes.append(action)
                return self.respond({"ok":True})
            self.rfile=io.BytesIO(raw)
        return super().do_POST()

def run(browser, server, origin, width, height, output):
    context=browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,
                                reduced_motion="reduce",service_workers="block")
    external=[]; errors=[]
    def route_handler(route):
        if not route.request.url.startswith(origin+"/"):
            external.append(route.request.url)
            return route.abort()
        if route.request.url.endswith("/photos/imun-seolnongtang.webp"):
            return route.abort()
        return route.continue_()
    context.route("**/*",route_handler)
    page=context.new_page()
    page.on("pageerror",lambda error:errors.append(str(error)))
    server.mode="paired";server.items=[];server.personal=[];server.searches=0;server.writes=[]
    page.goto(origin+"/together/")
    expect(page.locator(".home-polaroid strong")).to_have_text(["하나","두리"])
    l=page.locator
    page.locator("#tabs [data-act=discover]").click()
    l(".discover-search [data-act=explore]").click()
    l("#j-more").click()
    def search(text):
        l("#place-search").fill(text)
        l("#venue-form button[type=submit]").click()
    search("학림다방")
    row=l(f'.venue-result:has([data-id="{HAKRIM["id"]}"])')
    expect(row.locator(".place-thumb img.loaded")).to_be_visible()
    expect(l(f'.venue-result:has([data-id="{OTHER["id"]}"]) .place-thumb img')).to_have_count(0)
    expect(l(f'.venue-result:has([data-id="{OTHER["id"]}"]) .place-thumb-icon')).to_be_visible()
    row.locator("[data-venue-add]").click()
    basket=l("#sheet > #venue-basket")
    expect(basket).to_be_in_viewport()
    b=basket.bounding_box()
    assert b["height"]<=height*.20, b
    assert l("#venue-schedule").bounding_box()["height"]>=52
    assert l("#venue-basket-toggle").bounding_box()["height"]>=44
    expect(l("#venue-basket-options")).to_be_hidden()
    page.screenshot(path=output/f"search-compact-{width}.png")
    l("#venue-basket-toggle").click()
    expect(l("#sheet-body #venue-basket-options")).to_be_visible()
    expect(l("#venue-basket-options")).to_contain_text("학림다방")
    expect(l("#venue-basket-options")).to_contain_text("주변 코스 추천")
    expect(l("#venue-create-course")).to_be_visible()
    searches=server.searches
    l("#venue-clear-course").click()
    expect(basket).to_be_hidden()
    assert server.searches==searches
    expect(row.locator("[data-venue-add]")).to_have_text("코스에 추가")
    row.locator("[data-venue-save]").click()
    expect(row.locator("[data-venue-save]")).to_have_text("저장됨")
    assert server.writes==["personal"]
    row.locator("[data-venue-add]").click()
    l("#venue-schedule").click()
    expect(l("#couple-stops li")).to_have_count(1)
    expect(l("#couple-stops .date-stop-copy small")).to_contain_text(HAKRIM["address"])
    assert server.writes==["personal"]
    l("#date-place-add > summary").click()
    l("#date-place-query").fill("이문설농탕")
    l("#date-place-submit").click()
    date=l(f'.date-search-result:has([data-place-id="{IMUN["id"]}"])')
    expect(date.locator(".place-thumb-icon")).to_be_visible()
    expect(date.locator("img[data-place-photo]")).to_have_count(0)
    assert date.locator(".place-thumb").bounding_box()["width"]==48
    page.screenshot(path=output/f"date-image-fallback-{width}.png")
    l("#sheet [data-act=close]").click()
    page.locator("#tabs [data-act=discover]").click()
    l(".discover-search [data-act=explore]").click()
    l("#j-query input").fill("학림다방")
    l("#j-query input").press("Enter")
    card=l(f'[data-pick="{HAKRIM["id"]}"]')
    expect(card.locator("img.loaded")).to_be_visible()
    card.click()
    expect(l("#j-add")).to_be_visible()
    assert l("#j-add").bounding_box()["height"]>=52
    for button in l(".j-place-secondary button").all():
        assert button.bounding_box()["height"]>=44 and button.bounding_box()["width"]>=44
    page.screenshot(path=output/f"explore-detail-{width}.png")
    l(".j-place-secondary [data-act=sharePersonal]").click()
    assert server.writes==["personal"]
    l("#confirm-place-recommendation").click()
    expect(l(".j-shared-state")).to_be_visible()
    assert server.writes==["personal","heart"]
    l(".j-place-secondary [data-act=detail]").click()
    expect(l(".place-photo-detail img.loaded")).to_be_visible()
    expect(l(".place-photo-detail figcaption")).to_contain_text("Seefooddiet")
    expect(l(".place-photo-detail figcaption")).to_contain_text("CC BY-SA 4.0")
    assert l(".place-detail-links a").first.bounding_box()["height"]>=44
    page.screenshot(path=output/f"place-detail-{width}.png")
    l("#sheet [data-act=close]").click()
    page.locator("#tabs [data-act=home]").click()
    l(".profile-button[data-act=ourHome]").click()
    l("#page [data-act=sharedSpace]").click()
    l("#sheet [data-act=sharedShelf]").click()
    expect(l("#shared-place-list .place-thumb img.loaded")).to_be_visible()
    l("#sheet [data-act=close]").click()
    l("#tabs [data-act=discover]").click()
    l(".discover-search [data-act=explore]").click()
    l(".j-filters [data-act=saved]").click()
    expect(l("#personal-place-list .place-thumb img.loaded")).to_be_visible()
    assert not errors, errors
    # Existing app may deliberately expose external links, but no external
    # photograph should ever be fetched as a page resource.
    assert not [url for url in external if "wikimedia" in url or "photos/" in url], external
    context.close()
    print(f"PASS {width}x{height}: exact photo, unknown/failure icon, compact {b['height']:.0f}px basket, clear no search, private/shared/draft, date, detail, saved",flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--browser-executable")
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(PhotoFixtures,directory=ROOT/"shared"))
    server.baseline,server.shell_phase,server.invite={}, "original",""
    server.posts=[]
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=args.browser_executable)
            origin=f"http://127.0.0.1:{server.server_port}"
            for width,height in [(320,568),(360,800),(390,844)]:
                run(browser,server,origin,width,height,args.output)
            browser.close()
    finally:
        server.shutdown();server.server_close()
if __name__=="__main__":
    main()
