"""Offline benchmark and quarterly review for compiled public place indexes."""

import argparse
import json
import os
import sqlite3
import sys
import tempfile
from contextlib import closing
from pathlib import Path
from time import perf_counter


def readonly(path):
    return sqlite3.connect(path.resolve().as_uri() + "?mode=ro&immutable=1", uri=True)


def memory_mib():
    if sys.platform == "win32":
        import ctypes
        from ctypes import wintypes

        class Counters(ctypes.Structure):
            _fields_ = [("size", wintypes.DWORD), ("faults", wintypes.DWORD)] + [
                (name, ctypes.c_size_t) for name in ("peak_rss", "rss", "peak_paged", "paged", "peak_nonpaged",
                                                    "nonpaged", "pagefile", "peak_pagefile")]

        counters = Counters()
        counters.size = ctypes.sizeof(counters)
        if not ctypes.windll.psapi.GetProcessMemoryInfo(ctypes.c_void_p(-1), ctypes.byref(counters), counters.size):
            raise OSError("could not read working set")
        return {"rss_mib": round(counters.rss / 2**20, 1), "peak_rss_mib": round(counters.peak_rss / 2**20, 1)}
    if sys.platform.startswith("linux"):
        entries = dict(line.split(":", 1) for line in Path("/proc/self/status").read_text().splitlines() if ":" in line)
        return {key: round(int(entries[entry].split()[0]) / 1024, 1)
                for key, entry in (("rss_mib", "VmRSS"), ("peak_rss_mib", "VmHWM"))}
    return {}


def timings(values):
    ranked = sorted(values)
    return {f"p{p}_ms": round(ranked[round((len(ranked)-1) * p/100)], 2) for p in (50, 95, 99)}


