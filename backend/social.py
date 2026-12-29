"""Private enrollment and provider authentication for the existing couple service."""

import base64
import hashlib
from dataclasses import dataclass
import hmac
import json
import logging
import os
import re
import secrets
import time
from urllib.parse import urlencode, urlsplit

import httpx
from jose import jwt
from jose.exceptions import JOSEError
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse

from . import couple

router = APIRouter(prefix="/v1/social")
ORIGIN = "https://danduri-analysis-beta.onrender.com"
STATE = "__Host-danduri_oauth"
PROFILE = "__Host-danduri_enrollment"
INVITE = "__Host-danduri_couple_invite"
PROVIDERS = {
    "google": ("https://accounts.google.com/o/oauth2/v2/auth", "https://oauth2.googleapis.com/token",
               "https://accounts.google.com", "https://www.googleapis.com/oauth2/v3/certs", "openid profile"),
    "kakao": ("https://kauth.kakao.com/oauth/authorize", "https://kauth.kakao.com/oauth/token",
              "https://kauth.kakao.com", "https://kauth.kakao.com/.well-known/jwks.json", ""),
    "naver": ("https://nid.naver.com/oauth2.0/authorize", "https://nid.naver.com/oauth2.0/token", "", "", ""),
}
SAFE_HEADERS = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}
CONSENT = "2026-12-social-v1"
HEX = re.compile("[0-9a-f]{64}")
LOGGER = logging.getLogger("uvicorn.error")


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def setting(name):
    return os.getenv(name, "").strip()


def enabled():
    if not HEX.fullmatch(setting("DANDURI_SOCIAL_SECRET")):
        return []
    released = {name.strip() for name in setting("DANDURI_SOCIAL_PROVIDERS").split(",")}
    return [name for name in PROVIDERS if name in released and all(credentials(name))]


def log_configuration():
    bridge_key = setting("DANDURI_SOCIAL_SECRET")
    selected = "kakao" in {name.strip() for name in setting("DANDURI_SOCIAL_PROVIDERS").split(",")}
    client_id, secret = credentials("kakao")
    LOGGER.info("social_config kakao_selected=%s kakao_client_id_set=%s kakao_client_secret_set=%s bridge_key=%s",
                selected, bool(client_id), bool(secret),
                "valid_format" if HEX.fullmatch(bridge_key) else ("invalid_format" if bridge_key else "missing"))


def signed(value):
    return hmac.new(bytes.fromhex(setting("DANDURI_SOCIAL_SECRET")), value, "sha256").hexdigest()


def seal(value):
    raw = base64.urlsafe_b64encode(json.dumps(value, separators=(",", ":")).encode()).rstrip(b"=")
    return raw.decode() + "." + signed(raw)


def unseal(raw):
    try:
        if len(raw) > 4096:
            return {}
        value, mac = raw.split(".", 1)
        if hmac.compare_digest(signed(value.encode()), mac):
            data = json.loads(base64.urlsafe_b64decode(value + "=" * (-len(value) % 4)))
            if time.time() < data["until"]:
                return data
    except (KeyError, ValueError, TypeError):
        pass
    return {}


def set_flow(response, key, value):
    response.set_cookie(key, seal({**value, "until": int(time.time()) + 600}), max_age=600,
                        secure=True, httponly=True, samesite="lax")


def clear_flow(response, key):
    response.delete_cookie(key, secure=True, httponly=True, samesite="lax")


async def read_json(request):
    raw = bytearray()
    async for part in request.stream():
        if len(raw) + len(part) > 4096:
            raise HTTPException(413, "input_too_large")
        raw.extend(part)
    try:
        data = json.loads(raw)
    except ValueError:
        raise HTTPException(422, "invalid_input") from None
    if not isinstance(data, dict):
        raise HTTPException(422, "invalid_input")
    return data


def result(target):
    return RedirectResponse("/together/?social=" + target, status_code=303, headers=SAFE_HEADERS)


@dataclass(frozen=True)
class BridgeReply:
    data: dict
    token: str = ""
    status: int = 200
    retry_after: str = ""

    def apply(self, response):
        response.status_code = self.status
        if self.retry_after:
            response.headers["Retry-After"] = self.retry_after
        return self.data


