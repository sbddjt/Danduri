"""Build the searchable business index from an official SEMAS CSV ZIP."""

import argparse
import csv
import hashlib
import inspect
import io
import json
import os
import re
import shutil
import sqlite3
import sys
import unicodedata
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic
from urllib.request import urlopen
from zipfile import ZipFile

from .analysis import ROAD, normalize
from .public_places import VERSION, place_names, road_key

REQUIRED = {"상가업소번호", "상호명", "지점명", "상권업종대분류코드", "상권업종소분류명", "시도명", "시군구명",
            "행정동명", "법정동명", "도로명주소", "층정보", "위도", "경도"}
SEOUL = dict(zip("종로 중 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원 은평 서대문 마포 양천 강서 구로 금천 영등포 동작 관악 서초 강남 송파 강동".split(),
                 "jongno jung yongsan seongdong gwangjin dongdaemun jungnang seongbuk gangbuk dobong nowon eunpyeong seodaemun mapo yangcheon gangseo guro geumcheon yeongdeungpo dongjak gwanak seocho gangnam songpa gangdong".split(), strict=True))
OFFICIAL_DATE = "2026-09-30"
OFFICIAL_SEOUL_COUNT = 547_616
OFFICIAL_URL = "https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000007751774&fileDetailSn=1"
OFFICIAL_SHA256 = "c83b30e7a1d1144864a91d0e1818abf360f565972878d6e3c88d75ceafe2286a"
OFFICIAL_BYTES = 349_070_686


def business_group(code, category):
    if code == "I2":
        return "cafe" if "커피" in category or "카페" in category else "food"
    if any(word in category for word in ("미술관", "박물관", "공연", "전시")):
        return "culture"
    if any(word in category for word in ("공방", "체험", "보드게임", "방탈출", "스포츠", "볼링", "당구", "노래")):
        return "experience"
    return "shop" if code == "G2" else "other"


