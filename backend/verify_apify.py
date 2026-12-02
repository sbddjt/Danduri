"""Measure authorized Instagram imports against a prepared JSON answer key."""

import argparse
import getpass
import json
import os
import re
from pathlib import Path
from time import perf_counter
from urllib.parse import urlsplit

import httpx

from .analysis import normalize
from .couple import COOKIE
from .providers import ApifyUsage, shortcode


def score(result, expected):
    candidates = result.get("candidates", [])
    hints = result.get("search_hints", [])
    names = [normalize(row["name"]) for row in candidates] + [normalize(hint) for hint in hints]
    return {
        "content": result.get("content_acquired", False),
        "name": all(any(normalize(place["name"]) in name for name in names) for place in expected),
        "address": all(any(normalize(place["address"]) == normalize(row.get("address", ""))
                           for row in candidates) for place in expected),
        "branch": all(any(row.get("id") == place["id"] and not row.get("ambiguous") for row in candidates)
                      for place in expected),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="command", required=True)
    usage = actions.add_parser("usage", help="report the server ledger using the existing database configuration")
    usage.add_argument("--sqlite", type=Path)
    run = actions.add_parser("run", help="measure only URLs whose collection and AI use are authorized")
    run.add_argument("cases", type=Path)
    run.add_argument("--origin", default="https://danduri-analysis-beta.onrender.com")
    run.add_argument("--approved-live", action="store_true")
    run.add_argument("--replay", action="store_true")
    args = parser.parse_args()
    if args.command == "usage":
        target = args.sqlite or os.getenv("DANDURI_DATABASE_URL")
        if not target:
            parser.error("set the server database environment or supply a local SQLite test path")
        print(json.dumps(ApifyUsage(target, 0, 0, 0).snapshot()))
        return

    origin = urlsplit(args.origin)
    if (not args.approved_live or args.origin.rstrip("/") not in
            {"https://danduri-analysis-beta.onrender.com", "http://127.0.0.1:8765"}):
        parser.error("use --approved-live with the authorized production origin or local QA")
    cases = json.loads(args.cases.read_text(encoding="utf-8"))
    codes = [shortcode(case["url"]) for case in cases]
    if not codes or not all(codes) or len(set(codes)) != len(codes):
        parser.error("provide unique valid Instagram links")
    for case in cases:
        if not case["expected"] or not all(all(isinstance(place.get(key), str) and place[key].strip()
               for key in ("name", "address", "id")) for place in case["expected"]):
            parser.error("each known place needs a name, full address and exact catalog ID")
    cookie = {}
    if origin.scheme == "https":
        session = getpass.getpass("Danduri couple session (masked): ")
        if not re.fullmatch("[a-f0-9]{48}", session):
            parser.error("invalid Danduri session")
        cookie[COOKIE] = session
    label_origin = args.origin.rstrip("/")
    results = []
    with httpx.Client(timeout=100, follow_redirects=False, cookies=cookie, headers={"Origin": label_origin},
                      trust_env=False) as client:
        for number, case in enumerate(cases, 1):
            for attempt in range(2 if args.replay else 1):
                started = perf_counter()
                response = client.post(label_origin + "/v1/imports/analyze", json={"url": case["url"]})
                elapsed = round((perf_counter() - started) * 1000)
                if response.status_code != 200:
                    parser.exit(1, f"analysis failed with HTTP {response.status_code} at case {number}\n")
                data = response.json()
                row = score(data, case["expected"])
                row.update(case=number, replay=bool(attempt), cached=data["cached"], elapsed_ms=elapsed,
                           reason=data["reason"], provider_calls=data.get("provider_calls", 0),
                           reported_microusd=data.get("provider_reported_microusd"))
                row["automatic"] = all(row[key] for key in ("content", "name", "address", "branch"))
                results.append(row)
    cold = [row for row in results if not row["cached"] and not row["replay"]]
    calls = [row for row in cold if row["provider_calls"]]
    costs = [row["reported_microusd"] for row in calls if row["reported_microusd"] is not None]
    print(json.dumps({"cases": results, "cold_count": len(cold),
                      "cold_successes": {key: sum(row[key] for row in cold)
                                         for key in ("content", "name", "address", "branch", "automatic")},
                      "cold_mean_ms": round(sum(row["elapsed_ms"] for row in cold) / len(cold)) if cold else None,
                      "replay_hits": sum(row["cached"] and row["replay"] for row in results),
                      "replay_count": sum(row["replay"] for row in results),
                      "provider_calls": len(calls), "reported_cost_count": len(costs),
                      "reported_avg_microusd": round(sum(costs) / len(costs)) if costs else None}))


if __name__ == "__main__":
    main()
