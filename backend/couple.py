"""Same-origin access to the existing private couple service."""

import json
import re
from http.cookies import SimpleCookie

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

ORIGIN = "https://ohu-collect-seoul.pithyemu2.chatgpt.site"
UPSTREAM_COOKIE = "__Host-danduri-session"
COOKIE = "__Host-danduri_couple"
TOKEN = re.compile(r"[a-f0-9]{48}")
WRITE_ACTIONS = {"passwordLogin", "logout", "invite", "join", "heart", "plan"}
router = APIRouter()


def same_origin(request):
    if request.headers.get("origin") != "https://" + request.url.netloc:
        raise HTTPException(403, "invalid_origin")


def session_token(request):
    value = request.cookies.get(COOKIE, "")
    return value if TOKEN.fullmatch(value) else ""


async def upstream(token, payload=None, summary=False):
    headers = {"Accept": "application/json"}
    if token:
        headers["Cookie"] = f"{UPSTREAM_COOKIE}={token}"
    try:
        async with httpx.AsyncClient(timeout=18, follow_redirects=False) as client:
            if payload is None:
                return await client.get(ORIGIN + "/api/duo", headers=headers,
                                        params={"session": "1"} if summary else None)
            headers["Origin"] = ORIGIN
            return await client.post(ORIGIN + "/api/duo", json=payload, headers=headers)
    except httpx.HTTPError:
        raise HTTPException(503, "couple_unavailable") from None


@router.api_route("/v1/couple", methods=["GET", "POST"])
async def couple(request: Request):
    payload = None
    if request.method == "POST":
        same_origin(request)
        try:
            body = bytearray()
            async for chunk in request.stream():
                if len(body) + len(chunk) > 32_000:
                    raise HTTPException(413, "input_too_large")
                body.extend(chunk)
            payload = json.loads(body)
        except (ValueError, UnicodeError):
            raise HTTPException(422, "invalid_input") from None
        if not isinstance(payload, dict) or not isinstance(payload.get("action"), str) or payload["action"] not in WRITE_ACTIONS:
            raise HTTPException(422, "invalid_action")
    result = await upstream(session_token(request), payload)
    if not result.headers.get("content-type", "").startswith("application/json"):
        raise HTTPException(503, "couple_unavailable")
    response = Response(result.content, status_code=result.status_code, media_type="application/json",
                        headers={"Cache-Control": "no-store"})
    if payload and result.is_success:
        action = payload["action"]
        if action == "passwordLogin":
            received = SimpleCookie(result.headers.get("set-cookie", ""))
            session = received.get(UPSTREAM_COOKIE)
            if not session or not TOKEN.fullmatch(session.value):
                raise HTTPException(502, "missing_session")
            response.set_cookie(COOKIE, session.value, max_age=30 * 86400, secure=True, httponly=True, samesite="strict")
        elif action == "logout":
            response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")
    return response
