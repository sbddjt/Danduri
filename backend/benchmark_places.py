"""Compare fixed, map-backed place search fixtures without making API requests."""

import json
import subprocess
from time import perf_counter

from .analysis import Catalog, PlaceEvidence
from .main import ROOT


FIXTURES = [
    ("북촌 카페", [PlaceEvidence("Blue Bottle Coffee")], {"osm-w313919899"}),
    ("칼국수", [PlaceEvidence("황생가칼국수")], {"osm-w313919898"}),
    ("전시1", [PlaceEvidence("학고재")], {"osm-w313919889"}),
    ("전시2", [PlaceEvidence("국제갤러리")], {"osm-w313913038"}),
    ("라면", [PlaceEvidence("라면땡기는날")], {"osm-w426709735"}),
    ("찻집", [PlaceEvidence("차마시는뜰")], {"osm-n5018732924"}),
    ("박물관", [PlaceEvidence("서울공예박물관")], {"osm-w237615585"}),
    ("음식점 지점", [PlaceEvidence("북촌손만두 청담점")], {"osm-n13946798477"}),
    ("영문 지점", [PlaceEvidence("Pinpoint Art Centre", alternative_name="핀포인트아트센터",
                              address="광평로46길 22")], {"osm-n13969894330"}),
    ("미술관", [PlaceEvidence("국립현대미술관 서울관")], {"osm-w421742876"}),
    ("성수 카페", [PlaceEvidence("카페 어니언", locality="성수동2가")], {"osm-n5941351285"}),
    ("신길 음식점", [PlaceEvidence("인사동칼국수 신길점")], {"osm-n12082256844"}),
    ("홍대 찻집", [PlaceEvidence("오설록티하우스", branch="홍대점")], {"osm-n4175454690"}),
    ("베이커리", [PlaceEvidence("대치동제빵소 베이커리카페")], {"osm-n12074754102"}),
    ("강남 음식점", [PlaceEvidence("도화77")], {"osm-n13946796846"}),
    ("팝업 장소", [PlaceEvidence("카누 팝업스토어")], {"osm-n11402779937"}),
    ("영문 체인과 도로명", [PlaceEvidence("Starbucks", address="도산대로 458")], {"osm-n7808592485"}),
    ("띄어쓰기·오타", [PlaceEvidence("황생가 칼국쑤", locality="소격동")], {"osm-w313919898"}),
    ("복수 장소", [PlaceEvidence("Blue Bottle Coffee"), PlaceEvidence("국제갤러리")],
     {"osm-w313919899", "osm-w313913038"}),
    ("서울 외 동일 상호", [PlaceEvidence("스타벅스", locality="부산")], set()),
    ("사진에 장소 없음", [], set()),
    ("지도 미등재 이름", [PlaceEvidence("단둘이 테스트용 미등록 점포")], set()),
    ("사용자 캡처 상호·어순", [PlaceEvidence("육미안 연남", locality="연남동")], {"osm-n12074618582"}),
    ("공백과 영문 대소문자", [PlaceEvidence("BLUEBOTTLE coffee")], {"osm-w313919899"}),
    ("동일 상호 도로명으로 연남점", [PlaceEvidence("육미안", address="서울 마포구 동교로38길 5")], {"osm-n12074618582"}),
    ("도로명 숫자가 다른 주소", [PlaceEvidence("육미안", address="동교로38길 50")], set()),
    ("등록되지 않은 체인 지점", [PlaceEvidence("육미안", branch="신규상암점")], set()),
    ("연남 식당과 북촌 카페", [PlaceEvidence("육미안 연남점"), PlaceEvidence("Blue Bottle Coffee")],
     {"osm-n12074618582", "osm-w313919899"}),
    ("한글 음식점과 영문 체인", [PlaceEvidence("황생가 칼국수"), PlaceEvidence("Starbucks", address="도산대로 458")],
     {"osm-w313919898", "osm-n7808592485"}),
]


def run(catalog, structured):
    started = perf_counter()
    rows = []
    for label, hints, expected in FIXTURES:
        found = catalog.match("", hints if structured else [hint.name for hint in hints])
        ids = [item["id"] for item in found]
        rows.append({"case": label, "expected": bool(expected), "candidate_found": bool(ids),
                     "correct_first": set(ids[:len(expected)]) == expected,
                     "correct_shortlist": expected.issubset(ids) if expected else not ids})
    return {"total_ms": round((perf_counter()-started)*1000, 2), "rows": rows}


if __name__ == "__main__":
    namespace = {}
    exec(subprocess.check_output(["git", "show", "b5f8314:backend/analysis.py"]).decode("utf-8"), namespace)
    index = ROOT / "shared/together/search/index.json"
    before = run(namespace["Catalog"](index), False)
    after = run(Catalog(index), True)
    print(json.dumps({"before": before, "after": after}, ensure_ascii=False, indent=2))