def checksum(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def compile_index(archive, output, snapshot, regions, expected_digest=None, build_key=""):
    count = 0
    alias_data = Path(__file__).with_name("public_place_aliases.json").read_bytes()
    aliases = {(entry["registered_name"], entry["address"]): entry for entry in json.loads(alias_data)}
    original = checksum(archive)
    if expected_digest and original != expected_digest:
        raise ValueError("official SEMAS archive checksum mismatch")
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent) as temp, ZipFile(archive) as source:
        draft = Path(temp) / "places.sqlite3"
        db = sqlite3.connect(draft)
        try:
            # Drafts are disposable until quick_check + atomic replacement. Keep bulk
            # ingestion fast and bounded without weakening the published read-only DB.
            db.execute("PRAGMA journal_mode=OFF")
            db.execute("PRAGMA synchronous=OFF")
            db.execute("PRAGMA cache_size=-32768")
            db.executescript("""
                CREATE TABLE place(id TEXT PRIMARY KEY, name TEXT, area TEXT, group_name TEXT,
                    lat REAL, lng REAL, address TEXT, branch TEXT, locality TEXT, district TEXT, region TEXT,
                    category TEXT, registered_name TEXT, road TEXT, search_text TEXT);
                CREATE TABLE name(label TEXT, id TEXT, PRIMARY KEY (label, id)) WITHOUT ROWID;
                CREATE TABLE metadata(key TEXT PRIMARY KEY, value TEXT);
                CREATE TABLE merged_ids(id TEXT PRIMARY KEY, canonical TEXT NOT NULL) WITHOUT ROWID;
                CREATE INDEX place_identity ON place(name, branch, address);
            """)
            csv_files = [info for info in source.infolist() if info.filename.lower().endswith(".csv")]
            selected = []
            for region in regions:
                prefix = region[:2]
                candidates = [info for info in csv_files if f"_{prefix}_" in info.filename]
                if len(candidates) != 1:
                    raise ValueError(f"expected one official CSV for {region}")
                selected.extend(candidates)
            for info in selected:
                with source.open(info) as binary, io.TextIOWrapper(binary, encoding="utf-8-sig", newline="") as stream:
                    rows = csv.DictReader(stream)
                    if not REQUIRED.issubset(rows.fieldnames or ()):
                        raise ValueError("unexpected SEMAS CSV columns")
                    for row in rows:
                        # Keep the previous Gyeonggi/Incheon food catalog without indexing unrelated industries there.
                        if row["시도명"] not in regions or (row["시도명"] != "서울특별시" and row["상권업종대분류코드"] != "I2"):
                            continue
                        identifier, name, branch = (row[key].strip() for key in ("상가업소번호", "상호명", "지점명"))
                        address = row["도로명주소"].strip()
                        alias = aliases.get((name, address), {})
                        key = road_key(address)
                        if not (re.fullmatch(r"[A-Za-z0-9]{1,30}", identifier) and name and key):
                            continue
                        try:
                            lat, lng = float(row["위도"]), float(row["경도"])
                        except (TypeError, ValueError):
                            continue
                        if not (33 <= lat <= 39 and 124 <= lng <= 132):
                            continue
                        floor = row["층정보"].strip()
                        if re.fullmatch(r"-?\d{1,2}", floor):
                            address += " 지하" + floor[1:] + "층" if floor.startswith("-") else " " + floor + "층"
                        category = row["상권업종소분류명"]
                        region, district = row["시도명"], row["시군구명"]
                        area = SEOUL.get(district.removesuffix("구"), "outside") if region == "서울특별시" else "outside"
                        locality = " ".join(dict.fromkeys((row["법정동명"], row["행정동명"], alias.get("locality", "")))).strip()
                        display_name = alias.get("name", name)
                        identifier = "semas-" + identifier
                        duplicate = db.execute("SELECT id,lat,lng FROM place WHERE name=? AND branch=? AND address=?",
                                               (display_name, branch, address)).fetchall()
                        canonical = next((key_id for key_id, a, b in duplicate
                                          if ((lat-a)*111200)**2 + ((lng-b)*88500)**2 < 2500), None)
                        if canonical and region == "서울특별시":
                            # Old app versions retain their original saved IDs even after deduplication.
                            db.execute("INSERT OR IGNORE INTO merged_ids VALUES (?,?)", (identifier, canonical))
                            continue
                        text = normalize(" ".join((display_name, name, branch, address, locality, district, category)))
                        inserted = db.execute("INSERT OR IGNORE INTO place VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (identifier, display_name, area,
                                   business_group(row["상권업종대분류코드"], category), lat, lng,
                                   address, branch, locality, district, region, category, name, key, text))
                        if not inserted.rowcount:
                            continue
                        labels = place_names({"name": display_name, "registered_name": name, "branch": branch})
                        db.executemany("INSERT INTO name VALUES (?,?)", ((label, identifier) for label in labels))
                        count += 1
                        if count % 100000 == 0:
                            print(f"SEMAS: normalized {count:,} businesses", flush=True)
            if not count:
                raise ValueError("empty SEMAS place index")
            db.execute("CREATE INDEX place_road ON place(road)")
            db.execute("CREATE INDEX place_coordinates ON place(lat, lng)")
            db.execute("CREATE INDEX place_region_group ON place(region, district, group_name, name, id)")
            db.execute("CREATE INDEX place_gift ON place(district, name, id) WHERE category IN "
                       "('기념품점','기념품 소매업','문구/회화용품 소매업','액세서리/잡화 소매업') OR name LIKE '%소품%'")
            db.execute("CREATE VIRTUAL TABLE search_fts USING fts5(search_text, content='place', "
                       "content_rowid='rowid', tokenize='trigram', detail='none', columnsize=0)")
            db.execute("INSERT INTO search_fts(search_fts) VALUES ('rebuild')")
            digest = hashlib.sha256(alias_data + (original + snapshot + VERSION + "|".join(sorted(regions))).encode()).hexdigest()
            db.executemany("INSERT INTO metadata VALUES (?,?)", {
                "schema": VERSION, "date": snapshot, "digest": digest, "archive_sha256": original,
                "count": str(count), "regions": ",".join(sorted(regions)), "build_key": build_key,
            }.items())
            seoul = db.execute("SELECT COUNT(*) FROM place WHERE region='서울특별시'").fetchone()[0]
            if original == OFFICIAL_SHA256 and "서울특별시" in regions and seoul != OFFICIAL_SEOUL_COUNT:
                raise ValueError("Incomplete Seoul business snapshot")
            db.execute("INSERT INTO metadata VALUES ('seoul_records', ?)", (str(seoul),))
            print(f"SEMAS Seoul: {seoul:,} records", flush=True)
            db.commit()
            if db.execute("PRAGMA quick_check").fetchone() != ("ok",):
                raise ValueError("corrupt SEMAS place index")
        finally:
            db.close()
        draft.replace(output)
    return count, original


