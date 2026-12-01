"""Print the paired space ID in the operator's own terminal for Render setup."""

import asyncio
import getpass
from http.cookies import SimpleCookie

from .couple import TOKEN, UPSTREAM_COOKIE, upstream


async def main():
    username = input("Existing Danduri username: ").strip()
    password = getpass.getpass("Existing Danduri password: ")
    login = await upstream("", {"action": "passwordLogin", "username": username, "password": password})
    if not login.is_success:
        raise SystemExit("Could not sign in to the existing couple service.")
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
