import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone

from .database import sessions

cookie = "sledy_session"


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def revoke(db, request):
    db.execute(
        sessions.delete().where(sessions.c.digest == digest(request.cookies.get(cookie, "")))
    )


def issue(db, user, request, response):
    revoke(db, request)
    now = datetime.now(timezone.utc)
    db.execute(sessions.delete().where(sessions.c.expires <= now))
    token = secrets.token_urlsafe(32)
    db.execute(
        sessions.insert().values(
            digest=digest(token), user_id=user.id, expires=now + timedelta(days=7)
        )
    )
    response.set_cookie(
        cookie,
        token,
        max_age=604800,
        httponly=True,
        samesite="strict",
        secure=os.getenv("HTTPS") == "1",
        path="/api",
    )
    return {"login": user.login, "email": user.email}
