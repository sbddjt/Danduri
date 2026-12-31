import asyncio
import json
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

from . import main, couple
from .analysis import GeminiExtractor
from .date_assistant import validate, Turn, DiscoverCourseTurn, prepare_course, validate_course

ORIGIN = "https://fixture.invalid"
URL = "/v1/date-assistant"
FAKE = {"DANDURI_DATE_ASSISTANT":"1", "DANDURI_AI_PROVIDER":"gemini",
        "DANDURI_GEMINI_FREE_CONFIRMED":"1", "DANDURI_COUPLE_SPACE":"private-space"}
INSERT = {"type":"insert", "slot":3, "candidateIndex":0}


class AssistantTest(TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, FAKE))
        self.provider = SimpleNamespace(name="gemini", key="synthetic",
                                        structured=AsyncMock(return_value=json.dumps(INSERT)))
        self.catalog = {key: {"id":key,"source":"SEMAS" if key.startswith("semas") else "OpenStreetMap",
                              "name":"private","lat":37.55,"lng":126.92,"group":"cafe"}
                        for key in ("osm-n1","osm-n2","osm-n3","semas-A")}
        path = Path(self.enterContext(TemporaryDirectory())) / "quota.db"
        self.enterContext(patch.multiple(main, EXTRACTOR=self.provider, CACHE=path, DATABASE="", CATALOG=self.catalog))
        self.state = {"signed":True, "space":{"id":"private-space","seat":1,"people":[1,2]}}
        self.upstream = self.enterContext(patch.object(couple,"upstream",new=AsyncMock(
            side_effect=lambda token: httpx.Response(200,json=self.state))))
        self.client = TestClient(main.APP, base_url=ORIGIN)
        self.addCleanup(self.client.close)
        self.client.cookies.set(couple.COOKIE,"a"*48)
        self.data = {"anchor":"osm-n1","candidates":["osm-n2"],"kind":"insert","group":"cafe",
                     "slot":3,"count":2,"history":[]}

    def post(self, data):
        return self.client.post(URL, json=data, headers={"Origin":ORIGIN})

    def ready(self):
        response=self.post({"capability":True})
        self.assertEqual(response.status_code,200)
        self.assertIn("no-store",response.headers["cache-control"])
        self.data.update(response.json())
        self.provider.structured.assert_not_awaited()

    def test_disabled_origin_auth_scope(self):
        self.assertEqual(self.client.post(URL,json={}).status_code,403)
        for invalid_origin in ("null", "https://other.invalid"):
            rejected = self.client.post(URL, json={"capability": True}, headers={"Origin": invalid_origin})
            self.assertEqual(rejected.status_code, 403)
            self.assertEqual(rejected.json()["detail"], "invalid_origin")
        for key in ("DANDURI_DATE_ASSISTANT","DANDURI_AI_PROVIDER","DANDURI_GEMINI_FREE_CONFIRMED"):
            with patch.dict(os.environ,{key:"off"}):
                self.assertEqual(self.post({"capability":True}).status_code,404)
        self.ready()
        self.state["space"]["seat"]=2
        self.assertEqual(self.post(self.data).status_code,403)
        self.state["space"]["id"]="other"
        self.assertEqual(self.post(self.data).status_code,403)
        self.client.cookies.clear()
        self.assertEqual(self.post(self.data).status_code,401)
        self.provider.structured.assert_not_awaited()

    def test_input(self):
        self.ready()
        for extra in ({"note":"private"},{"message":"010"},{"history":["name"]},{"slot":True},
                      {"candidates":["semas-unknown"]},{"anchor":"kakao-1"},{"count":11}):
            self.assertEqual(self.post({**self.data,**extra}).status_code,422)
        self.catalog["osm-n2"]["source"]="KAKAO"
        self.assertEqual(self.post(self.data).status_code,422)
        self.provider.structured.assert_not_awaited()

    def test_caps_and_output(self):
        self.ready()
        with patch.dict(os.environ,{"DANDURI_AI_MAX_PER_DAY":"0"}):
            self.assertEqual(self.post(self.data).status_code,429)
        self.provider.structured.assert_not_awaited()
        self.provider.structured.return_value=json.dumps({**INSERT,"price":0})
        self.assertEqual(self.post(self.data).status_code,503)
        self.provider.structured.return_value=json.dumps({"type":"clarify"})
        self.assertNotIn("action",self.post(self.data).json())
        self.assertEqual(self.post(self.data).status_code,429)
        self.assertEqual(self.provider.structured.await_count,2)
        for bad in ({"type":"delete"}, {**INSERT,"candidateId":"osm-n3"}, {**INSERT,"hours":"open"},
                    *({**INSERT,"candidateIndex":index} for index in (-1, 1, 20, "0", False, 0.0, None)),
                    {"type":"insert","slot":3,"candidateId":"osm-n2"},
                    {**INSERT,"url":"x"}, {**INSERT,"slot":3.0}, {"type":"clarify","text":"arbitrary"}):
            with self.assertRaises(ValueError):
                validate(json.dumps(bad),Turn(**self.data))

    def test_move_and_replace(self):
        self.ready()
        for action, ids in [({"type":"move","slot":1,"to":2},[]),
                            ({"type":"replace","slot":1,"candidateId":"semas-A"},["semas-A"])]:
            provider_action = dict(action)
            if "candidateId" in provider_action:
                provider_action.pop("candidateId")
                provider_action["candidateIndex"] = 0
            self.provider.structured.return_value=json.dumps(provider_action)
            payload={**self.data,"kind":action["type"],"slot":1,"to":action.get("to"),"candidates":ids}
            self.assertEqual(self.post(payload).json()["action"],action)

    def test_stale_response_and_provider_cooldown(self):
        self.ready()
        async def changed(*args):
            self.state["space"]["seat"]=2
            return json.dumps(INSERT)
        self.provider.structured.side_effect=changed
        self.assertEqual(self.post(self.data).status_code,403)
        self.state["space"]["seat"]=1
        self.provider.structured.side_effect=httpx.HTTPStatusError(
            "synthetic",request=httpx.Request("POST",ORIGIN),response=httpx.Response(429))
        self.assertEqual(self.post(self.data).status_code,429)
        self.assertFalse(main.Quota(main.CACHE).reserve("gemini"))

    def test_shared_cap_and_expiry(self):
        self.ready()
        with patch("backend.date_assistant.time.time",return_value=2000000000):
            self.assertEqual(self.post(self.data).status_code,403)
        with patch.dict(os.environ,{"DANDURI_AI_MAX_PER_DAY":"1"}):
            self.assertTrue(main.Quota(main.CACHE).reserve("gemini"))
            self.assertEqual(self.post(self.data).status_code,429)
        self.provider.structured.assert_not_awaited()

    def test_client_submit_through_asgi(self):
        # Pipe the production JS transport through TestClient. No listening socket.
        self.provider.structured.side_effect=[json.dumps(INSERT),json.dumps(INSERT)]
        with subprocess.Popen(["node","tools/date_assistant_fixture.mjs"],cwd=main.ROOT,
                              stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as proc:
            for step in range(3):
                payload=json.loads(proc.stdout.readline())
                self.assertNotIn("private",json.dumps(payload))
                if step==2:
                    self.assertEqual(payload["history"],["cafe"])
                    self.assertEqual(payload["candidates"],["osm-n3"])
                response=self.post(payload)
                proc.stdin.write(json.dumps(response.json())+"\n")
                proc.stdin.flush()
            proc.stdin.close()
            self.assertEqual(proc.wait(timeout=8),0)
        self.assertEqual(self.provider.structured.await_count,2)
        for call, size in zip(self.provider.structured.await_args_list, (2, 1), strict=True):
            sent=call.args[0][0]["text"]
            self.assertEqual(json.loads(sent)["choices"], [{"index": index, "group": "cafe", "near": True} for index in range(size)])
            for forbidden in ("private","37.55","126.92","ticket","osm-n1","osm-n2","osm-n3","semas-A","seat","photo","카페"):
                self.assertNotIn(forbidden,sent)
        # Legacy raw IDs, booleans, or out-of-range indices are never usable actions.
        for invalid in ('{"type":"insert","slot":3,"candidateIndex":0,"candidateIndex":1}',
                        '{"type":"insert","slot":3,"candidateIndex":false}',
                        '{"type":"insert","slot":3,"candidateIndex":1}'):
            with self.assertRaises(ValueError):
                validate(invalid,Turn(**self.data))


    def discover_payload(self, intent="cafe"):
        self.ready()
        for key, name, group, lat, lng in (
            ("osm-n1", "PRIVATE_NAME_1", "food", 37.55, 126.92),
            ("osm-n2", "PRIVATE_NAME_2", "cafe", 37.551, 126.92),
            ("osm-n3", "PRIVATE_NAME_3", "walk", 37.56, 126.92),
            ("semas-A", "PRIVATE_NAME_4", "cafe", 37.56, 126.925),
        ):
            self.catalog[key].update(name=name, group=group, lat=lat, lng=lng,
                                     address=f"PRIVATE_ADDRESS_{key}", saved=True,
                                     exact_date="2027-01-02", phone="PRIVATE_PHONE")
        return {"ticket": self.data["ticket"], "kind": "choose_course", "intent": intent,
                "courses": [["osm-n1", "osm-n2"], ["osm-n1", "osm-n3", "semas-A"]]}

    def test_discover_http_payload_minimized(self):
        payload = self.discover_payload()
        provider_reply = {"index": 1, "reason": "requested_category"}
        response = httpx.Response(200, request=httpx.Request("POST", ORIGIN), json={
            "candidates": [{"content": {"parts": [{"text": json.dumps(provider_reply)}]}}]})
        transport = AsyncMock()
        transport.__aenter__.return_value = transport
        transport.post.return_value = response
        # Exercise the real Gemini request serializer with a mocked transport.
        # No real contact with a provider or use of any live credential.
        with patch.dict(os.environ, {"GEMINI_API_KEY": "synthetic"}):
            with patch.object(main, "EXTRACTOR", GeminiExtractor()), \
                    patch("backend.analysis.httpx.AsyncClient", return_value=transport):
                result = self.post(payload)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json(), provider_reply)
        self.assertIn("no-store", result.headers["cache-control"])
        transport.post.assert_awaited_once()
        outbound = transport.post.await_args.kwargs["json"]
        self.assertEqual(json.loads(outbound["contents"][0]["parts"][0]["text"]), {
            "intent": "cafe", "options": [
                {"index": 0, "groups": ["food", "cafe"], "distance_bucket": 0,
                 "reasons": ["short_route", "varied_stops", "requested_category"]},
                {"index": 1, "groups": ["food", "walk", "cafe"], "distance_bucket": 3,
                 "reasons": ["varied_stops", "requested_category"]},
            ]})
        serialized = json.dumps(outbound)
        for forbidden in ("PRIVATE_", "osm-n", "semas-A", "private-space", "saved",
                          "37.55", "126.92", "2027-01-02", payload["ticket"], "seat_hash"):
            self.assertNotIn(forbidden, serialized)
        schema = outbound["generationConfig"]["responseJsonSchema"]
        self.assertEqual(schema["properties"]["index"]["enum"], [0, 1])
        self.assertFalse(schema["additionalProperties"])

    def test_discover_rejects_invalid_courses_without_model_call(self):
        payload = self.discover_payload()
        malformed = [
            {"courses": []},
            {"courses": [["osm-n1", "osm-n2"]]},
            {"courses": payload["courses"] * 2},
            {"courses": [["osm-n1"], ["osm-n1", "osm-n3"]]},
            {"courses": [["osm-n1", "osm-n2", "osm-n3", "semas-A", "osm-n4"], ["osm-n1", "semas-A"]]},
            {"courses": [["osm-n1", "osm-n1"], ["osm-n1", "osm-n3"]]},
            {"courses": [["osm-n1", "osm-n2"], ["osm-n2", "osm-n1"]]},
            {"courses": [["osm-n1", "kakao-1"], ["osm-n1", "osm-n3"]]},
            {"courses": [["osm-n1", "osm-n9"], ["osm-n1", "osm-n3"]]},
            {"courses": [["osm-n1", True], ["osm-n1", "osm-n3"]]},
            {"courses": [["osm-n1", {"id": "osm-n2"}], ["osm-n1", "osm-n3"]]},
            {"intent": "private narrative"},
            {"message": "private"}, {"date": "2027-01-02"}, {"time": "13:00"},
            {"budget": 50000}, {"saved": ["osm-n1"]}, {"history": ["cafe"]},
            {"name": "private"}, {"lat": 37.55},
        ]
        for change in malformed:
            with self.subTest(change=change):
                self.assertEqual(self.post({**payload, **change}).status_code, 422)
        for change in ({"source": "KAKAO"}, {"custom": True}, {"group": "other"},
                       {"lat": 38.1}, {"lat": True}, {"lat": float("nan")}, {"lat": 37.58},
                       {"id": "osm-n8"}):
            original = dict(self.catalog["osm-n2"])
            try:
                self.catalog["osm-n2"].update(change)
                self.assertEqual(self.post(payload).status_code, 422)
            finally:
                self.catalog["osm-n2"].update(original)
        original = dict(self.catalog["osm-n2"])
        self.catalog["osm-n2"].update(name=self.catalog["osm-n1"]["name"],
                                      address=self.catalog["osm-n1"]["address"])
        self.assertEqual(self.post(payload).status_code, 422)
        self.catalog["osm-n2"].update(original)
        self.catalog["osm-n3"].update(lat=37.58)
        self.assertEqual(self.post(payload).status_code, 422)
        self.catalog["osm-n3"].update(lat=37.585)
        self.catalog["semas-A"].update(lat=37.602, lng=126.92)
        self.catalog["osm-n2"].update(lat=37.568)
        # All individual legs <= 2.4km; the total exceeds 5km.
        self.assertEqual(self.post({**payload, "courses": [
            ["osm-n1", "osm-n2", "osm-n3", "semas-A"], ["osm-n1", "osm-n2"]]}).status_code, 422)
        self.provider.structured.assert_not_awaited()

    def test_discover_reason_and_output_guard(self):
        payload = self.discover_payload("indoors")
        details = prepare_course(DiscoverCourseTurn(**payload), self.catalog)
        self.assertIn("avoids_walk", details["options"][0]["reasons"])
        self.assertNotIn("avoids_walk", details["options"][1]["reasons"])
        self.assertEqual(validate_course('{"index":0,"reason":"avoids_walk"}', details),
                         {"index": 0, "reason": "avoids_walk"})
        for bad in ({"index": 1, "reason": "avoids_walk"},
                    {"index": 1, "reason": "short_route"},
                    {"index": 0, "reason": "requested_category"},
                    {"index": True, "reason": "short_route"},
                    {"index": 0.0, "reason": "short_route"},
                    {"index": "0", "reason": "short_route"},
                    {"index": 2, "reason": "short_route"},
                    {"index": -1, "reason": "short_route"},
                    {"index": 0, "reason": "opening_hours"},
                    {"index": 0, "reason": ["short_route"]},
                    {"index": 0, "reason": "short_route", "reply": "private"},
                    [{"index": 0, "reason": "short_route"}]):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                validate_course(json.dumps(bad), details)
        with self.assertRaises(ValueError):
            validate_course('{"index":0,"index":1,"reason":"varied_stops"}', details)
        self.provider.structured.return_value = '{"index":1,"reason":"avoids_walk"}'
        self.assertEqual(self.post(payload).status_code, 503)
        self.provider.structured.assert_awaited_once()

    def test_discover_shared_quota_and_scope(self):
        payload = self.discover_payload()
        for key in ("DANDURI_DATE_ASSISTANT", "DANDURI_AI_PROVIDER", "DANDURI_GEMINI_FREE_CONFIRMED"):
            with patch.dict(os.environ, {key: "off"}):
                self.assertEqual(self.post(payload).status_code, 404)
        self.assertEqual(self.client.post(URL, json=payload).status_code, 403)
        self.state["space"]["seat"] = 2
        self.assertEqual(self.post(payload).status_code, 403)
        self.state["space"]["seat"] = 1
        self.client.cookies.set(couple.COOKIE, "b" * 48)
        self.assertEqual(self.post(payload).status_code, 403)
        self.client.cookies.set(couple.COOKIE, "a" * 48)
        with patch.dict(os.environ, {"DANDURI_AI_QUOTA_PATH": str(main.CACHE) + ".unapproved"}):
            self.assertEqual(self.post(payload).status_code, 503)
        with patch.dict(os.environ, {"DANDURI_AI_MAX_PER_DAY": "0"}):
            self.assertEqual(self.post(payload).status_code, 429)
        self.provider.structured.assert_not_awaited()
        # The original operation and the new operation share the same date quota.
        self.provider.structured.return_value = json.dumps(INSERT)
        self.assertEqual(self.post(self.data).status_code, 200)

        async def switched(*args):
            self.state["space"]["seat"] = 2
            return '{"index":0,"reason":"short_route"}'

        self.provider.structured.side_effect = switched
        self.assertEqual(self.post(payload).status_code, 403)
        self.state["space"]["seat"] = 1
        self.assertEqual(self.post(payload).status_code, 429)
        self.assertEqual(self.provider.structured.await_count, 2)

    def test_discover_timeout_and_429_fail_closed(self):
        payload = self.discover_payload()
        with patch("backend.date_assistant.COURSE_TIMEOUT", 0.001):
            async def delayed(*args):
                await asyncio.sleep(1)
                return '{"index":0,"reason":"short_route"}'
            self.provider.structured.side_effect = delayed
            self.assertEqual(self.post(payload).status_code, 503)
        self.provider.structured.assert_awaited_once()
        self.provider.structured.side_effect = httpx.HTTPStatusError(
            "synthetic", request=httpx.Request("POST", ORIGIN), response=httpx.Response(429))
        self.assertEqual(self.post(payload).status_code, 429)
        self.assertFalse(main.Quota(main.CACHE).reserve("gemini"))
        self.assertEqual(self.post(payload).status_code, 429)
        self.assertEqual(self.provider.structured.await_count, 2)