def benchmark(index, corpus, count):
    before = memory_mib()
    with closing(readonly(corpus)) as db:
        # The same deterministic, distributed corpus is used for both indexes.
        records = db.execute("SELECT count(*) FROM place").fetchone()[0]
        interval = max(1, records // count)
        rows = db.execute("WITH sample AS (SELECT name, branch, address, row_number() OVER (ORDER BY id) AS pos FROM place) "
                          "SELECT name, branch, address FROM sample WHERE (pos-1) % ? = ? LIMIT ?",
                          (interval, interval // 2, count)).fetchall()
    probes = list(dict.fromkeys(["대호손칼국수 양천향교역", "우대포 마곡", "서울 마포구 독막로3길 35 1층",
                                "단둘이검증전용미등록상호", "스타벅스", "Blue Bottle Coffee",
                                *(" ".join(part for part in row if part) for row in rows),
                                *(row[2] for row in rows[::12])]))
    os.environ["DANDURI_PUBLIC_PLACES_PATH"] = str(index.resolve())
    with tempfile.TemporaryDirectory() as temporary:
        os.environ["DANDURI_CACHE_PATH"] = str(Path(temporary) / "test-cache.sqlite3")
        # Inherit no remote database, beta credentials or AI configuration from the caller.
        for setting in ("DANDURI_DATABASE_URL", "DANDURI_HOSTED", "DANDURI_REQUIRE_COUPLE", "DANDURI_BETA_TOKENS",
                        "DANDURI_ANALYSIS_TOKEN", "DANDURI_CONTENT_PROVIDER"):
            os.environ.pop(setting, None)
        os.environ["DANDURI_AI_PROVIDER"] = "off"
        started = perf_counter()
        from fastapi.testclient import TestClient
        from .main import APP, CATALOG

        startup_ms = round((perf_counter() - started) * 1000, 1)
        loaded = memory_mib()
        direct, misses, hits, answers = [], [], [], []
        for caption in probes:
            begin = perf_counter()
            CATALOG.match(caption)
            direct.append((perf_counter() - begin) * 1000)
        with TestClient(APP, client=("127.0.0.1", 40000)) as client:
            for expected_cache, measurements in ((False, misses), (True, hits)):
                for caption in probes:
                    begin = perf_counter()
                    result = client.post("/v1/imports/analyze", json={"caption": caption})
                    measurements.append((perf_counter() - begin) * 1000)
                    result.raise_for_status()
                    data = result.json()
                    if data.get("cached") is not expected_cache:
                        raise RuntimeError(f"unexpected cache state: {data.get('reason')}")
                    if not expected_cache:
                        candidates = data["candidates"]
                        answers.append((caption, candidates[0]["id"] if candidates else ""))
        return {"index_bytes": index.stat().st_size, "queries": len(probes), "load_ms": startup_ms,
                "memory_before": before, "memory_loaded": loaded, "memory_after": memory_mib(),
                "direct": timings(direct), "api_first": timings(misses), "api_cached": timings(hits),
                "first_candidates": answers}


def compare(previous, current):
    with closing(readonly(current)) as db:
        db.execute("ATTACH DATABASE ? AS old", (previous.resolve().as_uri() + "?mode=ro&immutable=1",))

        def by_region(schema):
            return dict(db.execute(f"SELECT region, count(*) FROM {schema}.place GROUP BY region"))

        old_regions, new_regions = by_region("old"), by_region("main")
        if set(old_regions) != set(new_regions):
            raise ValueError("compare snapshots with the same region coverage")
        old_date = db.execute("SELECT value FROM old.metadata WHERE key='date'").fetchone()[0]
        new_date = db.execute("SELECT value FROM metadata WHERE key='date'").fetchone()[0]
        if new_date <= old_date:
            raise ValueError("current snapshot must be newer than previous")

        def count(sql):
            return db.execute(sql).fetchone()[0]

        return {"previous": old_date, "current": new_date, "previous_regions": old_regions, "current_regions": new_regions,
                "added_ids": count("SELECT count(*) FROM place p WHERE NOT EXISTS (SELECT 1 FROM old.place o WHERE o.id=p.id)"),
                "absent_ids": count("SELECT count(*) FROM old.place o WHERE NOT EXISTS (SELECT 1 FROM place p WHERE p.id=o.id)"),
                "retained_ids": count("SELECT count(*) FROM place p JOIN old.place o ON p.id=o.id"),
                "changed_name_or_branch": count("SELECT count(*) FROM place p JOIN old.place o ON p.id=o.id "
                                                "WHERE p.registered_name!=o.registered_name OR p.branch!=o.branch"),
                "changed_road_or_floor": count("SELECT count(*) FROM place p JOIN old.place o ON p.id=o.id WHERE p.address!=o.address"),
                "coordinate_shift_over_250m": count("SELECT count(*) FROM place p JOIN old.place o ON p.id=o.id WHERE "
                                                   "(p.lat-o.lat)*(p.lat-o.lat)*12365440000 + "
                                                   "(p.lng-o.lng)*(p.lng-o.lng)*7832250000 > 62500"),
                "same_name_branch_address_multiple_ids": count("SELECT count(*) FROM (SELECT registered_name, branch, address "
                                                               "FROM place GROUP BY registered_name, branch, address HAVING count(*)>1)"),
                "blank_and_explicit_branch_at_same_address": count("SELECT count(*) FROM (SELECT registered_name, address "
                    "FROM place GROUP BY registered_name, address HAVING min(length(branch))=0 AND max(length(branch))>0)")}


def quality(index, build_log=None):
    with closing(readonly(index)) as db:
        metadata = dict(db.execute("SELECT key, value FROM metadata"))
        rows, blanks, invalid = db.execute("""
            SELECT COUNT(*),
                   COUNT(*) FILTER (WHERE trim(coalesce(name, ''))='' OR trim(coalesce(address, ''))=''),
                   COUNT(*) FILTER (WHERE lat IS NULL OR lng IS NULL OR lat NOT BETWEEN 33 AND 39
                                        OR lng NOT BETWEEN 124 AND 132)
            FROM place
        """).fetchone()
        duplicate_excess, = db.execute("""
            SELECT COALESCE(SUM(rows - 1), 0) FROM (
                SELECT count(*) AS rows FROM place
                GROUP BY lower(replace(name, ' ', '')), lower(replace(address, ' ', ''))
                HAVING count(*) > 1
            )
        """).fetchone()
        regions = dict(db.execute("SELECT region, COUNT(*) FROM place GROUP BY region"))
        categories = dict(db.execute("SELECT group_name, COUNT(*) FROM place GROUP BY group_name"))
    report = {
        "snapshot": metadata["date"], "archive_sha256": metadata.get("archive_sha256"),
        "index_digest": metadata["digest"], "index_bytes": index.stat().st_size,
        "indexed_rows": rows, "regions": regions, "categories": categories,
        "missing_name_or_address": blanks, "invalid_coordinates": invalid,
        "duplicate_excess_rows_by_name_address": duplicate_excess,
    }
    if build_log:
        log = build_log.read_text(encoding="utf-8")
        hits = log.count("SEMAS build cache hit:")
        misses = log.count("SEMAS build cache miss:")
        report["build_cache"] = {
            "hits": hits, "misses": misses, "hit_rate": hits / (hits + misses) if hits + misses else None,
        }
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    speed = commands.add_parser("benchmark")
    speed.add_argument("index", type=Path)
    speed.add_argument("corpus", type=Path, help="same source index for query selection in both runs")
    speed.add_argument("--count", default=144, type=int)
    diff = commands.add_parser("compare")
    diff.add_argument("previous", type=Path)
    diff.add_argument("current", type=Path)
    snapshot = commands.add_parser("quality")
    snapshot.add_argument("index", type=Path)
    snapshot.add_argument("--build-log", type=Path, help="combined build logs for the reporting period")
    args = parser.parse_args()
    if args.command == "benchmark":
        if args.count < 1:
            parser.error("--count must be positive")
        result = benchmark(args.index, args.corpus, args.count)
    elif args.command == "compare":
        result = compare(args.previous, args.current)
    else:
        result = quality(args.index, args.build_log)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
