from unittest import TestCase
from unittest.mock import AsyncMock, patch

import httpx
from fastapi.testclient import TestClient

from . import couple, main


class CoupleSessionTest(TestCase):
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
