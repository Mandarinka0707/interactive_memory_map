import secrets
from pathlib import Path

env_file = Path(__file__).resolve().parents[1] / ".env"
if not env_file.exists():
    with open(env_file, "x", encoding="utf-8") as config:
        for name in ("AUTH", "MEMORY", "REDIS", "QUEUE", "STORAGE", "INTERNAL"):
            print(f"{name}_PASSWORD={secrets.token_hex(32)}", file=config)
        print("AI_API_URL=\nAI_API_KEY=", file=config)
