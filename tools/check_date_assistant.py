"""Synthetic browser test. Only loopback fixture traffic is permitted."""
from check_native_date_editor import (RecordingFixtures, ROOT, ThreadingHTTPServer, Thread,
                                      partial, sync_playwright, plan, expect, draft, order)
from check_mobile import wait_for_page_condition
from pathlib import Path
import base64
import os
import json



def emit_preview(page, name):
    # Synthetic loopback fixture only, optional QA proof; never a real account.
    if os.environ.get("DANDURI_QA_PREVIEW") != "1":
        return
    picture = page.screenshot(type="jpeg", quality=55, scale="css", animations="disabled")
    if len(picture) > 45_000:
        print(f"DANDURI_QA_IMAGE_{name}_SKIPPED=size", flush=True)
        return
    print(f"DANDURI_QA_IMAGE_{name}=" + base64.b64encode(picture).decode("ascii"), flush=True)


class AiTransportFixtures(RecordingFixtures):
    """Serve the actual transport source and inspect browser-generated headers."""
    def do_GET(self):
        if self.path == "/qa-origin-check?synthetic=not-for-referrer":
            return self.send_payload(
                b'<!doctype html><meta charset="utf-8"><script src="/qa-workers-chat.js"></script><script src="/qa-date-transport.js"></script>',
                "text/html; charset=utf-8", cookie="qa_scope=fixture; SameSite=Strict; Path=/")
        sources = {"/qa-workers-chat.js": "workers-chat.js", "/qa-date-transport.js": "date-transport.js"}
        if self.path in sources:
            source = ROOT / "frontend/pocket" / sources[self.path]
            return self.send_payload(source.read_bytes(), "application/javascript; charset=utf-8")
        return super().do_GET()

    def do_POST(self):
        if self.path not in {"/v1/workers-chat", "/v1/date-assistant"}:
            return super().do_POST()
        payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        origin = self.headers.get("Origin")
        self.server.qa_origin_records.append({
            "path": self.path, "origin": origin, "referer": self.headers.get("Referer"),
            "cookie": self.cookie("qa_scope"), "body": payload,
        })
        # Identical exact-origin comparison to production, except this fixture
        # is intentionally HTTP loopback rather than the production HTTPS host.
        expected = f"http://127.0.0.1:{self.server.server_port}"
        if origin != expected:
            return self.respond({"detail": "invalid_origin"}, status=403)
        if payload == {"capability": True}:
            return self.respond({"ticket": "1798761600." + "a" * 64})
        if self.path == "/v1/workers-chat" and payload.get("message") == "안녕" and payload.get("consent") is True:
            return self.respond({"reply": "안녕하세요", "historyProof": "1798761600." + "a" * 64, "proposal": "none"})
        return self.respond({"detail": "fixture_only"}, status=422)


