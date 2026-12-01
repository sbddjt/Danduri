"""Transactional store for local SQLite and the hosted PostgreSQL database."""

import logging
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

LOGGER = logging.getLogger("uvicorn.error")


class StorageUnavailable(Exception):
    pass


class Transaction:
    def __init__(self, connection, postgres):
        self.connection = connection
        self.postgres = postgres

    def execute(self, sql, parameters=()):
        return self.connection.execute(sql.replace("?", "%s") if self.postgres else sql, parameters)


@contextmanager
def transaction(target: Path | str, *, quota: bool = False):
    if isinstance(target, Path):
        target.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(target, timeout=5)) as db, db:
            if quota:
                db.execute("BEGIN IMMEDIATE")
            yield Transaction(db, False)
        return

    import psycopg

    stage = "connect"
    try:
        with psycopg.connect(target, connect_timeout=8, sslmode="verify-full", sslrootcert="system",
                             prepare_threshold=None) as db:
            stage = "transaction"
            db.execute("SET LOCAL statement_timeout = '8s'")
            if quota:
                db.execute("SELECT pg_advisory_xact_lock(83574602)")
            yield Transaction(db, True)
    except psycopg.Error as error:
        LOGGER.warning("Hosted database unavailable during %s (%s, SQLSTATE %s)",
                       stage, type(error).__name__, error.sqlstate or "unavailable")
        raise StorageUnavailable from None
