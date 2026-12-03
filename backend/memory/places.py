import os
import time
from functools import lru_cache
from threading import Lock

import httpx
from fastapi import HTTPException

# One local service process shares a rate limit and cache across accounts.
places_lock = Lock()
next_lookup = 0.0


@lru_cache(maxsize=512)
def lookup(query):
    global next_lookup
    time.sleep(max(0, next_lookup - time.monotonic()))
    try:
        response = httpx.get(
            os.getenv("PLACES_URL", "https://nominatim.openstreetmap.org/search"),
            params={"q": query, "format": "jsonv2", "accept-language": "ru", "limit": 8},
            headers={"User-Agent": "SledyTravelJournal/1.0"},
            timeout=10,
        )
        response.raise_for_status()
        return [
            dict(label=p["display_name"], latitude=float(p["lat"]), longitude=float(p["lon"]))
            for p in response.json()
        ]
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        raise HTTPException(502, "Поиск мест временно недоступен.")
    finally:
        next_lookup = time.monotonic() + 1.1
