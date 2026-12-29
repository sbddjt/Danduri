import os
import secrets
import unittest
from time import time
from urllib.parse import parse_qs, urlsplit
from unittest.mock import AsyncMock, patch

import httpx
import rsa
from jose import JWTError, jwt
from jose.utils import long_to_base64
from fastapi import FastAPI
from fastapi.testclient import TestClient

from . import couple, social


class SocialFlow(unittest.TestCase):
    def setUp(self):
        self.client_id = "google-test"
        self.invite = secrets.token_urlsafe(32)
        self.env = patch.dict(os.environ, {
            "DANDURI_SOCIAL_SECRET": "c" * 64,
            "DANDURI_SOCIAL_PROVIDERS": "google",
            "DANDURI_GOOGLE_CLIENT_ID": self.client_id,
            "DANDURI_GOOGLE_CLIENT_SECRET": "test-only",
            "DANDURI_SOCIAL_ENROLLMENT_DIGESTS": social.digest(self.invite),
        }, clear=True)
        self.env.start()
        self.addCleanup(self.env.stop)
        app = FastAPI()
        app.include_router(social.router)
        app.include_router(couple.router)
        self.client = TestClient(app, base_url=social.ORIGIN, follow_redirects=False)
        self.addCleanup(self.client.close)
        self.identity = {"provider": "google", "identity": social.digest("subject"),
                         "nickname": "테스터", "avatar": ""}

    def authorize(self, params="", headers=None):
        response = self.client.get("/v1/social/google/start" + params, headers=headers)
        return parse_qs(urlsplit(response.headers["location"]).query)

    def confirm(self, state):
        return self.client.get("/v1/social/google/callback", params={"state": state, "code": "test-auth-code"})

    def test_invalid_state_and_disabled_provider(self):
        query = self.authorize()
        self.assertEqual(query["scope"], ["openid profile"])
        self.assertEqual(query["code_challenge_method"], ["S256"])
        self.assertNotEqual(query["state"], query["nonce"])
        with patch.object(social, "identify", new_callable=AsyncMock) as identity:
            self.assertEqual(self.confirm("bad-state").headers["location"], "/together/?social=error")
            self.assertEqual(self.confirm(query["state"][0]).headers["location"], "/together/?social=error")
            identity.assert_not_called()
        self.assertIn("unavailable", self.client.get("/v1/social/naver/start").headers["location"])

    def test_login_options_require_release_gate_and_ready_d1(self):
        env = {"DANDURI_KAKAO_CLIENT_ID": "test-kakao", "DANDURI_KAKAO_CLIENT_SECRET": "test-only"}
        with patch.dict(os.environ, env), patch.object(social,"bridge",AsyncMock(return_value=social.BridgeReply({"ready":False}))) as bridge:
            headers={"Origin":social.ORIGIN}
            payload={"action":"socialOptions"}
            self.assertEqual(self.client.post("/v1/couple",json=payload,headers=headers).json()["providers"],[])
            bridge.return_value=social.BridgeReply({"ready":True})
            self.assertEqual(self.client.post("/v1/couple",json=payload,headers=headers).json()["providers"],["google"])
            with patch.dict(os.environ, {"DANDURI_SOCIAL_PROVIDERS":"kakao"}):
                self.assertEqual(self.client.post("/v1/couple",json=payload,headers=headers).json()["providers"],["kakao"])

    def test_cancel_is_distinguished_from_provider_error_and_bad_state(self):
        for error, matching, result in (
                ("access_denied", True, "canceled"), ("server_error", True, "error"),
                ("access_denied", False, "error")):
            with self.subTest(error=error, matching=matching):
                flow = self.authorize()
                reply = self.client.get("/v1/social/google/callback", params={
                    "state": flow["state"][0] if matching else "mismatch", "error": error})
                self.assertEqual(reply.headers["location"], f"/together/?social={result}")

    def test_pasted_settings_and_safe_startup_diagnostics(self):
        extras = {"DANDURI_KAKAO_CLIENT_ID": "  sample-client  ", "DANDURI_KAKAO_CLIENT_SECRET": "  sample-secret  ",
                  "DANDURI_SOCIAL_SECRET": " " + "c" * 64 + "\r\n", "DANDURI_SOCIAL_PROVIDERS": " kakao "}
        with patch.dict(os.environ, extras), self.assertLogs("uvicorn.error", level="INFO") as log:
            self.assertEqual(social.enabled(), ["kakao"])
            social.log_configuration()
        self.assertIn("bridge_key=valid_format", log.output[0])
        self.assertNotIn("sample", log.output[0])
        self.assertNotIn("c" * 64, log.output[0])

    def test_signup_requires_consent_without_enrollment_code(self):
        with patch.object(social, "identify", AsyncMock(return_value=self.identity)), patch.object(
                social, "bridge", AsyncMock(side_effect=[social.BridgeReply({"missing": True}, ""), social.BridgeReply({"ok": True}, "a" * 48)])) as bridge:
            query = self.authorize()
            self.assertIn("continue", self.confirm(query["state"][0]).headers["location"])
            profile = self.client.get("/v1/social/profile").json()
            self.assertFalse(profile["existing"])
            self.assertNotIn("identity", profile)
            path = "/v1/social/finish"
            data = {"nickname": "우리"}
            self.assertEqual(self.client.post(path, json=data).status_code, 403)
            headers = {"Origin": social.ORIGIN}
            self.assertEqual(self.client.post(path, json=data, headers=headers).status_code, 422)
            data["consent"] = social.CONSENT
            response = self.client.post(path, json=data, headers=headers)
            self.assertTrue(response.json()["ok"])
            self.assertEqual(self.client.cookies.get(couple.COOKIE), "a" * 48)
            self.assertEqual(bridge.await_count, 2)
            self.assertNotIn("enrollment", bridge.call_args.args[1])
            self.assertEqual(self.client.post(path, json=data, headers=headers).status_code, 401)

    def test_couple_invitation_waits_through_oauth_without_joining(self):
        code="b"*48
        path="/v1/social/couple-invitation"
        headers={"Origin":social.ORIGIN}
        self.assertEqual(self.client.post(path,json={"invite":code}).status_code,403)
        self.assertEqual(self.client.post(path,json={"invite":code},headers=headers).status_code,200)
        cookie=self.client.post(path,json={"invite":code},headers=headers).headers["set-cookie"]
        self.assertIn("HttpOnly",cookie)
        self.assertIn("Max-Age=172800",cookie)
        with patch.object(social,"identify",AsyncMock(return_value=self.identity)), patch.object(
                social,"bridge",AsyncMock(side_effect=[social.BridgeReply({"missing":True}, ""),social.BridgeReply({"ok":True}, "e"*48)])) as bridge:
            flow=self.authorize()
            self.assertIn("continue",self.confirm(flow["state"][0]).headers["location"])
            self.assertEqual(self.client.get(path).json()["invite"],code)
            self.assertEqual(self.client.post("/v1/social/finish",json={"nickname":"우리","consent":social.CONSENT},
                                             headers=headers).status_code,200)
            self.assertEqual(self.client.get(path).json()["invite"],code)
            self.assertEqual([call.args[0] for call in bridge.await_args_list],["login","signup"])
        self.assertEqual(self.client.delete(path,headers=headers).status_code,200)
        self.assertEqual(self.client.get(path).json()["invite"],"")

    def test_existing_login_resumes_received_invite_without_signing_up(self):
        headers = {"Origin": social.ORIGIN}
        path = "/v1/social/couple-invitation"
        code = "b" * 48
        self.assertEqual(self.client.post("/v1/couple", headers=headers,
                         json={"action": "socialInvitePreview", "code": code}).json()["error"], "unauthorized")
        self.client.post(path, headers=headers, json={"invite": code})
        with patch.object(social, "identify", AsyncMock(return_value=self.identity)), patch.object(
                social, "bridge", AsyncMock(side_effect=[social.BridgeReply({"ok": True}, "e" * 48),
                                                        social.BridgeReply({"ok": True, "nickname": "초대한 사람"}, "")])) as bridge:
            state = self.authorize()["state"][0]
            self.assertEqual(self.confirm(state).headers["location"], "/together/?social=done")
            self.assertEqual(self.client.get(path).json()["invite"], code)
            reply = self.client.post("/v1/couple", headers=headers, json={"action": "socialInvitePreview", "code": code})
            self.assertEqual(reply.json()["nickname"], "초대한 사람")
            self.assertEqual([call.args[0] for call in bridge.await_args_list], ["login", "preview"])

    def test_link_rechecks_exact_existing_session(self):
        self.client.cookies.set(couple.COOKIE, "e" * 48)
        self.assertEqual(self.authorize("?mode=link"), {"social": ["error"]})
        query = self.authorize("?mode=link", {"Sec-Fetch-Site": "same-origin"})
        with patch.object(social, "identify", AsyncMock(return_value=self.identity)), patch.object(
                social, "bridge", AsyncMock(return_value=social.BridgeReply({"ok": True}))) as bridge:
            self.assertIn("continue", self.confirm(query["state"][0]).headers["location"])
            self.client.cookies.set(couple.COOKIE, "f" * 48)
            headers = {"Origin": social.ORIGIN}
            self.assertEqual(self.client.post("/v1/social/finish", json={"consent": social.CONSENT},
                                             headers=headers).status_code, 403)
            self.client.cookies.set(couple.COOKIE, "e" * 48)
            self.assertTrue(self.client.post("/v1/social/finish", json={"consent": social.CONSENT},
                                            headers=headers).json()["ok"])
            self.assertEqual(bridge.call_args.args[-1], "e" * 48)

    def test_native_return_card(self):
        grant = "ab" * 24
        reply = social.native_return(grant)
        html = reply.body.decode()
        self.assertEqual(reply.headers["cache-control"], "no-store")
        self.assertEqual(reply.headers["referrer-policy"], "no-referrer")
        self.assertEqual(html.count(grant), 1)
        self.assertIn(f'href="danduri-auth://return/session?code={grant}"', html)
        self.assertNotIn("<script", html)
        with self.assertRaises(social.HTTPException):
            social.native_return(grant + '"')

    def test_native_redeem_sets_app_cookie(self):
        with patch.object(social, "bridge", AsyncMock(return_value=social.BridgeReply({"ok": True}, "d" * 48))):
            response = self.client.post("/v1/couple", headers={"Origin": social.ORIGIN},
                                        json={"action": "socialRedeem", "code": "a" * 48, "verifier": "b" * 48})
            self.assertEqual(response.json(), {"ok": True})
            self.assertEqual(self.client.cookies.get(couple.COOKIE), "d" * 48)


