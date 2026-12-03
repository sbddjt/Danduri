"""A local fail-closed cap for external model attempts."""

import logging
import os
import time
from datetime import UTC, datetime
from pathlib import Path

from .state import transaction

LOGGER = logging.getLogger("uvicorn.error")


class NeuronLimit(ValueError):
    pass


class WorkersBudget:
    # Gemma 4 26B A4B, millineurons rounded up from the published token rates.
    @staticmethod
    def cost(input_tokens, output_tokens):
        return (9091 * input_tokens + 27273 * output_tokens + 999) // 1000

    def __init__(self, target):
        self.target = target

    def reserve(self, cost):
        now = int(time.time())
        day = now // 86400
        with transaction(self.target, quota=True) as db:
            db.execute("CREATE TABLE IF NOT EXISTS workers_ai_daily (day BIGINT PRIMARY KEY, used BIGINT NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS ai_cooldowns (provider TEXT PRIMARY KEY, until BIGINT)")
            db.execute("DELETE FROM workers_ai_daily WHERE day < ?", (day - 2,))
            if db.execute("SELECT 1 FROM ai_cooldowns WHERE provider = ? AND until > ?",
                          ("cloudflare", now)).fetchone():
                raise NeuronLimit("Workers AI is cooling down")
            row = db.execute("SELECT used FROM workers_ai_daily WHERE day = ?", (day,)).fetchone()
            if (row[0] if row else 0) + cost > 9_000_000:
                raise NeuronLimit("Workers AI daily allowance reached")
            db.execute("INSERT INTO workers_ai_daily VALUES (?, ?) ON CONFLICT(day) "
                       "DO UPDATE SET used = workers_ai_daily.used + excluded.used", (day, cost))
        return day

    def settle(self, day, reserved, actual):
        with transaction(self.target, quota=True) as db:
            db.execute("UPDATE workers_ai_daily SET used = used + ? WHERE day = ?", (actual - reserved, day))

    def cool_down(self, seconds):
        Quota(self.target).cool_down("cloudflare", seconds)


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

    def reserve(self, provider: str) -> bool:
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
