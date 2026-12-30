"""Real mobile Chromium fixture: discover, add locally, explicit Date handoff,
close/review/edit/reorder, return to the same search and share exactly once.
All people, writes and server responses are synthetic; external requests blocked.
"""
import argparse
import io
import json
from datetime import timedelta
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from check_mobile import Fixtures, ROOT, today_seoul

ROWS=json.loads((ROOT/"shared/together/search/index.json").read_text(encoding="utf8"))
KEYS=("id","name","area","group","lat","lng","address","branch","neighborhood","categoryLabel")
HAKRIM,IMUN=(dict(zip(KEYS,next(row for row in ROWS if row[0]==key)))
             for key in ("osm-w357948956","osm-n4459966889"))
THIRD={**IMUN,"id":"semas-third","name":"합성 방문 장소","address":"합성 공개 상가 주소","source":"SEMAS"}
PLACES=(HAKRIM,IMUN,THIRD)


class HandoffFixtures(Fixtures):
    def do_GET(self):
        if urlparse(self.path).path=="/v1/couple":
            self.server.gets+=1
        return super().do_GET()

    def do_POST(self):
        if self.path=="/v1/couple":
            raw=self.rfile.read(int(self.headers["Content-Length"]))
            request=json.loads(raw)
            if request.get("action")=="venueSearch":
                self.server.searches.append(request)
                query=request.get("query","")
                return self.respond({"candidates":[p for p in PLACES if query in p["name"]],"kakao":[]})
            if request.get("action")=="plan":
                self.server.saves.append(request)
                previous=next((p for p in self.server.items if p["id"]==request["id"]),None)
                if previous and previous["revision"]!=request["revision"]:
                    return self.respond({"conflict":True,"error":"편집 버전을 확인해 주세요."})
                self.server.items=[p for p in self.server.items if p["id"]!=request["id"]]
                self.server.items.append({"kind":"plan","id":request["id"],"revision":request["revision"]+1,
                    "body":{key:request[key] for key in ("title","date","start","note","stops")}})
                return self.respond({"ok":True})
            self.rfile=io.BytesIO(raw)
        return super().do_POST()


def draft(page):
    return page.evaluate("""() => JSON.parse(localStorage.getItem('danduri:date-draft:test-space:1')||
                               sessionStorage.getItem('danduri:date-draft:test-space:1')||'null')""")


