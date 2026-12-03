@echo off
cd /d "%~dp0"
.venv\Scripts\python.exe scripts\init_env.py || exit /b 1
docker desktop start || exit /b 1
docker compose --profile full up -d --wait auth-db memory-db minio || exit /b 1
.venv\Scripts\python.exe scripts\run.py
