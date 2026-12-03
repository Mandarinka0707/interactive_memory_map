import os
import secrets
from contextlib import asynccontextmanager
from threading import Event, Thread

from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    Response,
    UploadFile,
)
from sqlalchemy import Date, cast, func, select

from backend.infrastructure import memory_db as engine
from backend.infrastructure import photos

from .database import (
    bucket,
    garbage,
    metadata,
    moment_row,
    moments,
    owned,
    public_moment,
    trips,
)
from .images import inspect_photo
from .places import lookup, places_lock
from .schemas import Trip
from .service import cleanup, save_moment


@asynccontextmanager
async def lifespan(app):
    metadata.create_all(engine)
    if not photos.bucket_exists(bucket):
        photos.make_bucket(bucket)
    stop = Event()
    worker = Thread(target=cleanup, args=(stop,), daemon=True)
    worker.start()
    yield
    stop.set()
    worker.join(timeout=3)
    engine.dispose()


app = FastAPI(lifespan=lifespan)


def owner(x_internal: str = Header(), x_user: int = Header()):
    if not secrets.compare_digest(x_internal.encode(), os.environ["INTERNAL_PASSWORD"].encode()):
        raise HTTPException(403)
    return x_user


@app.get("/trips")
def list_trips(uid=Depends(owner)):
    with engine.connect() as db:
        count = select(func.count()).where(moments.c.trip_id == trips.c.id).scalar_subquery()
        cover = (
            select(moments.c.id)
            .where(moments.c.trip_id == trips.c.id)
            .order_by(moments.c.id)
            .limit(1)
            .scalar_subquery()
        )
        rows = db.execute(
            select(trips, count.label("count"), cover.label("cover"))
            .where(trips.c.owner == uid)
            .order_by(trips.c.start.desc(), trips.c.id.desc())
        )
        return [dict(r) for r in rows.mappings()]


@app.post("/trips", status_code=201)
def create_trip(data: Trip, uid=Depends(owner)):
    if data.end < data.start:
        raise HTTPException(400, "Дата окончания раньше начала путешествия.")
    with engine.begin() as db:
        return dict(
            db.execute(trips.insert().values(owner=uid, **data.model_dump()).returning(trips))
            .mappings()
            .one()
        )


@app.get("/trips/{tid}")
def read_trip(tid: int, uid=Depends(owner)):
    with engine.begin() as db:
        trip = owned(db, tid, uid)
        rows = db.execute(
            select(moments)
            .where(moments.c.trip_id == tid)
            .order_by(cast(moments.c.taken, Date), moments.c.id)
        )
        trip["moments"] = [public_moment(r) for r in rows.mappings()]
        return trip


@app.post("/inspect")
def inspect(photo: UploadFile, uid=Depends(owner)):
    return inspect_photo(photo.file, preview=True)


@app.post("/trips/{tid}/moments", status_code=201)
def create(tid: int, payload: str = Form(), photo: UploadFile = File(), uid=Depends(owner)):
    return save_moment(tid, None, payload, photo, uid)


@app.put("/trips/{tid}/moments/{mid}")
def update(
    tid: int,
    mid: int,
    payload: str = Form(),
    photo: UploadFile | None = File(None),
    uid=Depends(owner),
):
    return save_moment(tid, mid, payload, photo, uid)


@app.get("/trips/{tid}/moments/{mid}/photo")
def picture(tid: int, mid: int, thumb: bool = False, uid=Depends(owner)):
    with engine.begin() as db:
        owned(db, tid, uid)
        key = moment_row(db, tid, mid).photo
        obj = photos.get_object(bucket, key + (".thumb" if thumb else ""))
        try:
            return Response(obj.read(), media_type=obj.headers["Content-Type"])
        finally:
            obj.close()
            obj.release_conn()


@app.delete("/trips/{tid}/moments/{mid}")
def delete_moment(tid: int, mid: int, uid=Depends(owner)):
    with engine.begin() as db:
        owned(db, tid, uid, write=True)
        row = moment_row(db, tid, mid)
        db.execute(garbage.insert().values(photo=row.photo))
        db.execute(moments.delete().where(moments.c.id == mid))
    return {"ok": True}


@app.delete("/trips/{tid}")
def delete_trip(tid: int, uid=Depends(owner)):
    with engine.begin() as db:
        owned(db, tid, uid, write=True)
        db.execute(
            garbage.insert().from_select(
                ["photo"], select(moments.c.photo).where(moments.c.trip_id == tid)
            )
        )
        db.execute(trips.delete().where(trips.c.id == tid))
    return {"ok": True}


@app.get("/places")
def places(q: str = Query(min_length=2, max_length=180), uid=Depends(owner)):
    query = " ".join(q.split())
    if len(query) < 2:
        raise HTTPException(400, "Введите название места.")
    if not places_lock.acquire(timeout=12):
        raise HTTPException(429, "Поиск занят. Повторите запрос через несколько секунд.")
    try:
        return lookup(query)
    finally:
        places_lock.release()


@app.get("/moments")
def personal_moments(uid=Depends(owner)):
    query = (
        select(moments, trips.c.title.label("trip_title"))
        .join(trips, moments.c.trip_id == trips.c.id)
        .where(trips.c.owner == uid)
        .order_by(cast(moments.c.taken, Date), moments.c.id)
    )
    with engine.connect() as db:
        return [public_moment(row) for row in db.execute(query).mappings()]
