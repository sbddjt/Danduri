"""Print the paired space ID in the operator's own terminal for Render setup."""

import asyncio
import getpass
from http.cookies import SimpleCookie

from fastapi import HTTPException

from .couple import TOKEN, UPSTREAM_COOKIE, upstream


async def main():
    username = input("Existing Danduri username: ").strip()
    password = getpass.getpass("Existing Danduri password: ")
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
    cookie = SimpleCookie(login.headers.get("set-cookie", "")).get(UPSTREAM_COOKIE)
    if not cookie or not TOKEN.fullmatch(cookie.value):
        raise SystemExit("No valid couple service session was returned.")
    try:
        state = (await upstream(cookie.value)).json()
        space = state.get("space") or {}
        if not state.get("signed") or len(space.get("people", [])) != 2 or not space.get("id"):
            raise SystemExit("This account is not linked to a two-person space.")
        print("DANDURI_COUPLE_SPACE=" + space["id"])
    finally:
        await upstream(cookie.value, {"action": "logout"})


if __name__ == "__main__":
    asyncio.run(main())