def run(browser,server,origin,width,height,output):
    server.mode="paired";server.items=[];server.personal=[];server.gets=0;server.searches=[];server.saves=[]
    context=browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,
                                service_workers="block",reduced_motion="reduce",timezone_id="Asia/Seoul")
    context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    page=context.new_page();errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(origin+"/together/")
    expect(page.locator(".phone")).not_to_have_attribute("inert","")
    l=page.locator
    def tab(name): l(f"#tabs [data-act={name}]").click()
    def active(name): expect(l(f"#tabs [data-act={name}]")).to_have_attribute("aria-current","page")
    def search(query):
        l("#j-query input").fill(query)
        l("#j-query input").press("Enter")
    def add(place):
        search(place["name"]);l(f'[data-pick="{place["id"]}"]').click()
        l("#j-add").click()
        expect(l("#j-edit")).to_be_visible()
        active("discover")
        assert not server.saves
        l("#j-direct").click()

    # Redundant visual root headings removed, still semantic and no blank gap.
    tab("plans")
    expect(l("#page h1")).to_have_text("데이트")
    expect(l("#page h1")).to_have_class("visually-hidden")
    assert l("#page h1").bounding_box()["height"]<=1
    expect(l("#page .primary")).to_have_count(1)
    expect(l("#page [data-act=sharedPlans]")).to_be_visible()
    expect(l(".date-start-primary")).to_contain_text("날짜부터 일정 만들기")
    expect(l(".date-start-primary")).to_contain_text("날짜와 시간을 정하고 장소를 담아요.")
    expect(l(".date-start-secondary")).to_contain_text("장소부터 고르기")
    expect(l("#page")).not_to_contain_text("어떻게 시작할까요?")
    main_card=l(".date-start-primary").bounding_box()
    place_card=l(".date-start-secondary").bounding_box()
    assert 88<=main_card["height"]<=104 and place_card["height"]>=74
    assert abs(main_card["width"]-place_card["width"])<=1
    assert place_card["y"]-(main_card["y"]+main_card["height"])>=12
    assert l(".date-manage-list .personal-row").count()==3
    expect(l(".date-manage-list [data-act=recommend]")).to_be_visible()
    expect(l("#page .personal-options [data-act=recommend]")).to_have_count(0)
    page.screenshot(path=output/f"date-root-{width}.png")
    page.evaluate("document.documentElement.style.fontSize='200%'")
    assert page.evaluate("""() => {
        const choices=document.querySelector('.date-start-choices');
        return choices.scrollWidth<=choices.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth;
    }""")
    page.evaluate("document.documentElement.style.removeProperty('font-size')")
    tab("memories")
    expect(l("#page h1")).to_have_class("visually-hidden")
    expect(l("#page h1")).to_have_text("우리의 추억")
    tab("discover");active("discover")
    expect(l("#page h1")).to_have_class("visually-hidden")
    expect(l("#page h1")).to_have_text("둘러보기")
    expect(l(".discover-feature-cards [data-find]")).to_have_count(2)
    expect(l(".discover-feature-cards .discover-type-copy small")).to_have_text(["전시, 공연, 축제","요즘 상영 중인 영화"])
    expect(l("[data-place-filter]")).to_have_count(0)
    expect(l("#discover-query")).to_be_visible()
    expect(l("#j-map")).to_have_count(0)
    boxes=[row.bounding_box() for row in l(".discover-feature-cards button, #discover-map").all()]
    assert all(box["height"]>=44 for box in boxes),boxes
    expect(l(".discover-import-list .personal-row")).to_have_count(0)
    expect(l(".discover-draft-card")).to_have_count(0)
    page.screenshot(path=output/f"discover-root-{width}.png")
    page.evaluate("document.documentElement.style.fontSize='200%'")
    assert page.evaluate("""() => {
        const list=document.querySelector('.discover-feature-cards');
        const form=document.querySelector('#discover-search-form');
        return list.scrollWidth<=list.clientWidth+1 && form.scrollWidth<=form.clientWidth+1 &&
             [...form.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1) && document.documentElement.scrollWidth<=innerWidth;
    }""")
    page.evaluate("document.documentElement.style.removeProperty('font-size')")
    l(".discover-search [data-act=saved]").click()
    l("#page [data-act=mapLinkImport]").click()
    expect(page.get_by_role("dialog",name="지도 링크 가져오기")).to_be_visible()
    page.evaluate("window.danduriBack()")
    l("#page [data-act=devicePosts]").click()
    page.get_by_role("button",name="게시물 담기").click()
    expect(page.get_by_role("dialog",name="인스타에서 담기")).to_be_visible()
    page.evaluate("window.danduriBack()")
    tab("discover")
    l("#discover-map").click()
    add(HAKRIM)
    expect(l("#j-draft-review")).to_contain_text("1곳")
    add(IMUN)
    expect(l("#j-draft-review")).to_contain_text("2곳")
    expect(l(".j-panel-nav .j-handle")).to_be_in_viewport()
    review=l("#j-draft-review")
    assert review.bounding_box()["height"]>=44 and review.bounding_box()["width"]>=44
    page.screenshot(path=output/f"discover-draft-{width}.png")
    # Current map scope, then explicit handoff. Neither save nor new GET/search.
    with page.expect_response(lambda r:r.url.endswith("/v1/couple") and r.request.method=="POST" and
                              r.request.post_data_json.get("action")=="venueSearch"):
        l("#j-here").click()
    expect(l(".j-scope")).to_contain_text("5km")
    expect(l("#j-draft-review")).to_be_visible()
    before_get,before_search=server.gets,len(server.searches)
    before=draft(page)
    review.click()
    active("plans")
    expect(l("#couple-stops li")).to_have_count(2)
    assert server.gets==before_get and len(server.searches)==before_search and not server.saves
    assert draft(page)["body"]["stops"]==before["body"]["stops"]
    page.screenshot(path=output/f"date-review-{width}.png")
    title="수정한 데이트"; date=str(today_seoul()+timedelta(days=3))
    l('#couple-form [name=title]').fill(title)
    l('#couple-form [name=date]').fill(date)
    l('#couple-form [name=start]').fill("15:15")
    l('#couple-form [name=note]').fill("보존할 메모")
    l("#date-place-query").fill(THIRD["name"])
    l("#date-place-submit").click()
    l(f'[data-place-id="{THIRD["id"]}"]').click()
    expect(l("#couple-stops li")).to_have_count(3)
    changed=draft(page)
    assert changed["body"]["title"]==title and changed["body"]["date"]==date
    page.evaluate("window.danduriBack()")
    active("plans")
    expect(l("#page h1")).to_have_text(title)
    expect(l("#page h1")).not_to_have_class("visually-hidden")
    expect(l(".j-timeline li")).to_have_count(3)
    expect(l(".j-timeline")).to_contain_text(THIRD["name"])
    l("#j-plan-save").click()
    expect(l('#couple-form [name=title]')).to_have_value(title)
    expect(l('#couple-form [name=date]')).to_have_value(date)
    expect(l('#couple-form [name=start]')).to_have_value("15:15")
    expect(l('#couple-form [name=note]')).to_have_value("보존할 메모")
    expect(l("#couple-stops li")).to_have_count(3)
    page.evaluate("window.danduriBack()")
    expect(l(".j-timeline li")).to_have_count(3)
    l(".j-timeline .j-grip").first.press("Alt+ArrowDown")
    changed=draft(page)
    assert changed["body"]["title"]==title and changed["body"]["date"]==date
    assert changed["body"]["start"]=="15:15" and changed["body"]["note"]=="보존할 메모"
    assert [p["id"] for p in changed["body"]["stops"]]==[IMUN["id"],HAKRIM["id"],THIRD["id"]]
    l("#j-plus").click()
    active("discover")
    expect(l("#j-query input")).to_have_value(IMUN["name"])
    expect(l(".j-scope")).to_contain_text("5km")
    expect(l("#j-draft-review")).to_contain_text("3곳")
    assert draft(page)==changed and not server.saves
    l("#j-draft-review").click()
    active("plans")
    expect(l("#couple-stops li")).to_have_count(3)
    expect(l('#couple-form [name=title]')).to_have_value(title)
    page.get_by_role("button",name="저장하고 함께 보기",exact=True).click()
    expect(page.get_by_role("dialog",name="우리 캘린더")).to_be_visible()
    assert len(server.saves)==1
    assert server.saves[0]["stops"]==changed["body"]["stops"]
    assert draft(page) is None
    page.screenshot(path=output/f"date-shared-{width}.png")

    # Simulate partner revision changing while a local edit is pending.
    page.evaluate("window.danduriBack()")
    tab("plans")
    l("#j-plan-save").click()
    l('#couple-form [name=title]').fill("공유 전 로컬 수정")
    page.evaluate("window.danduriBack()")
    expect(l("#page h1")).to_have_text("공유 전 로컬 수정")
    stale=draft(page)
    server.items[0]["revision"]+=1
    with page.expect_response(lambda r:r.url.endswith("/v1/couple") and r.request.method=="GET"):
        tab("plans")
    expect(l("#j-plan-save")).to_have_text("작성 중인 일정 이어 쓰기")
    l("#j-plan-save").click()
    expect(page.get_by_role("dialog",name="작성 중인 일정",exact=True)).to_be_visible()
    assert draft(page)==stale and len(server.saves)==1
    context.close()
    assert not errors,errors
    print(f"PASS {width}×{height}: explicit handoff, sticky draft CTA, same search, title/date/stops, close/plus/reorder, one save, conflict",flush=True)


