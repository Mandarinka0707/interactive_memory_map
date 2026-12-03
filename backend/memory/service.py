import logging
import time
from datetime import datetime
from io import BytesIO
from uuid import uuid4

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import select

from backend.infrastructure import memory_db as engine
from backend.infrastructure import photos

from .database import bucket, garbage, moment_row, moments, owned, public_moment
from .images import inspect_photo
from .schemas import Moment


def cleanup(stop):
    while not stop.is_set():
        try:
            with engine.begin() as db:
                keys = db.scalars(
                    select(garbage.c.photo).limit(50).with_for_update(skip_locked=True)
                ).all()
                for key in keys:
                    # New uploads reserve a key before starting their transaction.
                    if float(key.split("/")[0]) > time.time():
                        continue
                    photos.remove_object(bucket, key)
                    photos.remove_object(bucket, key + ".thumb")
                    db.execute(garbage.delete().where(garbage.c.photo == key))
        except Exception:
            logging.exception("Photo cleanup will retry")
        stop.wait(5)


def save_moment(tid, mid, payload, photo, uid):
    try:
        data = Moment.model_validate_json(payload)
    except ValidationError:
        raise HTTPException(422, "Проверьте название, дату, координаты, заметку и теги.")
    data.tags = list(dict.fromkeys(t.lower() for t in data.tags if t))
    if any(len(t) > 50 for t in data.tags):
        raise HTTPException(422, "Тег длиннее 50 символов.")
    if photo:
        raw, mime, thumb = inspect_photo(photo.file)
        key = f"{int(time.time()) + 10}/{uuid4().hex}"
        # Rollback or a process crash leaves this entry for cleanup.
        with engine.begin() as db:
            db.execute(garbage.insert().values(photo=key))
    with engine.begin() as db:
        owned(db, tid, uid, write=True)
        old = moment_row(db, tid, mid) if mid is not None else None
        if old and old.version != data.version:
            raise HTTPException(409, "Запись уже изменена. Откройте путешествие заново.")
        values = data.model_dump()
        day = data.taken.date() if isinstance(data.taken, datetime) else data.taken
        # Preserve legacy timestamps on unrelated edits.
        values["taken"] = (
            old.taken
            if old and old.taken.date() == day
            else datetime.combine(day, datetime.min.time())
        )
        values["version"] = old.version + 1 if old else 1
        if photo:
            reserved = db.execute(garbage.delete().where(garbage.c.photo == key))
            if not reserved.rowcount:
                raise HTTPException(503, "Повторите загрузку фотографии.")
            photos.put_object(bucket, key, BytesIO(raw), len(raw), content_type=mime)
            photos.put_object(
                bucket, key + ".thumb", BytesIO(thumb), len(thumb), content_type="image/png"
            )
            values["photo"] = key
            if old:
                db.execute(garbage.insert().values(photo=old.photo))
        statement = (
            moments.update().where(moments.c.id == mid)
            if old
            else moments.insert().values(trip_id=tid)
        )
        return public_moment(
            db.execute(statement.values(**values).returning(moments)).mappings().one()
        )
