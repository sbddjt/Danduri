"""Same-origin access to the existing private couple service."""

import asyncio
import base64
import json
import logging
import re

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

import sqlite3

from . import feedback, posts
from .state import StorageUnavailable

ORIGIN = "https://ohu-collect-seoul.pithyemu2.chatgpt.site"
UPSTREAM_COOKIE = "__Host-danduri-session"
COOKIE = "__Host-danduri_couple"
TOKEN = re.compile(r"[a-f0-9]{48}")
SESSION_HEADER = re.compile(r"(?:^|,)\s*" + re.escape(UPSTREAM_COOKIE) + r"=([a-f0-9]{48})(?=\s*(?:;|,|$))")
LOGGER = logging.getLogger("uvicorn.error")
SOCIAL_ACTIONS = {"socialOptions", "socialRedeem", "socialManage", "socialUnlink", "socialInvitePreview"}
WRITE_ACTIONS = {"passwordLogin", "logout", "invite", "join", "heart", "plan", "deletePlan",
                 "relationship", "completePlan", "planMemory", "contribute", "memoryPhoto",
                 "nickname", "leave", "deleteAccount", "personal", "searchCatalog", "nearbyCatalog", "venueSearch", "courseOptions",
                 "submitFeedback", "setProfilePhoto", "resetProfilePhoto", "readProfilePhoto",
                 posts.LIST, posts.SAVE} | SOCIAL_ACTIONS
router = APIRouter()
# Leave most of the 6.5s web search budget for catalog/provider work.
VENUE_AUTH_TIMEOUT = 1.5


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


def verified_catalog_place(catalog, place_id):
    actual = catalog.get(place_id)
    if not actual or actual.get("source") != "SEMAS":
        return None
    verified = {key: actual[key] for key in ("id", "name", "group", "area", "lat", "lng", "address", "source")}
    if actual.get("branch") and actual["branch"] not in actual["name"]:
        verified["name"] += " " + actual["branch"]
    return verified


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


async def signed_account(request):
    token = session_token(request)
    if not token:
        raise HTTPException(401, "unauthorized")
    result = await upstream(token, summary=True)
    if result.status_code >= 500:
        raise HTTPException(503, "couple_unavailable")
    try:
        state = result.json()
    except (ValueError, RecursionError):
        raise HTTPException(503, "couple_unavailable") from None
    if result.status_code != 200 or not isinstance(state, dict) or state.get("signed") is not True:
        raise HTTPException(401, "unauthorized")


async def memory_photo(token, payload):
    if not token:
        raise HTTPException(401, "unauthorized")
    space, part = payload.get("space"), payload.get("part")
    if not isinstance(space, str) or not re.fullmatch(r"[A-Za-z0-9-]{2,80}", space) or \
            not isinstance(part, str) or not re.fullmatch(r"[A-Za-z0-9-]{2,80}~[12](?:~[A-Za-z0-9-]{2,80})?", part):
        raise HTTPException(422, "invalid_photo")
    headers = {"Cookie": f"{UPSTREAM_COOKIE}={token}"}
    try:
        async with httpx.AsyncClient(timeout=18, follow_redirects=False) as client:
            async with client.stream("GET", ORIGIN + "/api/duo", headers=headers,
                                     params={"space": space, "photo": part, "slot": "1"}) as response:
                if response.status_code != 200 or response.headers.get("content-type") != "image/jpeg":
                    raise HTTPException(404, "photo_unavailable")
                data = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(data) + len(chunk) > 330_000:
                        raise HTTPException(404, "photo_unavailable")
                    data.extend(chunk)
    except httpx.HTTPError:
        raise HTTPException(503, "couple_unavailable") from None
    return {"ok": True, "image": "data:image/jpeg;base64," + base64.b64encode(data).decode("ascii")}


