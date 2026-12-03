import os
import secrets
from datetime import date

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from .ranking import search

load_dotenv()
app = FastAPI()


class Filters(BaseModel):
    query: str = Field(default="", max_length=200)
    day: date | None = None
    tag: str = Field(default="", max_length=50)
    highlights: bool = False


@app.post("/trips/{tid}")
async def find(tid: int, filters: Filters, x_internal: str = Header(), x_user: int = Header()):
    trip = await read_memory(f"trips/{tid}", x_internal, x_user)
    return search(trip["moments"], filters)


@app.post("/moments")
async def find_all(filters: Filters, x_internal: str = Header(), x_user: int = Header()):
    moments = await read_memory("moments", x_internal, x_user)
    return search(moments, filters)


async def read_memory(path, x_internal, x_user):
    if not secrets.compare_digest(x_internal.encode(), os.environ["INTERNAL_PASSWORD"].encode()):
        raise HTTPException(403)
    try:
        async with httpx.AsyncClient(timeout=15, trust_env=False) as client:
            response = await client.get(
                f"http://127.0.0.1:8102/{path}",
                headers={"X-Internal": x_internal, "X-User": str(x_user)},
            )
            if response.status_code == 404:
                raise HTTPException(404, "Путешествие не найдено.")
            response.raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(503, "Сервис воспоминаний недоступен.")
    return response.json()
