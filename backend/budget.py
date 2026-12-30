"""A local fail-closed cap for external model attempts."""

import logging
import os
import time
from datetime import UTC, datetime
from pathlib import Path

from .state import transaction

LOGGER = logging.getLogger("uvicorn.error")

class Quota:
    def __init__(self, path: Path | str):
        self.path = path
        self.limits = tuple(
            max(0, int(os.getenv(name, str(default))))
            for name, default in (
                ("DANDURI_AI_MAX_PER_MINUTE", 3),
                ("DANDURI_AI_MAX_PER_DAY", 10),
                ("DANDURI_AI_MAX_PER_MONTH", 100),
            )
        )

    def reserve(self, provider: str, *, assistant: str | None = None) -> bool:
        now = int(time.time())
        current = datetime.fromtimestamp(now, UTC)
        day = int(current.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
        month = int(current.replace(day=1, hour=0, minute=0, second=0, microsecond=0).timestamp())
        with transaction(self.path, quota=True) as db:
            db.execute("CREATE TABLE IF NOT EXISTS ai_attempts (at BIGINT NOT NULL)")
            db.execute("CREATE INDEX IF NOT EXISTS ai_attempt_time ON ai_attempts(at)")
            db.execute("CREATE TABLE IF NOT EXISTS ai_cooldowns (provider TEXT PRIMARY KEY, until BIGINT)")
            db.execute("DELETE FROM ai_attempts WHERE at < ?", (min(month, now - 59),))
            if db.execute("SELECT 1 FROM ai_cooldowns WHERE provider = ? AND until > ?",
                          (provider, now)).fetchone():
                return False
            counts = tuple(db.execute("SELECT count(*) FROM ai_attempts WHERE at >= ?", (start,)).fetchone()[0]
                           for start in (now - 59, day, month))
            if any(count >= limit for count, limit in zip(counts, self.limits)):
                LOGGER.info("analysis quota provider=%s allowed=false minute=%d day=%d month=%d", provider, *counts)
                return False
            if assistant is not None:
                # Both limits and the shared provider reservation use one lock/transaction.
                db.execute("CREATE TABLE IF NOT EXISTS date_attempts (at BIGINT NOT NULL, seat_hash TEXT NOT NULL)")
                db.execute("DELETE FROM date_attempts WHERE at < ?", (min(day, now - 59),))
                total, recent, own = db.execute(
                    "SELECT count(CASE WHEN at >= ? THEN 1 END), count(CASE WHEN at >= ? THEN 1 END), "
                    "count(CASE WHEN at >= ? AND seat_hash = ? THEN 1 END) FROM date_attempts",
                    (day, now - 59, day, assistant)).fetchone()
                if total >= 4 or recent >= 2 or own >= 2:
                    return False
                db.execute("INSERT INTO date_attempts VALUES (?, ?)", (now, assistant))
            db.execute("INSERT INTO ai_attempts VALUES (?)", (now,))
        LOGGER.info("analysis quota provider=%s allowed=true minute=%d day=%d month=%d",
                    provider, *(count + 1 for count in counts))
        return True

    def cool_down(self, provider: str, seconds: int | None):
        now = int(time.time())
        until = now + (max(60, seconds) if seconds is not None else 86_400)
        with transaction(self.path, quota=True) as db:
            db.execute("INSERT INTO ai_cooldowns VALUES (?, ?) ON CONFLICT(provider) "
                       "DO UPDATE SET until = CASE WHEN ai_cooldowns.until > excluded.until "
                       "THEN ai_cooldowns.until ELSE excluded.until END", (provider, until))