@router.api_route("/v1/couple", methods=["GET", "POST"])
async def couple(request: Request):
    payload = None
    if request.method == "POST":
        same_origin(request)
        try:
            body = bytearray()
            async for chunk in request.stream():
                if len(body) + len(chunk) > 450_000:
                    raise HTTPException(413, "input_too_large")
                body.extend(chunk)
            payload = json.loads(body)
        except (ValueError, UnicodeError):
            raise HTTPException(422, "invalid_input") from None
        if not isinstance(payload, dict) or not isinstance(payload.get("action"), str) or payload["action"] not in WRITE_ACTIONS:
            raise HTTPException(422, "invalid_action")
        if len(body) > {"contribute": 450_000, "setProfilePhoto": 68_000}.get(payload["action"], 32_000):
            raise HTTPException(413, "input_too_large")
        confirmation = {"deleteAccount": "계정 삭제", "leave": "연결 해제"}.get(payload["action"])
        if confirmation and payload.get("confirm") != confirmation:
            raise HTTPException(422, "confirmation_required")
    token = session_token(request)
    if payload and payload["action"] == "venueSearch":
        # Like other server-side catalog searches, require a current signed
        # session before any catalog lookup or external quota reservation.
        # Guests can still browse the bundled local index.
        clock = asyncio.get_running_loop()
        deadline = clock.time() + VENUE_AUTH_TIMEOUT
        try:
            async with asyncio.timeout_at(deadline):
                await signed_account(request)
            # Do not release the request even if a slow adapter swallowed
            # timeout cancellation and returned a late signed response.
            if clock.time() >= deadline:
                raise TimeoutError
        except TimeoutError:
            raise HTTPException(503, "couple_unavailable") from None
        from .venue_search import search
        try:
            result = await search(request.app.state.post_catalog, request.app.state.venue_search, payload)
        except ValueError as error:
            raise HTTPException(422, str(error)) from None
        return Response(json.dumps(result, ensure_ascii=False), media_type="application/json",
                        headers={"Cache-Control": "private, no-store"})
    if payload and payload["action"] == "courseOptions":
        from . import main
        try:
            await main.analysis_account(request)
            options = {"allowed": True, "method": "gemini" if main.EXTRACTOR.key else "nearby"}
        except HTTPException as error:
            options = {"allowed": False, "reason": error.detail}
        return Response(json.dumps(options), media_type="application/json", headers={"Cache-Control": "no-store"})
    # Kakao response fields must never enter personal/shared records or plans.
    place_payload = payload.get("place") if payload else None
    stops_payload = payload.get("stops") if payload else None
    if payload and (isinstance(place_payload, dict) and str(place_payload.get("id", "")).startswith("kakao-")
                    or any(str(stop.get("id", "")).startswith("kakao-")
                           for stop in (stops_payload if isinstance(stops_payload, list) else []) if isinstance(stop, dict))):
        raise HTTPException(422, "transient_place_link_only")
    if payload and payload["action"] == "submitFeedback":
        recipient = feedback.owner()
        if not recipient:
            raise HTTPException(503, "feedback_unavailable")
        if not token:
            raise HTTPException(401, "unauthorized")
        identity = await upstream(token)
        try:
            state = identity.json() if identity.is_success else None
            sender = feedback.membership(state)
        except ValueError:
            raise HTTPException(503, "feedback_unavailable") from None
        if not sender:
            raise HTTPException(403, "feedback_unavailable")
        try:
            result, status = await asyncio.to_thread(feedback.submit, request.app.state.post_target(),
                                                     sender, recipient, payload, state.get("nickname"))
        except (StorageUnavailable, sqlite3.Error):
            raise HTTPException(503, "feedback_unavailable") from None
        return Response(json.dumps(result), status_code=status, media_type="application/json",
                        headers={"Cache-Control": "private, no-store"})
    if payload and payload["action"] == "memoryPhoto":
        return Response(json.dumps(await memory_photo(token, payload)), media_type="application/json",
                        headers={"Cache-Control": "private, no-store"})
    if payload and payload["action"] == "searchCatalog":
        q = payload.get("query")
        if not isinstance(q, str) or not 1 <= len(q.strip()) <= 100:
            raise HTTPException(422, "invalid_input")
        await signed_account(request)
        catalog = request.app.state.post_catalog
        search = catalog.search_for_plan if payload.get("scope") == "date" else catalog.match
        places = await asyncio.to_thread(search, " ".join(q.split()))
        return Response(json.dumps({"candidates": places}, ensure_ascii=False), media_type="application/json",
                        headers={"Cache-Control": "no-store"})
    if payload and payload["action"] == "nearbyCatalog":
        lat, lng, group = payload.get("lat"), payload.get("lng"), payload.get("group", "")
        offset = payload.get("offset", 0)
        if (type(lat) not in (int, float) or not -90 <= lat <= 90
                or type(lng) not in (int, float) or not -180 <= lng <= 180
                or group not in ("", "food", "cafe") or type(offset) is not int or offset not in (0, 24, 48)):
            raise HTTPException(422, "invalid_location")
        await signed_account(request)
        catalog = request.app.state.post_catalog
        if not catalog.public:
            raise HTTPException(503, "nearby_unavailable")
        places = await asyncio.to_thread(catalog.nearby_search, round(lat, 3), round(lng, 3), group, offset)
        page = {"candidates": places[:24], "nextOffset": offset + 24 if len(places) > 24 and offset < 48 else None}
        return Response(json.dumps(page, ensure_ascii=False), media_type="application/json",
                        headers={"Cache-Control": "private, no-store"})
    if payload and payload["action"] in {"personal", "heart"}:
        place = payload.get("place")
        place_id = place.get("id") if isinstance(place, dict) else None
        if isinstance(place_id, str) and place_id.startswith("semas-"):
            if not token:
                raise HTTPException(401, "unauthorized")
            verified = await asyncio.to_thread(verified_catalog_place, request.app.state.post_catalog, place_id)
            if not verified:
                raise HTTPException(422, "unknown_place")
            from . import social
            reply = await social.bridge("catalogPlace", {
                "payload": json.dumps({**payload, "place": verified}, ensure_ascii=False, separators=(",", ":"))
            }, token)
            response = Response(json.dumps(reply.data, ensure_ascii=False), media_type="application/json",
                                headers={"Cache-Control": "no-store"})
            reply.apply(response)
            return response
    if payload and payload["action"] == "plan" and isinstance(payload.get("stops"), list):
        stops = payload["stops"]
        if not 1 <= len(stops) <= 10:
            raise HTTPException(422, "invalid_stops")
        ids = [stop["id"] for stop in stops if isinstance(stop, dict) and
               isinstance(stop.get("id"), str) and re.fullmatch(r"semas-[A-Za-z0-9]{1,30}", stop["id"])]
        if ids:
            if not token:
                raise HTTPException(401, "unauthorized")
            catalog = request.app.state.post_catalog
            resolved = await asyncio.to_thread(lambda: [verified_catalog_place(catalog, i) for i in dict.fromkeys(ids)])
            from . import social
            reply = await social.bridge("catalogPlan", {
                "payload": json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
                "places": json.dumps([place for place in resolved if place], ensure_ascii=False, separators=(",", ":")),
            }, token)
            response = Response(json.dumps(reply.data, ensure_ascii=False), media_type="application/json",
                                headers={"Cache-Control": "no-store"})
            reply.apply(response)
            return response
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
    if payload and payload["action"] == "join" and result.status_code == 401:
        return Response('{"error":"unauthorized"}', status_code=401, media_type="application/json",
                        headers={"Cache-Control": "no-store"})
    if not result.headers.get("content-type", "").startswith("application/json"):
        raise HTTPException(503, "couple_unavailable")
    content = result.content
    if payload is None and result.is_success:
        state = result.json()
        if isinstance(state, dict) and state.get("signed"):
            space = state.get("space")
            if isinstance(space, dict) and space.get("profilePhotos") is True:
                state["profilePhotoUpload"] = True
            recipient = feedback.owner()
            member = feedback.membership(state)
            if address := feedback.email():
                state["feedbackEmail"] = address
            if recipient and member:
                state["feedbackAvailable"] = True
                if member == recipient:
                    try:
                        state["feedbackInbox"] = await asyncio.to_thread(feedback.inbox, request.app.state.post_target(), recipient)
                    except (StorageUnavailable, sqlite3.Error):
                        pass
            content = json.dumps(state, ensure_ascii=False).encode()
    response = Response(content, status_code=result.status_code, media_type="application/json",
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
