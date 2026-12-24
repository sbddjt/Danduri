"""Check the same district queries through the real ASGI route without a live provider."""

import argparse
import json
import os
import statistics
import time
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import APP, CATALOG
from backend.venue_search import GIFTS, DISTRICTS
from tools.benchmark_search import memory_mib


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--directory", type=Path, required=True, help="Directory containing search-cases.json"
    )
    directory = parser.parse_args().directory
    cases = json.loads((directory / "search-cases.json").read_text(encoding="utf-8"))
    assert {case["district"] for case in cases if case["district"]} == set(DISTRICTS)
    assert CATALOG.public, "Build the Seoul index before running this check."
    reports = []
    baseline = memory_mib()
    with (
        patch.dict(os.environ, {"KAKAO_REST_API_KEY": ""}),
        TestClient(APP, base_url="https://testserver") as client,
    ):
        for case in cases:
            start = time.perf_counter()
            response = client.post(
                "/v1/couple", json={"action": "venueSearch", **case}, headers={"Origin": "https://testserver"}
            )
            elapsed = round((time.perf_counter() - start) * 1000, 2)
            assert response.status_code == 200, (case, response.status_code)
            raw = response.json()
            assert raw["kakao_status"] == "not_configured" and not raw["kakao"]
            assert "no-store" in response.headers["cache-control"]
            rows = raw["candidates"]
            if case["district"]:
                assert rows and all(r["area"] == case["district"] for r in rows), case
                if case["query"].endswith("카페"):
                    assert all(r["group"] == "cafe" for r in rows), case
                else:
                    assert all(
                        r["group"] == "shop"
                        and (r.get("source") != "SEMAS" or r["category"] in GIFTS or "소품" in r["name"])
                        for r in rows
                    ), case
            assert bool(rows) == ("합성없는" not in case["query"]), case
            reports.append({**case, "ms": elapsed, "count": len(rows)})
    timings = sorted(r["ms"] for r in reports)
    summary = {
        "start_peak_mib": round(baseline, 1),
        "final_peak_mib": round(memory_mib(), 1),
        "median_ms": statistics.median(timings),
        "p95_ms": timings[int(0.95 * len(timings))],
        "rows": CATALOG.public.count,
        "queries": len(reports),
    }
    print(summary)
    (directory / "search-api-measurement.json").write_text(
        json.dumps({"summary": summary, "cases": reports}, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
