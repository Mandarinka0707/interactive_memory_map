import os
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .database import engine, metadata, sessions, users
from .schemas import Credentials, Registration
from .sessions import cookie, digest, issue, revoke

hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_hex())
internal_key = os.environ["INTERNAL_PASSWORD"]


@asynccontextmanager
async def lifespan(app):
    metadata.create_all(engine)
    yield
    engine.dispose()


def internal(request: Request):
    if not secrets.compare_digest(
        request.headers.get("x-internal", "").encode(), internal_key.encode()
    ):
        raise HTTPException(403)


app = FastAPI(lifespan=lifespan, dependencies=[Depends(internal)])


@app.post("/register", status_code=201)
def register(data: Registration):
    if not data.password.strip():
        raise HTTPException(400, "Пароль не может состоять только из пробелов.")
    if data.password != data.confirm_password:
        raise HTTPException(400, "Пароли не совпадают.")
    encoded = hasher.hash(data.password)
    try:
        with engine.begin() as db:
            user = db.execute(
                users.insert()
                .values(
                    login=data.login.lower(), email=str(data.email).lower(), password_hash=encoded
                )
                .returning(users)
            ).one()
            return {"login": user.login}
    except IntegrityError:
        raise HTTPException(409, "Логин или почта уже заняты.")


@app.post("/login")
def login(data: Credentials, request: Request, response: Response):
    with engine.begin() as db:
        user = db.execute(select(users).where(users.c.login == data.login.lower())).first()
        try:
            hasher.verify(user.password_hash if user else dummy, data.password)
        except VerifyMismatchError:
            raise HTTPException(401, "Неверный логин или пароль.")
        if not user:
            raise HTTPException(401)
        return issue(db, user, request, response)


@app.get("/me")
def me(request: Request):
    with engine.connect() as db:
        user = db.execute(
            select(users.c.id, users.c.login, users.c.email)
            .join(sessions)
            .where(
                sessions.c.digest == digest(request.cookies.get(cookie, "")),
                sessions.c.expires > datetime.now(timezone.utc),
            )
        ).first()
        if not user:
            raise HTTPException(401, "Войдите в аккаунт.")
        return dict(user._mapping)


@app.post("/logout")
def logout(request: Request, response: Response):
    with engine.begin() as db:
        revoke(db, request)
    response.delete_cookie(cookie, path="/api")
    return {"ok": True}
