"""Instagram links and catalog places shared by the two seats of a couple."""

import hashlib
import json
import re
import sqlite3
import time
from urllib.parse import urlsplit

from fastapi import HTTPException

from .state import StorageUnavailable, transaction

LIST, SAVE = "listInstagramPosts", "saveInstagramPost"


def canonical_instagram(raw: str) -> str:
    try:
        url = urlsplit(raw)
        path = re.fullmatch(r"/(p|reels?)/([A-Za-z0-9_-]{5,32})/?", url.path)
    except ValueError:
        path = None
    if not path or url.scheme != "https" or url.netloc.lower() not in {"instagram.com", "www.instagram.com"}:
        raise HTTPException(422, "invalid_instagram_url")
    kind = "p" if path[1] == "p" else "reel"
    return f"https://www.instagram.com/{kind}/{path[2]}/"


def member_space(response):
    try:
        state = response.json() if response.is_success else {}
        space = state.get("space") or {}
        if not state.get("signed"):
            raise HTTPException(401, "unauthorized")
        if (space.get("id") and not space.get("closed") and len(space.get("people", [])) == 2
                and space.get("seat") in [person.get("seat") for person in space["people"]]):
            return space["id"]
    except (ValueError, AttributeError, TypeError):
        raise HTTPException(503, "couple_unavailable") from None
    raise HTTPException(403, "couple_required")


def handle(target, catalog, space, payload):
    save = payload["action"] == SAVE
    if save:
        raw, ids, manual = payload.get("url"), payload.get("placeIds", []), payload.get("manual")
        if (not isinstance(raw, str) or len(raw) > 1800 or not isinstance(ids, list) or len(ids) > 12
                or any(not isinstance(pid, str) or len(pid) > 40 for pid in ids)):
            raise HTTPException(422, "invalid_input")
        url = canonical_instagram(raw.strip())
        records = {pid: catalog.get(pid) for pid in ids}
        if any(record is None for record in records.values()):
            raise HTTPException(422, "invalid_input")
        if manual is not None:
            if not isinstance(manual, dict) or any(not isinstance(manual.get(key), str) for key in ("name", "address")):
                raise HTTPException(422, "invalid_input")
            name, address = (" ".join(manual[key].split()) for key in ("name", "address"))
            if not 2 <= len(name) <= 100 or not 4 <= len(address) <= 180:
                raise HTTPException(422, "invalid_input")
            pid = "manual-" + hashlib.sha256((name.casefold() + "\n" + address.casefold()).encode()).hexdigest()
            records[pid] = {"id": pid, "name": name, "address": address, "source": "manual"}
    try:
        with transaction(target, quota=True) as db:
            db.execute("CREATE TABLE IF NOT EXISTS instagram_post_place ("
                       "space TEXT NOT NULL, url TEXT NOT NULL, place TEXT NOT NULL, saved_at BIGINT NOT NULL, record TEXT NOT NULL, "
                       "PRIMARY KEY (space, url, place))")
            if save:
                # The empty place row keeps the post even before any place has been verified.
                saved_at = time.time_ns() // 1_000_000
                for pid, record in {"": {}, **records}.items():
                    db.execute("INSERT INTO instagram_post_place VALUES (?, ?, ?, ?, ?) "
                               "ON CONFLICT (space, url, place) DO NOTHING",
                               (space, url, pid, saved_at, json.dumps(record, ensure_ascii=False)))
                return {"ok": True}
            posts = {}
            for url, pid, record in db.execute("SELECT url, place, record FROM instagram_post_place WHERE space = ? "
                                               "ORDER BY saved_at DESC, url, place", (space,)):
                entry = posts.setdefault(url, {"url": url, "places": []})
                if pid:
                    place = catalog.get(pid)
                    previous = json.loads(record)
                    entry["places"].append(place or ({**previous, "source_status": "historic"} if previous.get("source") == "SEMAS" else previous))
            return {"ok": True, "posts": list(posts.values())}
    except (sqlite3.Error, StorageUnavailable):
        raise HTTPException(503, "posts_unavailable") from None
