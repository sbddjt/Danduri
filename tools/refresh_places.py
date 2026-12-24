"""Build and validate a versioned SEMAS snapshot; replace only a complete good index."""

import argparse
import json
import shutil
import sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from urllib.request import urlopen

from backend.audit_public_places import quality
from backend.build_public_places import compile_index


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, default=Path("backend/semas_snapshot.json"))
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--output", type=Path, default=Path("backend/.state/semas.sqlite3"))
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    snapshot = date.fromisoformat(manifest["date"])
    url = urlsplit(manifest["url"])
    if url.scheme != "https" or url.hostname != "www.data.go.kr" or url.username or url.password:
        raise ValueError("Only the official data.go.kr HTTPS archive is accepted")
    if (date.today() - snapshot).days > 140:
        raise ValueError(
            "Snapshot is older than one quarter plus publication grace; update the official manifest"
        )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as temp:
        temp = Path(temp)
        archive = args.archive or temp / "official.zip"
        if not args.archive:
            with urlopen(manifest["url"], timeout=60) as response, archive.open("wb") as target:
                total = 0
                while data := response.read(1024 * 1024):
                    total += len(data)
                    if total > manifest["max_bytes"]:
                        raise ValueError("Official archive exceeds the configured size limit")
                    target.write(data)
        candidate = temp / "candidate.sqlite3"
        compile_index(archive, candidate, snapshot.isoformat(), manifest["regions"], manifest["sha256"])
        report = quality(candidate)
        with closing(sqlite3.connect(candidate)) as db:
            districts = dict(
                db.execute("SELECT district,COUNT(*) FROM place WHERE region='서울특별시' GROUP BY district")
            )
        if (
            len(districts) != 25
            or any(n < 100 for n in districts.values())
            or report["invalid_coordinates"]
            or report["missing_name_or_address"]
        ):
            raise ValueError(
                "Candidate failed Seoul district/coordinate/name quality gates; previous index retained"
            )
        if args.output.exists():
            shutil.copy2(args.output, args.output.with_suffix(".previous.sqlite3"))
        candidate.replace(args.output)
        args.output.with_suffix(".quality.json").write_text(
            json.dumps({**report, "districts": districts}, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(
            json.dumps(
                {
                    "snapshot": report["snapshot"],
                    "rows": report["indexed_rows"],
                    "districts": len(districts),
                    "bytes": report["index_bytes"],
                }
            )
        )


if __name__ == "__main__":
    main()
