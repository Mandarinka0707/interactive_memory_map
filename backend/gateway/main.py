import os

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, Response

load_dotenv()
app = FastAPI()
origins = os.getenv("UI_ORIGINS", "http://127.0.0.1:5173,http://localhost:5173").split(",")


@app.api_route("/api/auth/{action}", methods=["POST", "GET"])
async def forward(action: str, request: Request):
    if action not in {"me", "login", "register", "logout"}:
        raise HTTPException(404)
    if request.method != ("GET" if action == "me" else "POST"):
        raise HTTPException(405)
    if request.method == "POST" and request.headers.get("origin") not in origins:
        raise HTTPException(403, "Недопустимый адрес приложения.")
    headers = {
        "X-Internal": os.environ["INTERNAL_PASSWORD"],
        "Content-Type": "application/json",
        "Cookie": request.headers.get("cookie", ""),
    }
    # Separate clients prevent sharing upstream cookies between users.
    try:
        async with httpx.AsyncClient(timeout=12, trust_env=False) as client:
            result = await client.request(
                request.method,
                "http://127.0.0.1:8101/" + action,
                headers=headers,
                content=await request.body(),
            )
    except httpx.RequestError:
        raise HTTPException(503, "Сервис входа временно недоступен.")
    if result.status_code == 422:
        messages = {
            "email": "Укажите корректный адрес электронной почты.",
            "login": "Логин должен содержать от 3 до 32 букв, цифр или знаков _.",
            "password": "Длина пароля должна быть от 8 до 128 символов.",
            "confirm_password": "Повторите пароль в поле подтверждения.",
        }
        field = result.json()["detail"][0]["loc"][-1]
        raise HTTPException(422, messages.get(field, "Проверьте данные формы."))
    response = Response(
        result.content,
        status_code=result.status_code,
        media_type="application/json",
        headers={"Cache-Control": "no-store"},
    )
    if "set-cookie" in result.headers:
        response.headers["set-cookie"] = result.headers["set-cookie"]
    return response


@app.api_route("/api/memory/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def memory(path: str, request: Request):
    import re

    if not re.fullmatch(
        r"places|inspect|trips(?:/[0-9]+(?:/moments(?:/[0-9]+(?:/photo)?)?)?)?", path
    ):
        raise HTTPException(404)
    return await protected(request, 8102, path)


@app.post("/api/search/trips/{tid}")
async def search(tid: int, request: Request):
    return await protected(request, 8103, f"trips/{tid}")


@app.post("/api/search/moments")
async def search_all(request: Request):
    return await protected(request, 8103, "moments")


async def protected(request: Request, port: int, path: str):
    if request.method != "GET" and request.headers.get("origin") not in origins:
        raise HTTPException(403, "Недопустимый адрес приложения.")
    headers = {"X-Internal": os.environ["INTERNAL_PASSWORD"]}
    try:
        async with httpx.AsyncClient(timeout=45, trust_env=False) as client:
            identity = await client.get(
                "http://127.0.0.1:8101/me",
                headers={**headers, "Cookie": request.headers.get("cookie", "")},
            )
            if identity.status_code == 401:
                raise HTTPException(401, "Сессия закончилась. Войдите снова.")
            identity.raise_for_status()
            headers["X-User"] = str(identity.json()["id"])
            headers["Content-Type"] = request.headers.get("content-type", "application/json")
            body = bytearray()
            async for part in request.stream():
                if len(body) + len(part) > 11 * 1024 * 1024:
                    raise HTTPException(413, "Фото превышает 10 МБ.")
                body.extend(part)
            result = await client.request(
                request.method,
                f"http://127.0.0.1:{port}/" + path,
                headers=headers,
                params=request.query_params,
                content=bytes(body),
            )
    except httpx.HTTPError:
        raise HTTPException(503, "Сервис временно недоступен.")
    if port == 8103 and result.status_code >= 500:
        raise HTTPException(503, "Поиск воспоминаний временно недоступен.")
    if path == "places" and result.status_code >= 500:
        raise HTTPException(503, "Поиск мест временно недоступен. Можно выбрать точку вручную.")
    if result.status_code >= 500:
        raise HTTPException(503, "Не удалось выполнить запрос к хранилищу.")
    if result.status_code == 422 and not isinstance(result.json().get("detail"), str):
        raise HTTPException(422, "Проверьте поля формы.")
    return Response(
        result.content,
        status_code=result.status_code,
        media_type=result.headers.get("content-type"),
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
    )