def check_ai_transport_origin(browser, server):
    origin = f"http://127.0.0.1:{server.server_port}"
    server.qa_origin_records = []
    ctx = browser.new_context(service_workers="block")
    page = ctx.new_page()
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin+"/qa-origin-check?synthetic=not-for-referrer")
    types = page.evaluate("[typeof workersChatPost, typeof datePost]")
    assert not errors, errors
    assert types == ["function", "function"], types
    # Reproduce the previous Fetch option, without authoring an Origin header.
    # Engines may serialize a null or the same origin; the strict server must
    # reject null and accept the exact origin in either case.
    status = page.evaluate("""async () => (await fetch('/v1/workers-chat',{
        method:'POST', mode:'same-origin', credentials:'same-origin',
        redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify({capability:true})
    })).status""")
    negative = server.qa_origin_records[0]
    assert negative["referer"] is None, negative
    assert negative["origin"] in {"null", origin}, negative
    assert status == (403 if negative["origin"] == "null" else 200), (status, negative)
    for transport in ["workersChatPost", "datePost"]:
        ticket = page.evaluate(f"async () => (await {transport}({{capability:true}},new AbortController().signal)).ticket")
        assert ticket == "1798761600." + "a" * 64
    records = server.qa_origin_records
    assert len(records) == 3, records
    assert [r["path"] for r in records[1:]] == ["/v1/workers-chat", "/v1/date-assistant"]
    assert all(r["origin"] == origin and r["referer"] == origin+"/" and r["cookie"] == "fixture"
               and r["body"] == {"capability": True} for r in records[1:]), records
    # The production UI requires HTTPS. Only this isolated transport test
    # overrides the allowed predicate to exercise the real readiness/consent
    # controller over loopback; no provider request can leave the fixture.
    result = page.evaluate("""async () => {
      const permission={consent:false,ticket:"",status:"idle",declined:false};
      const api=createWorkersChat({current:()=>true,allowed:()=>true,permission});
      const status=await api.check(), before=(await api.send('안녕')).status;
      const accepted=api.authorize(true), after=(await api.send('안녕')).status;
      api.dispose(true);
      const next=createWorkersChat({current:()=>true,allowed:()=>true,permission});
      const retained=next.enabled();next.dispose();return {status,before,accepted,after,retained};
    }""")
    assert result == {"status":"ok","before":"disabled","accepted":True,"after":"ok","retained":True}, result
    # The fixture proof is synthetic and may be outside its normal age window;
    # every pre-consent request still must be a capability-only check.
    assert server.qa_origin_records[3]["body"] == {"capability":True}
    assert sum("message" in r["body"] for r in server.qa_origin_records[3:]) == 1
    assert server.qa_origin_records[-1]["body"]["message"] == "안녕"
    assert not errors, errors
    ctx.close()
    print("PASS AI transport exact Origin, origin-only referrer and negative control",flush=True)


