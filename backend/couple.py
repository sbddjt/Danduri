"""Same-origin access to the existing private couple service."""

import json
import asyncio
import logging
import re

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from . import posts

ORIGIN = "https://ohu-collect-seoul.pithyemu2.chatgpt.site"
UPSTREAM_COOKIE = "__Host-danduri-session"
COOKIE = "__Host-danduri_couple"
TOKEN = re.compile(r"[a-f0-9]{48}")
SESSION_HEADER = re.compile(r"(?:^|,)\s*" + re.escape(UPSTREAM_COOKIE) + r"=([a-f0-9]{48})(?=\s*(?:;|,|$))")
LOGGER = logging.getLogger("uvicorn.error")
SOCIAL_ACTIONS = {"socialOptions", "socialRedeem", "socialManage", "socialUnlink", "socialInvitePreview"}
WRITE_ACTIONS = {"passwordLogin", "logout", "invite", "join", "heart", "plan", "deletePlan",
                 "nickname", "leave", "deleteAccount", posts.LIST, posts.SAVE} | SOCIAL_ACTIONS
router = APIRouter()


def same_origin(request):
    if request.headers.get("origin") != "https://" + request.url.netloc:
        raise HTTPException(403, "invalid_origin")


def session_token(request):
    value = request.cookies.get(COOKIE, "")
    return value if TOKEN.fullmatch(value) else ""


def upstream_session_token(response):
    # Gateways can forward multiple Set-Cookie headers separately or coalesce them.
    tokens = {match.group(1) for line in response.headers.get_list("set-cookie")
              for match in SESSION_HEADER.finditer(line)}
    return next(iter(tokens)) if len(tokens) == 1 else ""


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
        confirmation = {"deleteAccount": "계정 삭제", "leave": "연결 해제"}.get(payload["action"])
        if confirmation and payload.get("confirm") != confirmation:
            raise HTTPException(422, "confirmation_required")
    token = session_token(request)
    if payload and payload["action"] in SOCIAL_ACTIONS:
        from . import social
        response = Response(media_type="application/json", headers={"Cache-Control": "no-store"})
        data = await social.account_action(payload, token, response)
        response.body = json.dumps(data, ensure_ascii=False).encode()
        response.headers["Content-Length"] = str(len(response.body))
        return response
    if payload and payload["action"] in {posts.LIST, posts.SAVE}:
        if not token:
            raise HTTPException(401, "unauthorized")
        identity = await upstream(token)
        space = posts.member_space(identity)
        result = await asyncio.to_thread(posts.handle, request.app.state.post_target(),
                                         request.app.state.post_catalog, space, payload)
        return Response(json.dumps(result, ensure_ascii=False), media_type="application/json",
                        headers={"Cache-Control": "no-store"})
    result = await upstream(token, payload)
    if not result.headers.get("content-type", "").startswith("application/json"):
        raise HTTPException(503, "couple_unavailable")
    response = Response(result.content, status_code=result.status_code, media_type="application/json",
                        headers={"Cache-Control": "no-store"})
    if payload and result.is_success:
        action = payload["action"]
        if action == "passwordLogin":
            session = upstream_session_token(result)
            if not session:
                LOGGER.warning("Couple login response contained no unique valid session cookie (%d Set-Cookie headers)",
                               len(result.headers.get_list("set-cookie")))
                raise HTTPException(502, "missing_session")
            response.set_cookie(COOKIE, session, max_age=30 * 86400, secure=True, httponly=True, samesite="strict")
        elif action in {"logout", "deleteAccount"}:
            response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")
    return response