async def bridge(action, data, token=""):
    raw = json.dumps({"action": action, **data}, ensure_ascii=False, separators=(",", ":")).encode()
    stamp = str(int(time.time()))
    headers = {"Content-Type": "application/json", "X-Danduri-Bridge-Time": stamp,
               "X-Danduri-Bridge-Mac": signed((stamp + "." + digest(token) + ".").encode() + raw)}
    if token:
        headers["Cookie"] = f"{couple.UPSTREAM_COOKIE}={token}"
    try:
        async with httpx.AsyncClient(timeout=18) as client:
            response = await client.post(couple.ORIGIN + "/api/duo/social", content=raw, headers=headers)
        data = response.json()
        if isinstance(data, dict) and (response.is_success or 400 <= response.status_code < 500):
            delay = response.headers.get("Retry-After", "") if response.status_code == 429 else ""
            return BridgeReply(data, couple.upstream_session_token(response) if response.is_success else "",
                               response.status_code, delay if delay.isascii() and delay.isdecimal() else "")
    except (httpx.HTTPError, ValueError):
        pass
    raise HTTPException(503, "social_unavailable")


def credentials(name):
    prefix = "DANDURI_" + name.upper()
    return setting(prefix + "_CLIENT_ID"), setting(prefix + "_CLIENT_SECRET")


def redirect_uri(name):
    return ORIGIN + "/v1/social/" + name + "/callback"


@router.get("/{provider}/start")
async def start(request: Request, provider: str, mode: str = "login", native: str = ""):
    if provider not in enabled() or mode not in ("login", "link"):
        return result("unavailable")
    existing = couple.session_token(request)
    if mode == "link" and (not existing or native or request.headers.get("sec-fetch-site") != "same-origin"):
        return result("error")
    if native and not HEX.fullmatch(native):
        return result("error")
    state, verifier, nonce = (secrets.token_urlsafe(32) for _ in range(3))
    authorize, _, _, _, scope = PROVIDERS[provider]
    params = {"client_id": credentials(provider)[0], "response_type": "code", "state": state,
              "redirect_uri": redirect_uri(provider)}
    if provider != "naver":
        params.update(nonce=nonce, code_challenge_method="S256",
                      code_challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("="))
    if scope:
        params["scope"] = scope
    if mode == "link" and provider == "google":
        params["prompt"] = "select_account"
    response = RedirectResponse(authorize + "?" + urlencode(params), headers=SAFE_HEADERS)
    set_flow(response, STATE, {"provider": provider, "state": state, "verifier": verifier,
                              "nonce": nonce, "existing": digest(existing) if mode == "link" else "", "native": native})
    clear_flow(response, PROFILE)
    return response


def avatar_url(value):
    try:
        url = urlsplit(value)
        host = url.hostname or ""
        if url.scheme == "http" and host.endswith(".kakaocdn.net") and url.netloc == host:
            url = url._replace(scheme="https")
        if (len(value) <= 400 and url.scheme == "https" and url.netloc == host and
                any(host.endswith(domain) for domain in (".googleusercontent.com", ".kakaocdn.net", ".pstatic.net"))):
            return url.geturl()
    except (TypeError, ValueError):
        pass
    return ""


async def identify(provider, code, flow):
    _, endpoint, issuer, jwks, _ = PROVIDERS[provider]
    client_id, secret = credentials(provider)
    params = {"grant_type": "authorization_code", "code": code, "client_id": client_id,
              "client_secret": secret, "redirect_uri": redirect_uri(provider)}
    if provider != "naver":
        params["code_verifier"] = flow["verifier"]
    else:
        params["state"] = flow["state"]
    async with httpx.AsyncClient(timeout=10) as client:
        token_response = await client.post(endpoint, data=params)
        token_response.raise_for_status()
        tokens = token_response.json()
        if provider == "naver":
            profile = await client.get("https://openapi.naver.com/v1/nid/me",
                                       headers={"Authorization": "Bearer " + tokens["access_token"]})
            profile.raise_for_status()
            response = profile.json()
            if response.get("resultcode") != "00":
                raise ValueError("profile")
            user = response["response"]
            subject, nickname, avatar = user["id"], user.get("nickname"), user.get("profile_image")
        else:
            encoded = tokens["id_token"]
            header = jwt.get_unverified_header(encoded)
            keys = await client.get(jwks)
            keys.raise_for_status()
            matches = [key for key in keys.json()["keys"] if key["kid"] == header.get("kid")]
            if header.get("alg") != "RS256" or len(matches) != 1 or matches[0].get("kty") != "RSA":
                raise ValueError("signature")
            issuers = [issuer, "accounts.google.com"] if provider == "google" else issuer
            user = jwt.decode(encoded, matches[0], algorithms=["RS256"], issuer=issuers, audience=client_id,
                              options={**dict.fromkeys(("require_sub", "require_iss", "require_aud",
                                                       "require_exp", "require_iat"), True), "leeway": 15})
            nonce = user.get("nonce")
            if (not isinstance(nonce, str) or not nonce.isascii() or not hmac.compare_digest(nonce, flow["nonce"]) or
                    user.get("azp", client_id) != client_id or int(user["iat"]) > time.time() + 15):
                raise ValueError("nonce")
            subject, nickname, avatar = user["sub"], user.get("nickname") or user.get("given_name"), user.get("picture")
    if not isinstance(subject, str) or not 1 <= len(subject) <= 255:
        raise ValueError("subject")
    return {"provider": provider, "identity": digest(provider + ":" + client_id + ":" + subject),
            "nickname": nickname.strip()[:20] if isinstance(nickname, str) else "",
            "avatar": avatar_url(avatar) if isinstance(avatar, str) else ""}


