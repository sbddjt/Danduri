import asyncio
import csv
import io
import sqlite3
import tempfile
import unittest
from pathlib import Path
from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import AsyncMock, patch
from zipfile import ZipFile

import httpx
from fastapi.testclient import TestClient

from .build_public_places import REQUIRED, SEOUL, compile_index
from .main import APP, ROOT
from .public_places import PlaceCatalog
from .venue_search import DISTRICTS, KakaoSearch, local_search, search, validate


class CatalogMetadataTests(unittest.TestCase):
    def test_area_phrases_are_local_only(self):
        catalog = PlaceCatalog(ROOT / "shared/together/search/index.json")
        self.assertEqual(len(catalog.records), 26973)
        for query, area, group, count in (
            ("역촌동 근처 카페", "eunpyeong", "cafe", 6),
            ("진관동 주변 카페", "eunpyeong", "cafe", 15),
            ("역삼동 인근 카페", "gangnam", "cafe", 20),
            ("여의도동 근처 카페", "yeongdeungpo", "cafe", 19),
            ("홍대 근처 카페", "mapo", "cafe", 10),
            ("연남동 주변 맛집", "mapo", "food", 45),
            ("성수동2가 인근 카페", "seongdong", "cafe", 13),
            ("망원동 근처 식당", "mapo", "food", 45),
            ("서교동 주변 맛집", "mapo", "food", 45),
        ):
            with self.subTest(query=query):
                rows = local_search(catalog, query)
                self.assertEqual(len(rows), count)
                self.assertTrue(all((r["area"], r["group"]) == (area, group) and "distance_m" not in r for r in rows))
        for district, count in (("", 37), ("gangnam", 21), ("eunpyeong", 16)):
            rows = local_search(catalog, "신사동 주변 카페", district)
            self.assertEqual(len(rows), count)
            self.assertTrue(all(catalog.context[r["id"]][1] == "신사동"
                                and (not district or district == r["area"]) for r in rows))
        self.assertEqual(len(local_search(catalog, "은평구 근처 카페", limit=500)), 52)
        self.assertFalse(local_search(catalog, "은평구 근처 카페", "gangnam"))
        self.assertFalse(local_search(catalog, "성수동2가 근처 카페", "eunpyeong"))
        for query in ("가상동 주변 카페", "서울 근처 카페", "서울 근처", "카페 어니언 근처", "가짜없는동 근처 카페", "가짜상호 주변 맛집",
                      "홍대 근처 가짜상호", "연남동 주변 맛집 가짜상호", "강남구 연남동 근처 맛집"):
            self.assertEqual(local_search(catalog, query), [], query)
        self.assertFalse(local_search(catalog, "홍대 근처 카페", district="gangnam"))
        self.assertFalse(local_search(catalog, "홍대 근처 카페", group="food"))
        self.assertEqual(local_search(catalog, "근처식당")[0]["name"], "근처식당")
        remote = AsyncMock()
        remote.search.return_value = ([], "ok", False)
        result = asyncio.run(search(catalog, remote, {"query": "홍대 근처 카페"}))
        remote.search.assert_awaited_once_with("홍대 근처 카페", "", "", "relevance", 1, None)
        self.assertIsNone(result["radius_m"])
        self.assertEqual(len(result["candidates"]), 10)

    def test_osm_search_only_metadata(self):
        catalog = PlaceCatalog(ROOT / "shared/together/search/index.json")
        for query, pid in (
            ("오설록티하우스 홍대점", "osm-n4175454690"),
            ("Starbucks 도산대로 458", "osm-n7808592485"),
            ("연남동 육미안", "osm-n12074618582"),
            ("성수동2가 카페 어니언", "osm-n5941351285"),
            ("깐부치킨 숙대입구역점", "osm-n11941034616"),
            ("M2U Records", "osm-n13206248877"),
            ("GoobDang", "osm-n11288920879"),
        ):
            with self.subTest(query=query):
                row = local_search(catalog, query)[0]
                self.assertEqual(row["id"], pid)
                self.assertFalse({"branch", "neighborhood", "aliases"} & row.keys())
        self.assertFalse(local_search(catalog, "깐부치킨 가상없는지점"))
        self.assertGreater(len({r["id"] for r in local_search(catalog, "Ediya Coffee")}), 1)


