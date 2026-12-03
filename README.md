# Следы

Дневник путешествий с картой, фотографиями и поиском воспоминаний. Открой папку `sledy` в VS Code. Все команды ниже выполняются из неё в PowerShell.

## Запуск

На настроенном компьютере запусти `.\start.cmd` и открой [приложение](http://127.0.0.1:5173/). Оставь терминал открытым на время работы. Ctrl+C останавливает серверы Python и Vite. Контейнерами управляет Docker Compose.

При первой установке нужны Python 3.11, Node.js 24 с npm и Docker Desktop с Linux-контейнерами. Сначала установи зависимости.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r backend/requirements.lock.txt
npm.cmd --prefix frontend ci
.\start.cmd
```

## Куда вносить изменения

| Путь | Назначение |
| --- | --- |
| `backend/gateway/main.py` | Входная точка API, проверка сессии и передача запросов сервисам |
| `backend/auth/` | Регистрация, вход, выход, сессии и база пользователей |
| `backend/memory/` | Путешествия, воспоминания, фотографии, EXIF и поиск мест |
| `backend/search/` | Поиск по записям и отбор ключевых моментов |
| `backend/infrastructure.py` | Подключения к базе воспоминаний, MinIO, Redis и RabbitMQ через Celery |
| `frontend/src/main.jsx`, `App.jsx` | Запуск React и переключение между авторизацией и дневником |
| `frontend/src/api/` | Запросы к API Gateway |
| `frontend/src/features/auth/` | Формы входа и регистрации |
| `frontend/src/features/journal/` | Вкладки, навигация, состояние открытого путешествия |
| `frontend/src/features/trips/` | Карточки путешествий |
| `frontend/src/features/memories/` | Редактор воспоминания |
| `frontend/src/features/map/` | Карта, фотометки, поиск места и управление масштабом |
| `frontend/src/features/search/` | Получение и фильтрация результатов поиска |
| `frontend/src/components/`, `utils/`, `styles/`, `assets/` | Общие компоненты, функции, стили и изображения |
| `scripts/` | Подготовка окружения и запуск процессов |
| `tests/integration/` | Проверки взаимодействия сервисов |

В каждом Python-сервисе точка входа называется `main.py`. В Auth и Memory файлы `schemas.py` описывают входные данные, а `database.py` — таблицы. Работа с фотографиями разделена между `memory/images.py` (проверка файла, EXIF и миниатюры) и `memory/service.py` (сохранение и очистка). Правила выбора ключевых воспоминаний находятся в `search/ranking.py`.

## Как проходит запрос

React отправляет запросы на `/api`. Vite перенаправляет их в Gateway (8100). Gateway проверяет сессию через Auth (8101) и обращается к Memory (8102) или Search (8103). Для поиска Search запрашивает записи пользователя у Memory по HTTP.

Docker Compose хранит данные в именованных томах. Для обычного запуска нужны две базы PostgreSQL и MinIO. Дополнительные Redis и RabbitMQ запускаются командой `docker compose --profile full up -d`. Локальные настройки находятся в `.env`. При первой установке скрипт создаёт этот файл автоматически. Сохраняй его при работе с существующими томами.

## Проверка

При запущенном приложении открой второй терминал в папке `sledy`.

```powershell
.\.venv\Scripts\python -m tests.integration.check_memory
npm.cmd --prefix frontend run build
```

Первая команда создаёт временные аккаунты и проверяет доступ к путешествиям, обработку фото, поиск и удаление данных. Вторая собирает интерфейс в `frontend/dist`. Исходный код интерфейса находится в `frontend/src`.
