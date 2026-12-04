"""Private feedback inbox for a server-configured couple member."""

import os
import re
import time

from .state import transaction


def membership(state):
    space = state.get("space") if isinstance(state, dict) and state.get("signed") else None
    if not isinstance(space, dict) or space.get("closed"):
        return None
    identifier, seat = space.get("id"), space.get("seat")
    if isinstance(identifier, str) and identifier and type(seat) is int and seat in (1, 2):
        return identifier, seat
    return None


def owner():
    space = os.getenv("DANDURI_FEEDBACK_OWNER_SPACE", "")
    seat = os.getenv("DANDURI_FEEDBACK_OWNER_SEAT", "")
    return (space, int(seat)) if space and seat in {"1", "2"} else None


def email():
    value = os.getenv("DANDURI_FEEDBACK_EMAIL", "")
    return value if re.fullmatch(r"[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", value) and len(value) <= 254 else ""


def table(db):
    db.execute("""CREATE TABLE IF NOT EXISTS app_feedback (
        id TEXT PRIMARY KEY, sender_space TEXT NOT NULL, sender_seat INTEGER NOT NULL,
        owner_space TEXT NOT NULL, owner_seat INTEGER NOT NULL,
        message TEXT NOT NULL, version TEXT NOT NULL, created BIGINT NOT NULL
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS app_feedback_sender (
        feedback TEXT PRIMARY KEY REFERENCES app_feedback(id) ON DELETE CASCADE,
        nickname TEXT NOT NULL
    )""")


def submit(target, sender, recipient, payload, nickname=""):
    message, identifier, version = (payload.get(key) for key in ("message", "id", "version"))
    if not (isinstance(message, str) and 1 <= len(message.strip()) <= 1000
            and isinstance(identifier, str) and re.fullmatch(r"[a-f0-9-]{36}", identifier)
            and isinstance(version, str) and re.fullmatch(r"[a-zA-Z0-9._-]{0,32}", version)):
        return {"error": "feedback_invalid"}, 422
    now = int(time.time())
    with transaction(target, quota=True) as db:
        table(db)
        db.execute("DELETE FROM app_feedback_sender WHERE feedback IN (SELECT id FROM app_feedback WHERE created < ?)",
                   (now - 90 * 86400,))
        db.execute("DELETE FROM app_feedback WHERE created < ?", (now - 90 * 86400,))
        duplicate = db.execute("SELECT 1 FROM app_feedback WHERE id=? AND sender_space=? AND sender_seat=?",
                               (identifier, *sender)).fetchone()
        if duplicate:
            return {"ok": True}, 200
        count = db.execute("SELECT COUNT(*) FROM app_feedback WHERE sender_space=? AND sender_seat=? AND created>=?",
                           (*sender, now - 3600)).fetchone()[0]
        if count >= 5:
            return {"error": "feedback_rate_limited"}, 429
        inserted = db.execute("INSERT INTO app_feedback VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
                              (identifier, *sender, *recipient, message.strip(), version, now))
        if inserted.rowcount and isinstance(nickname, str) and nickname.strip():
            db.execute("INSERT INTO app_feedback_sender VALUES (?,?)", (identifier, nickname.strip()[:20]))
    return {"ok": True}, 200


def inbox(target, recipient):
    with transaction(target, quota=True) as db:
        table(db)
        rows = db.execute("SELECT id, message, version, created, s.nickname FROM app_feedback "
                          "LEFT JOIN app_feedback_sender s ON s.feedback=app_feedback.id "
                          "WHERE owner_space=? AND owner_seat=? AND created>=? ORDER BY created DESC, id LIMIT 20",
                          (*recipient, int(time.time()) - 90 * 86400)).fetchall()
    return [{"id": identifier, "message": message, "version": version, "created": created * 1000, "sender": nickname or ""}
            for identifier, message, version, created, nickname in rows]