def unpaired(browser,server,origin):
    server.mode="solo";server.items=[];server.personal=[];server.saves=[];server.searches=[]
    context=browser.new_context(viewport={"width":320,"height":568},is_mobile=True,has_touch=True,
                                service_workers="block")
    context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    page=context.new_page();page.goto(origin+"/together/")
    expect(page.locator(".phone")).not_to_have_attribute("inert","")
    page.locator("#tabs [data-act=plans]").click()
    expect(page.locator("#page .primary")).to_have_text("내 코스 만들기")
    page.locator("#page .primary").click()
    page.locator("#j-query input").fill(HAKRIM["name"])
    page.locator("#j-query input").press("Enter")
    page.locator(f'[data-pick="{HAKRIM["id"]}"]').click()
    expect(page.locator("#j-add")).to_have_text("내 코스로 담기")
    page.locator("#j-add").click()
    expect(page.get_by_role("dialog",name="내 데이트 코스")).to_be_visible()
    expect(page.locator("#j-draft-review")).to_have_count(0)
    assert not server.saves and draft(page) is None
    context.close()
    print("PASS unpaired: local course remains available without false shared-date action",flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--browser-executable")
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(HandoffFixtures,directory=ROOT/"shared"))
    server.baseline,server.shell_phase,server.invite={}, "original",""
    server.posts=[]
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=args.browser_executable)
            origin=f"http://127.0.0.1:{server.server_port}"
            for width,height in [(320,568),(390,844)]:
                run(browser,server,origin,width,height,args.output)
            unpaired(browser,server,origin)
            browser.close()
    finally:
        server.shutdown();server.server_close()
if __name__=="__main__":
    main()
