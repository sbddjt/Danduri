"""Local only. Run with PYTHONPATH=.:tools and MAP_OUTPUT set to a scratch directory."""
from backend.test_map_test import ENV
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend.main import APP
import os
with patch.dict(os.environ,ENV,clear=True):
    client=TestClient(APP)
    assert client.get("/map-view").status_code==404
    os.environ["DANDURI_KAKAO_WEB_VIEW_ENABLED"]="true"
    assert client.get("/map-view?key=test").status_code==404
    assert client.get("/map-view",headers={"Sec-Fetch-Dest":"document"}).status_code==404
    html=client.get("/map-view")
    assert html.status_code==200 and "sandbox allow-scripts;" in html.headers["content-security-policy"]
    client.close()
mock="""const send=MessagePort.prototype.postMessage;
MessagePort.prototype.postMessage=function(v,...args){
 if(v[0]==="pose"){
   send.call(this,["pick",-1,0]);send.call(this,["pick",v[1],100]);send.call(this,["pick",v[1],0,"extra"]);
 }
 return send.call(this,v,...args)
};
window.kakao={maps:{load:f=>f(),LatLng:class{constructor(a,b){this.getLat=()=>a;this.getLng=()=>b}},
 Map:class{constructor(n,o){window.demo=this;this.setCenter=p=>this.getCenter=()=>p;this.setLevel=l=>this.getLevel=()=>l;
 this.setCenter(o.center);this.setLevel(o.level);this.layouts=0;this.relayout=()=>this.layouts++;setTimeout(()=>this.tilesloaded(),20)}},
 Marker:class{constructor(o){this.b=document.createElement('button');this.b.textContent='mock';this.b.onclick=()=>this.click();document.body.prepend(this.b)}
 setMap(){this.b.remove()}},event:{addListener:(o,k,f)=>o[k]=f}}}"""
