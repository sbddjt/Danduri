"""Opt-in, unauthenticated display-only Kakao map experiment; never reads app state."""
import os
import re
import secrets
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, PlainTextResponse

router = APIRouter()
_PAGE = Path(__file__).with_name("map_test_page.html")
# Official SDK entry and resources. Kakao chooses its own internal URLs.
# Restrict to provider domains; never allow the authenticated app origin here.
_KAKAO = ("https://dapi.kakao.com https://map.kakao.com https://*.map.kakao.com "
          "https://*.maps.kakao.com https://*.kakaocdn.net")
_HEADERS = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin",
    "Cross-Origin-Opener-Policy": "same-origin",
    "X-Robots-Tag": "noindex, nofollow",
    "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
}


def _policy(nonce):
    return ("sandbox allow-scripts; default-src 'none'; "
            f"script-src 'nonce-{nonce}' {_KAKAO}; "
            "style-src 'unsafe-inline'; "
            f"img-src data: blob: {_KAKAO}; connect-src {_KAKAO}; font-src data: {_KAKAO}; "
            "frame-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'; "
            "form-action 'none'; frame-ancestors 'none'")


@router.get("/map-test", include_in_schema=False)
def map_test(request: Request):
    # The JS SDK key is a public platform identifier when enabled, NOT a REST,
    # admin, or OAuth key. Never expose any other environment value or log it.
    enabled = os.getenv("DANDURI_KAKAO_MAP_TEST_ENABLED") == "true"
    key = os.getenv("DANDURI_KAKAO_MAP_JS_KEY", "")
    if not enabled or not re.fullmatch(r"[0-9a-fA-F]{32}", key) or request.scope.get("query_string"):
        return PlainTextResponse("Not found", status_code=404, headers={**_HEADERS,
            "Content-Security-Policy": "sandbox; default-src 'none'; frame-ancestors 'none'"})
    nonce = secrets.token_urlsafe(24)
    # Both replacements are strictly validated alphanumeric tokens generated
    # from known character sets; neither request input nor app session is used.
    html = _PAGE.read_text(encoding="utf-8").replace("__MAP_NONCE__", nonce).replace("__MAP_JS_KEY__", key)
    return HTMLResponse(html, headers={**_HEADERS, "Content-Security-Policy": _policy(nonce)})


@router.get("/map-view", include_in_schema=False)
def map_view(request: Request):
    # Separate deployment gate. Never inherit the standalone demo's enable flag.
    key = os.getenv("DANDURI_KAKAO_MAP_JS_KEY", "")
    if (os.getenv("DANDURI_KAKAO_WEB_VIEW_ENABLED") != "true"
            or not re.fullmatch(r"[0-9a-fA-F]{32}", key) or request.scope.get("query_string")
            or request.headers.get("sec-fetch-dest", "iframe") != "iframe"):
        return PlainTextResponse("Not found", status_code=404, headers={**_HEADERS,
            "Content-Security-Policy": "sandbox; default-src 'none'; frame-ancestors 'none'"})
    nonce = secrets.token_urlsafe(24)
    html = Path(__file__).with_name("map_view.html").read_text(encoding="utf-8")
    policy = _policy(nonce).replace("frame-ancestors 'none'", "frame-ancestors 'self'")
    return HTMLResponse(html.replace("__MAP_NONCE__", nonce).replace("__MAP_JS_KEY__", key),
                        headers={**_HEADERS, "Content-Security-Policy": policy})
