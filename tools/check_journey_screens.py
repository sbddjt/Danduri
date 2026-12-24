"""Mobile UI checks with local OSM records and isolated couple fixtures."""
import argparse
import json
from datetime import timedelta
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect
from check_mobile import ROOT, Fixtures, today_seoul

records = json.loads((ROOT / "shared/together/search/index.json").read_text(encoding="utf8"))
cafes = [dict(zip(("id","name","area","group","lat","lng","address","branch","neighborhood","categoryLabel"),r))
         for r in records if r[2]=="mapo" and r[3]=="cafe" and r[8]=="연남동" and len(r[1])<=8 and r[1][0]>"가"][:12]
assert len(cafes)>=9


class Screens(Fixtures):
    def respond(self, value, *args, **kwargs):
        if isinstance(value,dict) and value.get("space") and isinstance(value["space"],dict):
            value.update(profilePhotoUpload=True)
            value["space"]["profilePhotos"]=True
        return super().respond(value,*args,**kwargs)

    def do_POST(self):
        import io
        if self.path=="/v1/courses/recommend":
            request=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            self.server.recommendation=request
            return self.respond({"status":"ok","ids":[request["anchor"],request["candidates"][0]],"reason":"근처 장소"})
        if self.path=="/v1/couple":
            raw=self.rfile.read(int(self.headers["Content-Length"]))
            payload=json.loads(raw)
            action=payload.get("action")
            if action=="courseOptions":
                return self.respond({"allowed":self.server.allowed,"method":"gemini"})
            if action=="venueSearch":
                return self.respond({"candidates":cafes if payload["query"]=="연남동 카페" else [],"kakao":[]})
            if action=="personal":
                self.server.personal=[] if payload["remove"] else [{"id":payload["place"]["id"],"place":payload["place"]}]
                return self.respond({"ok":True})
            if action=="plan":
                self.server.saved=payload
                return self.respond({"ok":True})
            self.rfile=io.BytesIO(raw)
        super().do_POST()


def run(browser,server,width,height,output):
    today=today_seoul()
    start=str(today-timedelta(days=97))
    past=str(today-timedelta(days=5))
    server.allowed=True
    server.personal=[]
    server.saved=None
    stops=[dict(cafes[i],minutes=60,cost=cost) for i,cost in zip([0,4,8],[20000,10000,50000])]
    server.items=[
        dict(kind="relationship",id="settings",revision=1,body={"since":start}),
        dict(kind="plan",id="next-plan",revision=2,body=dict(title="우리 100일 데이트",date=str(today+timedelta(days=2)),start="14:00",note="창가 자리",stops=stops)),
        dict(kind="plan",id="done-plan",revision=1,body=dict(title="주말 산책",date=past,completed=True,stops=stops[:1])),
        dict(kind="diary",id="old-diary",revision=1,body=dict(title="둘이 걷던 오후",date=past,stops=stops[:1])),
    ]
    origin=f"http://127.0.0.1:{server.server_port}"
    page=browser.new_page(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,reduced_motion="reduce",service_workers="block")
    page.set_default_timeout(6500)
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
    errors=[]
    page.on("pageerror",lambda e:(errors.append(str(e)),print(str(e),flush=True)))
    page.goto(origin+"/together/")
    l=page.locator
    def shot(name):
        page.wait_for_timeout(320)
        page.screenshot(path=output/f"{width}-{name}.png")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
        assert not errors,errors
    def tab(name):
        l("#tabs [data-act="+name+"]").click()
    expect(l("#tabs button")).to_have_text(["홈","둘러보기","데이트","추억"])
    l(".next-card").wait_for()
    shot("04-home")
    l('[data-act=viewPlan]').click()
    l("#j-route .marker").first.wait_for()
    shot("05-date")
    l(".j-grip").first.click()
    l(".j-move").first.get_by_text("아래로").click()
    expect(l(".j-timeline li").first).to_contain_text(stops[1]["name"])
    l("#j-plus").click()
    l("#j-query input").fill("연남동 카페")
    l('[data-group=cafe]').click()
    l(".j-result").first.wait_for()
    l("#j-map .marker.chosen").wait_for()
    shot("01-map")
    pin=l("#j-map .marker.chosen")
    pin.click()
    l("#j-add").wait_for()
    shot("02-place")
    l("#j-panel [data-private]").click()
    expect(l("#j-panel [data-private]")).to_have_attribute("aria-pressed","true")
    l("#j-add").click()
    l("#j-recommend").wait_for()
    shot("03-suggest")
    expect(l('#j-recommend [name=start]')).to_have_value("14:00")
    expect(l('#j-recommend [name=budget]:checked')).to_have_value("80000")
    direct=l("#j-direct").bounding_box()
    assert direct["y"]+direct["height"]<=l("#tabs").bounding_box()["y"]+1,direct
    l("#j-recommend button[type=submit]").click()
    expect(l("#ai-save")).to_be_visible()
    assert server.recommendation["budget"]==80000 and server.recommendation["start"]=="14:00"
    page.evaluate("window.danduriBack()")
    expect(l("#j-recommend")).to_be_visible()
    page.evaluate("window.danduriBack()")
    expect(l("#j-add")).to_be_visible()
    page.evaluate("window.danduriBack()")
    expect(l("#j-query input")).to_have_value("연남동 카페")
    expect(l("[data-group=cafe]")).to_have_attribute("aria-pressed","true")
    server.allowed=False
    l(".j-pick").nth(2).click()
    l("#j-add").click()
    expect(l("#j-ai")).to_contain_text("자동 추천을 사용할 수 없어요")
    l("#j-direct").click()
    l('#j-query [data-act=saved]').click()
    expect(l("#personal-place-list")).to_contain_text(cafes[0]["name"])
    tab("plans")
    expect(l(".j-timeline li")).to_have_count(4)
    l("#j-plan-save").click()
    l("#couple-form").wait_for(state="detached")
    page.wait_for_timeout(300)
    assert server.saved and server.saved["stops"][0]["id"]==stops[1]["id"] and server.saved["note"]=="창가 자리"
    page.evaluate("window.danduriBack()")
    tab("memories")
    l("[data-act=pastDateMemory]").wait_for()
    shot("06-memories")
    l("[data-act=pastDateMemory]").click()
    expect(l("#couple-form textarea")).to_be_editable()
    assert not errors,errors
    page.evaluate("window.danduriBack()")
    tab("explore")
    l(".j-pick").first.click()
    l("#j-add").click()
    l("#j-edit").click()
    expect(l(".j-timeline li")).to_have_count(1)
    expect(l(".j-caption")).to_contain_text("저장하면 둘이 함께 봐요")
    print("PASS",width,flush=True)
    page.context.close()


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--browser-executable",required=True)
    cli.add_argument("--output",type=Path,required=True)
    args=cli.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Screens,directory=ROOT/"shared"))
    server.mode,server.invite,server.baseline,server.shell_phase="paired","",{},"original"
    server.posts=[]
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=args.browser_executable)
            for width,height in [(390,844),(320,568)]:
                run(b,server,width,height,args.output)
            b.close()
    finally:
        server.shutdown()
