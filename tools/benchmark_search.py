"""Compare the shipped OSM search with expanded local search; no Kakao calls."""

import argparse
import ctypes
import json
import statistics
import subprocess
import time
from pathlib import Path

from backend.audit_public_places import quality
from backend.public_places import PlaceCatalog
from backend.venue_search import DISTRICTS, local_search

ROOT = Path(__file__).resolve().parents[1]


def memory_mib():
    if not hasattr(ctypes, "windll"):
        import resource

        return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    from ctypes import wintypes

    class Counters(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD)] + [
            (n, ctypes.c_size_t)
            for n in [
                "PeakWorkingSetSize",
                "WorkingSetSize",
                "QuotaPeakPagedPoolUsage",
                "QuotaPagedPoolUsage",
                "QuotaPeakNonPagedPoolUsage",
                "QuotaNonPagedPoolUsage",
                "PagefileUsage",
                "PeakPagefileUsage",
            ]
        ]

    c = Counters()
    c.cb = ctypes.sizeof(c)
    ctypes.windll.kernel32.GetCurrentProcess.restype = wintypes.HANDLE
    process = ctypes.windll.kernel32.GetCurrentProcess()
    ctypes.windll.psapi.GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
    if not ctypes.windll.psapi.GetProcessMemoryInfo(process, ctypes.byref(c), c.cb):
        raise ctypes.WinError()
    return c.PeakWorkingSetSize / 1024**2


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    index = ROOT / "backend/.state/semas.sqlite3"
    catalog = PlaceCatalog(ROOT / "shared/together/search/index.json", index)
    cases = [
        {"query": name + " " + word, "district": area}
        for area, name in DISTRICTS.items()
        for word in ["카페", "소품샵"]
    ]
    cases += [
        {"query": q, "district": ""}
        for q in [
            "연남동 파스타",
            "성수 카페",
            "서울공예박물관",
            "강서구 볼링",
            "스타벅스",
            "서교동 카페",
            "합성없는미등록점포123456",
        ]
    ]
    source = r"""
const fs=require('fs'),vm=require('vm'),cp=require('child_process');
const c={};vm.createContext(c);vm.runInContext(cp.execFileSync('git',['show','main:frontend/pocket/legacy-core.js'],{encoding:'utf8'}),c);
const rows=JSON.parse(fs.readFileSync('shared/together/search/index.json','utf8')).map(c.Ss);
const cases=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
console.log(JSON.stringify(cases.map(x=>{let timings=[],result;for(let i=0;i<3;i++){let t=performance.now();result=c.Mt(rows,x.query,x.district,'',45);timings.push(performance.now()-t)}return {count:result.length,ms:timings.sort((a,b)=>a-b)[1]}})));
"""
    cases_path = args.output.parent / "search-cases.json"
    cases_path.parent.mkdir(parents=True, exist_ok=True)
    cases_path.write_text(json.dumps(cases, ensure_ascii=False), encoding="utf-8")
    before = json.loads(subprocess.check_output(["node", "-e", source, str(cases_path.resolve())], cwd=ROOT))
    reports = []
    for case, old in zip(cases, before, strict=True):
        timings = []
        for _ in range(4):
            start = time.perf_counter()
            rows = local_search(catalog, case["query"], case["district"])
            timings.append((time.perf_counter() - start) * 1000)
        reports.append(
            {
                **case,
                "before": old,
                "after": {
                    "count": len(rows),
                    "cold_ms": round(timings[0], 2),
                    "ms": round(statistics.median(timings[1:]), 2),
                },
                "correct_district": all(p["area"] == case["district"] for p in rows)
                if case["district"]
                else True,
            }
        )
        print(case["query"], reports[-1]["after"], flush=True)
    results = {
        "method": "Same user queries; baseline = original shipped OSM Mt; after = read-only expanded catalog. First query (cold) and warm median of 3 are reported separately. Warm results use the bounded independent-catalog cache. Excludes network/provider latency; no Kakao results cached.",
        "quality": quality(index),
        "peak_process_mib": round(memory_mib(), 1),
        "osm_records": len(catalog.records),
        "cases": reports,
        "summary": {
            "cases": len(reports),
            "before_nonempty": sum(bool(r["before"]["count"]) for r in reports),
            "after_nonempty": sum(bool(r["after"]["count"]) for r in reports),
            "before_median_ms": round(statistics.median(r["before"]["ms"] for r in reports), 2),
            "after_median_ms": round(statistics.median(r["after"]["ms"] for r in reports), 2),
            "after_cold_median_ms": round(statistics.median(r["after"]["cold_ms"] for r in reports), 2),
            "after_cold_p95_ms": round(
                sorted(r["after"]["cold_ms"] for r in reports)[int(0.95 * len(reports))], 2
            ),
            "after_p95_ms": round(sorted(r["after"]["ms"] for r in reports)[int(0.95 * len(reports))], 2),
            "district_errors": sum(not r["correct_district"] for r in reports),
        },
    }
    args.output.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {k: v for k, v in results.items() if k not in {"cases", "method"}}, ensure_ascii=False, indent=2
        ),
        flush=True,
    )


if __name__ == "__main__":
    main()
