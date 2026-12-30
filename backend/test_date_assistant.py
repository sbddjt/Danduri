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
from .date_assistant import validate, Turn

ORIGIN = "https://fixture.invalid"
URL = "/v1/date-assistant"
FAKE = {"DANDURI_DATE_ASSISTANT":"1", "DANDURI_AI_PROVIDER":"gemini",
        "DANDURI_GEMINI_FREE_CONFIRMED":"1", "DANDURI_COUPLE_SPACE":"private-space"}
INSERT = {"type":"insert", "slot":3, "candidateId":"osm-n2"}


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
                    {**INSERT,"url":"x"}, {**INSERT,"slot":3.0}, {"type":"clarify","text":"arbitrary"}):
            with self.assertRaises(ValueError):
                validate(json.dumps(bad),Turn(**self.data))

    def test_move_and_replace(self):
        self.ready()
        for action, ids in [({"type":"move","slot":1,"to":2},[]),
                            ({"type":"replace","slot":1,"candidateId":"semas-A"},["semas-A"])]:
            self.provider.structured.return_value=json.dumps(action)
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
        self.provider.structured.side_effect=[json.dumps(INSERT),json.dumps({**INSERT,"candidateId":"osm-n3"})]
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
        sent=self.provider.structured.await_args.args[0][0]["text"]
        for forbidden in ("private","37.55","126.92","ticket","osm-n1","seat","photo","카페"):
            self.assertNotIn(forbidden,sent)
