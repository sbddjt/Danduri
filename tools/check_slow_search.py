from check_mobile import discover_route
from check_journey_screens import Screens, ThreadingHTTPServer, Thread, partial, ROOT, sync_playwright, expect
import time,sys,json
class Slow(Screens):
    def do_POST(self):
        if self.path=="/v1/couple":
            time.sleep(3)
        return super().do_POST()
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Slow,directory=ROOT/"shared"))
server.mode,server.invite,server.baseline,server.shell_phase="paired","",{},"original"
server.posts=[];server.items=[];server.personal=[];server.allowed=False
Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}"
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=sys.argv[1])
    for width in [390,320]:
        p=browser.new_page(viewport={"width":width,"height":700},service_workers="block",reduced_motion="reduce")
        p.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
        p.set_default_timeout(14000)
        p.goto(origin+"/together/")
        l=p.locator
        l("#tabs [data-act=discover]").click()
        discover_route(p, "explore")
        l(".j-result").first.wait_for()
        p.evaluate("""() => {window.m={};new MutationObserver(()=>{if(!m.start)return;
        if(!m.first && document.querySelector('.j-result'))m.first=performance.now()-m.start;
        if(!m.detail && document.querySelector('#j-add'))m.detail=performance.now()-m.start;
        }).observe(document.body,{childList:true,subtree:true});
        document.querySelector('#j-query').addEventListener('submit',()=>m.start=performance.now(),true)}""")
        l("#j-query input").fill("연남동 카페")
        with p.expect_response(lambda r:r.url.endswith('/v1/couple') and r.request.method=='POST' and r.request.post_data_json.get("action")=="venueSearch") as response:
            l("#j-query input").press("Enter")
            expect(l(".j-result .j-pick").first).to_be_visible()
            expect(l("#j-panel")).not_to_contain_text("찾고 있어요")
            expect(l("#j-panel")).not_to_contain_text("서버")
            l(".j-result .j-pick").first.click()
            name=l(".j-detail h2").inner_text()
        p.wait_for_timeout(350)
        expect(l(".j-detail h2")).to_have_text(name)
        print(width,p.evaluate("m"),name,flush=True)
        if len(sys.argv)>2:assert p.evaluate("m.detail<3000")
        if width == 390:
            p.evaluate("window.danduriBack()")
            l("#j-more").click()
            l("#place-search").fill("홍대 카페")
            with p.expect_response(lambda r:r.url.endswith('/v1/couple') and r.request.method=='POST' and
                                   r.request.post_data_json.get("query")=="홍대 카페"):
                l("#venue-form [type=submit]").click()
                l("[data-venue-locate]").first.click()
                expect(l("#venue-map-card strong")).to_be_visible()
                selected = l("#venue-map-card strong").inner_text()
                l("#venue-map-view").evaluate("node => window.activeMap = node")
            p.wait_for_timeout(350)
            assert p.evaluate("window.activeMap === document.querySelector('#venue-map-view')")
            expect(l("#venue-map-card strong")).to_have_text(selected)
            l("#venue-map-toggle").click()
            expect(l("#search-results")).to_have_attribute("aria-busy", "false")
        p.close()
    browser.close()
server.shutdown()
