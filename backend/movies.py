"""Fetch TMDB's current theatrical releases for the Korean market."""

import re
from datetime import date

import httpx

from .events import event_text

NOW_PLAYING = "https://api.themoviedb.org/3/movie/now_playing"
DAILY_BOX_OFFICE = "https://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json"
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
        votes, score = movie.get("vote_count"), movie.get("vote_average")
        rated = type(votes) is int and votes > 0 and type(score) in (int, float) and 0 <= score <= 10
        movies.setdefault(movie_id, {"id": movie_id, "title": title, "image": image,
            "rating": score if rated else None, "votes": votes if rated else 0,
            "summary": event_text(movie.get("overview"), 360), "url": f"https://www.themoviedb.org/movie/{movie_id}?language=ko-KR"})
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
        movies.append({"id": code, "title": title, "audience": int(audience),
                       "url": f"https://www.kobis.or.kr/kobis/business/mast/mvie/searchMovieDtl.do?code={code}&sType=stat"})
    return {"day": day.isoformat(), "movies": movies[:10]}
