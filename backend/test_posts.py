import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

from . import couple, main


class SharedPostTests(unittest.TestCase):
    origin = "https://danduri-test.onrender.com"
    url = "https://www.instagram.com/reel/TestPost/"

    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.multiple(main, DATABASE="", CACHE=Path(directory) / "new.db"))
        self.enterContext(patch.object(couple, "upstream", AsyncMock(side_effect=self.identity)))
        self.client = self.enterContext(TestClient(main.APP, base_url=self.origin))

    async def identity(self, token):
        return httpx.Response(200, json={"signed": token[0] != "d", "space": {
            "id": "other" if token[0] == "c" else "pair", "seat": 2 if token[0] == "b" else 1,
            "people": [{"seat": 1}, {"seat": 2}],
        }})

    def request(self, seat, action, **fields):
        return self.client.post("/v1/couple", headers={"Origin": self.origin, "Cookie": f"{couple.COOKIE}={seat * 48}"},
                                json={"action": action, **fields})

    def test_save_and_enrich_same_post_in_either_seat_without_crossing_spaces(self):
        self.assertTrue(self.request("a", "saveInstagramPost", url=self.url + "?igsh=private").json()["ok"])
        self.assertEqual(self.request("b", "listInstagramPosts").json()["posts"], [{"url": self.url, "places": []}])
        a, b = "osm-n12074618582", "osm-w313919899"
        for seat, pid in [("b", b), ("a", a), ("b", b)]:
            self.assertEqual(self.request(seat, "saveInstagramPost", url=self.url, placeIds=[pid]).status_code, 200)
        post, = self.request("a", "listInstagramPosts").json()["posts"]
        self.assertEqual({place["id"] for place in post["places"]}, {a, b})
        self.assertEqual(self.request("c", "listInstagramPosts", space="pair").json()["posts"], [])
        self.assertEqual(self.request("d", "listInstagramPosts").status_code, 401)

    def test_manual_address_has_no_coordinates_and_only_catalog_ids_are_accepted(self):
        self.assertEqual(self.request("a", "saveInstagramPost", url=self.url, placeIds=["not-real"]).status_code, 422)
        self.assertEqual(self.request("a", "saveInstagramPost", url="https://instagram.com.example.org/reel/TestPost/").status_code, 422)
        self.assertEqual(self.request("a", "saveInstagramPost", url=self.url,
                                      manual={"name": "확인한 장소", "address": "확인한 주소 51", "lat": 90}).status_code, 200)
        post, = self.request("b", "listInstagramPosts").json()["posts"]
        self.assertEqual(post["places"][0]["source"], "manual")
        self.assertNotIn("lat", post["places"][0])