def session_cookie(response, token):
    response.set_cookie(couple.COOKIE, token, max_age=30 * 86400,
                        secure=True, httponly=True, samesite="strict")


def native_return(grant):
    if not couple.TOKEN.fullmatch(grant):
        raise HTTPException(502, "social_unavailable")
    return HTMLResponse(
        """<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>단둘이 로그인</title>
<style>
* { box-sizing:border-box }
body {
  margin:0; min-height:100vh; min-height:100dvh; display:flex;
  padding:calc(20px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right))
          calc(20px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));
  background:linear-gradient(#fff8fb,#ffe9e2); color:#392036;
  font:1rem/1.5 system-ui,sans-serif; word-break:keep-all; overflow-wrap:anywhere;
}
main {
  width:100%; max-width:25rem; margin:auto; padding:32px 20px 20px;
  background:white; border-radius:24px; text-align:center; box-shadow:0 8px 32px #75324a0d;
}
svg { display:block; margin:auto; width:60px; height:auto }
h1 { margin:18px 0 8px; font-size:1.55rem; line-height:1.3 }
p { margin:0 0 26px; color:#684e60 }
a {
  display:grid; place-items:center; min-height:56px; padding:14px 10px;
  background:#a52250; border-radius:16px; color:white; text-decoration:none;
  font-weight:700; font-size:1.0625rem;
}
a:focus-visible { outline:3px solid #442843; outline-offset:4px }
a:active { background:#791638 }
</style></head>
<body><main>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 10 90 80" width="90" height="80" role="img" aria-label="단둘이"><title>단둘이</title><g fill-rule="evenodd"><path fill="#442843" d="M42.6 75.1C29.6 67.2 15 54.5 11.1 43.2C7.2 31.8 12.4 20.7 23.7 17.2C33.6 14.1 43.4 18.2 48.2 26.7C51.8 32.6 53.9 37.3 53.3 42.4C52.5 49.7 49.4 55.5 47.3 62.2C46.1 66.4 45.9 69.9 45.6 73.3C45.5 75.3 44.2 76.1 42.6 75.1Z M37.8 35.8a7.2 7.2 0 1 0-14.4 0a7.2 7.2 0 1 0 14.4 0Z"/><path fill="#AE3A66" d="M48.5 79.3C48.6 65.4 48.4 50.4 52.1 36.4C55.8 22.2 65.1 15.4 75.5 17.8C88.6 20.8 94.5 32.4 90.6 45.1C86.2 59.3 68.8 74.7 53.9 83.2C50.7 85.0 48.5 83.2 48.5 79.3Z M78.1 36.6a7.2 7.2 0 1 0-14.4 0a7.2 7.2 0 1 0 14.4 0Z"/></g></svg>
<h1>로그인했어요</h1>
<p>앱으로 돌아가면<br>단둘이를 이어서 쓸 수 있어요.</p>
<a href="danduri-auth://return/session?code=""" + grant +
        '">단둘이 앱으로 돌아가기</a></main></body></html>', headers=SAFE_HEADERS)


@router.get("/{provider}/callback")
async def callback(request: Request, provider: str):
    response = result("error")
    if provider in enabled():
        flow = unseal(request.cookies.get(STATE, ""))
        state, code = request.query_params.get("state", ""), request.query_params.get("code", "")
        if (flow.get("provider") == provider and state and state.isascii() and
                hmac.compare_digest(flow["state"], state) and 0 < len(code) <= 2048):
            try:
                identity = await identify(provider, code, flow)
                reply = BridgeReply({"missing": True}) if flow["existing"] else await bridge(
                    "login", {**identity, "native": flow["native"]})
                info, token = reply.data, reply.token
                if reply.status >= 400:
                    info = {}
                if token:
                    response = result("done")
                    session_cookie(response, token)
                elif info.get("grant"):
                    response = native_return(info["grant"])
                elif info.get("missing"):
                    set_flow(response := result("continue"), PROFILE, {**identity, "flow": digest(state),
                             "existing": flow["existing"], "native": flow["native"]})
            except (httpx.HTTPError, ValueError, TypeError, KeyError, HTTPException, JOSEError):
                pass
        elif (flow.get("provider") == provider and state == flow.get("state") and
              request.query_params.get("error") == "access_denied"):
            response = result("canceled")
    clear_flow(response, STATE)
    return response


