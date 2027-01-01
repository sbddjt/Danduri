"""Offline HTTPS entry regression. Every request is intercepted, including map assets."""
import json
import mimetypes
from datetime import datetime, timezone, timedelta
from pathlib import Path
from time import time
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT/"shared"/"together"
OUT = ROOT/".handoff"/"ux"
ORIGIN = "https://synthetic-danduri.onrender.com"


def check(browser, engine, width, direct=False):
    day = datetime.now(timezone(timedelta(hours=9))).date().isoformat()
    state = {"signed":True, "nickname":"테스트", "space":{"id":"fixture", "seat":1,
             "people":[{"seat":1,"nickname":"가"},{"seat":2,"nickname":"나"}],"items":[]}}
    detail = "https://culture.seoul.go.kr/event/detail?id=123"
    event = dict(id="a"*20,title="합성 빛 전시",venue="합성 전시장",district="성동구",kind="전시",
                 start=day,end=day,lat=37.55,lng=127.05,detail_url=detail,url=detail,price="무료")
    feed = dict(status="ok",as_of=day,source="https://data.seoul.go.kr/dataList/OA-15486/A/1/datasetView.do",events=[event])
    ctx = browser.new_context(viewport={"width":width,"height":568 if width==320 else 844},
                              is_mobile=True,has_touch=True,service_workers="block",timezone_id="Asia/Seoul")
    page=ctx.new_page()
    page.set_default_timeout(6000)
    native = width==320
    calls, web, errors, writes, verified = [], [], [], [], []
    fault, held, plans = "", [], []
    page.on("pageerror",lambda e: errors.append(str(e)[:130]))
    def route(r):
        req = r.request
        if not req.url.startswith(ORIGIN+"/"):
            r.abort()
            return
        url = urlsplit(req.url)
        path = url.path
        if path.startswith("/together/"):
            file = (WEB/(path[10:] or "index.html")).resolve()
            if WEB in file.parents and file.is_file():
                mime={".js":"application/javascript",".woff2":"font/woff2"}.get(file.suffix,mimetypes.guess_type(file.name)[0])
                r.fulfill(path=file, content_type=mime or "application/octet-stream")
                return
        body = json.loads(req.post_data or "{}")
        proof=str(int(time()))+"."+"a"*64
        if path=="/v1/couple":
            if req.method=="POST" and body.get("action") not in ("personal","searchCatalog","venueSearch","courseOptions"):
                writes.append(body.get("action"))
                if direct and body.get("action")=="plan":
                    plans.append(body)
                    r.fulfill(json={"ok":True})
                    return
            r.fulfill(json=state)
        elif path=="/v1/workers-chat":
            if body.get("capability"):
                r.fulfill(json=dict(ticket=proof,proposalVersion=3,webSearch=True,**({"nativeToolsVersion":1} if native else {}),webSearchVersion=1))
                return
            calls.append(body)
            if direct:
                r.fulfill(json=dict(reply="성동구에서 찾아볼까요?",historyProof=proof,
                                    proposal="offer_web_search" if width==320 else "none"))
            elif body["message"]=="안녕":
                r.fulfill(json=dict(reply="반가워요!",historyProof=proof,proposal="none"))
            elif body["message"]=="응":
                if not native:
                    r.fulfill(json=dict(reply="어느 동네에서 볼까요?",proposal="none",historyProof=proof))
                    return
                r.fulfill(json=dict(reply="앱 제안 · 웹 출처 검색 · 실행 전",historyProof=proof,
                                    toolOnly=True,proposal="offer_web_search"))
            else:
                r.fulfill(status=503,headers={"X-Danduri-AI-Status":"answer_invalid"},json={})
        elif path=="/v1/tavily-search":
            web.append(body)
            ticket=str(int(time()))+"."+"a"*32+"."+"b"*64
            query="서울 성동구 전시"
            if body["mode"]=="preview":
                if fault=="hold":
                    held.append(r)
                    return
                r.fulfill(json=dict(query="서울 마포구 전시" if fault=="mismatch" else query,ticket=ticket))
            elif fault=="quota":
                r.fulfill(status=429,json={})
            elif fault=="empty":
                r.fulfill(json=dict(query=query,status="empty",sources=[]))
            else:
                r.fulfill(json=dict(query=query,status="ok",sources=[
                    dict(title="모의 전시 안내",snippet="합성 웹 안내",url=detail)]))
        elif path=="/v1/events":
            if url.query=="seoul_only=true":
                verified.append(url.query)
            if fault=="empty":
                r.fulfill(json={**feed,"events":[]})
            elif fault=="stale":
                r.fulfill(json={**feed,"stale":True})
            else:
                r.fulfill(json=feed)
        else:
            r.fulfill(status=404,json={})
    ctx.route("**/*",route)
    loc=page.locator
    def btn(label):
        return page.get_by_role("button",name=label,exact=True)
    def send(text):
        loc("#discover-query").fill(text)
        loc("#discover-search-form button").click()
        expect(loc("#discover-search-form button")).to_be_enabled()
    def visible_button(selector):
        button=loc(selector)
        expect(button).to_be_visible()
        assert button.evaluate("""b=>{
          const r=b.getBoundingClientRect(), x=r.x+r.width/2;
          return r.height>=44 && r.left>=0 && r.right<=innerWidth+1 &&
            [r.top+3,r.bottom-3].every(y=>b.contains(document.elementFromPoint(x,y)));
        }"""), selector
    def show_terms(selector,kind,source,constant):
        loc(selector).click()
        sheet=loc("#discover-disclosure")
        expect(sheet).to_be_visible()
        expect(loc("#disclosure-heading")).to_be_focused()
        text=(ROOT/"frontend"/"pocket"/source).read_text(encoding="utf8")
        original=text.split('const '+constant+'="',1)[1].split('";',1)[0]
        assert loc("#disclosure-original").text_content()==original
        expect(sheet.locator("a")).to_have_attribute("href","./social-policy.html#privacy")
        visible_button("#disclosure-close")
        shot(kind+"-details")
        sheet.locator("a").focus()
        expect(sheet.locator("a")).to_be_in_viewport()
        visible_button("#disclosure-close")
        if width==320:
            page.keyboard.press("Escape")
        else:
            loc("#disclosure-close").click()
        expect(sheet).to_be_hidden()
        expect(loc(selector)).to_be_focused()
        assert not web and not writes
    def shot(stage):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        page.screenshot(path=OUT/f"chat-{engine}-{width}-{stage}.png",animations="disabled")
    try:
        page.goto(ORIGIN+"/together/#assistant")
        expect(loc("#welcome")).to_be_hidden()
        if not loc("#discover-query").is_visible():
            loc("#tabs [data-act=assistant]").click()
        expect(loc("#workers-chat-allow")).to_be_visible()
        shot("consent")
        plane=loc("#discover-search-form button[type=submit]")
        assert plane.bounding_box()["width"]==48 and plane.bounding_box()["height"]==48
        assert plane.locator("svg path").count()==1
        assert plane.evaluate("""button=>{
            const s=getComputedStyle(button);
            return s.backgroundImage==="none" && s.boxShadow==="none" &&
              getComputedStyle(button.querySelector("path")).fill===s.color;
        }""")
        page.keyboard.press("Tab")
        plane.focus()
        assert plane.evaluate("b=>getComputedStyle(b).outlineStyle!=='none'")
        page.emulate_media(reduced_motion="reduce")
        assert plane.evaluate("b=>getComputedStyle(b).transitionDuration")=="0s"
        page.emulate_media(reduced_motion="no-preference")
        for selector in ("#workers-chat-cancel","#workers-chat-allow","#ai-disclosure"):
            visible_button(selector)
        show_terms("#ai-disclosure","ai","workers-chat.js","workersChatDisclosure")
        assert not calls
        loc("#workers-chat-cancel").click()
        expect(loc("#workers-chat-consent")).to_be_hidden()
        expect(loc("#workers-chat-toggle")).to_be_focused()
        assert not calls and not writes
        loc("#workers-chat-toggle").click()
        expect(loc("#workers-chat-consent")).to_be_visible()
        loc("#workers-chat-allow").click()
        loc("#workers-chat-toggle").click()
        if native:
            expect(loc("#native-accept")).not_to_be_checked()
            loc("#native-accept").check()
        loc("#workers-chat-revoke").click()
        expect(loc("#workers-chat-options")).to_be_hidden()
        loc("#workers-chat-toggle").click()
        expect(loc("#workers-chat-consent")).to_be_visible()
        assert not calls and not writes and not web
        loc("#workers-chat-allow").click()
        if native:
            loc("#workers-chat-toggle").click()
            expect(loc("#native-accept")).not_to_be_checked()
            loc("#workers-chat-toggle").click()
        if direct:
            confirm=btn("웹 검색과 서울시 행사 확인")
            agree=loc(".web-direct input")
            def offer():
                send("성수 전시 검색해줘")
                expect(loc(".web-query")).to_have_text("서울 성동구 전시")
                expect(agree).not_to_be_checked()
                expect(confirm).to_be_disabled()
            for fault in ("mismatch","quota","empty","stale","hold",""):
                web.clear()
                verified.clear()
                calls.clear()
                offer()
                agree.check()
                send("응 검색해줘")
                expect(agree).not_to_be_checked()
                expect(confirm).to_be_disabled()
                expect(loc(".web-query")).to_have_text("서울 성동구 전시")
                assert not web and not verified and not writes
                assert [b["message"] for b in calls]==["성수 전시 검색해줘","응 검색해줘"]
                assert not any("합성 빛 전시" in str(b) or "culture.seoul" in str(b) or "모의 전시" in str(b) for b in calls)
                if not fault:
                    shot("query")
                agree.check()
                visible_button(".web-direct-submit")
                confirm.click()
                if fault=="hold":
                    expect(loc(".discover-web-search")).to_contain_text("검색어를 확인하고 있어요")
                    btn("취소").click()
                    expect(loc(".discover-web-search")).to_have_count(0)
                    assert len(held)==1
                    held.pop().fulfill(json={"query":"서울 성동구 전시","ticket":str(int(time()))+"."+"a"*32+"."+"b"*64})
                    page.wait_for_timeout(100)
                    assert len(web)==1 and not verified and not writes
                    continue
                if fault:
                    message={"mismatch":"웹 검색에 연결하지 못했어요","quota":"무료 웹 검색 한도",
                             "empty":"조건에 맞는 서울시 행사를 찾지 못했어요","stale":"서울시 행사 정보를 확인하지 못했어요"}[fault]
                    expect(loc(".discover-web-search")).to_contain_text(message)
                    assert not loc(".web-official").count() and not writes
                    assert len(web)==(1 if fault=="mismatch" else 2)
                    assert len(verified)==int(fault in ("empty","stale"))
                    if fault=="empty":
                        shot("empty")
                    btn("닫기").click()
                    continue
                expect(loc(".web-official")).to_contain_text("합성 빛 전시")
                expect(loc(".web-official")).to_contain_text(day)
                expect(loc(".web-official")).to_contain_text("합성 전시장")
                expect(loc(".web-official")).to_contain_text("성동구 전시 · 오늘까지")
                expect(loc(".web-official a")).to_have_attribute("href",detail)
                assert len(calls)==2 and len(verified)==1 and not writes
                assert [b["mode"] for b in web]==["preview","search"]
                assert all(b["district"]=="성동구" and b["category"]=="exhibition" and b["consent"] for b in web)
                shot("results")
                visible_button(".web-event-actions button.primary")
                visible_button(".web-event-actions button.secondary")
                expect(loc(".web-event-title")).to_be_in_viewport()
                assert loc(".web-event-footer a").bounding_box()["height"]>=44
                loc(".web-event-results summary").click()
                expect(loc(".web-source-host")).to_be_visible()
                assert loc(".web-original-link").bounding_box()["height"]>=44
                loc(".web-event-results summary").click()
                if width==320:
                    btn("상세·지도 보기").click()
                    expect(loc("#event-nearby a")).to_have_attribute("href",r_url())
                    shot("event-map")
                    loc("#event-plan").click()
                else:
                    btn("일정에 담기").click()
                expect(loc('#couple-form input[name=title]')).to_have_value(event["title"])
                expect(loc("#couple-form")).to_contain_text(event["venue"])
                shot("event-draft")
                assert not writes
                with page.expect_response(lambda res: res.url==ORIGIN+"/v1/couple" and res.request.method=="POST"):
                    loc('button[name="savePlan"]').click()
                expect(loc("#couple-form")).to_be_hidden()
                assert writes==["plan"] and len(plans)==1 and not errors
                assert plans[0]["title"]==event["title"] and len(plans[0]["stops"])==1
                assert plans[0]["stops"][0]["id"]=="pin-event-"+event["id"]
                assert "모의 전시" not in str(plans[0]) and "합성 웹 안내" not in str(plans[0])
            print("PASS",engine,width,"exact query, refusal, quota, empty, stale, cancel, source, map, draft, one explicit mocked save",flush=True)
            return
        send("안녕")
        expect(loc("#discover-conversation")).to_contain_text("반가워요")
        assert not web and not loc(".discover-web-search").count()
        send("지금 볼 만한 전시 있어?")
        expect(loc(".discover-web-search")).to_contain_text("전시")
        assert not web and not loc("#discover-retry-turn").count()
        loc("#workers-chat-toggle").click()
        if native:
            loc("#native-accept").check()
        else:
            expect(loc("#native-accept")).to_be_hidden()
        loc("#workers-chat-toggle").click()
        send("응")
        assert len(calls)==3 and calls[-1].get("nativeToolsConsent",False) is native and "nativeToolsConsent" not in calls[0]
        assert not web
        shot("offer")
        if native:
            expect(loc(".discover-web-search")).to_contain_text("검색 전")
            btn("웹 출처도 찾아보기").click()
        else:
            btn("전시 검색 지역 고르기").click()
        expect(loc("select[name=category]")).to_have_value("exhibition")
        expect(loc("select[name=district]")).to_have_value("")
        loc("select[name=district]").select_option("성동구")
        shot("web-consent")
        show_terms(".web-choose .disclosure-link","web","tavily-web.js","tavilyDisclosure")
        expect(loc("select[name=district]")).to_have_value("성동구")
        expect(loc(".discover-web-consent input")).not_to_be_checked()
        assert len(calls)==3
        btn("보낼 검색어 확인").click()
        assert not web
        loc(".discover-web-consent input").check()
        for selector in (".web-choose>button.primary",".web-choose>button.secondary"):
            visible_button(selector)
        expect(loc(".web-hint")).to_be_empty()
        shot("web-actions")
        loc(".discover-web-consent input").uncheck()
        btn("보낼 검색어 확인").click()
        assert not web
        loc(".discover-web-consent input").check()
        btn("보낼 검색어 확인").click()
        expect(btn("웹 검색과 서울시 행사 확인")).to_be_visible()
        assert [b["mode"] for b in web]==["preview"]
        btn("웹 검색과 서울시 행사 확인").click()
        expect(loc(".web-source-host")).to_have_text("culture.seoul.go.kr")
        assert [b["mode"] for b in web]==["preview","search"]
        assert len(verified)==1 and not writes
        for b in web:
            assert b["district"]=="성동구" and b["category"]=="exhibition" and b["consent"] is True
            assert set(b)<=set("district category mode consent consentVersion ticket".split())
        shot("source")
        expect(loc(".web-official")).to_contain_text("웹 출처와 공식 링크 일치")
        expect(btn("상세·지도 보기")).to_be_visible()
        assert len(verified)==1 and len(calls)==3
        shot("verified")
        btn("상세·지도 보기").click()
        expect(loc("#event-nearby a")).to_have_attribute("href",r_url())
        assert not page.evaluate("Object.keys(localStorage).some(x=>x.startsWith('danduri:date-draft:'))")
        shot("map")
        loc("#event-plan").click()
        expect(loc('#couple-form input[name=title]')).to_have_value(event["title"])
        expect(loc('#couple-form')).to_contain_text(event["venue"])
        shot("draft")
        assert not errors and not writes and len(calls)==3 and len(web)==2,(errors,writes)
        print("PASS",engine,width,"3 turns, one preview + one search, official match, map link, draft, no save",flush=True)
    except Exception:
        print("FAIL",engine,width,len(calls),len(web),errors,writes,page.locator("body").inner_text()[-390:],flush=True)
        raise
    finally:
        ctx.close()


def r_url():
    import re
    return re.compile(r"^https://map\.kakao\.com/link/map/[^,]+,37\.55,127\.05$")


if __name__=="__main__":
    OUT.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as p:
        for engine in (p.chromium,p.webkit):
            browser=engine.launch()
            try:
                for width in (320,390):
                    check(browser,engine.name,width,True)
                    check(browser,engine.name,width)
            finally:
                browser.close()
