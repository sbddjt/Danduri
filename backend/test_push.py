import base64
import json
import time
from unittest import IsolatedAsyncioTestCase, TestCase
from unittest.mock import AsyncMock, patch

import http_ece
import httpx
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from requests import Response

from . import main, push, social


def job(platform):
    return {"event": "space:proposal.new:subject:1", "kind": "proposal.new", "space": "space",
            "subject": "a" * 64, "expires": int(time.time() * 1000) + 60_000, "platform": platform,
            "address": "sample-not-a-live-subscription", "device": "test-device"}


class PushTransportTest(IsolatedAsyncioTestCase):
    async def test_fcm_message_contains_an_opaque_link_and_expires(self):
        captured = []

        def receive(request):
            captured.append(json.loads(request.content))
            self.assertEqual(request.headers["Authorization"], "Bearer oauth-fixture")
            return httpx.Response(200, json={"name": "fixture"})

        with (
            patch.dict("os.environ", {"DANDURI_FCM_SERVICE_ACCOUNT_JSON": '{"project_id":"danduri-fixture"}'}),
            patch.object(push, "oauth", new=AsyncMock(return_value="oauth-fixture")),
        ):
            async with httpx.AsyncClient(transport=httpx.MockTransport(receive)) as client:
                self.assertEqual(await push.send_android(client, job("android"), 45), "sent")
        self.assertEqual(captured[0]["message"]["android"], {"priority": "HIGH", "ttl": "45s"})
        self.assertEqual(captured[0]["message"]["data"]["proposal"], "a" * 64)
        self.assertNotIn("notification", captured[0]["message"])

    async def test_provider_failure_retries_via_receipt(self):
        claims = social.BridgeReply({"ok": True, "lease": "fixture", "jobs": [job("android")]})
        bridge = AsyncMock(side_effect=[claims, social.BridgeReply({"ok": True})])
        with (
            patch.object(push, "client_config", return_value={"android": True, "webKey": ""}),
            patch.object(push.social, "bridge", new=bridge),
            patch.object(push, "send_android", new=AsyncMock(side_effect=httpx.ConnectError("down"))),
        ):
            await push.drain()
        self.assertEqual(bridge.await_args_list[1].args[1]["result"], "retry")


class WebPushTest(TestCase):
    def test_hosted_push_requires_rollout_switch_even_with_provider_settings(self):
        config = {"DANDURI_HOSTED": "1", "DANDURI_FCM_SERVICE_ACCOUNT_JSON": '{"project_id":"fixture"}',
                  "DANDURI_VAPID_PUBLIC_KEY": "B" + "a" * 86, "DANDURI_VAPID_PRIVATE_KEY": "fixture",
                  "DANDURI_VAPID_SUBJECT": "mailto:fixture@example.org"}
        with patch.dict("os.environ", {**config, "DANDURI_PUSH_ENABLED": "0"}):
            self.assertEqual(push.client_config(), {"webKey": "", "android": False})
        with patch.dict("os.environ", {**config, "DANDURI_PUSH_ENABLED": "1"}):
            self.assertTrue(push.client_config()["android"])
            self.assertEqual(push.client_config()["webKey"], config["DANDURI_VAPID_PUBLIC_KEY"])

    def test_web_transport_encrypts_and_does_not_follow_redirects(self):
        key = ec.generate_private_key(ec.SECP256R1())
        auth = b"demo-auth-key-16"
        b64 = lambda raw: base64.urlsafe_b64encode(raw).decode().rstrip("=")
        p256dh = b64(key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint))
        private = b64(ec.generate_private_key(ec.SECP256R1()).private_numbers().private_value.to_bytes(32, "big"))
        item = {**job("web"), "address": "https://web.push.apple.com/mock", "data": json.dumps({
            "p256dh": p256dh, "auth": b64(auth),
        })}

        def sent(session, endpoint, **request):
            self.assertEqual(endpoint, item["address"])
            self.assertFalse(request["allow_redirects"])
            self.assertEqual(request["headers"]["content-encoding"], "aes128gcm")
            self.assertTrue(request["headers"]["authorization"].startswith("vapid "))
            plaintext = http_ece.decrypt(request["data"], private_key=key, auth_secret=auth, version="aes128gcm")
            self.assertEqual(json.loads(plaintext), push.payload(item))
            response = Response()
            response.status_code = 201
            response._content = b"created"
            return response

        with (
            patch.dict("os.environ", {"DANDURI_VAPID_PRIVATE_KEY": private,
                                      "DANDURI_VAPID_SUBJECT": "mailto:fixture@example.org"}),
            patch("requests.Session.post", autospec=True, side_effect=sent),
        ):
            self.assertEqual(push.send_web(item, 30), "sent")

    def test_cron_requires_its_own_secret(self):
        drain = AsyncMock()
        with (
            TestClient(main.APP) as client,
            patch.object(push, "drain", new=drain),
            patch.dict("os.environ", {"DANDURI_PUSH_DRAIN_SECRET": "b" * 64}),
        ):
            self.assertEqual(client.post("/v1/push/drain").status_code, 401)
            self.assertEqual(client.post("/v1/push/drain", headers={"Authorization": "Bearer " + "a" * 64}).status_code, 401)
            self.assertEqual(client.post("/v1/push/drain", headers={"Authorization": "Bearer " + "b" * 64}).status_code, 200)
        drain.assert_awaited_once()
