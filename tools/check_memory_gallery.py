"""Synthetic 20-memory mobile DOM fixture; external network is blocked."""
import argparse
import io
import json
from datetime import timedelta
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Event, Lock, Thread
from time import monotonic
from playwright.sync_api import sync_playwright, expect
from check_mobile import Fixtures, ROOT, TEST_PHOTO, PLACE, today_seoul


class GalleryFixtures(Fixtures):
    def do_POST(self):
        if self.path == "/v1/couple":
            raw = self.rfile.read(int(self.headers["Content-Length"]))
            request = json.loads(raw)
            if request.get("action") == "memoryPhoto":
                key = request["part"]
                with self.server.guard:
                    self.server.reads.append(key)
                    self.server.active += 1
                    self.server.peak = max(self.server.peak, self.server.active)
                try:
                    if not self.server.release.wait(20):
                        return self.respond({"error":"fixture_timeout"},503)
                    result = {"error":"fixture_missing"} if key == "photo-19" else {"ok":True,"image":TEST_PHOTO}
                    return self.respond(result)
                finally:
                    with self.server.guard:
                        self.server.active -= 1
            self.server.other_posts.append(request.get("action"))
            self.rfile = io.BytesIO(raw)
        return super().do_POST()


def wait_server(page, predicate, timeout=5):
    deadline=monotonic()+timeout
    while not predicate() and monotonic()<deadline:
        page.wait_for_timeout(10)  # Pump intercepted browser requests.
    assert predicate(), "Fixture condition did not arrive"


def run(browser, server, origin, width, height, output):
    server.mode="paired";server.personal=[];server.items=[]
    server.reads=[];server.other_posts=[];server.active=server.peak=0;server.release.clear()
    for i in range(20):
        date=str(today_seoul()-timedelta(days=i+1))
        server.items.extend([
            {"kind":"diary","id":f"diary-{i}","revision":1,
             "body":{"title":f"합성 추억 {i}","date":date,"stops":[PLACE],"note":""}},
            {"kind":"part","id":f"part-{i}","revision":1,
             "body":{"diary":f"diary-{i}","seat":1,"note":"합성 기록","album":[f"photo-{i}"]}},
        ])
    context=browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,
                                service_workers="block",reduced_motion="reduce",timezone_id="Asia/Seoul")
    context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    page=context.new_page();errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.clock.install();page.goto(origin+"/together/")
    expect(page.get_by_text("하나 · 두리",exact=True)).to_be_visible(timeout=10000)
    assert not server.reads,"Home must not fetch gallery photos"
    page.locator("#tabs [data-act=memories]").click()
    images=page.locator(".j-gallery img[data-memory-thumb]")
    expect(images).to_have_count(20)
    wait_server(page,lambda:len(server.reads)>=1)
    assert len(server.reads)<=2 and server.peak<=2
    art=page.locator(".j-gallery .j-art").first
    before_height=art.bounding_box()["height"]
    expect(art).to_have_css("border-top-width","4px")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    first_reads=server.reads.copy()
    # A fresh session response rebuilds the gallery during pending reads.
    page.clock.run_for(3000)
    with page.expect_response(lambda r:r.url==origin+"/v1/couple" and r.request.method=="GET"):
        page.evaluate("window.danduriResume()")
    expect(images).to_have_count(20)
    assert len(server.reads)<=2 and len(set(server.reads))==len(server.reads)
    server.release.set()
    expect(images.first).to_have_attribute("src",TEST_PHOTO,timeout=10000)
    wait_server(page,lambda:server.active==0)
    page.wait_for_timeout(250)
    assert 1<=len(server.reads)<=5,server.reads
    assert len(set(server.reads))==len(server.reads),server.reads
    assert all(key in server.reads for key in first_reads)
    assert art.bounding_box()["height"]==before_height
    expect(art).to_have_css("border-top-width","4px")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert server.peak<=2,server.peak
    page.screenshot(path=output/f"memory-initial-{width}.png")
    initial=len(server.reads)
    target=images.nth(17);target.scroll_into_view_if_needed()
    expect(target).to_have_attribute("src",TEST_PHOTO,timeout=10000)
    assert len(server.reads)>initial and "photo-17" in server.reads
    images.last.scroll_into_view_if_needed()
    wait_server(page,lambda:"photo-19" in server.reads)
    expect(images.last).not_to_have_attribute("src",TEST_PHOTO)
    wait_server(page,lambda:server.active==0)
    images.nth(16).scroll_into_view_if_needed();images.last.scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    assert server.reads.count("photo-19")==1
    page.screenshot(path=output/f"memory-scroll-{width}.png")
    # Explicit detail retains the existing full-photo view.
    page.locator('.j-gallery [data-id="diary-17"]').click()
    detail=page.get_by_role("dialog",name="추억 기록")
    expect(detail.get_by_text("합성 추억 17",exact=True)).to_be_visible()
    expect(detail.locator(".record-image")).to_be_visible(timeout=10000)
    page.evaluate("window.danduriBack()")
    assert not errors,errors
    assert not server.other_posts,server.other_posts
    context.close()
    print(f"PASS {width}×{height}: initial {initial}/20, no duplicate pending, stable height, scroll/failure/full view",flush=True)


def main():
    parser=argparse.ArgumentParser();parser.add_argument("--browser-executable");parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(GalleryFixtures,directory=ROOT/"shared"))
    server.baseline,server.shell_phase,server.invite={},"original",""
    server.release,server.guard=Event(),Lock()
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=args.browser_executable)
            origin=f"http://127.0.0.1:{server.server_port}"
            for width,height in ((320,568),(360,800),(390,844)):
                run(browser,server,origin,width,height,args.output)
            browser.close()
    finally:
        server.release.set();server.shutdown();server.server_close()

if __name__=="__main__":main()
