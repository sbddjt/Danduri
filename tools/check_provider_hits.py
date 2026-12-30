"""Exercise the three real mobile search entry points using only a synthetic localhost."""
import argparse
import io
import json
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote
from threading import Event, Thread
from playwright.sync_api import expect, sync_playwright
from check_mobile import Fixtures, ROOT, PLACE

TERM = "달빛합성상점"
ADDRESS = "서울 마포구 가상길 321"


class Provider(Fixtures):
    def do_POST(self):
        raw = self.rfile.read(int(self.headers["Content-Length"]))
        req = json.loads(raw)
        if req.get("action") != "venueSearch":
            self.server.writes.append(req.get("action"))
            self.rfile = io.BytesIO(raw)
            return super().do_POST()
        self.server.calls.append(req)
        query = req.get("query")
        page = req.get("page", 1)
        if query == TERM+"본점" and "lat" not in req and not req.get("group"):
            assert self.server.release_map.wait(8)
        if query == "시간초과":
            return self.respond({"error": "timeout"}, 503)
        if query == "한도초과":
            return self.respond({"kakao_status": "quota_reached", "candidates": [], "kakao": []})
        local = [dict(PLACE, id=f"semas-sample{i}", area="mapo", name=query+str(i), lat=37.55+i*.001)
                 for i in range(15)] if query == TERM+"본점" else []
        def store(i, name):
            return dict(id=f"kakao-{i}", name=name, address=ADDRESS, categoryLabel="가상 카페",
                        source="KAKAO", transient=True, group="cafe", lat=37.55, lng=126.92,
                        area="mapo", sourceUrl=f"https://place.map.kakao.com/{i}")
        if query == "단독합성점":
            return self.respond(dict(candidates=[], kakao=[store(7,query)], kakao_status="ok"))
        self.respond(dict(candidates=local, kakao=[store(1,"비슷한 상호"),store(page+1,query)],
                          kakao_status="ok", nextPage=page+1 if page<3 else None))