from check_mobile import Fixtures,ROOT,ThreadingHTTPServer,partial,Thread,sync_playwright,expect
import json
from pathlib import Path
out=Path(os.environ.get("MAP_OUTPUT","."))
class Local(Fixtures):
    def do_POST(self):
        data=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert data['action']=='venueSearch'
        self.server.queries.append(data)
        remote = [dict(id="kakao-701",name="합성지도점",group="cafe",address="가상길 5",lat=37.56,lng=126.92,source="KAKAO")] if data.get("query")=="합성지도점" else []
        self.respond(dict(candidates=[],kakao=remote,kakao_status="ok"))
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Local,directory=ROOT/'shared'))
s.baseline,s.shell_phase,s.invite,s.posts={},"original","",[]
s.mode,s.items,s.personal="paired",[],[]
Thread(target=s.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{s.server_port}"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('MAP_BROWSER','/usr/bin/chromium'))
    for w,h in [(320,568),(390,844)]:
        s.queries=[]
        c=b.new_context(is_mobile=True,has_touch=True,viewport=dict(width=w,height=h),reduced_motion="reduce",service_workers="block")
        calls=[]
        def route(r):
            url=r.request.url
            if url==origin+"/map-view":
                return r.fulfill(body=html.content,headers=dict(html.headers))
            if url.startswith("https://dapi.kakao.com/v2/maps/sdk.js?"):
                calls.append(1)
                return r.fulfill(body=mock,content_type="application/javascript")
            return r.continue_() if url.startswith(origin+"/") else r.abort()
        c.route("**/*",route)
        p=c.new_page();l=p.locator;err=[]
        p.set_default_timeout(6500)
        p.on("pageerror",lambda e:err.append(str(e)))
        def enter():
            p.goto(origin+"/together/")
            assert not calls and not l(".j-provider-map").count()
            l("#tabs [data-act=discover]").tap();l(".discover-search [data-act=explore]").tap()
            q=l("#j-query input");q.fill("역촌동 근처 카페");q.press("Enter")
            expect(l(".j-pick")).to_have_count(6,timeout=12000)
        enter()
        expect(l(".j-stage")).to_have_class("j-stage provider-on")
        expect(l("#j-kakao")).to_be_hidden()
        f=p.frame_locator(".j-provider-map")
        expect(f.locator("button")).to_have_count(6)
        child=next(fr for fr in p.frames if fr.url.startswith(origin+"/map-view#"))
        assert len(child.url.split("#")[1])==32
        assert l(".j-provider-map").get_attribute("sandbox")=="allow-scripts"
        first_url=child.url
        for expr in ["document.cookie","localStorage.length","parent.document"]:
            assert child.evaluate("()=>{try{"+expr+";return false}catch{return true}}")
        assert child.evaluate("self.origin")== "null"
        assert l(".j-provider-map").bounding_box()["height"]>=160
        # A window message cannot select a pin. Reject foreign revisions and invalid indices on the private port.
        child.evaluate('parent.postMessage(["pick",1,0],"*")')
        reads=len(s.queries)
        child.evaluate("demo.setCenter(new kakao.maps.LatLng(37.6,126.92));demo.setLevel(5);demo.idle()")
        child.evaluate("demo.idle();demo.idle();window.initial=demo.layouts")
        p.set_viewport_size(dict(width=w+32,height=h+64))
        p.wait_for_timeout(350)
        assert child.evaluate("demo.layouts>window.initial && demo.getCenter().getLat()===37.6")
        p.set_viewport_size(dict(width=w,height=h))
        assert len(s.queries)==reads
        expect(l(".j-explore")).to_have_attribute("data-stage","list")
        assert len(calls)==1
        p.screenshot(path=out/f"mock-{w}.png")
        child.evaluate("document.querySelector('button').click()")
        expect(l(".j-explore")).to_have_attribute("data-stage","detail")
        l(".j-handle").tap()
        expect(l(".j-explore")).to_have_attribute("data-stage","list")
        child.wait_for_function("demo.getLevel()===5 && demo.getCenter().getLat()===37.6")
        with p.expect_response(lambda r:r.url==origin+"/v1/couple" and r.request.method=="POST" and "lat" in r.request.post_data_json):
            l("#j-here").tap()
        expect(l("#j-all")).to_be_attached()
        last=s.queries[-1]
        assert (last["lat"],last["lng"],last["sort"])==(37.6,126.92,"distance"),last
        l("#j-all").tap()
        q=l("#j-query input")
        q.fill("합성지도점")
        q.press("Enter")
        expect(l("[data-link-place=kakao-701]")).to_have_count(1)
        expect(f.locator("button")).to_have_count(1)
        child.evaluate("document.querySelector('button').click()")
        expect(l(".j-detail h2")).to_have_text("합성지도점")
        expect(l("#j-add,[data-private]")).to_have_count(0)
        p.go_back()
        expect(l(".j-explore")).to_have_attribute("data-stage","list")
        assert len(calls)==1
        child.evaluate("setTimeout(()=>window.dispatchEvent(new Event('error')),50)")
        expect(l(".j-provider-map")).to_have_count(0)
        expect(l("#j-map")).to_be_visible()
        assert len(calls)==1 and not err,err
        c.route("https://dapi.kakao.com/**",lambda r:r.abort())
        l("#j-kakao").tap()
        expect(l("#j-kakao")).to_be_visible(timeout=14500)
        expect(l("#j-kakao")).to_have_text("카카오맵 열기")
        expect(l("#j-map")).to_be_visible()
        if w==320:
            # No tiles after a successful script load. Use the real watchdog.
            c.route("https://dapi.kakao.com/**",lambda r:r.fulfill(body=mock.replace("this.tilesloaded()","void 0"),content_type="application/javascript"))
            l("#j-kakao").tap()
            expect(l(".j-provider-map")).to_have_count(1)
            assert not first_url.endswith(l(".j-provider-map").get_attribute("src"))
            expect(l(".j-provider-map")).to_have_count(0,timeout=14500)
            expect(l("#j-map")).to_be_visible()
            print("fresh nonce, missing tiles timeout OK")
        # Verify the bridge guard without invoking any native implementation.
        p.evaluate("window.DanduriNative={}")
        l("#j-kakao").tap()
        assert not l(".j-provider-map").count()
        p.goto(origin+"/together/")
        disabled=[]
        def unavailable(r):
            disabled.append(1)
            r.fulfill(status=404,body="disabled")
        c.route(origin+"/map-view",unavailable)
        l("#tabs [data-act=discover]").tap()
        l(".discover-search [data-act=explore]").tap()
        expect(l("#j-map")).to_be_visible()
        expect(l("#j-kakao")).to_be_visible(timeout=14500)
        expect(l(".j-provider-map")).to_have_count(0)
        assert len(calls)==1 and len(disabled)==1
        p.goto(origin+"/together/")
        p.evaluate("Object.defineProperty(navigator,'onLine',{value:false})")
        l("#tabs [data-act=discover]").tap()
        l(".discover-search [data-act=explore]").tap()
        expect(l("#j-kakao")).to_be_visible()
        expect(l(".j-provider-map")).to_have_count(0)
        expect(l("#j-map")).to_be_visible()
        assert len(disabled)==1
        p.goto(origin+"/together/")
        l("#tabs [data-act=discover]").tap()
        p.evaluate("window.DanduriNative={}")
        l(".discover-search [data-act=explore]").tap()
        expect(l("#j-map")).to_be_visible()
        expect(l("#j-kakao,.j-provider-map")).to_have_count(0)
        assert len(disabled)==1
        print(w,"opaque frame, 6 public pins, detail/back, resize + repeated idle + center/level + distance query, load + async fallback, bridge guard OK")
        c.close()
        # Separate clean public advanced search: real isolated iframe with a
        # mocked SDK, same channel across selection, latest selection on failure.
        calls=[]
        c=b.new_context(is_mobile=True,has_touch=True,viewport=dict(width=w,height=h),reduced_motion="reduce",service_workers="block")
        c.route("**/*",route)
        p=c.new_page();l=p.locator;err=[]
        p.on("pageerror",lambda e:err.append(str(e)))
        p.set_default_timeout(12000)
        p.goto(origin+"/together/")
        l("#tabs [data-act=discover]").tap()
        l(".discover-search [data-act=explore]").tap()
        l("#j-more").tap()
        q=l("#place-search")
        q.fill("역촌동 근처 카페");q.press("Enter")
        expect(l("#search-results")).to_have_attribute("aria-busy","false")
        locate=l("[data-venue-locate]")
        expect(locate.first).to_be_visible()
        locate.first.tap()
        expect(l("#venue-map-view .date-provider-map.ready")).to_have_count(1)
        advanced_frame=l("#venue-map-view .date-provider-map")
        src=advanced_frame.get_attribute("src")
        frame=next(fr for fr in p.frames if fr.url.endswith(src))
        count=len(calls)
        locate.nth(1).tap()
        expect(advanced_frame).to_have_attribute("src",src)
        selected=l("#venue-map-card strong").inner_text()
        assert len(calls)==count
        frame.evaluate("window.dispatchEvent(new Event('error'))")
        expect(advanced_frame).to_have_count(0)
        expect(l("#venue-map-card strong")).to_have_text(selected)
        expect(l("#venue-map-view canvas")).to_be_visible()
        locate.first.tap()
        assert len(calls)==count and not err,err
        print(w,"advanced public Kakao map reuse and latest-selected local fallback OK")
        c.close()
    b.close()
s.shutdown()
