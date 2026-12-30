"""Synthetic mobile calendar-day and private/shared saved navigation regression."""
import argparse
from datetime import timedelta
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from check_mobile import Fixtures, ROOT, PLACE, PRIVATE, today_seoul


def run(browser, server, origin, width, height, output):
    today = today_seoul()
    first = today.replace(day=1)
    days = [str(first + timedelta(days=i)) for i in range(4)]
    def plan(id, name, day, start):
        return {"kind":"plan", "id":id, "revision":1,
                "body":{"title":name,"date":day,"start":start,"stops":[PLACE],"note":""}}
    server.mode="paired"
    server.personal=[{"id":PRIVATE["id"],"place":PRIVATE}]
    server.items=[plan("a","오전 약속",days[0],"09:00"),plan("b","저녁 약속",days[0],"18:00"),
                  plan("c","두 번째 날 약속",days[1],"13:00"),plan("d","세 번째 날 약속",days[2],"15:00"),
                  {"kind":"heart","id":"partner-only","revision":1,"body":{"place":PLACE,"seat":2}}]
    context=browser.new_context(viewport={"width":width,"height":height},is_mobile=True,has_touch=True,
                                reduced_motion="reduce",service_workers="block",timezone_id="Asia/Seoul")
    context.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    page=context.new_page(); errors=[]; posts=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda r:posts.append(r.post_data_json.get("action"))
            if r.url==origin+"/v1/couple" and r.method=="POST" else None)
    page.clock.install()
    page.goto(origin+"/together/")
    expect(page.get_by_text("하나 · 두리",exact=True)).to_be_visible(timeout=10000)
    l=page.locator
    l("#tabs [data-act=plans]").click()
    l("#page [data-act=sharedPlans]").click()
    calendar=page.get_by_role("dialog",name="우리 캘린더")
    agenda=l("#calendar-day-agenda")
    day_view=l("#calendar-view-day")
    month_view=l("#calendar-view-month")
    def select(day):
        button=l(f'[data-act=calendarDay][data-id="{day}"]')
        box=button.bounding_box();assert box["width"]>=44 and box["height"]>=44,box
        button.click();expect(button).to_have_attribute("aria-pressed","true")
    select(days[0])
    expect(agenda.locator("[data-act=coupleEditPlan]")).to_have_count(2)
    expect(agenda.locator(".personal-row-copy strong")).to_have_text(["오전 약속","저녁 약속"])
    expect(calendar.get_by_text("두 번째 날 약속",exact=True)).to_have_count(0)
    expect(calendar.get_by_text("세 번째 날 약속",exact=True)).to_have_count(0)
    expect(l(".calendar-selection")).to_contain_text("일정 2개")
    agenda.locator("[data-id=b]").click()
    editor=page.get_by_role("dialog",name="데이트 일정 수정")
    expect(editor.get_by_label("일정 이름")).to_have_value("저녁 약속")
    editor.get_by_role("button",name="우리 캘린더로").click()
    expect(agenda.locator("[data-act=coupleEditPlan]")).to_have_count(2)
    select(days[1]);expect(agenda.locator(".personal-row-copy strong")).to_have_text("두 번째 날 약속")
    select(days[3]);expect(agenda).to_contain_text("이날은 아직 일정이 없어요")
    assert not posts,posts
    for button in (day_view,month_view):
        box=button.bounding_box();assert box["width"]>=44 and box["height"]>=48,box
    month_view.click()
    expect(month_view).to_have_attribute("aria-pressed","true")
    expect(agenda.locator("[data-act=coupleEditPlan]")).to_have_count(4)
    expect(agenda.locator(".personal-row-copy strong")).to_have_text(
        ["오전 약속","저녁 약속","두 번째 날 약속","세 번째 날 약속"])
    agenda.locator("[data-id=c]").click()
    expect(editor.get_by_label("일정 이름")).to_have_value("두 번째 날 약속")
    editor.get_by_role("button",name="우리 캘린더로").click()
    expect(month_view).to_have_attribute("aria-pressed","true")
    expect(agenda.locator("[data-act=coupleEditPlan]")).to_have_count(4)
    expect(l(f'[data-act=calendarDay][data-id="{days[3]}"]')).to_have_attribute("aria-pressed","true")
    calendar.get_by_role("button",name="다음 달").click()
    expect(month_view).to_have_attribute("aria-pressed","true")
    expect(agenda).to_contain_text("이달에는 아직 일정이 없어요")
    calendar.get_by_role("button",name="이전 달").click()
    expect(agenda.locator("[data-act=coupleEditPlan]")).to_have_count(4)
    day_view.click()
    expect(day_view).to_have_attribute("aria-pressed","true")
    select(days[3]);expect(agenda).to_contain_text("이날은 아직 일정이 없어요")
    month_view.click()
    select(days[2]);expect(agenda).to_contain_text("세 번째 날 약속")
    expect(day_view).to_have_attribute("aria-pressed","true")
    expect(agenda.locator("[data-act=coupleEditPlan]")).to_have_count(1)
    page.clock.run_for(3000)
    server.items[3]["revision"]+=1;server.items[3]["body"]["title"]="상대방이 수정한 약속"
    with page.expect_response(lambda r:r.url==origin+"/v1/couple" and r.request.method=="GET"):
        page.evaluate("window.danduriResume()")
    expect(agenda).to_contain_text("상대방이 수정한 약속")
    expect(l(f'[data-act=calendarDay][data-id="{days[2]}"]')).to_have_attribute("aria-pressed","true")
    server.mode="error";page.clock.run_for(3000)
    with page.expect_response(lambda r:r.url==origin+"/v1/couple" and r.request.method=="GET"):
        page.evaluate("window.danduriResume()")
    expect(calendar.get_by_text("마지막으로 불러온 정보예요.",exact=True)).to_be_visible()
    expect(agenda).to_contain_text("상대방이 수정한 약속")
    server.mode="paired"
    calendar.get_by_role("button",name="새로고침").click()
    expect(calendar.get_by_text("마지막으로 불러온 정보예요.",exact=True)).to_have_count(0)
    calendar.get_by_role("button",name="다음 달").click()
    expect(agenda).to_contain_text("날짜를 선택하면")
    add=calendar.get_by_role("button",name="데이트 일정 만들기")
    expect(add).to_be_disabled()
    select(l('[data-act=calendarDay]').first.get_attribute("data-id"))
    expect(add).to_be_enabled();add.click()
    new=page.get_by_role("dialog",name="데이트 일정 만들기")
    expect(new.get_by_label("일정 이름")).to_have_value("")
    new.get_by_role("button",name="우리 캘린더로").click()
    expect(add).to_be_enabled()
    calendar.get_by_role("button",name="이전 달").click()
    select(days[3]);add.click()
    new.get_by_label("일정 이름").fill("새 약속")
    new.locator("#couple-stop-select").select_option(PRIVATE["id"])
    new.get_by_role("button",name="저장하고 함께 보기").click()
    expect(agenda).to_contain_text("새 약속")
    assert posts==["plan"],posts
    assert len([row for row in server.items if row["kind"]=="plan"])==5
    page.screenshot(path=output/f"calendar-day-{width}.png")
    calendar.get_by_role("button",name="닫기").click()
    l("#tabs [data-act=discover]").click()
    l(".discover-search [data-act=saved]").click()
    expect(l("#page").get_by_role("heading",name="내 장소 · 나만 보기")).to_be_visible()
    private_list=l("#personal-place-list")
    expect(private_list).to_contain_text(PRIVATE["name"])
    expect(private_list).not_to_contain_text(PLACE["name"])
    l("#personal-search").fill("내가 찾은")
    l("#personal-category").select_option("food")
    shortcut=l(".saved-shared-shortcut [data-act=sharedShelf]")
    assert shortcut.bounding_box()["height"]>=56
    page.screenshot(path=output/f"saved-shortcut-{width}.png")
    before=len(posts)
    shortcut.click()
    shelf=page.get_by_role("dialog",name="함께 갈 곳")
    expect(shelf.locator("#shared-place-list")).to_contain_text(PLACE["name"])
    expect(shelf.locator("#shared-place-list")).not_to_contain_text(PRIVATE["name"])
    shelf.get_by_role("button",name="내 장소로").click()
    expect(l("#personal-search")).to_have_value("내가 찾은")
    expect(l("#personal-category")).to_have_value("food")
    expect(private_list).to_contain_text(PRIVATE["name"])
    assert set(posts[before:]) <= {"listInstagramPosts"},posts
    assert not errors,errors
    context.close()
    server.mode="solo"
    solo=browser.new_context(viewport={"width":width,"height":height},is_mobile=True,
                             has_touch=True,service_workers="block")
    solo.route("**/*",lambda route:route.continue_() if route.request.url.startswith(origin+"/") else route.abort())
    p=solo.new_page();p.goto(origin+"/together/");expect(p.locator(".phone")).not_to_have_attribute("inert","")
    p.locator("#tabs [data-act=discover]").click();p.locator(".discover-search [data-act=saved]").click()
    expect(p.locator(".saved-shared-shortcut")).to_have_count(0)
    solo.close()
    print(f"PASS {width}×{height}: selected date, explicit day/month switch, refresh/error, Back/save, private/shared and solo",flush=True)


def main():
    parser=argparse.ArgumentParser();parser.add_argument("--browser-executable");parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Fixtures,directory=ROOT/"shared"))
    server.baseline,server.shell_phase,server.invite={},"original",""
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=args.browser_executable)
            origin=f"http://127.0.0.1:{server.server_port}"
            for width,height in ((320,568),(360,800),(390,844)):
                run(browser,server,origin,width,height,args.output)
            browser.close()
    finally:
        server.shutdown();server.server_close()

if __name__=="__main__": main()
