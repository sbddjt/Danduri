import hashlib
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient

from . import main


class WebAppTest(TestCase):
    def test_install_files_are_served(self):
        with TestClient(main.APP) as client:
            self.assertIn('rel="manifest"', client.get("/together/").text)
            self.assertEqual(client.get("/together/app.webmanifest").json()["display"], "standalone")
            self.assertEqual(client.get("/together/app-icon.png").status_code, 200)

    def test_secure_cookie_and_same_origin_writes(self):
        code = "web-test-" + "a" * 35
        origin = "https://danduri-test.onrender.com"
        digest = hashlib.sha256(code.encode()).hexdigest()
        with patch.object(main, "BETA_TOKENS", {"test": digest}), TestClient(main.APP, base_url=origin) as client:
            self.assertEqual(client.post("/v1/web/session", content=code).status_code, 403)
            response = client.post("/v1/web/session", content=code, headers={"Origin": origin})
            self.assertEqual(response.status_code, 200)
            cookie = response.headers["set-cookie"].lower()
            for attribute in ("secure", "httponly", "samesite=strict"):
                self.assertIn(attribute, cookie)
            self.assertEqual(client.get("/v1/access").status_code, 200)
            self.assertEqual(client.post("/v1/imports/analyze", json={"caption": "test"}).status_code, 403)
            self.assertEqual(client.delete("/v1/web/session", headers={"Origin": origin}).status_code, 200)
            self.assertEqual(client.get("/v1/access").status_code, 401)
            self.assertEqual(client.get("/v1/access", headers={"Authorization": "Bearer " + code}).status_code, 200)
