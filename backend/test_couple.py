import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

from . import couple, main, social
from .budget import NeuronLimit


class CoupleSessionTest(TestCase):
    def test_feedback_retries_once_and_only_owner_reads_inbox(self):
        origin = "https://danduri-test.onrender.com"
        account = "a" * 48
        operator = "b" * 48
        async def upstream(token, payload=None):
            seat = 1 if token == operator else 2
            return httpx.Response(200, json={"signed": bool(token), "space": {"id": "test-space", "seat": seat}})
        payload = {"action": "submitFeedback", "id": "00000000-0000-4000-a000-000000000001",
                   "message": "가상 의견", "version": "0.7.0-rc.13"}
        with TemporaryDirectory() as local, patch.object(main.APP.state, "post_target",
                return_value=Path(local) / "feedback.sqlite3"), patch.object(couple, "upstream", side_effect=upstream), \
                patch.dict("os.environ", {"DANDURI_FEEDBACK_OWNER_SPACE": "test-space",
                                          "DANDURI_FEEDBACK_OWNER_SEAT": "1",
                                          "DANDURI_FEEDBACK_EMAIL": "fixture@example.org"}), \
                TestClient(main.APP, base_url=origin) as client:
            headers = {"Origin": origin}
            self.assertEqual(client.post("/v1/couple", json=payload, headers=headers).status_code, 401)
            client.cookies.set(couple.COOKIE, account)
            self.assertEqual(client.post("/v1/couple", json=payload).status_code, 403)
            for _ in range(2):
                self.assertEqual(client.post("/v1/couple", json=payload, headers=headers).json(), {"ok": True})
            self.assertNotIn("feedbackInbox", client.get("/v1/couple").json())
            client.cookies.set(couple.COOKIE, operator)
            state = client.get("/v1/couple").json()
            self.assertEqual(state["feedbackEmail"], "fixture@example.org")
            self.assertEqual([entry["message"] for entry in state["feedbackInbox"]], ["가상 의견"])

    def test_event_proposal_forwards_only_the_official_event_snapshot(self):
        origin = "https://danduri-test.onrender.com"
        event_id = "c" * 20
        event = {"id": event_id, "title": "공식 행사", "venue": "공식 장소", "district": "종로구",
                 "kind": "전시", "start": "2099-01-01", "end": "2099-01-02",
                 "lat": 37.58, "lng": 126.98, "image": "https://untrusted.test/image"}
        request = {"action": "sendProposal", "space": "paired", "eventId": event_id,
                   "event": {"title": "변조한 제목"}}
        bridge = AsyncMock(return_value=social.BridgeReply({"ok": True}))
        with (
            TestClient(main.APP, base_url=origin) as client,
            patch.object(main, "cache_read", return_value={"events": [event]}),
            patch.object(social, "bridge", bridge),
        ):
            headers = {"Origin": origin}
            self.assertEqual(client.post("/v1/couple", json=request, headers=headers).status_code, 401)
            client.cookies.set(couple.COOKIE, "b" * 48)
            self.assertEqual(client.post("/v1/couple", json={**request, "eventId": "d" * 20}, headers=headers).status_code, 422)
            self.assertEqual(client.post("/v1/couple", json=request, headers=headers).json(), {"ok": True})
            action, values, token = bridge.call_args.args
            self.assertEqual((action, token), ("eventProposal", "b" * 48))
            self.assertEqual(json.loads(values["payload"])["event"], {**event, "image": ""})

    def test_nearby_catalog_requires_a_signed_session_and_keeps_location_private(self):
        origin = "https://danduri-test.onrender.com"
        payload = {"action": "nearbyCatalog", "lat": 37.56012, "lng": 126.92012, "group": "food"}
        signed = AsyncMock(return_value=httpx.Response(200, json={"signed": True, "space": None}))
        with TestClient(main.APP, base_url=origin) as client, patch.object(couple, "upstream", signed), \
                patch.object(main.APP.state.post_catalog, "public", True), \
                patch.object(main.APP.state.post_catalog, "nearby_search", return_value=[{"id": str(i)} for i in range(25)]) as search:
            headers = {"Origin": origin}
            self.assertEqual(client.post("/v1/couple", json=payload, headers=headers).status_code, 401)
            client.cookies.set(couple.COOKIE, "b" * 48)
            self.assertEqual(client.post("/v1/couple", json=payload).status_code, 403)
            for invalid in ({"lat": True}, {"lng": 181}, {"group": "bars"}, {"offset": 72}):
                self.assertEqual(client.post("/v1/couple", json={**payload, **invalid}, headers=headers).status_code, 422)
            result = client.post("/v1/couple", json=payload, headers=headers)
            self.assertEqual(len(result.json()["candidates"]), 24)
            self.assertEqual(result.json()["nextOffset"], 24)
            self.assertEqual(result.headers["Cache-Control"], "private, no-store")
            signed.assert_awaited_once_with("b" * 48, summary=True)
            search.assert_called_once_with(37.56, 126.92, "food", 0)
            result = client.post("/v1/couple", json={**payload, "offset": 48}, headers=headers)
            self.assertIsNone(result.json()["nextOffset"])

    def test_memory_photo_only_reads_a_valid_image_with_the_current_session(self):
        origin = "https://danduri-test.onrender.com"
        calls = []
        payload = {"action": "memoryPhoto", "space": "test-space", "part": "trip-x~1~photo-x"}
        original_client = httpx.AsyncClient

        def serve(request):
            calls.append(request)
            self.assertEqual(str(request.url.copy_with(query=None)), couple.ORIGIN + "/api/duo")
            self.assertEqual(request.url.params["space"], "test-space")
            self.assertEqual(request.headers["cookie"], f"{couple.UPSTREAM_COOKIE}={'a' * 48}")
            return httpx.Response(200, content=b"test photo", headers={"Content-Type": "image/jpeg"})

        with TestClient(main.APP, base_url=origin) as client, patch.object(
                couple.httpx, "AsyncClient", side_effect=lambda **kw: original_client(
                    transport=httpx.MockTransport(serve), **kw)):
            headers = {"Origin": origin}
            self.assertEqual(client.post("/v1/couple", json=payload, headers=headers).status_code, 401)
            client.cookies.set(couple.COOKIE, "a" * 48)
            self.assertEqual(client.post("/v1/couple", json={**payload, "part": "../x"}, headers=headers).status_code, 422)
            result = client.post("/v1/couple", json=payload, headers=headers)
            self.assertEqual(result.json()["image"], "data:image/jpeg;base64,dGVzdCBwaG90bw==")
            self.assertIn("no-store", result.headers["Cache-Control"])
            self.assertEqual(len(calls), 1)

    def test_shared_plan_sends_only_server_resolved_catalog_as_trusted_data(self):
        origin = "https://danduri-test.onrender.com"
        headers = {"Origin": origin}
        verified = {"id": "semas-test1", "name": "검증 카페", "branch": "마곡점", "group": "cafe",
                    "area": "gangseo", "lat": 37.56, "lng": 126.83, "address": "공식 주소", "source": "SEMAS"}
        plan = {"action": "plan", "stops": [{"id": "semas-test1", "address": "허위 주소", "minutes": 30, "cost": -1}]}
        bridge = AsyncMock(return_value=social.BridgeReply({"ok": True}))
        with TestClient(main.APP, base_url=origin) as client, \
                patch.object(main.APP.state.post_catalog, "get", return_value=verified), \
                patch.object(social, "bridge", bridge):
            self.assertEqual(client.post("/v1/couple", json=plan, headers=headers).status_code, 401)
            client.cookies.set(couple.COOKIE, "b" * 48)
            self.assertEqual(client.post("/v1/couple", json=plan, headers=headers).json(), {"ok": True})
            action, forwarded, token = bridge.call_args.args
            self.assertEqual((action, token), ("catalogPlan", "b" * 48))
            self.assertEqual(json.loads(forwarded["places"])[0]["address"], verified["address"])
            self.assertEqual(json.loads(forwarded["places"])[0]["name"], "검증 카페 마곡점")

    def test_catalog_bridge_preserves_client_errors_and_hides_upstream_failure(self):
        origin = "https://danduri-test.onrender.com"
        status = 200
        error = "conflict"
        cookie = f"{couple.UPSTREAM_COOKIE}={'c' * 48}; Path=/"
        original_client = httpx.AsyncClient

        def serve(request):
            return httpx.Response(status, json={"error": error},
                                  headers={"Retry-After": "30", "set-cookie": cookie})

        with TestClient(main.APP, base_url=origin) as client, patch.object(
                social, "enabled", return_value=["kakao"]), patch.object(
                social, "signed", return_value="test-signature"), patch.object(
                social.httpx, "AsyncClient", side_effect=lambda **kw: original_client(
                    transport=httpx.MockTransport(serve), **kw)):
            client.cookies.set(couple.COOKIE, "b" * 48)
            payload = {"action": "socialManage"}
            headers = {"Origin": origin}
            for status, error in ((401, "unauthorized"), (403, "forbidden"), (422, "invalid_input"),
                                  (409, "conflict"), (429, "limited"), (502, "private-upstream-information")):
                with self.subTest(status=status):
                    result = client.post("/v1/couple", json=payload, headers=headers)
                    self.assertEqual(result.status_code, status if status < 500 else 503)
                    self.assertNotIn("set-cookie", result.headers)
                    if status < 500:
                        self.assertEqual(result.json(), {"error": error})
                        self.assertIn("no-store", result.headers["Cache-Control"])
                    else:
                        self.assertEqual(result.json(), {"detail": "social_unavailable"})
                    self.assertEqual(result.headers.get("retry-after"), "30" if status == 429 else None)

    def test_personal_catalog_does_not_grant_unpaired_ai_access(self):
        origin = "https://danduri-test.onrender.com"
        unpaired = AsyncMock(return_value=httpx.Response(200, json={"signed": True, "space": None}))
        with (
            patch.object(couple, "upstream", unpaired),
            patch.object(main, "HOSTED", True),
            patch.object(main, "COUPLE_ONLY", True),
            patch.dict("os.environ", {"DANDURI_SEOUL_EVENTS_KEY": ""}),
            TestClient(main.APP, base_url=origin) as client,
        ):
            payload = {"action": "searchCatalog", "query": "스타벅스"}
            self.assertEqual(client.post("/v1/couple", json=payload, headers={"Origin": origin}).status_code, 401)
            client.cookies.set(couple.COOKIE, "b" * 48)
            result = client.post("/v1/couple", json=payload, headers={"Origin": origin})
            self.assertEqual(result.status_code, 200)
            self.assertIsInstance(result.json()["candidates"], list)
            self.assertEqual(client.get("/v1/events").status_code, 200)
            self.assertEqual(client.get("/v1/access").json()["detail"], "couple_not_enabled")
            self.assertEqual([call.kwargs for call in unpaired.await_args_list],
                             [{"summary": True}, {"summary": True}, {}])

    def test_login_accepts_coalesced_headers_and_rewraps_only_its_session(self):
        origin = "https://danduri-test.onrender.com"
        cookie = f"{couple.UPSTREAM_COOKIE}={'b' * 48}; Path=/; Secure; HttpOnly"
        upstream = AsyncMock(return_value=httpx.Response(200, json={"ok": True}, headers=[
            ("set-cookie", "gateway=value; Expires=Wed, 02 Dec 2026 10:00:00 GMT; Partitioned, " + cookie),
            ("set-cookie", "another-gateway=value; Path=/"),
        ]))
        with patch.object(couple, "upstream", upstream), TestClient(main.APP, base_url=origin) as client:
            response = client.post("/v1/couple", json={"action": "passwordLogin"}, headers={"Origin": origin})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(client.cookies.get(couple.COOKIE), "b" * 48)
            self.assertNotIn("gateway", response.headers["set-cookie"])

    def test_session_header_rejects_conflicting_tokens_and_similar_names(self):
        r = httpx.Response(200, headers=[("set-cookie", f"{couple.UPSTREAM_COOKIE}={'a' * 48}"),
                                        ("set-cookie", f"{couple.UPSTREAM_COOKIE}={'b' * 48}")])
        self.assertEqual(couple.upstream_session_token(r), "")
        r = httpx.Response(200, headers={"set-cookie": f"other-{couple.UPSTREAM_COOKIE}={'a' * 48}"})
        self.assertEqual(couple.upstream_session_token(r), "")

    def test_strict_mode_blocks_old_beta_credentials(self):
        origin = "https://danduri-test.onrender.com"
        with patch.object(main, "COUPLE_ONLY", True), TestClient(main.APP, base_url=origin) as client:
            self.assertEqual(client.get("/v1/access", headers={"Authorization": "Bearer " + "a" * 40}).status_code, 401)
            self.assertEqual(client.post("/v1/web/session", content="a" * 40,
                                         headers={"Origin": origin}).status_code, 410)

    def test_single_login_authenticates_analysis_only_for_paired_space(self):
        origin = "https://danduri-test.onrender.com"
        token = "a" * 48
        upstream = AsyncMock(side_effect=[
            httpx.Response(200, json={"ok": True}, headers={"Set-Cookie": f"{couple.UPSTREAM_COOKIE}={token}; Path=/"}),
            httpx.Response(200, json={"signed": True, "space": {"id": "paired", "seat": 1, "people": [{}, {}]}}),
            httpx.Response(200, json={"signed": True, "space": {"id": "other", "seat": 1, "people": [{}, {}]}}),
        ])
        with patch.object(couple, "upstream", upstream), patch.dict("os.environ", {"DANDURI_COUPLE_SPACE": "paired"}), \
                TestClient(main.APP, base_url=origin) as client:
            login = {"action": "passwordLogin", "username": "example", "password": "local-test-only"}
            self.assertEqual(client.post("/v1/couple", json=login).status_code, 403)
            result = client.post("/v1/couple", json=login, headers={"Origin": origin})
            self.assertEqual(result.status_code, 200)
            self.assertIn("HttpOnly", result.headers["set-cookie"])
            self.assertEqual(client.get("/v1/access").status_code, 200)
            self.assertEqual(client.get("/v1/access").json()["detail"], "couple_not_enabled")
            self.assertEqual(client.post("/v1/couple", json={"action": "deleteAccount"},
                                         headers={"Origin": origin}).status_code, 422)
            self.assertEqual(upstream.await_count, 3)

    def test_course_without_ai_permission_only_uses_public_catalog_for_connected_accounts(self):
        origin = "https://danduri-test.onrender.com"
        headers = {"Origin": origin}
        payload = {"anchor": "a", "candidates": ["b"], "day": "2026-12-05", "start": "13:00",
                   "minutes": 180, "budget": 40000, "stop_count": 2, "include_public": True}
        anchor = {"id": "a", "name": "A", "lat": 37.58, "lng": 126.98, "group": "food"}
        places = {"a": anchor, "b": {**anchor, "id": "b", "name": "B", "lat": 37.581, "group": "cafe"}}
        catalog = SimpleNamespace(public=None, get=places.get)
        state = {"signed": True, "space": {"id": "another-pair", "seat": 1, "people": [{}, {}]}}
        upstream = AsyncMock(return_value=httpx.Response(200, json=state))
        extractor = AsyncMock(name="gemini")
        with patch.object(main, "COUPLE_ONLY", True), patch.object(main, "CATALOG", catalog), \
                patch.object(main, "cache_read", return_value=None), patch.object(main, "Quota") as quota, \
                patch.object(main, "EXTRACTOR", extractor), patch.object(couple, "upstream", upstream), \
                patch.dict("os.environ", {"DANDURI_COUPLE_SPACE": "only-approved-pair"}), \
                TestClient(main.APP, base_url=origin) as client:
            endpoint = "/v1/courses/recommend"
            self.assertEqual(client.post(endpoint, json=payload, headers=headers).status_code, 401)
            client.cookies.set(couple.COOKIE, "a" * 48)
            response = client.post(endpoint, json=payload, headers=headers)
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual((data["method"], data["fallback_reason"], data["ids"]),
                             ("nearby", "couple_not_enabled", ["a", "b"]))
            self.assertEqual(client.get("/v1/access").status_code, 403)
            quota.assert_not_called()
            extractor.course_text.assert_not_awaited()
            upstream.return_value = httpx.Response(200, json={"signed": True, "space": None})
            self.assertEqual(client.post(endpoint, json=payload, headers=headers).status_code, 403)

            cache = {}
            catalog.version = "test"
            extractor.name, extractor.key, extractor.model = "cloudflare", "test-only", "test-model"
            extractor.course_text.side_effect = ['{"stops":[1]}', NeuronLimit()]
            state["space"]["id"] = "only-approved-pair"
            with patch.object(main, "cache_read", side_effect=cache.get), \
                    patch.object(main, "cache_write", side_effect=lambda key, value, _: cache.update({key: value})):
                upstream.return_value = httpx.Response(200, json=state)
                self.assertEqual(client.post(endpoint, json=payload, headers=headers).json()["method"], "cloudflare")
                state["space"]["seat"] = 2
                upstream.return_value = httpx.Response(200, json=state)
                self.assertTrue(client.post(endpoint, json=payload, headers=headers).json()["cached"])
                payload["start"] = "14:00"
                fallback = client.post(endpoint, json=payload, headers=headers).json()
                self.assertEqual((fallback["method"], fallback["fallback_reason"], fallback["ids"]),
                                 ("nearby", "ai_quota_reached", ["a", "b"]))
            quota.return_value.reserve.assert_not_called()
            self.assertEqual(extractor.course_text.await_count, 2)
