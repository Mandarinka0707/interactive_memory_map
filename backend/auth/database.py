import os

from dotenv import load_dotenv
from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    create_engine,
)

load_dotenv()
engine = create_engine(
    f"postgresql+psycopg://postgres:{os.environ['AUTH_PASSWORD']}@127.0.0.1:55432/auth",
    pool_pre_ping=True,
    hide_parameters=True,
)
metadata = MetaData()
users = Table(
    "users",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("login", String, unique=True, nullable=False),
    Column("email", String, unique=True, nullable=False),
    Column("password_hash", String, nullable=False),
)
sessions = Table(
    "sessions",
    metadata,
    Column("digest", String, primary_key=True),
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
    Column("expires", DateTime(timezone=True), index=True, nullable=False),
)
