"""Mobile UI checks with local OSM records and isolated couple fixtures."""
import argparse
import json
import re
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
                self.server.course_options += 1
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


def home_states(page, server, shot):
    import time
    l = page.locator
    original = server.items[:]
    plan = original[1]
    now = int(time.time()*1000)
    def heart(index, age, seat=2, visited=False):
        return dict(kind="heart", id=f"shared-{index}-{seat}", revision=1, updated=now,
                    body=dict(place=cafes[index], seat=seat, savedAt=now-age*3600000, visited=visited, note="비공개 테스트 메모"))
    def check(label):
        page.reload()
        expect(l(".home-date")).to_contain_text(label)
        if label == "D-2":
            expect(l("button.home-date[data-act=viewPlan]")).to_have_count(1)
            expect(l(".home-date small")).to_have_text(re.compile(r"^\d+월 \d+일 · 오후 2시 · 장소 3곳$"))
            expect(l("#page .primary")).to_have_count(0)
        else:
            expect(l("#page .primary")).to_have_count(1)
        expect(l("#page .home-search, #page .j-memory, #page [data-act=import]")).to_have_count(0)
        expect(l("#page")).not_to_contain_text("비공개 테스트")
    server.personal=[dict(place={**cafes[7],"name":"비공개 테스트 장소"},note="비공개 테스트 메모")]
    server.items=original+[heart(0,1),heart(3,1,1),heart(5,1,visited=True),heart(6,750)]
    check("D-2")
    expect(l(".partner-news")).to_have_count(0)
    server.items.extend([heart(2,10),heart(3,9),heart(6,8),heart(1,2)])
    check("D-2")
    expect(l(".partner-news strong")).to_have_text(cafes[1]["name"])
    expect(l("#partner-more")).to_have_text("모두 보기")
    expect(l(".partner-news h2")).to_have_text("두리가 함께 가고 싶은 곳")
    l("#partner-more").click()
    expect(l("#sheet [data-act=couplePlace]")).to_have_count(4)
    l('#sheet [data-act="close"]').click()
    expect(l(".partner-news")).to_contain_text("2시간 전")
    shot("home-confirmed")
    l("[data-act=homeAddPlace]").click()
    l("[data-add-plan]").first.click()
    expect(l("#couple-stops li")).to_have_count(4)
    expect(l("#couple-form input[name=start]")).to_have_value("14:00")
    l('#sheet [data-act="close"]').click()
    expect(l(".home-date")).to_contain_text("이어서 계획하기")
    expect(l(".partner-news strong")).to_have_text(cafes[6]["name"])
    shot("home-draft")
    l(".home-date button").click()
    expect(l("#couple-stops")).to_contain_text(cafes[1]["name"])
    l('#sheet [data-act="close"]').click()
    l("#notification-toggle").click()
    l("#sheet").get_by_text("홈에서 보기",exact=False).click()
    expect(l(".partner-detail")).to_be_focused()
    expect(l(".partner-detail")).to_be_in_viewport()
    l("#partner-more").click()
    expect(l("#sheet [data-act=couplePlace]")).to_have_count(3)
    l('#sheet [data-act="close"]').click()
    l("#notification-toggle").click()
    l('#sheet [data-act="close"]').click()
    expect(l(".partner-news")).to_have_count(0)
    page.evaluate("[localStorage,sessionStorage].forEach(s=>s.removeItem('danduri:date-draft:test-space:1'))")
    server.items=original[:1]
    server.personal=[]
    check("데이트 계획하기")
    expect(l(".partner-news")).to_have_count(0)
    shot("home-empty")
    server.items=[original[0],dict(plan,body={**plan["body"],"date":str(today_seoul())})]
    check("오늘의 코스 보기")
    shot("home-today")
    l(".home-date button").click()
    l(".date-visit-list li .chip").nth(1).click()
    expect(l(".home-date")).to_contain_text(plan["body"]["stops"][1]["name"])
    expect(l(".home-date a")).to_have_attribute("href", re.compile("https://map.kakao.com/link/to/"))
    shot("home-progress")
    server.items[1]["body"]["completed"]=True
    check("오늘 하루는 어땠나요?")
    shot("home-complete")
    l(".home-date button").click()
    expect(l("#couple-form textarea")).to_be_editable()
    server.items=original
    page.reload()
    expect(l(".home-date")).to_contain_text("D-2")


