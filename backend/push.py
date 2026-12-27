"""Deliver leased D1 notifications over FCM HTTP v1 and encrypted Web Push."""

import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import time
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, HTTPException, Request
from jose import jwt

from . import social

router = APIRouter()
LOGGER = logging.getLogger("uvicorn.error")
TOKEN_URL = "https://oauth2.googleapis.com/token"
TEXT = {
    "feedback.new": "새 오류 및 개선 의견이 도착했어요",
    "proposal.new": "함께 가고 싶은 곳이 생겼어요",
    "proposal.accepted": "우리 둘 다 가고 싶은 곳이 생겼어요!",
}
_oauth_lock = asyncio.Lock()
_oauth_token = ""
_oauth_expiry = 0


def client_config():
    # An explicit switch is required on hosted services; local device QA is opt-in
    # through its own credentials and never uses the hosted setting.
    if os.getenv("DANDURI_HOSTED") == "1" and os.getenv("DANDURI_PUSH_ENABLED") != "1":
        return {"webKey": "", "android": False}
    web = os.getenv("DANDURI_VAPID_PUBLIC_KEY", "").strip()
    has_private_key = os.getenv("DANDURI_VAPID_PRIVATE_KEY") or os.getenv("DANDURI_VAPID_CLOUDFLARE_QA") == "1"
    return {
        "webKey": web if (re.fullmatch(r"B[A-Za-z0-9_-]{86}", web)
                          and has_private_key and os.getenv("DANDURI_VAPID_SUBJECT")) else "",
        "android": bool(os.getenv("DANDURI_FCM_SERVICE_ACCOUNT_JSON")),
    }


def allowed_endpoint(value):
    try:
        url = urlsplit(value)
        host = url.hostname or ""
        return (url.scheme == "https" and url.port in (None, 443) and not url.username and not url.password
                and not url.fragment and (host == "web.push.apple.com" or host.endswith(".push.apple.com")
                or host in {"fcm.googleapis.com", "updates.push.services.mozilla.com"}))
    except ValueError:
        return False


async def oauth(client, account):
    global _oauth_token, _oauth_expiry
    async with _oauth_lock:
        now = int(time.time())
        if _oauth_token and _oauth_expiry > now + 60:
            return _oauth_token
        assertion = jwt.encode({
            "iss": account["client_email"], "aud": TOKEN_URL, "iat": now, "exp": now + 3600,
            "scope": "https://www.googleapis.com/auth/firebase.messaging",
        }, account["private_key"], algorithm="RS256")
        response = await client.post(TOKEN_URL, data={
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": assertion,
        })
        response.raise_for_status()
        result = response.json()
        _oauth_token = result["access_token"]
        _oauth_expiry = now + int(result["expires_in"])
        return _oauth_token


def payload(job):
    return {"id": hashlib.sha256(job["event"].encode()).hexdigest()[:24],
            "kind": job["kind"], "proposal": job["subject"], "space": job["space"],
            "body": TEXT[job["kind"]], "expires": str(job["expires"])}


async def send_android(client, job, ttl):
    account = json.loads(os.environ["DANDURI_FCM_SERVICE_ACCOUNT_JSON"])
    project = account["project_id"]
    if not re.fullmatch(r"[a-z][a-z0-9-]{4,61}[a-z0-9]", project):
        raise ValueError("invalid FCM project")
    access = await oauth(client, account)
    response = await client.post(f"https://fcm.googleapis.com/v1/projects/{project}/messages:send",
        headers={"Authorization": "Bearer " + access},
        json={"message": {"token": job["address"], "data": payload(job),
                          "android": {"priority": "HIGH", "ttl": f"{ttl}s"}}})
    if response.is_success:
        return "sent"
    error = response.json().get("error", {})
    if any(detail.get("errorCode") == "UNREGISTERED" for detail in error.get("details", [])):
        return "gone"
    return "retry"


def send_web(job, ttl, private_key=None):
    from pywebpush import WebPushException, webpush
    from requests import Session

    class NoRedirectSession(Session):
        def post(self, url, data=None, json=None, **kwargs):
            return super().post(url, data=data, json=json, **{**kwargs, "allow_redirects": False})

    if not allowed_endpoint(job["address"]):
        return "drop"
    with NoRedirectSession() as session:
        try:
            response = webpush(
                subscription_info={"endpoint": job["address"], "keys": json.loads(job["data"])},
                data=json.dumps(payload(job), ensure_ascii=False, separators=(",", ":")),
                vapid_private_key=private_key or os.environ["DANDURI_VAPID_PRIVATE_KEY"],
                vapid_claims={"sub": os.environ["DANDURI_VAPID_SUBJECT"]},
                content_encoding="aes128gcm",
                headers={"Topic": payload(job)["id"], "Urgency": "high"},
                ttl=ttl, timeout=8, requests_session=session,
            )
        except WebPushException as error:
            if error.response is not None and error.response.status_code in (404, 410):
                return "gone"
            return "retry"
        return "sent" if 200 <= response.status_code < 300 else "retry"


async def drain():
    config = client_config()
    if not (config["android"] or config["webKey"]):
        return
    try:
        claim = (await social.bridge("pushClaim", {})).data
        if not claim.get("ok"):
            return
        jobs = claim.get("jobs", [])
        private_key = os.getenv("DANDURI_VAPID_PRIVATE_KEY")
        if config["webKey"] and not private_key and any(job["platform"] == "web" for job in jobs):
            try:
                origin = urlsplit(social.couple.ORIGIN)
                if origin.scheme == "https" and (origin.hostname or "").endswith(".workers.dev"):
                    key = (await social.bridge("pushStagingVapid", {})).data.get("privateKey", "")
                    if re.fullmatch(r"[A-Za-z0-9_-]{43}", key):
                        private_key = key
            except Exception:
                LOGGER.info("staging Web Push key unavailable")
        async with httpx.AsyncClient(timeout=8, follow_redirects=False) as client:
            async def deliver(job):
                ttl = (int(job["expires"]) - int(time.time() * 1000)) // 1000
                result = "drop"
                if ttl > 0 and job["kind"] in TEXT:
                    result = "retry"
                    try:
                        if job["platform"] == "android" and config["android"]:
                            result = await send_android(client, job, ttl)
                        if job["platform"] == "web" and config["webKey"] and private_key:
                            result = await asyncio.to_thread(send_web, job, ttl, private_key)
                    except Exception:
                        LOGGER.info("push transport failed for %s", job["platform"])
                try:
                    await social.bridge("pushReceipt", {"device": job["device"], "event": job["event"],
                                        "lease": claim["lease"], "result": result})
                except Exception:
                    LOGGER.info("push receipt unavailable")
            await asyncio.gather(*(deliver(job) for job in jobs))
    except Exception:
        LOGGER.info("push drain unavailable")


@router.post("/v1/push/drain", include_in_schema=False)
async def scheduled_drain(request: Request):
    secret = os.getenv("DANDURI_PUSH_DRAIN_SECRET", "")
    supplied = request.headers.get("Authorization", "")
    if not re.fullmatch(r"[a-f0-9]{64}", secret) or not hmac.compare_digest(
            supplied.encode(), ("Bearer " + secret).encode()):
        raise HTTPException(401, "unauthorized")
    await drain()
    return {"ok": True}