def render_build_key(snapshot, regions):
    source = Path(__file__)
    digest = hashlib.sha256()
    digest.update(json.dumps([OFFICIAL_SHA256, snapshot, sorted(regions), ROAD.pattern, ROAD.flags,
                              inspect.getsource(normalize), unicodedata.unidata_version]).encode())
    for path in (source, source.with_name("public_places.py"), source.with_name("public_place_aliases.json")):
        digest.update(path.read_bytes())
    return digest.hexdigest()


def restore_index(cached, output, key):
    if not cached.is_file():
        return None
    try:
        output.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=output.parent) as directory:
            draft = Path(directory) / output.name
            shutil.copyfile(cached, draft)
            if checksum(draft) != cached.with_suffix(".sha256").read_text(encoding="ascii").strip():
                return None
            db = sqlite3.connect(draft.resolve().as_uri() + "?mode=ro", uri=True)
            try:
                metadata = dict(db.execute("SELECT key, value FROM metadata"))
                if metadata.get("build_key") != key or db.execute("PRAGMA quick_check").fetchone() != ("ok",):
                    return None
                count = int(metadata["count"])
                if count <= 0:
                    return None
            finally:
                db.close()
            draft.replace(output)
        return count
    except (KeyError, OSError, ValueError, sqlite3.Error):
        return None


def build_official(archive, output, snapshot, regions, started):
    cache_home = os.environ.get("XDG_CACHE_HOME") if os.environ.get("RENDER") == "true" else None
    cached = Path(cache_home) / "danduri" / "semas.sqlite3" if cache_home else None
    key = render_build_key(snapshot, regions) if cached else ""
    if cached:
        count = restore_index(cached, output, key)
        if count:
            print("SEMAS build cache hit: reusing verified search index", flush=True)
            return count, OFFICIAL_SHA256
        print("SEMAS build cache miss: building search index", flush=True)

    if archive.is_file():
        result = compile_index(archive, output, snapshot, regions, OFFICIAL_SHA256, key)
    else:
        archive.parent.mkdir(parents=True, exist_ok=True)
        print(f"Downloading official SEMAS snapshot {snapshot}", flush=True)
        with TemporaryDirectory(dir=archive.parent) as directory:
            download = Path(directory) / "official.zip"
            with urlopen(OFFICIAL_URL, timeout=60) as response, download.open("wb") as target:
                size = 0
                while chunk := response.read(1024 * 1024):
                    size += len(chunk)
                    if size > OFFICIAL_BYTES or monotonic() - started > 240:
                        raise ValueError("official SEMAS download exceeded the release limit")
                    target.write(chunk)
            print("Official SEMAS snapshot downloaded; checking checksum and building index", flush=True)
            result = compile_index(download, output, snapshot, regions, OFFICIAL_SHA256, key)

    if cached:
        try:
            cached.parent.mkdir(parents=True, exist_ok=True)
            with TemporaryDirectory(dir=cached.parent) as directory:
                draft = Path(directory) / cached.name
                shutil.copyfile(output, draft)
                stamp = draft.with_suffix(".sha256")
                stamp.write_text(checksum(draft) + "\n", encoding="ascii")
                draft.replace(cached)
                stamp.replace(cached.with_suffix(".sha256"))
            print("SEMAS search index saved to build cache", flush=True)
        except OSError:
            print("SEMAS build cache unavailable; using newly built index", flush=True)
    return result


def main():
    started = monotonic()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--date", required=True, type=date.fromisoformat)
    parser.add_argument("--region", action="append", help="CSV region, defaults to 서울특별시")
    parser.add_argument("--fetch-official", action="store_true", help="download the pinned official snapshot if missing")
    args = parser.parse_args()
    snapshot = args.date.isoformat()
    regions = args.region or ["서울특별시"]
    if args.fetch_official:
        if snapshot != OFFICIAL_DATE:
            parser.error(f"pinned official snapshot is {OFFICIAL_DATE}")
        count, digest = build_official(args.archive, args.output, snapshot, regions, started)
    else:
        count, digest = compile_index(args.archive, args.output, snapshot, regions)
    print(f"SEMAS {args.date}: {count:,} shops, archive SHA-256 {digest}, "
          f"index {args.output.stat().st_size / 1024**2:.1f} MiB in {monotonic()-started:.1f}s")
    if sys.platform.startswith("linux"):
        from resource import RUSAGE_SELF, getrusage
        print(f"SEMAS build peak memory: {getrusage(RUSAGE_SELF).ru_maxrss / 1024:.1f} MiB")


if __name__ == "__main__":
    main()
