import csv
import hashlib
import io
import tempfile
import unittest
from pathlib import Path
from time import monotonic
from unittest.mock import patch
from zipfile import ZipFile

from .analysis import PlaceEvidence, grounded_hints
from .audit_public_places import quality
from .build_public_places import REQUIRED, build_official, compile_index
from .main import ROOT
from .posts import LIST, SAVE, handle
from .public_places import PlaceCatalog


class PublicPlaceTests(unittest.TestCase):
    def setUp(self):
        target = Path(self.enterContext(tempfile.TemporaryDirectory()))
        csv_output = io.StringIO()
        writer = csv.DictWriter(csv_output, sorted(REQUIRED))
        writer.writeheader()
        for key, name, branch, address, floor, locality in [
            ("test1", "대호칼국수", "", "서울특별시 강서구 양천로49길 4", "1", "가양동"),
            ("test2", "시험식당", "", "서울특별시 마포구 독막로3길 35", "1", "서교동"),
            ("test3", "시험식당2", "", "서울특별시 마포구 독막로3길 35", "2", "서교동"),
            ("test4", "시험식당3", "", "서울특별시 마포구 독막로3길 350", "1", "서교동"),
            ("test5", "우대포", "마곡점", "서울특별시 강서구 마곡중앙6로 11", "1", "마곡동"),
        ]:
            writer.writerow({"상가업소번호": key, "상호명": name, "지점명": branch,
                             "상권업종대분류코드": "I2", "상권업종소분류명": "한식", "시도명": "서울특별시",
                             "시군구명": address.split()[1], "법정동명": locality, "행정동명": locality,
                             "도로명주소": address, "층정보": floor, "위도": "37.510" if key == "test5" else "37.5",
                             "경도": "127.0"})
        archive = target / "public.zip"
        gyeonggi = io.StringIO()
        regional = csv.DictWriter(gyeonggi, sorted(REQUIRED))
        regional.writeheader()
        regional.writerow({"상가업소번호": "test6", "상호명": "수원 시험카페", "상권업종대분류코드": "I2",
                           "상권업종소분류명": "카페", "시도명": "경기도", "시군구명": "수원시 팔달구",
                           "도로명주소": "경기도 수원시 팔달구 권광로 132", "층정보": "1",
                           "법정동명": "인계동", "행정동명": "인계동", "위도": "37.25", "경도": "127.03"})
        with ZipFile(archive, "w") as source:
            source.writestr("소상공인시장진흥공단_상가(상권)정보_서울_202609.csv", csv_output.getvalue())
            source.writestr("소상공인시장진흥공단_상가(상권)정보_경기_202609.csv", gyeonggi.getvalue())
        index = target / "index.sqlite3"
        count, _ = compile_index(archive, index, "2026-09-30", ["서울특별시", "경기도"])
        self.assertEqual(count, 6)
        self.catalog = PlaceCatalog(ROOT / "shared/together/search/index.json", index)
        self.posts = target / "posts.sqlite3"

    def test_date_venue_search_matches_category_and_locality(self):
        restaurants = self.catalog.search_for_plan("서교동 맛집")
        self.assertEqual({place["id"] for place in restaurants}, {"semas-test2", "semas-test3", "semas-test4"})
        cafes = self.catalog.search_for_plan("수원시 인계 카페")
        self.assertEqual([place["id"] for place in cafes], ["semas-test6"])
        self.assertNotIn("semas-test6", {place["id"] for place in self.catalog.search_for_plan("서교동 카페")})
        self.assertIn("semas-test5", {place["id"] for place in self.catalog.search_for_plan("우대포 마곡점")})

    def test_nearby_uses_distance_radius_and_category(self):
        places = self.catalog.nearby_search(37.5, 127.0, "food")
        self.assertEqual([place["distance_m"] for place in places], [0, 0, 0, 0, 1112])
        self.assertEqual(places[-1]["id"], "semas-test5")
        self.assertEqual(self.catalog.nearby_search(37.525, 127.0, ""), [])
        self.assertEqual(self.catalog.nearby_search(37.5, 127.0, "cafe"), [])
        cafes = self.catalog.nearby_search(37.25, 127.03, "cafe")
        self.assertEqual([(place["id"], place["distance_m"]) for place in cafes], [("semas-test6", 0)])

    def test_render_reuses_verified_index_and_rebuilds_when_cache_is_invalid(self):
        target = self.posts.parent
        archive = target / "public.zip"
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        cache = target / "cache"
        regions = ["서울특별시", "경기도"]
        with patch.dict("os.environ", {"RENDER": "true", "XDG_CACHE_HOME": str(cache)}), \
                patch("backend.build_public_places.OFFICIAL_SHA256", digest), \
                patch("backend.build_public_places.OFFICIAL_SEOUL_COUNT", 5), \
                patch("backend.build_public_places.urlopen", side_effect=AssertionError("unexpected download")):
            def build(source, filename, selected=regions):
                return build_official(source, target / filename, "2026-09-30", selected, monotonic())

            with patch("backend.build_public_places.OFFICIAL_SEOUL_COUNT", 6):
                with self.assertRaisesRegex(ValueError, "Incomplete Seoul business snapshot"):
                    build(archive, "incomplete.sqlite3")
                self.assertFalse((target / "incomplete.sqlite3").exists())
            self.assertEqual(build(archive, "first.sqlite3"), (6, digest))
            self.assertEqual(build(target / "absent.zip", "second.sqlite3"), (6, digest))
            self.assertEqual((target / "first.sqlite3").read_bytes(), (target / "second.sqlite3").read_bytes())
            audit = quality(target / "second.sqlite3")
            self.assertEqual(audit["archive_sha256"], digest)
            self.assertEqual(audit["regions"], {"경기도": 1, "서울특별시": 5})
            self.assertEqual(audit["missing_name_or_address"], 0)
            self.assertEqual(audit["invalid_coordinates"], 0)
            self.assertEqual(build(archive, "seoul.sqlite3", ["서울특별시"]), (5, digest))
            (cache / "danduri" / "semas.sqlite3").write_bytes(b"invalid sqlite")
            self.assertEqual(build(archive, "repaired.sqlite3"), (6, digest))

    def test_address_only_requires_confirmation_and_keeps_floor_and_number(self):
        address = "서울시 마포구 독막로3길 35 1층"
        plans = self.catalog.match(address)
        self.assertEqual([row["id"] for row in plans], ["semas-test2"])
        self.assertEqual(plans[0]["match_kind"], "address")
        self.assertTrue(plans[0]["ambiguous"])
        self.assertEqual(self.catalog.match("서울 강남구 독막로3길 35 1층"), [])
        self.assertEqual(self.catalog.match("서울 마포구 독막로3길 35 지하1층"), [])

    def test_verified_alias_and_chain_branch(self):
        result = self.catalog.match_evidence(PlaceEvidence("대호손칼국수", locality="양천향교역"))
        self.assertEqual([row["registered_name"] for row in result], ["대호칼국수"])
        self.assertEqual([row["id"] for row in self.catalog.match("우대포 마곡")], ["semas-test5"])
        self.assertEqual(self.catalog.get("semas-test5")["source_date"], "2026-09-30")
        self.assertFalse(self.catalog.match_evidence(PlaceEvidence("우대포", branch="목동점")))

    def test_gyeonggi_prefix_is_address_context(self):
        address = "경기도 수원시 팔달구 권광로 132"
        result, = self.catalog.match(address)
        self.assertEqual((result["id"], result["address"], result["match_kind"]),
                         ("semas-test6", address + " 1층", "address"))

    def test_address_only_image_evidence_cannot_invent_name(self):
        answer = '{"places":[{"name":"","address":"독막로3길 35 1층","evidence":"위치: 독막로3길 35 1층"}]}'
        hints = grounded_hints(answer, "", (b"image",))
        self.assertEqual(hints, [PlaceEvidence("", address="독막로3길 35 1층")])
        self.assertEqual(grounded_hints(answer, "프레임에 주소 없음", None), [])

    def test_shared_places_keep_verified_snapshot_when_record_disappears(self):
        url = "https://www.instagram.com/p/PublicTest/"
        result = handle(self.posts, self.catalog, "test-pair", {"action": SAVE, "url": url, "placeIds": ["semas-test5"]})
        self.assertTrue(result["ok"])
        no_public = PlaceCatalog(ROOT / "shared/together/search/index.json")
        result = handle(self.posts, no_public, "test-pair", {"action": LIST})
        place, = result["posts"][0]["places"]
        self.assertEqual((place["id"], place["source_status"], place["source_date"]), ("semas-test5", "historic", "2026-09-30"))