def run(browser,server,width,height,output):
    today=today_seoul()
    start=str(today-timedelta(days=97))
    past=str(today-timedelta(days=5))
    server.allowed=True
    server.course_options=0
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
    home_states(page, server, shot)
    shot("04-home")
    tab("discover")
    expect(l("#discovery-week, #page .event-card")).to_have_count(0)
    expect(l("#page h1")).to_have_css("clip-path", "inset(50%)")
    expect(l(".discover-types button")).to_have_count(5)
    box=l(".discover-types").bounding_box()
    row_boxes=[row.bounding_box() for row in l(".discover-types button").all()]
    assert all(b["height"]>=72 and abs(b["width"]-box["width"])<=2 for b in row_boxes)
    assert all(row_boxes[i]["y"]+row_boxes[i]["height"]<=row_boxes[i+1]["y"]+1 for i in range(4))
    expect(l("#j-map")).to_have_count(0)
    shot("07-discover")
    for group in ("food", "cafe", "experience"):
        row=l("[data-find="+group+"]")
        size=row.bounding_box()
        row.click(position={"x":size["width"]-12,"y":size["height"]/2})
        expect(l("[data-group="+group+"]")).to_have_attribute("aria-pressed", "true")
        expect(l("#j-map")).to_be_visible()
        l("#j-reset").click()
        expect(l("[data-group="+group+"]")).to_have_attribute("aria-pressed", "false")
        page.go_back()
        expect(l("#j-map")).to_have_count(0)
    l("[data-find=movies]").click()
    expect(l("#j-map")).to_have_count(0)
    expect(l("#page")).to_contain_text("상영 정보를 불러올 수 없어요")
    expect(l("#event-list, #events-period, [data-feed]")).to_have_count(0)
    page.go_back()
    l("[data-find=events]").click()
    expect(l("#page [data-movie], [data-feed]")).to_have_count(0)
    expect(l("#event-list")).to_be_visible()
    shot("08-events")
    page.context.add_cookies([{"name":"test_movies","value":"1","url":origin}])
    tab("discover")
    page.reload()
    l("[data-find=movies]").click()
    expect(l("#page")).to_contain_text("일별 박스오피스")
    expect(l("#j-map")).to_have_count(0)
    expect(l("#event-list, #events-period, [data-feed]")).to_have_count(0)
    page.reload()
    expect(l("#page [data-movie]").first).to_be_visible()
    shot("09-movies")
    page.go_back()
    l("[data-find=events]").click()
    expect(l("#event-list .event-card").first).to_be_visible()
    expect(l("#page [data-movie], [data-feed]")).to_have_count(0)
    tab("home")
    l('[data-act=viewPlan]').click()
    l("#j-route .marker").first.wait_for()
    expect(l("#j-distance")).to_contain_text("직선 합계")
    shot("05-date")
    l(".j-grip").first.click()
    l(".j-move").first.get_by_text("아래로").click()
    expect(l(".j-timeline li").first).to_contain_text(stops[1]["name"])
    swap=not l("#j-distance button").count()
    if swap:
        l(".j-grip").nth(1).click()
        l(".j-move").nth(1).get_by_text("아래로").click()
    expect(l("#j-distance button")).to_be_visible()
    if l("#j-distance button").count():
        original_order=l(".j-timeline li strong").all_text_contents()
        l("#j-distance button").click()
        changed=l(".j-timeline li strong").all_text_contents()
        assert changed[0]==original_order[0] and changed!=original_order
        shot("13-shorter")
        l("#j-distance button").click()
        assert original_order==l(".j-timeline li strong").all_text_contents()
    if swap:
        l(".j-grip").nth(1).click()
        l(".j-move").nth(1).get_by_text("아래로").click()
    l("#j-plus").click()
    l("#j-query input").fill("연남동 카페")
    l('[data-group=cafe]').click()
    l(".j-result").first.wait_for()
    l("#j-map .marker.chosen").wait_for()
    for target in (l("[data-group=cafe]"),l("#j-here"),l(".j-handle"),l("#j-more")):
        target.scroll_into_view_if_needed()
        box=target.bounding_box()
        assert box and box["height"]>=44 and box["width"]>=44, box
    expect(l(".j-handle")).to_have_text("목록 크게 보기")
    l(".j-handle").click()
    expect(l(".j-handle")).to_have_attribute("aria-expanded","true")
    expect(l(".j-handle")).to_have_text("지도 크게 보기")
    l(".j-handle").click()
    expect(l(".j-handle")).to_have_attribute("aria-expanded","false")
    shot("01-map")
    pin=l("#j-map .marker.chosen")
    pin.click()
    l("#j-add").wait_for()
    expect(l(".j-near button")).to_have_count(3)
    expect(l(".j-handle")).to_have_text("검색 결과로")
    l(".j-near").scroll_into_view_if_needed()
    for button in l(".j-near button").all():
        box=button.bounding_box(); assert box and box["height"]>=44 and box["width"]>=44, box
    shot("02-place")
    assert l(".j-near").bounding_box()["y"]+l(".j-near").bounding_box()["height"]<=l("#tabs").bounding_box()["y"]+1
    l("#j-panel [data-private]").click()
    expect(l("#j-panel [data-private]")).to_have_attribute("aria-pressed","true")
    expect(l("#j-add")).to_have_text("담은 일정 보기")
    calls_before=server.course_options
    previous_save=server.saved
    l("#j-next").click()
    expect(l(".j-done")).to_contain_text("데이트에 담았어요")
    expect(l(".j-added-hint")).to_contain_text("아직 공유 전")
    expect(l("#j-edit")).to_have_text("일정 확인하기")
    expect(l("#j-ai[open]")).to_have_count(0)
    expect(l("#j-recommend")).to_have_count(0)
    assert server.course_options==calls_before and server.saved==previous_save
    for action in (l("#j-edit"),l("#j-direct"),l("#j-ai summary")):
        action.scroll_into_view_if_needed()
        box=action.bounding_box(); assert box and box["height"]>=44 and box["width"]>=44, box
    l("#j-ai summary").click()
    l("#j-recommend").wait_for()
    assert server.course_options==calls_before+1
    for chip in l(".j-chips label").all():
        box=chip.bounding_box(); assert box and box["height"]>=44, box
    shot("03-suggest")
    expect(l('#j-recommend [name=start]')).to_have_value("14:00")
    expect(l('#j-recommend [name=budget]:checked')).to_have_value("80000")
    l("#j-direct").scroll_into_view_if_needed()
    direct=l("#j-direct").bounding_box()
    assert direct["height"]>=48 and direct["y"]+direct["height"]<=l("#tabs").bounding_box()["y"]+1,direct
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
    expect(l(".j-badge").first).to_be_visible()
    server.allowed=False
    l(".j-pick").nth(2).click()
    l("#j-add").click()
    expect(l("#j-edit")).to_have_text("일정 확인하기")
    expect(l("#j-recommend")).to_have_count(0)
    l("#j-ai summary").click()
    expect(l("#j-ai")).to_contain_text("자동 추천을 사용할 수 없어요")
    l("#j-direct").click()
    l('#j-query [data-act=saved]').click()
    expect(l("#personal-place-list")).to_contain_text(cafes[0]["name"])
    shot("10-saved")
    tab("plans")
    expect(l(".j-timeline li")).to_have_count(4)
    previous_save = server.saved
    l("#j-plan-save").click()
    expect(l("#couple-form")).to_be_visible()
    expect(l(".plan-share-hint")).to_contain_text("두 사람의 캘린더")
    assert server.saved == previous_save
    expect(l('#couple-form [name=start]')).to_have_value("14:00")
    l('.plan-footer [name=savePlan]').click()
    l("#couple-form").wait_for(state="detached")
    page.wait_for_timeout(300)
    assert server.saved and server.saved["stops"][0]["id"]==stops[1]["id"] and server.saved["note"]=="창가 자리"
    page.evaluate("window.danduriBack()")
    tab("memories")
    l("[data-act=pastDateMemory]").wait_for()
    shot("06-memories")
    l("[data-act=pastDateMemory]").click()
    expect(l("#couple-form textarea")).to_be_editable()
    shot("11-write")
    assert not errors,errors
    page.evaluate("window.danduriBack()")
    tab("discover")
    expect(l("#j-map")).to_have_count(0)
    l(".discover-search [data-act=explore]").click()
    l(".j-pick").first.click()
    l("#j-add").click()
    expect(l("#j-edit")).to_be_visible()
    page.evaluate("window.danduriBack()")
    expect(l("#j-add")).to_have_text("담은 일정 보기")
    shot("12-already-added")
    previous_save=server.saved
    l("#j-add").click()
    expect(l("#couple-form")).to_be_visible()
    expect(l("#couple-stops li")).to_have_count(1)
    assert server.saved==previous_save
    expect(l("#tabs [data-act=plans]")).to_have_attribute("aria-current","page")
    page.evaluate("window.danduriBack()")
    expect(l(".j-timeline li")).to_have_count(1)
    expect(l("#tabs [data-act=plans]")).to_have_attribute("aria-current","page")
    l("#j-plus").click()
    expect(l("#j-draft-review")).to_be_visible()
    expect(l("#tabs [data-act=discover]")).to_have_attribute("aria-current","page")
    tab("plans")
    expect(l(".j-timeline li")).to_have_count(1)
    expect(l(".j-caption")).to_contain_text("저장하면 둘이 함께 봐요")
    tab("discover")
    l(".discover-search [data-act=explore]").click()
    l("#j-reset").click()
    l(".j-result .j-pick").first.click()
    def venue_request(request):
        return request.url.endswith("/v1/couple") and request.method == "POST" and request.post_data_json.get("action") == "venueSearch"
    with page.expect_request(venue_request) as initial:
        l(".j-near button").first.click()
    expect(l("[data-group=cafe]")).to_have_attribute("aria-pressed","true")
    expect(l("#j-panel h2")).to_contain_text("검색 결과")
    expect(l("#j-panel .j-scope")).to_contain_text("5km")
    first_scope = initial.value.post_data_json
    shot("14-nearby")
    with page.expect_request(venue_request) as filtered:
        l("[data-group=food]").click()
    scope = filtered.value.post_data_json
    assert scope["group"] == "food" and scope["sort"] == "distance"
    assert (scope["lat"], scope["lng"]) == (first_scope["lat"], first_scope["lng"])
    expect(l("#j-panel .j-scope")).to_contain_text("5km")
    with page.expect_request(venue_request) as advanced:
        l("#j-more").click()
    assert advanced.value.post_data_json["group"] == "food"
    assert advanced.value.post_data_json["sort"] == "distance"
    expect(l("#search-category")).to_have_value("food")
    expect(l("#search-sort")).to_have_value("distance")
    expect(l("#venue-scope-clear")).to_be_visible()
    with page.expect_request(venue_request) as released:
        l("#venue-scope-clear").click()
    assert released.value.post_data_json["group"] == "food"
    assert released.value.post_data_json["sort"] == "relevance"
    assert "lat" not in released.value.post_data_json
    expect(l("#venue-scope-clear")).to_be_hidden()
    page.evaluate("window.danduriBack()")
    expect(l("#j-panel .j-scope")).to_contain_text("5km")
    with page.expect_request(venue_request) as all_seoul:
        l("#j-all").click()
    assert "lat" not in all_seoul.value.post_data_json
    expect(l("[data-group=food]")).to_have_attribute("aria-pressed","true")
    expect(l("#j-panel .j-scope")).to_have_count(0)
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
