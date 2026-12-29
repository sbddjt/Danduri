import os
import re
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient

from . import main, map_test

# Synthetic client identifier only. Never load a real provider key in tests.
TEST_KEY = "".join(format(i, "x") for i in range(16)) * 2
ENV = {"DANDURI_KAKAO_MAP_TEST_ENABLED": "true", "DANDURI_KAKAO_MAP_JS_KEY": TEST_KEY}


class MapTestPageTests(TestCase):
    def setUp(self):
        # Deliberately do not enter the APP lifespan: the test route must not
        # start the unrelated app background verifier or make real requests.
        self.client = TestClient(main.APP, base_url="https://example.test")
        self.addCleanup(self.client.close)

    def get(self, env, path="/map-test", headers=None):
        with patch.dict(os.environ, env, clear=True):
            return self.client.get(path, headers=headers)

    def test_disabled_missing_or_malformed_key_is_generic_uncached_404(self):
        for env in ({}, {"DANDURI_KAKAO_MAP_JS_KEY": TEST_KEY},
                    {"DANDURI_KAKAO_MAP_TEST_ENABLED": "true"},
                    {**ENV, "DANDURI_KAKAO_MAP_TEST_ENABLED": "1"},
                    {**ENV, "DANDURI_KAKAO_MAP_JS_KEY": "<script>alert(1)</script>"},
                    {**ENV, "DANDURI_KAKAO_MAP_JS_KEY": TEST_KEY + "\n"}):
            response = self.get(env)
            self.assertEqual(response.status_code, 404)
            self.assertEqual(response.text, "Not found")
            self.assertNotIn(TEST_KEY, response.text)
            self.assertEqual(response.headers["cache-control"], "no-store")
            self.assertNotIn("set-cookie", response.headers)

    def test_enabled_only_public_map_config_without_app_access(self):
        sentinels = {"DANDURI_DATABASE_URL": "private-db-test-fixture",
                     "KAKAO_REST_API_KEY": "private-rest-test-fixture",
                     "KAKAO_CLIENT_SECRET": "private-oauth-test-fixture"}
        with patch.object(main, "analysis_account", side_effect=AssertionError("unexpected account access")), \
             patch.object(main.couple, "upstream", side_effect=AssertionError("unexpected upstream")), \
             patch.object(main, "transaction", side_effect=AssertionError("unexpected database")), \
             patch.object(main.httpx, "AsyncClient", side_effect=AssertionError("unexpected network")):
            response = self.get({**ENV, **sentinels}, headers={"Cookie": "test=private-cookie-test-fixture",
                                                "Authorization": "Bearer private-auth-test-fixture"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(response.headers["referrer-policy"], "strict-origin")
        self.assertEqual(response.headers["cross-origin-opener-policy"], "same-origin")
        self.assertEqual(response.headers["x-robots-tag"], "noindex, nofollow")
        self.assertEqual(response.headers["permissions-policy"], "geolocation=(), camera=(), microphone=()")
        self.assertNotIn("set-cookie", response.headers)
        self.assertNotIn("access-control-allow-origin", response.headers)
        for secret in [*sentinels.values(), "private-cookie-test-fixture", "private-auth-test-fixture"]:
            self.assertNotIn(secret, response.text)
            self.assertNotIn(secret, str(response.headers))
        self.assertIn("https://dapi.kakao.com/v2/maps/sdk.js?appkey=" + TEST_KEY + "&autoload=false", response.text)
        self.assertEqual(response.text.count(TEST_KEY), 1)
        self.assertNotIn(TEST_KEY, str(response.headers))
        self.assertNotIn("<script src=", response.text)
        self.assertNotIn("<iframe", response.text)
        self.assertNotIn("localStorage", response.text)
        self.assertNotIn("DanduriNative", response.text)
        self.assertNotIn("document.cookie", response.text)

    def test_actual_http_policy_has_opaque_sandbox_and_fresh_nonce(self):
        response = self.get(ENV)
        second = self.get(ENV)
        csp = response.headers["content-security-policy"]
        policies = {part.strip().split()[0]: part.strip().split()[1:] for part in csp.split(";") if part.strip()}
        self.assertEqual(policies["sandbox"], ["allow-scripts"])
        self.assertEqual(policies["default-src"], ["'none'"])
        self.assertEqual(policies["connect-src"], map_test._KAKAO.split())
        for directive in ("frame-src", "worker-src", "base-uri", "form-action", "frame-ancestors", "object-src"):
            self.assertEqual(policies[directive], ["'none'"])
        nonce = re.search(r'<script nonce="([A-Za-z0-9_-]+)">', response.text).group(1)
        self.assertEqual(policies["script-src"], [f"'nonce-{nonce}'", *map_test._KAKAO.split()])
        self.assertNotIn("'self'", csp)
        self.assertNotIn("unsafe-eval", csp)
        self.assertNotIn("allow-same-origin", csp)
        self.assertNotIn(nonce, second.text)

    def test_query_and_mutation_rejected_without_key_and_app_assets_identical(self):
        response = self.get(ENV, "/map-test?key=not-accepted")
        self.assertEqual(response.status_code, 404)
        self.assertNotIn(TEST_KEY, response.text)
        self.assertNotIn("not-accepted", response.text)
        with patch.dict(os.environ, ENV, clear=True):
            response = self.client.post("/map-test", json={"key": "not-accepted"})
            self.assertEqual(response.status_code, 405)
            self.assertNotIn(TEST_KEY, response.text)
        for route in ("/health", "/together/", "/together/shell-assets.js"):
            before, after = self.get({}, route), self.get(ENV, route)
            self.assertEqual(before.status_code, after.status_code)
            self.assertEqual(before.content, after.content)
            self.assertNotIn(TEST_KEY.encode(), after.content)