@router.get("/profile")
async def profile(request: Request):
    value = unseal(request.cookies.get(PROFILE, "")) if enabled() else {}
    return JSONResponse({**{key: value.get(key, "") for key in ("nickname", "avatar", "provider")},
                         "existing": bool(value.get("existing"))},
                        headers=SAFE_HEADERS)


@router.api_route("/couple-invitation", methods=["GET", "POST", "DELETE"])
async def couple_invitation(request: Request):
    if not enabled():
        return JSONResponse({}, headers=SAFE_HEADERS)
    if request.method == "GET":
        value = unseal(request.cookies.get(INVITE, "")).get("invite", "")
        return JSONResponse({"invite": value}, headers=SAFE_HEADERS)
    couple.same_origin(request)
    response = JSONResponse({"ok": True}, headers=SAFE_HEADERS)
    if request.method == "DELETE":
        clear_flow(response, INVITE)
    else:
        value = (await read_json(request)).get("invite")
        if not isinstance(value, str) or not couple.TOKEN.fullmatch(value):
            raise HTTPException(422, "invalid_invitation")
        lifetime = 48 * 3600
        response.set_cookie(INVITE, seal({"invite": value, "until": int(time.time()) + lifetime}),
                            max_age=lifetime, secure=True, httponly=True, samesite="lax")
    return response


@router.post("/finish")
async def finish(request: Request):
    couple.same_origin(request)
    if not enabled():
        raise HTTPException(503, "social_unavailable")
    value = unseal(request.cookies.get(PROFILE, ""))
    if value.get("provider") not in enabled():
        raise HTTPException(401, "social_expired")
    data = await read_json(request)
    if data.get("consent") != CONSENT:
        raise HTTPException(422, "consent_required")
    token = couple.session_token(request)
    if value["existing"]:
        if not token or not hmac.compare_digest(digest(token), value["existing"]):
            raise HTTPException(403, "existing_login_required")
        reply = await bridge("link", {**value, "consent": CONSENT}, token)
        response = JSONResponse(reply.data, headers=SAFE_HEADERS)
        data = reply.apply(response)
    else:
        nickname = data.get("nickname")
        if not isinstance(nickname, str) or not 1 <= len(nickname.strip()) <= 20:
            raise HTTPException(422, "invalid_nickname")
        reply = await bridge("signup", {**value, "nickname": nickname.strip(), "consent": CONSENT,
                                        "avatar": value["avatar"] if data.get("useAvatar") is True else ""})
        response = JSONResponse(reply.data, headers=SAFE_HEADERS)
        data = reply.apply(response)
        if reply.token:
            session_cookie(response, reply.token)
    if data.get("ok"):
        clear_flow(response, PROFILE)
    return response


async def account_action(payload, token, response):
    action = payload["action"]
    if action == "socialOptions":
        providers = enabled()
        if not providers:
            return {"providers": []}
        try:
            reply = await bridge("ready", {})
            return {"providers": providers if reply.status == 200 and reply.data.get("ready") is True else []}
        except HTTPException:
            return {"providers": []}
    if not enabled():
        return BridgeReply({"error": "소셜 로그인을 준비 중이에요."}, status=503).apply(response)
    if action == "socialRedeem":
        code, verifier = payload.get("code"), payload.get("verifier")
        if not all(isinstance(x, str) and couple.TOKEN.fullmatch(x) for x in (code, verifier)):
            return BridgeReply({"error": "로그인을 다시 시작해 주세요."}, status=422).apply(response)
        reply = await bridge("redeem", {"code": code, "verifier": verifier})
        if reply.token:
            session_cookie(response, reply.token)
        return reply.apply(response)
    if not token:
        message = "unauthorized" if action == "socialInvitePreview" else "먼저 로그인해 주세요."
        return BridgeReply({"error": message}, status=401).apply(response)
    if action == "socialManage":
        return (await bridge("manage", {}, token)).apply(response)
    if action == "socialInvitePreview":
        code = payload.get("code")
        if not isinstance(code, str) or not couple.TOKEN.fullmatch(code):
            return BridgeReply({"error": "invalid_invitation"}, status=422).apply(response)
        return (await bridge("preview", {"code": code}, token)).apply(response)
    provider = payload.get("provider")
    if not isinstance(provider, str) or provider not in PROVIDERS:
        return BridgeReply({"error": "로그인 방법을 확인해 주세요."}, status=422).apply(response)
    return (await bridge("unlink", {"provider": provider}, token)).apply(response)
