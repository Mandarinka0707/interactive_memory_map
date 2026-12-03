"""Integration check. Run against the local development stack."""

import json
import secrets
import time
from contextlib import ExitStack
from io import BytesIO

import httpx
from PIL import Image

from backend.auth import database as auth
from backend.infrastructure import photos
from backend.memory.database import bucket

url = "http://127.0.0.1:5173"
base = "memory/trips"


def remove_user(name):
    with auth.engine.begin() as db:
        db.execute(auth.users.delete().where(auth.users.c.login == name))


def account(stack):
    client = stack.enter_context(
        httpx.Client(base_url=url + "/api/", headers={"Origin": url}, timeout=30, trust_env=False)
    )
    assert client.get(base).status_code == 401
    name, password = secrets.token_hex(10), secrets.token_hex(16)
    data = dict(login=name, password=password)
    client.post(
        "auth/register", json=dict(**data, email=name + "@example.com", confirm_password=password)
    ).raise_for_status()
    stack.callback(remove_user, name)
    client.post("auth/login", json=data).raise_for_status()
    return client


def check():
    keys = []
    with ExitStack() as stack:
        a, b = account(stack), account(stack)
        trip = dict(title="Проверка", start="2026-05-01", end="2026-05-02")
        assert a.post(base, json=dict(trip, end="2025-01-01")).status_code == 400
        tid = a.post(base, json=trip).raise_for_status().json()["id"]
        path = f"{base}/{tid}"
        stack.callback(a.delete, path)
        search = f"search/trips/{tid}"
        assert b.post(search, json={}).status_code == 404
        assert a.post(search, json={}).json()["moments"] == []
        assert b.delete(path).status_code == 404
        assert a.post("memory/inspect", files={"photo": ("a.jpg", b"bad")}).status_code == 400
        for fmt in ("JPEG", "PNG"):
            buf = BytesIO()
            ex = Image.Exif()
            ex[306] = "2026:05:01 12:13:14"
            ex[34853] = {1: "S", 2: (12.0, 30.0, 0.0), 3: "E", 4: (45.0, 0.0, 0.0)}
            Image.new("RGB", (500, 400)).save(buf, fmt, exif=ex)
            files = {"photo": ("test." + fmt, buf.getvalue())}
            info = a.post("memory/inspect", files=files).raise_for_status().json()
            assert info == dict(taken="2026-05-01", latitude=-12.5, longitude=45)
            payload = dict(**info, title="Фото", note="День", tags=["Море", "море"])
            record = (
                a.post(path + "/moments", data={"payload": json.dumps(payload)}, files=files)
                .raise_for_status()
                .json()
            )
            keys.append(record["photo"])
            endpoint = path + "/moments/" + str(record["id"])
            assert record["taken"] == "2026-05-01"
            assert record["tags"] == ["море"]
            assert b.get(endpoint + "/photo").status_code == 404
            assert a.get(endpoint + "/photo").content == buf.getvalue()
            thumb = a.get(endpoint + "/photo?thumb=true").raise_for_status()
            assert Image.open(BytesIO(thumb.content)).width == 360
            data = {"payload": json.dumps(dict(payload, version=1, note="Вечер"))}
            updated = a.put(endpoint, data=data, files=files).raise_for_status().json()
            keys.append(updated["photo"])
            filters = dict(query="ВЕЧЕР фото", tag="море", day="2026-05-01", highlights=True)
            result = a.post(search, json=filters).raise_for_status().json()
            global_result = a.post("search/moments", json=filters).raise_for_status().json()
            assert global_result["moments"] == [dict(updated, trip_title=trip["title"])]
            assert b.post("search/moments", json={}).json()["moments"] == []
            assert result["moments"] == [updated]
            assert result["reasons"][str(updated["id"])]
            assert a.post(search, json={"query": "день"}).json()["moments"] == []
            assert updated["note"] == "Вечер"
            assert a.put(endpoint, data=data).status_code == 409
            if fmt == "JPEG":
                a.delete(endpoint).raise_for_status()
        assert len(a.get(path).json()["moments"]) == 1
        a.delete(path).raise_for_status()
        assert a.post(search, json={}).status_code == 404
        assert a.get(endpoint + "/photo").status_code == 404
    for attempt in range(30):
        if all(not list(photos.list_objects(bucket, prefix=k)) for k in keys):
            print("Memory integration OK")
            return
        time.sleep(1)
    raise AssertionError("Photo cleanup timeout")


if __name__ == "__main__":
    check()
