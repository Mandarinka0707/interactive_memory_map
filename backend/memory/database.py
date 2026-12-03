from fastapi import HTTPException
from sqlalchemy import (
    JSON,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    select,
)

metadata = MetaData()
trips = Table(
    "trips",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("owner", Integer, index=True, nullable=False),
    Column("title", String, nullable=False),
    Column("start", Date, nullable=False),
    Column("end", Date, nullable=False),
)
moments = Table(
    "moments",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("trip_id", ForeignKey("trips.id", ondelete="CASCADE"), index=True, nullable=False),
    Column("title", String, nullable=False),
    Column("taken", DateTime, nullable=False),
    Column("latitude", Float, nullable=False),
    Column("longitude", Float, nullable=False),
    Column("note", String, nullable=False),
    Column("tags", JSON, nullable=False),
    Column("photo", String, unique=True, nullable=False),
    Column("version", Integer, nullable=False),
)
garbage = Table("photo_cleanup", metadata, Column("photo", String, primary_key=True))
bucket = "sledy-photos"


def owned(db, tid, uid, write=False):
    query = select(trips).where(trips.c.id == tid, trips.c.owner == uid)
    row = db.execute(query.with_for_update(read=not write)).mappings().first()
    if not row:
        raise HTTPException(404, "Путешествие не найдено.")
    return dict(row)


def moment_row(db, tid, mid):
    row = (
        db.execute(select(moments).where(moments.c.trip_id == tid, moments.c.id == mid))
        .mappings()
        .first()
    )
    if not row:
        raise HTTPException(404, "Воспоминание не найдено.")
    return row


def public_moment(row):
    return dict(row, taken=row.taken.date())
