"""Fetch TMDB's current theatrical releases for the Korean market."""

import re
from datetime import date

import httpx

from .events import event_text

NOW_PLAYING = "https://api.themoviedb.org/3/movie/now_playing"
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
        movies.setdefault(movie_id, {"id": movie_id, "title": title, "image": image,
            "summary": event_text(movie.get("overview"), 360), "url": f"https://www.themoviedb.org/movie/{movie_id}?language=ko-KR"})
    return list(movies.values())[:12]