def check(browser, server, width, height, preview=False):
    server.items, server.personal, server.saves = [plan(2)], [], []
    origin = f"http://127.0.0.1:{server.server_port}"
    ctx = browser.new_context(viewport={"width":width,"height":height}, is_mobile=True, has_touch=True,
                              reduced_motion="reduce", timezone_id="Asia/Seoul", service_workers="block")
    page = ctx.new_page()
    page.set_default_timeout(3500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
    page.goto(origin+"/together/")
    expect(page.locator(".phone")).not_to_have_attribute("inert","")
    page.locator("#tabs [data-act=assistant]").click()
    expect(page.locator("#page h1")).to_have_text("하트 AI")
    expect(page.locator("#page h1")).to_have_class("visually-hidden")
    expect(page.locator("#page .personal-page-head")).to_have_count(0)
    assert page.locator("#page h1").bounding_box()["height"] <= 1
    expect(page.locator(".discover-chat-hero")).to_be_visible()
    expect(page.locator("#discover-local-context")).to_be_hidden()
    expect(page.locator("#discover-companion .discover-heart")).to_have_count(1)
    expect(page.locator("#workers-chat-unavailable")).to_be_visible()
    expect(page.locator("#workers-chat-unavailable-reason")).to_contain_text("AI 대화")
    expect(page.locator("#workers-chat-unavailable-action")).to_be_hidden()
    expect(page.locator("#workers-chat-connect")).to_be_hidden()
    expect(page.locator("#discover-chat-tools")).to_be_hidden()
    expect(page.locator(".discover-chat-disclaimer")).to_have_count(0)
    expect(page.locator("#discover-search-form + .discover-chat-warning")).to_have_count(1)
    expect(page.locator(".discover-chat-warning")).to_have_text("AI 답변은 검증이 필요해요.")
    send_button=page.get_by_role("button",name="보내기",exact=True)
    expect(send_button).to_have_count(1)
    expect(send_button.locator("svg[aria-hidden=true][focusable=false]")).to_be_visible()
    expect(send_button.locator("svg[fill=currentColor] > path")).to_have_count(1)
    expect(send_button.locator("svg > path[fill]")).to_have_count(0)
    assert send_button.evaluate("""button=>{
        const style=getComputedStyle(button);
        return style.backgroundImage==="none" && style.boxShadow==="none" &&
          getComputedStyle(button.querySelector("svg path")).fill===style.color;
    }""")
    button_rect=send_button.bounding_box()
    assert button_rect and button_rect["width"]>=48 and button_rect["height"]>=48,button_rect
    expect(page.locator(".top")).to_be_visible()
    expect(page.locator("#tabs")).to_be_visible()
    page.evaluate("() => { window.qaHeart = document.querySelector('#discover-companion'); }")
    def assert_layout(stage):
        metrics = page.evaluate("""() => {
            const inspect=selector=>{
              const el=document.querySelector(selector),r=el.getBoundingClientRect(),s=getComputedStyle(el);
              return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,
                      clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,clientHeight:el.clientHeight,scrollHeight:el.scrollHeight,
                      display:s.display,position:s.position,flex:s.flex,heightCss:s.height,minHeight:s.minHeight,
                      className:String(el.className),dataPage:el.dataset.page||null,cssLeft:s.left,cssRight:s.right,transform:s.transform,
                      paddingTop:s.paddingTop,paddingBottom:s.paddingBottom,overflowY:s.overflowY,
                      transitionProperty:s.transitionProperty,transitionDuration:s.transitionDuration,
                      animations:(el.getAnimations?.()||[]).map(a=>({type:a.constructor.name,property:a.transitionProperty||null,time:a.currentTime}))};
            };
            const composer=inspect('#discover-search-form'),warning=inspect('.discover-chat-warning'),tabs=inspect('#tabs'),top=inspect('.top');
            const viewport=window.visualViewport;
            const overflowing=[...document.querySelectorAll('.phone *')].map(el=>({el,r:el.getBoundingClientRect()}))
              .filter(({r})=>r.width>0&&(r.right>innerWidth+1||r.left< -1)).slice(0,12)
              .map(({el,r})=>({tag:el.tagName,id:el.id,className:String(el.className).slice(0,100),left:r.left,right:r.right}));
            return {composer,warning,tabs,top,phone:inspect('.phone'),page:inspect('#page'),personal:inspect('#page>.personal-page'),
                    chat:inspect('.discover-chat'),scroll:inspect('.discover-scroll'),
                    overflowing,innerWidth,innerHeight,docWidth:document.documentElement.scrollWidth,docHeight:document.documentElement.scrollHeight,
                    visual:viewport?{width:viewport.width,height:viewport.height,offsetTop:viewport.offsetTop,scale:viewport.scale}:null,
                    checks:{aboveTabs:composer.bottom<=tabs.top+1,belowHeader:composer.top>=top.bottom,
                            nearTabs:tabs.top-composer.bottom<80,warningBelowComposer:warning.top>=composer.bottom-1&&warning.bottom<=tabs.top+1&&warning.width>0&&warning.height>0,noXOverflow:document.documentElement.scrollWidth<=innerWidth,
                            tabsInViewport:tabs.left>=-1&&tabs.right<=innerWidth+1&&tabs.bottom<=innerHeight+1&&tabs.top>=top.bottom,
                            tabsFullWidth:Math.abs(tabs.width-document.querySelector(".phone").getBoundingClientRect().width)<=1,
                            noYOverflow:document.documentElement.scrollHeight<=innerHeight+1,
                            noReducedMotionLayoutTransitions:[document.querySelector(".phone"),document.querySelector("#page"),document.querySelector("#tabs")].every(el=>{
                              const s=getComputedStyle(el);return s.transitionProperty==="none"&&(el.getAnimations?.()||[]).every(a=>!a.transitionProperty);})}};
        }""")
        if not all(metrics["checks"].values()) or preview:
            print("DANDURI_QA_LAYOUT_"+stage+"="+json.dumps(metrics,separators=(",",":")),flush=True)
        assert all(metrics["checks"].values()), metrics
        assert page.evaluate("() => document.querySelector('#discover-companion') === window.qaHeart")
        expect(page.locator(".discover-heart")).to_have_count(1)
        # The HTTP loopback fixture is local-only; no AI provenance label should be fabricated.
        expect(page.locator(".workers-reply-label")).to_have_count(0)
    if preview:
        wait_for_page_condition(page, "() => document.querySelector('.discover-heart-photo')?.naturalWidth > 0", 3500)
        emit_preview(page, "greeting")
    assert_layout("greeting")
    # The real offline listener inserts a banner above Discover; composer must
    # remain in reach instead of extending underneath the fixed footer.
    ctx.set_offline(True)
    expect(page.locator("#offline-banner")).to_be_visible()
    assert_layout("offline")
    ctx.set_offline(False)
    expect(page.locator("#offline-banner")).to_have_count(0)
    assert_layout("reconnect")
    def ask(text):
        page.locator("#discover-query").fill(text)
        page.locator("#discover-search-form button[type=submit]").click()

    # The reply owns its stops, conditions and actions across follow-ups.
    ask("홍대 실내 데이트 코스 3곳 추천")
    courses = page.locator(".discover-reply-row + [data-course-turn]")
    first, second = courses.nth(0), courses.nth(1)
    expect(first.locator("li")).to_have_count(3, timeout=15000)
    previous = first.locator("li").all_text_contents()
    previous_terms = first.locator(".discover-course-conditions").inner_text()
    ask("2곳만 추천해줌")
    expect(second.locator("li")).to_have_count(2, timeout=10000)
    expect(second.locator(".discover-course-conditions")).to_contain_text("실내 우선")
    ask("영화 보여줘")
    expect(page.locator("#discover-query")).to_have_count(0)
    page.go_back()
    expect(courses).to_have_count(2)
    page.evaluate("() => { window.qaHeart = document.querySelector('#discover-companion'); }")
    assert_layout("two_courses")
    assert first.locator("li").all_text_contents() == previous
    assert first.locator(".discover-course-conditions").inner_text() == previous_terms
    for card, size in [(first,3),(second,2)]:
        names = card.locator("li strong").all_text_contents()
        assert len(names) == size
        card.get_by_role("button",name="코스 지도 보기").click()
        stops = page.locator(".discover-map-stops button")
        expect(stops).to_have_count(size)
        assert stops.all_text_contents() == [f"{i}. {name}" for i,name in enumerate(names,1)]
        stops.last.click()
        expect(stops.last).to_have_attribute("aria-pressed","true")
        expect(page.locator("#discover-map-selected")).to_contain_text(names[-1])
        page.go_back()
        expect(page.get_by_role("dialog",name="코스 지도")).to_be_hidden()
    assert not server.saves and draft(page) is None
    page.locator("#discover-new-chat").click()
    expect(courses).to_have_count(0)
    print("PASS separate courses, maps, selection, tab return and reset", width, flush=True)
    page.locator("#discover-query").fill("홍대 데이트 코스 2곳 추천")
    page.locator("#discover-search-form button[type=submit]").click()
    expect(page.locator(".discover-course-preview li")).to_have_count(2,timeout=15000)
    assert draft(page) is None and not server.saves
    expect(page.locator(".discover-chat-hero")).to_be_hidden()
    expect(page.locator("#discover-new-chat")).to_be_visible()
    assert page.locator("#discover-new-chat").bounding_box()["height"] >= 44
    assert page.locator("#discover-chat-tools").bounding_box()["height"] <= 48
    assert page.evaluate("() => document.querySelector('#discover-chat-tools').getBoundingClientRect().bottom <= document.querySelector('.discover-scroll').getBoundingClientRect().top+1")
    expect(page.locator("#discover-reply-slot #discover-companion")).to_have_count(1)
    if preview:
        emit_preview(page, "course")
    assert_layout("course")
    cards=page.locator(".discover-course-preview .course-recommendation-list li")
    expect(cards.locator(".course-stop-address")).to_have_count(2)
    expect(cards.locator(".course-stop-reason")).to_have_count(2)
    expect(cards.locator(".course-stop-estimate")).to_have_count(2)
    expect(page.locator(".discover-course-preview .course-review-note")).to_contain_text("별점·방문 후기 데이터는 없어요")
    assert cards.evaluate_all("rows => rows.every(row => row.scrollWidth <= row.clientWidth+1 && row.querySelector('.course-stop-copy').scrollWidth <= row.querySelector('.course-stop-copy').clientWidth+1)")
    names_before = page.locator(".discover-course-preview li strong").all_text_contents()
    facts_before = cards.all_text_contents()
    page.locator("#discover-query").fill("지도 보여줘")
    page.locator("#discover-search-form button[type=submit]").click()
    expect(page.get_by_role("dialog",name="코스 지도")).to_be_visible()
    page.go_back()
    expect(page.get_by_role("dialog",name="코스 지도")).to_be_hidden()
    assert page.locator(".discover-course-preview li strong").all_text_contents() == names_before
    assert cards.all_text_contents() == facts_before
    page.locator("#discover-course-map").click()
    expect(page.get_by_role("dialog",name="코스 지도")).to_be_visible()
    assert page.evaluate("() => window.danduriBack()")
    expect(page.get_by_role("dialog",name="코스 지도")).to_be_hidden()
    wait_for_page_condition(page, "() => !history.state?.dateOrderHelp && !history.state?.dateOrderBase", 3500)
    expect(page.locator("#discover-route-map iframe")).to_have_count(0)
    assert draft(page) is None and not server.saves
    # Browsing another feature on the same seat must not discard the course.
    page.locator("#discover-query").fill("영화 보여줘")
    page.locator("#discover-search-form button[type=submit]").click()
    expect(page.locator("#discover-query")).to_have_count(0)
    page.go_back()
    expect(page.locator(".discover-course-preview li")).to_have_count(2)
    assert page.locator(".discover-course-preview li strong").all_text_contents() == names_before
    assert cards.all_text_contents() == facts_before
    assert draft(page) is None and not server.saves
    page.evaluate("() => { window.qaHeart = document.querySelector('#discover-companion'); }")
    assert_layout("same_seat_return")
    if width == 320:
        ask("홍대 데이트 코스 3곳 추천")
        expect(second.locator("li")).to_have_count(3)
        first.get_by_role("button",name="데이트에 담고 확인하기").click()
        expect(page.locator("#couple-stops .date-stop-copy strong")).to_have_count(2)
        assert order(page) == names_before and not server.saves
        expect(page.locator("#tabs [data-act=plans]")).to_have_attribute("aria-current","page")
        page.locator('#couple-form [name=title]').fill("합성 데이트")
    else:
        page.locator("#discover-new-chat").click()
        expect(page.locator(".discover-chat-hero")).to_be_visible()
        expect(page.locator("#discover-hero-slot #discover-companion")).to_have_count(1)
        assert_layout("reset")
        assert draft(page) is None and not server.saves
        page.locator("#tabs [data-act=plans]").click()
        page.locator("#page [data-act=sharedPlans]").click()
        page.locator('#sheet [data-act="coupleEditPlan"][data-id="native-plan-2"]').click()
    page.locator('#couple-form [name=note]').fill("합성 비공개 메모")
    # Explicit normal editor close and AI tab entry: the private draft remains
    # local, the chip only shows number of stops, and its tap reopens review.
    before_context = draft(page)
    page.keyboard.press("Escape")
    expect(page.locator("#couple-form")).to_be_hidden()
    page.locator("#tabs [data-act=assistant]").click()
    chip = page.locator("#discover-local-context")
    expect(chip).to_be_visible()
    expect(chip).to_contain_text("작성 중인 일정")
    assert "합성 비공개 메모" not in chip.inner_text()
    # Leaving the AI tab unmounts its view (as in the film/Back cases).
    # A freshly mounted view gets one new mascot, not a retained detached DOM
    # reference. Within this mount the actual chat repaint must keep that node.
    assert page.evaluate("() => !window.qaHeart.isConnected && document.querySelector('#discover-companion') !== window.qaHeart")
    expect(page.locator("#discover-companion")).to_have_count(1)
    page.evaluate("() => { window.qaHeart = document.querySelector('#discover-companion'); }")
    assert_layout("local_draft_context")
    ask("고마워")
    expect(page.locator(".assistant-message.user").last).to_have_text("고마워")
    expect(page.locator(".assistant-message.reply").last).to_contain_text("언제든지")
    expect(chip).to_contain_text("작성 중인 일정")
    assert_layout("local_draft_context_repaint")
    for button in chip.locator("button").all():
        rect=button.bounding_box()
        assert rect and rect["width"]>=44 and rect["height"]>=44
    chip.get_by_role("button",name="일정 보기").click()
    expect(page.locator("#couple-form")).to_be_visible()
    assert draft(page)==before_context and not server.saves
    # A browser Back from a nested date detail returns only to the live editor,
    # keeping edited costs and leaving the shared schedule untouched.
    budget = page.locator("#date-budget-open")
    original_title = page.locator("#sheet-title").inner_text()
    budget.click()
    expect(page.locator("#date-details-screen")).to_be_visible()
    page.locator("[data-stop-cost='0']").fill("15000")
    expected = draft(page)
    page.go_back()
    expect(page.locator("#date-details-screen")).to_be_hidden()
    expect(page.locator("#sheet-title")).to_have_text(original_title)
    expect(budget).to_be_focused()
    assert not server.saves and draft(page) == expected
    assert page.evaluate("() => !history.state?.dateOrderBase && !history.state?.dateOrderHelp")
    visit = page.locator("#date-visit-open")
    visit.click()
    assert page.evaluate("() => window.danduriBack()")
    expect(page.locator("#date-details-screen")).to_be_hidden()
    wait_for_page_condition(page, "() => !history.state?.dateOrderHelp && !history.state?.dateOrderBase", 3500)
    budget.click()
    page.keyboard.press("Escape")
    expect(page.locator("#date-details-screen")).to_be_hidden()
    wait_for_page_condition(page, "() => !history.state?.dateOrderHelp && !history.state?.dateOrderBase", 3500)
    assert not server.saves and draft(page) == expected
    before, names = draft(page), order(page)
    button = page.locator(".date-order-help")
    expect(button).to_be_visible()
    assert button.bounding_box()["height"] >= 48
    if width == 320:
        page.add_style_tag(content="html{font-size:200%!important}")
    button.click()
    dialog = page.locator(".date-order-dialog")
    expect(dialog).to_be_visible()
    scroll = page.locator("#sheet-body").evaluate("el=>el.scrollTop")
    page.go_back()
    expect(page.locator("#couple-form")).to_be_visible()
    assert page.locator("#sheet-body").evaluate("el=>el.scrollTop") == scroll
    assert page.evaluate("() => !history.state?.dateOrderBase && !history.state?.dateOrderHelp")
    expect(dialog).to_have_count(0)
    button.click()
    assert page.evaluate("() => window.danduriBack()")
    expect(dialog).to_have_count(0)
    wait_for_page_condition(page, "() => !history.state?.dateOrderHelp && !history.state?.dateOrderBase", 3500)
    button.click()
    page.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    wait_for_page_condition(page, "() => !history.state?.dateOrderHelp && !history.state?.dateOrderBase", 3500)
    button.click()
    ctx.set_offline(True)

    def send(message):
        dialog.locator("textarea").fill(message)
        dialog.locator("button[type=submit]").click()

    send("어디로 갈까?")
    expect(dialog).to_contain_text("어느 장소")
    send("2번을 1번으로")
    dialog.locator("[data-assistant=cancel]").click()
    assert draft(page) == before and order(page) == names
    send("2번을 1번으로")
    assert dialog.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    page.screenshot(path=f".handoff/ux/date-{width}.png")
    dialog.locator("[data-assistant=apply]").click()
    expect(dialog).to_have_count(0)
    assert order(page) == names[::-1] and not server.saves
    before["body"]["stops"].reverse()
    assert draft(page) == before
    ctx.set_offline(False)
    page.get_by_role("button", name="저장하고 함께 보기").click()
    expect(page.locator("#couple-form")).to_have_count(0)
    assert len(server.saves)==1 and server.saves[0]["note"] == before["body"]["note"]
    assert not errors, errors
    ctx.close()
    print("PASS",width,flush=True)


def check_normal_motion(browser, server):
    """Real CSS timelines in no-preference, plus actual offscreen/reduced pause."""
    server.items, server.personal, server.saves = [plan(2)], [], []
    origin = f"http://127.0.0.1:{server.server_port}"
    ctx = browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                              reduced_motion="no-preference",timezone_id="Asia/Seoul",service_workers="block")
    page=ctx.new_page()
    page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
    page.goto(origin+"/together/")
    expect(page.locator(".phone")).not_to_have_attribute("inert","")
    page.locator("#tabs [data-act=assistant]").click()
    wait_for_page_condition(page,"() => document.querySelector('.discover-heart-photo')?.naturalWidth>0 && document.querySelector('#discover-companion')?.dataset.visible==='true'",3500)
    def assert_moving(name="discover-heart-float"):
        before=page.evaluate("""() => {const el=document.querySelector('.discover-heart-media');return {transform:getComputedStyle(el).transform,time:el.getAnimations()[0]?.currentTime,name:getComputedStyle(el).animationName};}""")
        assert before["name"]==name and before["time"] is not None,before
        # Actual browser clock must advance AND the rendered transform change.
        page.evaluate("value => {window.qaMotionBefore=value;}",before)
        wait_for_page_condition(page,"""() => {const el=document.querySelector('.discover-heart-media'),s=getComputedStyle(el);return s.animationPlayState==='running' && el.getAnimations()[0]?.currentTime>window.qaMotionBefore.time+100 && s.transform!==window.qaMotionBefore.transform;}""",3500)
    def assert_body_motion(name,minimum_lift):
        # Deterministically sample the real CSS motion while the wrapper and
        # composer stay in flow. The normal clock assertion above separately
        # proves that the animation plays rather than just having keyframes.
        values=page.evaluate("""() => {
          const avatar=document.querySelector('#discover-companion');
          const media=avatar.querySelector('.discover-heart-media');
          const form=document.querySelector('#discover-search-form');
          const animation=media.getAnimations()[0],original=animation.currentTime;
          const duration=animation.effect.getComputedTiming().duration;
          const rect=el=>[el.offsetWidth,el.offsetHeight,el.offsetTop,el.offsetLeft];
          const before=[rect(avatar),rect(form)], samples=[];
          try {
            for(const phase of [0,.18,.23,.25,.35,.5,.65,.75,.76,.9]){
              animation.currentTime=Number(duration)*phase;
              const matrix=new DOMMatrixReadOnly(getComputedStyle(media).transform);
              samples.push({x:matrix.e,y:matrix.f,angle:Math.atan2(matrix.b,matrix.a)*180/Math.PI});
            }
          } finally { animation.currentTime=original; }
          return {name:getComputedStyle(media).animationName,samples,layout:JSON.stringify(before)===JSON.stringify([rect(avatar),rect(form)]),
            count:document.querySelectorAll('#discover-companion').length};
        }""")
        assert values["name"]==name and values["layout"] and values["count"]==1,values
        assert min(p["y"] for p in values["samples"])<=-minimum_lift,values
        assert min(p["angle"] for p in values["samples"])<=-4 and max(p["angle"] for p in values["samples"])>=4,values
    def assert_face(mode):
        face=page.locator(".discover-heart-face")
        expect(face).to_be_visible()
        expected={"idle":"idle","thinking":"think","answer":"answer","rest":"rest"}[mode]
        assert face.evaluate("(el,expected)=> [...el.querySelectorAll('.discover-heart-mouth>*')].filter(p=>getComputedStyle(p).visibility==='visible').map(p=>p.getAttribute('class')).join('') === 'discover-heart-mouth-'+expected",expected)
    assert_moving()
    assert_body_motion("discover-heart-float",9)
    assert_face("idle")
    before=page.evaluate("""() => {const face=document.querySelector('.discover-heart-face');return [...face.querySelectorAll('.discover-heart-eyes,.discover-heart-gaze')].map(el=>({time:el.getAnimations()[0]?.currentTime, name:getComputedStyle(el).animationName}));}""")
    assert [item["name"] for item in before]==["discover-heart-gaze","discover-heart-blink"] and all(item["time"] is not None for item in before),before
    page.evaluate("value=>{window.qaFaceBefore=value}",before)
    wait_for_page_condition(page,"""() => [...document.querySelectorAll('.discover-heart-face .discover-heart-gaze,.discover-heart-face .discover-heart-eyes')].every((el,i)=>el.getAnimations()[0]?.currentTime>window.qaFaceBefore[i].time+100 && getComputedStyle(el).animationPlayState==='running')""",3500)
    # Exercise visible CSS expression states in the real fixture DOM; the
    # conversation VM independently asserts actual pending/answer transitions.
    for mode in ("thinking","rest","idle"):
        page.locator("#discover-companion .discover-heart").evaluate("(el,mode)=>{el.className='discover-heart '+mode}",mode)
        assert_face(mode)
        if mode=="thinking":
            assert_body_motion("discover-heart-think",6)
    for _ in range(9):
        page.locator("#discover-query").fill("안녕")
        page.locator("#discover-search-form button[type=submit]").click()
    wait_for_page_condition(page,"() => document.querySelector('#discover-companion')?.dataset.visible==='true'",3500)
    assert_moving("discover-heart-answer")
    assert_body_motion("discover-heart-answer",6)
    assert_face("answer")
    page.locator(".discover-scroll").evaluate("el => {el.scrollTop=0;}")
    wait_for_page_condition(page,"() => document.querySelector('#discover-companion')?.dataset.visible==='false' && getComputedStyle(document.querySelector('.discover-heart-media')).animationPlayState==='paused' && [...document.querySelectorAll('.discover-heart-face .discover-heart-eyes,.discover-heart-face .discover-heart-gaze')].every(el=>getComputedStyle(el).animationPlayState==='paused')",3500)
    page.locator(".discover-scroll").evaluate("el => {el.scrollTop=el.scrollHeight;}")
    wait_for_page_condition(page,"() => document.querySelector('#discover-companion')?.dataset.visible==='true'",3500)
    assert_moving("discover-heart-answer")
    page.emulate_media(reduced_motion="reduce")
    wait_for_page_condition(page,"() => getComputedStyle(document.querySelector('.discover-heart-media')).animationName==='none' && [...document.querySelectorAll('.discover-heart-face .discover-heart-eyes,.discover-heart-face .discover-heart-gaze')].every(el=>getComputedStyle(el).animationName==='none')",3500)
    assert draft(page) is None and not server.saves
    ctx.close()
    print("PASS normal/reduced mascot motion",flush=True)


if __name__ == "__main__":
    Path(".handoff/ux").mkdir(parents=True,exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1",0),partial(AiTransportFixtures,directory=ROOT/"shared"))
    server.mode, server.invite, server.baseline, server.shell_phase = "paired","",{},"original"
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            for engine in [p.chromium,p.webkit]:
                browser = engine.launch()
                check_ai_transport_origin(browser,server)
                for size in [(390,844),(320,568)]:
                    check(browser,server,*size,preview=(engine.name == "chromium" and size[0] == 390 and os.environ.get("DANDURI_QA_PREVIEW") == "1"))
                check_normal_motion(browser,server)
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
