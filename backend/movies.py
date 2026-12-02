"""Fetch TMDB's current theatrical releases for the Korean market."""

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
        poster = movie.get("poster_path")
        image = "https://image.tmdb.org/t/p/w342" + poster if isinstance(poster, str) and POSTER_PATH.fullmatch(poster) else ""
        movies.setdefault(movie_id, {"id": movie_id, "title": title, "image": image})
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


async def enrich_box_office(key, token, box_office):
    async with httpx.AsyncClient(timeout=3, follow_redirects=False, limits=httpx.Limits(max_connections=6)) as client:
        async def add_details(movie):
            try:
                response = await client.get(KOBIS_MOVIE, params={"key": key, "movieCd": movie["id"]})
                response.raise_for_status()
                movie_info = response.json()["movieInfoResult"]["movieInfo"]
                if movie_info.get("movieCd") != movie["id"]:
                    return
                movie["runtime"] = event_text(movie_info.get("showTm"), 8)
                for field, section, attribute in (("genres", "genres", "genreNm"), ("directors", "directors", "peopleNm"),
                                                   ("classification", "audits", "watchGradeNm")):
                    values = [event_text(row.get(attribute), 40) for row in (movie_info.get(section) or [])
                              if isinstance(row, dict)]
                    movie[field] = " · ".join(dict.fromkeys(filter(None, values)))
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                return

        async def add_poster(movie):
            if not token or not movie["release"]:
                return
            try:
                response = await client.get(TMDB_SEARCH, params={"query": movie["title"], "region": "KR",
                                            "language": "ko-KR", "include_adult": "false"},
                                            headers={"Authorization": f"Bearer {token}"})
                response.raise_for_status()
                title = title_key(movie["title"])
                release_year = movie["release"][:4]
                matches = [row for row in response.json()["results"]
                           if isinstance(row, dict) and row.get("adult") is False
                           and title_key(str(row.get("title") or "")) == title
                           and str(row.get("release_date") or "")[:4] == release_year]
                poster = matches[0].get("poster_path") if len(matches) == 1 else None
                if isinstance(poster, str) and POSTER_PATH.fullmatch(poster):
                    movie["image"] = "https://image.tmdb.org/t/p/w342" + poster
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                return

        try:
            async with asyncio.timeout(6):
                await asyncio.gather(*(request(movie) for movie in box_office["movies"]
                                       for request in (add_details, add_poster)))
        except TimeoutError:
            pass  # Keep the official ranking and any matched details.
