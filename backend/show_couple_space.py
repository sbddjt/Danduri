"""Print the paired space ID in the operator's own terminal for Render setup."""

import asyncio
import argparse
import getpass
import httpx
from fastapi import HTTPException

from .couple import upstream, upstream_session_token


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--render-check", action="store_true", help="Check the public login and session without editing any records")
    options = parser.parse_args()
    username = input("Existing Danduri username: ").strip()
    password = getpass.getpass("Existing Danduri password: ")
    if options.render_check:
        await check_render(username, password)
        return
    try:
        login = await upstream("", {"action": "passwordLogin", "username": username, "password": password})
    except HTTPException:
        raise SystemExit("단둘이 로그인 서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.") from None
    if not login.is_success:
        message = {
            400: "아이디와 비밀번호 입력 형식을 확인해 주세요.",
            401: "단둘이 아이디나 비밀번호가 맞지 않거나, 아이디·비밀번호 로그인이 설정되지 않은 계정이에요.",
            403: "로그인 요청이 거절됐어요. 기존 공동 공간에서 로그인 방식부터 확인해 주세요.",
            429: "로그인 시도가 잠시 제한됐어요. 연속해서 다시 입력하지 말고 나중에 시도해 주세요.",
        }.get(login.status_code, "단둘이 로그인 서버에서 처리하지 못했어요.")
        raise SystemExit(f"{message} (HTTP {login.status_code})")
    cookie = upstream_session_token(login)
    if not cookie:
        raise SystemExit("No valid couple service session was returned.")
    try:
        state = (await upstream(cookie)).json()
        space = state.get("space") or {}
        if not state.get("signed") or len(space.get("people", [])) != 2 or not space.get("id"):
            raise SystemExit("This account is not linked to a two-person space.")
        print("DANDURI_COUPLE_SPACE=" + space["id"])
    finally:
        await upstream(cookie, {"action": "logout"})


async def check_render(username, password):
    origin = "https://danduri-analysis-beta.onrender.com"
    async with httpx.AsyncClient(base_url=origin, timeout=45, follow_redirects=False) as client:
        headers = {"Origin": origin, "Accept": "application/json"}
        try:
            login = await client.post("/v1/couple", headers=headers, json={
                "action": "passwordLogin", "username": username, "password": password,
            })
            if not login.headers.get("content-type", "").startswith("application/json"):
                edge = " · 브라우저 확인 화면 응답" if login.headers.get("cf-mitigated") == "challenge" else " · JSON 응답 아님"
                raise SystemExit(f"웹 로그인 HTTP {login.status_code}{edge}")
            result = login.json()
            detail = result.get("detail")
            known = {"invalid_origin", "couple_unavailable", "missing_session"}
            summary = f" · {detail}" if isinstance(detail, str) and detail in known else ""
            if not login.is_success or not result.get("ok"):
                raise SystemExit(f"웹 로그인 HTTP {login.status_code}{summary}")
            try:
                state = await client.get("/v1/couple", headers=headers)
                signed = state.is_success and state.json().get("signed") is True
                print(f"웹 로그인 HTTP {login.status_code} · 세션 확인 {'성공' if signed else '실패'} (HTTP {state.status_code})")
            finally:
                await client.post("/v1/couple", headers=headers, json={"action": "logout"})
        except (httpx.HTTPError, ValueError):
            raise SystemExit("웹 로그인 점검 중 연결 또는 응답 형식 오류가 발생했어요.") from None


if __name__ == "__main__":
    asyncio.run(main())
