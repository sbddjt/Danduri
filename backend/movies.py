"""Fetch Korean box office figures and match films to TMDB posters."""

import asyncio
import re
import unicodedata
from datetime import date

import httpx

from .events import event_text

NOW_PLAYING = "https://api.themoviedb.org/3/movie/now_playing"
DAILY_BOX_OFFICE = "https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json"
KOBIS_MOVIE = "https://www.kobis.or.kr/kobisopenapi/webservice/rest/movie/searchMovieInfo.json"
TMDB_SEARCH = "https://api.themoviedb.org/3/search/movie"
POSTER_PATH = re.compile(r"/[A-Za-z0-9_-]{1,100}\.jpg")


def tmdb_poster(path):
    return "https://image.tmdb.org/t/p/w342" + path if isinstance(path, str) and POSTER_PATH.fullmatch(path) else ""


async def fetch_now_playing(token, today):
    async with httpx.AsyncClient(timeout=4, follow_redirects=False) as client:
        response = await client.get(NOW_PLAYING, params={"region": "KR", "language": "ko-KR", "page": 1},
                                    headers={"Authorization": f"Bearer {token}", "Accept": "application/json"})
        response.raise_for_status()
        rows = response.json()["results"]
    if not isinstance(rows, list):
        raise ValueError("invalid TMDB movie list")
    movies = {}
    for movie in rows:
        if not isinstance(movie, dict) or movie.get("adult") is not False:
            continue
        movie_id = movie.get("id")
        title = event_text(movie.get("title"), 120)
        try:
            released = date.fromisoformat(movie["release_date"])
        except (KeyError, TypeError, ValueError):
            continue
        if type(movie_id) is not int or movie_id <= 0 or not title or released > today:
            continue
        movies.setdefault(movie_id, {"id": movie_id, "title": title,
                                     "image": tmdb_poster(movie.get("poster_path"))})
    return list(movies.values())[:12]


async def fetch_box_office(key, day):
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,100}", key):
        raise ValueError("invalid KOBIS key")
    target = day.strftime("%Y%m%d")
    async with httpx.AsyncClient(timeout=4, follow_redirects=False) as client:
        response = await client.get(DAILY_BOX_OFFICE, params={"key": key, "targetDt": target, "itemPerPage": 10})
        response.raise_for_status()
        feed = response.json()["boxOfficeResult"]
        rows = feed["dailyBoxOfficeList"]
    if feed.get("showRange") != f"{target}~{target}" or not isinstance(rows, list):
        raise ValueError("invalid KOBIS box office report")
    movies = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        code, audience = row.get("movieCd"), row.get("audiCnt")
        title = event_text(row.get("movieNm"), 120)
        if not (isinstance(code, str) and re.fullmatch(r"[0-9]{8}", code) and title
                and isinstance(audience, str) and re.fullmatch(r"[0-9]{1,9}", audience) and int(audience) > 0):
            continue
        totals = {field: int(row[source]) for field, source in (("rank", "rank"), ("total", "audiAcc"), ("showings", "showCnt"))
                  if isinstance(row.get(source), str) and re.fullmatch(r"[0-9]{1,10}", row[source])}
        try:
            release = date.fromisoformat(row["openDt"]).isoformat()
        except (KeyError, TypeError, ValueError):
            release = ""
        movies.append({"id": code, "title": title, "audience": int(audience), "release": release, **totals})
    return {"day": day.isoformat(), "movies": movies[:10]}


def title_key(title):
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", title).casefold())


def match_tmdb(rows, title, english_title, release, production_year):
    if not isinstance(rows, list):
        return None
    names = {title_key(title), title_key(english_title)} - {""}
    years = {release[:4], production_year} - {""}
    matches = {}
    for row in rows:
        if not isinstance(row, dict) or row.get("adult") is not False:
            continue
        movie_id, released = row.get("id"), row.get("release_date") or ""
        if type(movie_id) is not int or movie_id <= 0 or not isinstance(released, str) or released[:4] not in years:
            continue
        candidate_names = {title_key(str(row.get(key) or "")) for key in ("title", "original_title")}
        if names.intersection(candidate_names):
            matches[movie_id] = row
    exact = [row for row in matches.values() if row["release_date"] == release]
    if len(exact) == 1:
        return exact[0]
    return next(iter(matches.values())) if len(matches) == 1 else None


async def enrich_box_office(key, token, box_office):
    async with httpx.AsyncClient(timeout=3, follow_redirects=False, limits=httpx.Limits(max_connections=8)) as client:
        async def add_details(movie):
            try:
                response = await client.get(KOBIS_MOVIE, params={"key": key, "movieCd": movie["id"]})
                response.raise_for_status()
                info = response.json()["movieInfoResult"]["movieInfo"]
                if info.get("movieCd") != movie["id"]:
                    return {}
                movie["runtime"] = event_text(info.get("showTm"), 8)
                for field, section, attribute in (("genres", "genres", "genreNm"), ("directors", "directors", "peopleNm"),
                                                   ("classification", "audits", "watchGradeNm")):
                    values = [event_text(row.get(attribute), 40) for row in (info.get(section) or [])
                              if isinstance(row, dict)]
                    movie[field] = " · ".join(dict.fromkeys(filter(None, values)))
                return info
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                return {}

        headers = {"Authorization": f"Bearer {token}"}

        async def search(title):
            try:
                response = await client.get(TMDB_SEARCH, params={"query": title, "region": "KR",
                                            "language": "ko-KR", "include_adult": "false"}, headers=headers)
                response.raise_for_status()
                return response.json()["results"]
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                return []

        async def alternate_poster(movie_id):
            try:
                response = await client.get(f"https://api.themoviedb.org/3/movie/{movie_id}/images", headers=headers,
                                            params={"include_image_language": "ko,en,null"})
                response.raise_for_status()
                posters = response.json()["posters"]
                if not isinstance(posters, list):
                    return ""
                for language in ("ko", "en", None):
                    for poster in posters:
                        if isinstance(poster, dict) and poster.get("iso_639_1") == language:
                            image = tmdb_poster(poster.get("file_path"))
                            if image:
                                return image
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                pass
            return ""

        async def enrich(movie):
            if not token:
                await add_details(movie)
                return
            details, rows = await asyncio.gather(add_details(movie), search(movie["title"]))
            english = event_text(details.get("movieNmEn"), 120)
            year = event_text(details.get("prdtYear"), 4)
            year = year if re.fullmatch(r"\d{4}", year) else ""
            matched = match_tmdb(rows, movie["title"], english, movie["release"], year)
            if not matched and english and title_key(english) != title_key(movie["title"]):
                rows = await search(english)
                matched = match_tmdb(rows, movie["title"], english, movie["release"], year)
            if matched:
                image = tmdb_poster(matched.get("poster_path")) or await alternate_poster(matched["id"])
                if image:
                    movie["image"] = image

        try:
            async with asyncio.timeout(8):
                await asyncio.gather(*(enrich(movie) for movie in box_office["movies"]))
        except TimeoutError:
            pass  # Keep the official ranking and completed matches.