class SignedIdentity(unittest.IsolatedAsyncioTestCase):
    async def test_kakao_signed_profile_keeps_optional_nickname_and_secure_photo(self):
        public, key = rsa.newkeys(1024)
        jwk = {"kty":"RSA","n":long_to_base64(public.n).decode(),
               "e":long_to_base64(public.e).decode(),"kid":"kakao-test"}
        claims = {"sub":"kakao-person","iss":"https://kauth.kakao.com","aud":"kakao-web",
                  "exp":int(time())+300,"iat":int(time()),"nonce":"browser-kakao",
                  "nickname":"두리","picture":"http://k.kakaocdn.net/profile.png",
                  "email":"ignored@example.test"}
        async_client = httpx.AsyncClient
        def exchange(request):
            self.assertEqual(request.url.host,"kauth.kakao.com")
            if request.url.path=="/oauth/token":
                self.assertIn(b"client_secret=test-only",request.content)
                self.assertIn(b"code_verifier=verifier",request.content)
                return httpx.Response(200,json={"id_token":jwt.encode(claims,key.save_pkcs1(),
                                      algorithm="RS256",headers={"kid":"kakao-test"})})
            return httpx.Response(200,json={"keys":[jwk]})
        with patch.object(social,"credentials",return_value=("kakao-web","test-only")), patch.object(
                social.httpx,"AsyncClient",side_effect=lambda **kw:async_client(transport=httpx.MockTransport(exchange),**kw)):
            flow={"verifier":"verifier","nonce":"browser-kakao"}
            profile=await social.identify("kakao","code",flow)
            self.assertEqual(profile["nickname"],"두리")
            self.assertEqual(profile["avatar"],"https://k.kakaocdn.net/profile.png")
            self.assertNotIn("email",profile)
            del claims["nickname"],claims["picture"]
            profile=await social.identify("kakao","code",flow)
            self.assertEqual((profile["nickname"],profile["avatar"]),("",""))

    async def test_rsa_signature_audience_and_nonce(self):
        public, key = rsa.newkeys(1024)
        jwk = {"kty": "RSA", "n": long_to_base64(public.n).decode(),
               "e": long_to_base64(public.e).decode(), "kid": "test-key"}
        claims = {"sub": "verified-person", "iss": "https://accounts.google.com", "aud": "web-client",
                  "exp": int(time()) + 300, "iat": int(time()), "nonce": "browser-nonce"}
        async_client = httpx.AsyncClient

        async def exchange(request):
            if request.url.host == "oauth2.googleapis.com":
                self.assertIn(b"code_verifier=test-only", request.content)
                return httpx.Response(200, json={"id_token": jwt.encode(claims, key.save_pkcs1(), algorithm="RS256",
                                                                      headers={"kid": "test-key"})})
            self.assertEqual(request.url.host, "www.googleapis.com")
            return httpx.Response(200, json={"keys": [jwk]})

        with patch.object(social, "credentials", return_value=("web-client", "secret")), patch.object(
                social.httpx, "AsyncClient", side_effect=lambda **kw: async_client(transport=httpx.MockTransport(exchange), **kw)):
            flow = {"verifier": "test-only", "nonce": "browser-nonce"}
            user = await social.identify("google", "code", flow)
            self.assertEqual(user["identity"], social.digest("google:web-client:verified-person"))
            with self.assertRaises(ValueError):
                await social.identify("google", "code", {**flow, "nonce": "wrong-nonce"})
            claims["aud"] = "attacker-client"
            with self.assertRaises(JWTError):
                await social.identify("google", "code", flow)