def run(browser, server, output, width, height):
    origin = f"http://127.0.0.1:{server.server_port}"
    server.mode, server.items, server.personal, server.calls, server.writes = "paired", [], [], [], []
    context = browser.new_context(viewport=dict(width=width,height=height), is_mobile=True,
        has_touch=True, service_workers="block", reduced_motion="reduce", timezone_id="Asia/Seoul")
    blocked, errors = [], []
    def local(r):
        if r.request.url.startswith(origin+"/"):
            return r.continue_()
        blocked.append(r.request.resource_type)
        r.abort()
    context.route("**/*",local)
    p=context.new_page()
    p.set_default_timeout(8000)
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.add_init_script("window.open=(url)=>{window.mockOpened=url;return null}")
    l=p.locator
    def shot(name):
        p.screenshot(path=output/f"{width}-{name}.png")
    def submit(field,button,value):
        field.fill(value)
        button.tap()
    def check(root, name, value):
        unified = name == "map"
        panel=root if unified else root.locator(".provider-results")
        card=".j-link-place" if unified else ".provider-card"
        if unified:
            expect(root.locator(".provider-count,.provider-results")).to_have_count(0)
            expect(root.locator(".j-pick strong").first).to_have_text(value)
            expect(root.locator("[data-provider-more]")).to_have_count(1)
            expect(root.locator(".j-total")).to_have_text(str(root.locator(".j-pick").count())+"곳")
            shot("unified-list")
            panel.locator(".j-link-place").first.tap()
            expect(l(".j-explore")).to_have_attribute("data-stage","detail")
            expect(root.locator("#j-add,[data-private],.j-near")).to_have_count(0)
            expect(l("#j-map [data-place]")).to_have_count(0)
        expect(panel).to_be_visible()
        first=panel if unified else panel.locator(card).first
        expect(first.locator(".j-detail h2" if unified else "strong")).to_have_text(value)
        expect(first).to_contain_text(ADDRESS)
        expect(first.locator("a")).to_have_attribute("href","https://place.map.kakao.com/2")
        assert not first.locator("[data-date-add],[data-venue-add],[data-pick]").count()
        for el in first.locator("a,button").all():
            assert el.bounding_box()["height"]>=48
        first.scroll_into_view_if_needed()
        if unified:
            p.wait_for_timeout(350)
        shot(name)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        first.locator("a").tap()
        assert p.evaluate("window.mockOpened")=="https://place.map.kakao.com/2"
        first.locator("[data-kakao-save]").tap()
        expect(first.locator("[data-kakao-save]")).to_contain_text("저장됨")
        assert p.evaluate("JSON.parse(localStorage.getItem('danduri:kakao-links:v1'))")==[
            {"id":"kakao-2","url":"https://place.map.kakao.com/2"}]
        assert ADDRESS not in p.evaluate("JSON.stringify([localStorage,sessionStorage])")
        if unified:
            before=len(server.calls)
            p.go_back()
            expect(l(".j-explore")).to_have_attribute("data-stage","list")
            expect(root.locator("[data-link-place=kakao-2]")).to_be_visible()
            assert len(server.calls)==before
        req=server.calls[-1]
        for page in (2,3):
            count=len(server.calls)
            panel.locator("[data-provider-more]").tap()
            if not unified:
                expect(panel.locator(f'a[href="https://place.map.kakao.com/{page+1}"]')).to_have_count(1)
            else:
                expect(root.locator(f'[data-link-place="kakao-{page+1}"]')).to_have_count(1)
                expect(root.locator(".j-total")).to_have_text(str(root.locator(".j-pick").count())+"곳")
            assert len(server.calls)==count+1 and server.calls[-1]==dict(req,page=page),server.calls
        expect(panel.locator("[data-provider-more]")).to_have_count(0)
        expect(panel.locator(card)).to_have_count(4)
        if unified:
            last=root.locator("[data-link-place=kakao-4]")
            last.scroll_into_view_if_needed()
            scroll=root.evaluate("el=>el.scrollTop")
            last.tap()
            expect(root.locator("[data-kakao-save=kakao-4]")).to_be_visible()
            root.locator(".j-handle").tap()
            expect(last).to_be_visible()
            assert abs(root.evaluate("el=>el.scrollTop")-scroll)<2
        print("PASS", width, name, "exact, canonical link only, one request per page, 3-page cap")

    p.goto(origin+"/together/")
    l("#tabs [data-act=plans]").tap()
    l(".date-start-primary").tap()
    l('[name=title]').fill("합성 초안 유지")
    if not l("#date-place-query").is_visible():
        l("#date-place-add > summary").tap()
    field,btn=l("#date-place-query"),l("#date-place-submit")
    submit(field,btn,TERM)
    results=l("#date-place-results")
    expect(results).not_to_contain_text("장소를 찾는 중이에요")
    results.scroll_into_view_if_needed()
    shot("date-initial")
    print("date",results.inner_text()[:110])
    expect(results).not_to_contain_text("검색 결과가 없어요")
    expect(results.locator(".provider-count,.provider-results")).to_have_count(0)
    expect(results.locator(".date-result-pick strong").first).to_have_text(TERM)
    first=results.locator(".date-search-result").first
    expect(first).to_contain_text(ADDRESS)
    expect(first.locator("[data-date-add]")).to_have_count(0)
    first.locator("[data-date-pick]").tap()
    expect(first.locator(".date-inline-map")).to_be_visible()
    expect(first.locator("[data-date-pick]")).to_have_attribute("aria-expanded","true")
    first.locator("[data-kakao-save]").tap()
    expect(first.locator("[data-kakao-save]")).to_contain_text("저장됨")
    assert p.evaluate("JSON.parse(localStorage.getItem('danduri:kakao-links:v1'))")==[
        {"id":"kakao-2","url":"https://place.map.kakao.com/2"}]
    assert ADDRESS not in p.evaluate("JSON.stringify([localStorage,sessionStorage])")
    for page in (2,3):
        count=len(server.calls)
        results.locator("[data-date-more]").tap()
        expect(results.locator(f'[data-kakao-save="kakao-{page+1}"]')).to_have_count(1)
        assert len(server.calls)==count+1 and server.calls[-1]["page"]==page
    expect(results.locator("[data-date-more]")).to_have_count(0)
    expect(results.locator(".date-search-result")).to_have_count(4)
    assert l("#couple-stops li").count()==0
    expect(l('[name=title]')).to_have_value("합성 초안 유지")
    submit(field,btn,"단독합성점")
    expect(results.locator(".date-result-pick strong")).to_have_text("단독합성점")
    expect(results).not_to_contain_text("검색 결과가 없어요")
    expect(results.locator("[data-date-add]")).to_have_count(0)
    results.locator(".date-search-result").scroll_into_view_if_needed()
    shot("single")
    for query,text in [("한도초과","한도"),("시간초과","연결")]:
        submit(field,btn,query)
        expect(results).to_contain_text(text)
        expect(results.locator(".provider-results,a")).to_have_count(0)
        results.scroll_into_view_if_needed()
        shot(query)
    p.evaluate("window.danduriBack()")
    l("#tabs [data-act=discover]").tap()
    l(".discover-search [data-act=explore]").tap()
    # Hold the search response while the old map gets a ResizeObserver callback.
    expect(l("#j-map [data-place]").first).to_be_attached()
    # Transient links do not belong on the bundled map. Their arrival should
    # neither shrink the gesture surface nor force the user into list mode.
    submit(l("#j-query input"),l("#j-query button[type=submit]"),"단독합성점")
    expect(l("#j-panel .j-link-place strong").first).to_have_text("단독합성점")
    expect(l("#j-map [data-place]")).to_have_count(0)
    expect(l(".j-handle")).to_have_attribute("aria-expanded","false")
    assert l("#j-map").bounding_box()["height"] >= 160
    calls=len(server.calls)
    l(".j-handle").tap()
    expect(l("#j-panel .j-link-place").first).to_be_in_viewport(ratio=1)
    l(".j-handle").tap()
    assert len(server.calls)==calls
    server.release_map=Event()
    with p.expect_request(lambda r:r.url==origin+"/v1/couple" and r.method=="POST" and
                          r.post_data_json.get("query")==TERM+"본점"):
        submit(l("#j-query input"),l("#j-query button[type=submit]"),TERM+"본점")
    l("#j-map").evaluate("""el=>new Promise(resolve=>{
        const observer=new ResizeObserver(()=>{
            observer.disconnect()
            requestAnimationFrame(()=>resolve(true))
        })
        observer.observe(el)
        el.style.width="98%"
    })""")
    server.release_map.set()
    expect(l(".j-pick").first).to_be_visible()
    expect(l('#j-map [data-place^="semas-sample"]').first).to_be_attached()
    assert l("#j-map").bounding_box()["height"] >= 160
    expect(l('#j-map [data-place^="kakao-"]')).to_have_count(0)
    with p.expect_response(lambda r:r.url==origin+"/v1/couple" and r.request.method=="POST" and "lat" in r.request.post_data_json):
        l("#j-here").tap()
    expect(l(".j-scope")).to_contain_text("5km")
    l(".j-handle").tap()
    print("map request", server.calls[-1])
    assert server.calls[-1]["sort"]=="distance" and "lng" in server.calls[-1]
    assert abs(server.calls[-1]["lng"]-126.92)<.001
    check(l("#j-panel"),"map",TERM+"본점")
    l("#j-more").tap()
    l("#search-district").select_option("mapo")
    with p.expect_response(lambda r:r.url==origin+"/v1/couple" and r.request.method=="POST" and r.request.post_data_json.get("group")=="cafe"):
        l("#search-category").select_option("cafe")
    expect(l("#search-results")).to_have_attribute("aria-busy","false")
    expect(l("#search-results [data-venue-add]").first).to_be_visible()
    assert server.calls[-1]["group"]=="cafe" and server.calls[-1]["district"]=="mapo"
    advanced=l("#search-results")
    expect(advanced.locator(".provider-count,.provider-results")).to_have_count(0)
    expect(advanced.locator(".venue-result strong").first).to_have_text(TERM+"본점")
    first=advanced.locator(".venue-result").first
    expect(first).to_contain_text(ADDRESS)
    expect(first.locator("[data-venue-add]")).to_have_count(0)
    expect(first.locator("a")).to_have_count(0)
    first.locator("[data-kakao-save]").tap()
    expect(first.locator("[data-kakao-save]")).to_contain_text("저장됨")
    assert ADDRESS not in p.evaluate("JSON.stringify([localStorage,sessionStorage])")
    for page in (2,3):
        count=len(server.calls)
        req=server.calls[-1]
        advanced.locator("[data-provider-more]").tap()
        expect(advanced.locator(f'[data-kakao-save="kakao-{page+1}"]')).to_have_count(1)
        assert len(server.calls)==count+1 and server.calls[-1]==dict(req,page=page)
    expect(advanced.locator("[data-provider-more]")).to_have_count(0)
    expect(advanced.locator(".venue-result:has([data-kakao-save])")).to_have_count(4)
    expect(advanced.locator(".venue-result-count")).to_have_text(str(advanced.locator(".venue-result").count())+"곳")
    shot("advanced")
    assert not errors and not blocked and not server.writes,(errors,blocked,server.writes)
    context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser-executable")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Provider, directory=ROOT/"shared"))
    server.baseline, server.shell_phase, server.invite, server.posts = {}, "original", "", []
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