class VenueSearchTests(unittest.TestCase):
    def test_area_phrase_semas_literal_and_distance(self):
        path = Path(self.temp.name) / "phrase.sqlite3"
        path.write_bytes(self.index.read_bytes())
        query = "연남동 근처 카페"
        with closing(sqlite3.connect(path)) as db:
            db.execute("DELETE FROM place")
            def row(name, locality, north):
                return (name, name, "mapo", "cafe", 37.5+north/111200, 127, "서울 마포구", "",
                        locality, "마포구", "서울특별시", "카페", name, "", (name+locality).replace(" ", ""))
            db.executemany("INSERT INTO place VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", [
                row("가게", "연남동", 100), row(query, "", 200), row("연남동풍", "합성동", 50),
                row("신사동정상", "신사동", 110), row("신사동오인", "합성동", 90),
                row("경계밖", "연남동", 5001), row("가짜동", "가짜동", 20)])
            db.execute("UPDATE place SET area='eunpyeong', district='은평구', address='서울 은평구' WHERE name LIKE '신사동%'")
            db.execute("INSERT INTO search_fts(search_fts) VALUES ('rebuild')")
            db.commit()
        catalog = PlaceCatalog(ROOT / "shared/together/search/index.json", path)
        rows = local_search(catalog, "신사동 근처 카페", "eunpyeong")
        self.assertEqual([r["name"] for r in rows if r.get("source") == "SEMAS"], ["신사동정상"])
        catalog = PlaceCatalog(ROOT / "shared/together/search/index.json", path)
        catalog.records = {}
        center = {"lat": 37.5, "lng": 127.0}
        self.assertEqual([r["name"] for r in local_search(catalog, query, group="cafe", center=center)],
                         [query, "가게"])
        rows = local_search(catalog, query, district="mapo", sort="distance", center=center)
        self.assertEqual([(r["name"], r["distance_m"]) for r in rows], [("가게", 100), (query, 200)])
        self.assertFalse(local_search(catalog, "가짜동 근처 카페"))

    def test_radius_before_limit_and_inclusive_boundary(self):
        path = Path(self.temp.name) / "dense.sqlite3"
        path.write_bytes(self.index.read_bytes())
        center = {"lat": 37.5, "lng": 127.0}
        with closing(sqlite3.connect(path)) as db:
            db.execute("DELETE FROM place")
            def row(name, north, east=0):
                return (name, name, "mapo", "cafe", 37.5+north/111200, 127+east/88500,
                        "서울 마포구", "", "", "마포구", "서울특별시", "카페", name, "", name)
            data = [row(f"가{i}", 4400, 4400) for i in range(301)]
            data += [row("나", 11), row("다", 5000), row("라", 5000.1)]
            db.executemany("INSERT INTO place VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", data)
            db.commit()
        catalog = PlaceCatalog(ROOT / "shared/together/search/index.json", path)
        catalog.records = {}
        for order in ("relevance", "distance"):
            with self.subTest(order=order):
                found = local_search(catalog, "", group="cafe", sort=order, center=center)
                self.assertEqual([(p["name"], p["distance_m"]) for p in found], [("나", 11), ("다", 5000)])

    def test_provider_groups_require_evidence(self):
        remote = KakaoSearch(Path(self.temp.name) / "groups.sqlite3")
        cases = [("HP8", "의료 > 병원"), ("", "기타"), ("CT1", "문화 > 갤러리"),
                 ("CT1", "문화 > 박물관"), ("", "생활 > 공방"), ("", "쇼핑 > 팝업스토어"),
                 ("CE7", "음식점 > 카페"), ("", "문화시설 > 미술관"), ("CT1", "영화관"),
                 ("", "쇼핑 > 소품샵"), ("", "병원 > 전시관")]
        calls = []
        def handler(request):
            calls.append(request.url.path)
            return httpx.Response(200, json={"documents": [
                dict(id=str(i), place_name="합성 전시", address_name="서울 마포구 합성동",
                     x="126.92", y="37.55", category_group_code=code, category_name=label)
                for i, (code, label) in enumerate(cases)]})
        original = httpx.AsyncClient
        with (patch.dict("os.environ", {"KAKAO_REST_API_KEY":"synthetic-key", "DANDURI_KAKAO_DAILY_LIMIT":"20"}),
              patch("backend.venue_search.httpx.AsyncClient",
                    side_effect=lambda **kw: original(transport=httpx.MockTransport(handler), **kw))):
            for group, ids in [("exhibition", [2,3,7]), ("experience", [4]), ("popup", [5]),
                               ("shop", [9]), ("cafe", [6]), ("culture", [2,3,7,8])]:
                with self.subTest(group=group):
                    rows, status, _ = asyncio.run(remote.search("합성", "", group, "relevance", 1, None))
                    self.assertEqual(status, "ok")
                    self.assertEqual([p["id"] for p in rows], [f"kakao-{i}" for i in ids])
                    self.assertTrue(all(p["transient"] and p["group"] == group for p in rows))
        self.assertEqual(len(calls), 6)

    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        root = Path(cls.temp.name)
        data = io.StringIO()
        writer = csv.DictWriter(data, sorted(REQUIRED))
        writer.writeheader()
        for i, (name, area) in enumerate(SEOUL.items()):
            for n, (code, category, shop) in enumerate(
                [
                    ("I2", "카페", "합성카페"),
                    ("G2", "기념품 소매업", "합성소품"),
                    ("R1", "볼링장", "합성볼링"),
                ]
            ):
                row = {
                    "상가업소번호": f"T{i}N{n}",
                    "상호명": shop,
                    "지점명": "본점",
                    "상권업종대분류코드": code,
                    "상권업종소분류명": category,
                    "시도명": "서울특별시",
                    "시군구명": name + "구",
                    "법정동명": "합성동",
                    "행정동명": "합성동",
                    "도로명주소": f"서울특별시 {name}구 합성로 {10 + n}",
                    "층정보": "1",
                    "위도": str(37.5 + i * 0.001),
                    "경도": "127.0",
                }
                writer.writerow(row)
                if n == 0:
                    writer.writerow(
                        {**row, "상가업소번호": f"Duplicate{i}", "위도": str(37.5 + i * 0.001 + 0.00001)}
                    )
        archive = root / "source.zip"
        with ZipFile(archive, "w") as z:
            z.writestr("상가정보_서울_202609.csv", data.getvalue())
        cls.index = root / "semas.sqlite3"
        count, _ = compile_index(archive, cls.index, "2026-09-30", ["서울특별시"])
        assert count == 75, count
        cls.catalog = PlaceCatalog(ROOT / "shared/together/search/index.json", cls.index)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_saved_duplicate_still_resolves_to_one_canonical_place(self):
        canonical = self.catalog.get("semas-T0N0")
        self.assertEqual(canonical["id"], "semas-T0N0")
        # Keep the caller's ID so that existing saved entries can still be removed.
        self.assertEqual(self.catalog.get("semas-Duplicate0"), {**canonical, "id": "semas-Duplicate0"})
        self.assertIsNone(self.catalog.get("semas-Unknown"))

    def test_all_districts_and_all_business_groups(self):
        for district, name in DISTRICTS.items():
            for query, group in [("합성카페", "cafe"), ("합성소품", "shop"), ("합성볼링", "experience")]:
                with self.subTest(district=district, query=query):
                    rows = local_search(self.catalog, query, district)
                    self.assertEqual(len(rows), 1)
                    self.assertEqual((rows[0]["district"], rows[0]["group"]), (name, group))
            cafes = local_search(self.catalog, "카페", district)
            self.assertTrue(cafes)
            self.assertTrue(all(p["area"] == district and p["group"] == "cafe" for p in cafes))

    def test_cache_is_bounded_and_results_are_isolated(self):
        import concurrent.futures

        copied = local_search(self.catalog, "합성카페", "mapo")
        copied[0]["name"] = "수정한 이름"
        self.assertEqual(local_search(self.catalog, "합성카페", "mapo")[0]["name"], "합성카페")
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            results = list(
                pool.map(lambda n: local_search(self.catalog, f"합성미등록{n}", "mapo"), range(70))
            )
        self.assertTrue(all(not rows for rows in results))
        self.assertLessEqual(len(self.catalog._venue_cache), 64)

    def test_spacing_name_and_locality_order_and_distance(self):
        for query in ["합성 카페", "합성동 합성카페", "합성카페 합성동", "합성카페 본점"]:
            self.assertTrue(local_search(self.catalog, query, "mapo"))
        result = local_search(self.catalog, "합성카페", sort="distance", center={"lat": 37.51, "lng": 127.0})
        self.assertEqual([p["distance_m"] for p in result], sorted(p["distance_m"] for p in result))
        self.assertFalse(local_search(self.catalog, "합성카페' OR 1=1 --"))

    def test_invalid_inputs_and_transient_saves_rejected(self):
        for payload in [
            {"query": "a" * 101},
            {"query": "x", "district": "부산"},
            {"query": "x", "sort": "distance"},
            {"query": "x", "lat": float("nan"), "lng": 127},
            {"query": "x", "page": True},
            {"district": []},
            {"sort": {}},
            {"group": []},
            {"query": None},
        ]:
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                validate(payload)
        with TestClient(APP, base_url="https://testserver") as client:
            headers = {"Origin": "https://testserver"}
            for action in ["personal", "heart", "plan"]:
                payload = {"action": action, "place": {"id": "kakao-123"}, "stops": [{"id": "kakao-123"}]}
                self.assertEqual(client.post("/v1/couple", json=payload, headers=headers).status_code, 422)
            self.assertEqual(
                client.post(
                    "/v1/couple",
                    json={"action": "venueSearch", "query": "카페"},
                    headers={"Origin": "https://evil.test"},
                ).status_code,
                403,
            )

    def test_no_key_offline_catalog_and_pagination(self):
        kakao = KakaoSearch(Path(self.temp.name) / "quota.sqlite3")
        with patch.dict("os.environ", {"KAKAO_REST_API_KEY": ""}):
            result = asyncio.run(search(self.catalog, kakao, {"query": "합성카페"}))
        self.assertEqual(result["kakao_status"], "not_configured")
        self.assertEqual(len(result["candidates"]), 15)
        self.assertEqual(result["nextPage"], 2)
        self.assertIsNone(result["kakaoNextPage"])

    def test_remote_parameters_filtering_quota_and_no_response_persistence(self):
        target = Path(self.temp.name) / "remote-quota.sqlite3"
        remote = KakaoSearch(target)
        calls = []
        doc = {
            "id": "123",
            "place_name": "실시간 합성카페",
            "road_address_name": "서울특별시 마포구 합성로 10",
            "address_name": "서울 마포구 합성동",
            "x": "126.92",
            "y": "37.55",
            "category_name": "카페",
            "category_group_code": "CE7",
            "phone": "02-000-0000",
        }

        def handler(request):
            calls.append(request)
            self.assertEqual(request.headers["Authorization"], "KakaoAK synthetic-key")
            return httpx.Response(
                200,
                json={
                    "documents": [
                        doc,
                        {
                            **doc,
                            "id": "124",
                            "address_name": "부산 해운대구",
                            "road_address_name": "부산 해운대로",
                        },
                    ],
                    "meta": {"is_end": False},
                },
            )

        original = httpx.AsyncClient

        def client(**kwargs):
            return original(transport=httpx.MockTransport(handler), **kwargs)

        with (
            patch.dict(
                "os.environ", {"KAKAO_REST_API_KEY": "synthetic-key", "DANDURI_KAKAO_DAILY_LIMIT": "2"}
            ),
            patch("backend.venue_search.httpx.AsyncClient", side_effect=client),
        ):
            rows, status, more = asyncio.run(remote.search("카페", "mapo", "cafe", "relevance", 1, None))
            self.assertEqual(status, "ok")
            self.assertTrue(more)
            self.assertEqual([p["id"] for p in rows], ["kakao-123"])
            self.assertTrue(rows[0]["transient"])
            asyncio.run(remote.search("", "mapo", "cafe", "relevance", 1, None))
            self.assertIn("/category.json", str(calls[1].url))
            self.assertEqual(
                asyncio.run(remote.search("카페", "mapo", "", "relevance", 1, None))[1], "quota_reached"
            )
        self.assertEqual(len(calls), 2)
        self.assertNotIn("실시간 합성카페".encode(), target.read_bytes())
        self.assertNotIn(b"synthetic-key", target.read_bytes())
        with closing(sqlite3.connect(target)) as db:
            self.assertEqual(
                db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table'").fetchone()[0], 1
            )

    def test_quota_denial_never_spends_other_buckets(self):
        # Fixed minute means the counters cannot cross a minute boundary while testing.
        for index, (day, month, attempts, allowed) in enumerate([
            (1000, 20000, 35, 30), (2, 20000, 5, 2), (1000, 1, 5, 1),
            (0, 20000, 3, 0), (1000, 0, 3, 0),
        ]):
            with self.subTest(day=day, month=month):
                target = Path(self.temp.name) / f"atomic-quota-{index}.sqlite3"
                remote = KakaoSearch(target)
                with (patch.dict("os.environ", {
                    "DANDURI_KAKAO_DAILY_LIMIT": str(day),
                    "DANDURI_KAKAO_MONTHLY_LIMIT": str(month),
                }), patch("backend.venue_search.time.time", return_value=1700000000)):
                    accepted = sum(remote.reserve("keyword") for _ in range(attempts))
                self.assertEqual(accepted, allowed)
                with closing(sqlite3.connect(target)) as db:
                    counters = {key.split(":")[0]: count for key, count in
                                db.execute("SELECT bucket, used FROM local_search_quota")}
                self.assertEqual(counters, {"day": allowed, "month": allowed, "minute": allowed})

    def test_quota_parallel_reservations_are_atomic(self):
        target = Path(self.temp.name) / "parallel-quota.sqlite3"
        with (patch.dict("os.environ", {
            "DANDURI_KAKAO_DAILY_LIMIT": "1000", "DANDURI_KAKAO_MONTHLY_LIMIT": "20000",
        }), patch("backend.venue_search.time.time", return_value=1700000000),
              ThreadPoolExecutor(max_workers=8) as pool):
            # Independent instances exercise the shared database transaction, not
            # the per-instance async lock used around outbound calls.
            accepted = sum(pool.map(lambda _: KakaoSearch(target).reserve("keyword"), range(50)))
        self.assertEqual(accepted, 30)
        with closing(sqlite3.connect(target)) as db:
            counters = {key.split(":")[0]: count for key, count in
                        db.execute("SELECT bucket, used FROM local_search_quota")}
        self.assertEqual(counters, {"day": 30, "month": 30, "minute": 30})

    def test_rate_limit_and_network_error_are_fallbacks(self):
        original = httpx.AsyncClient
        for status in (429, 500):
            remote = KakaoSearch(Path(self.temp.name) / f"error-{status}.sqlite3")

            def client(**kwargs):
                return original(
                    transport=httpx.MockTransport(lambda request: httpx.Response(status)), **kwargs
                )

            with (
                patch.dict("os.environ", {"KAKAO_REST_API_KEY": "synthetic-key"}),
                patch("backend.venue_search.httpx.AsyncClient", side_effect=client),
            ):
                rows, reason, more = asyncio.run(remote.search("카페", "", "", "relevance", 1, None))
                self.assertFalse(rows)
                self.assertFalse(more)
                self.assertEqual(reason, "rate_limited" if status == 429 else "unavailable")


if __name__ == "__main__":
    unittest.main()
