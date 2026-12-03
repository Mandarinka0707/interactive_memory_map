import subprocess
import sys
import time
import urllib.request
from pathlib import Path

root = Path(__file__).resolve().parents[1]
processes = []
try:
    for module, port in [("auth", 8101), ("memory", 8102), ("search", 8103), ("gateway", 8100)]:
        proc = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", f"backend.{module}.main:app", "--port", str(port)],
            cwd=root,
        )
        processes.append(proc)
        for attempt in range(60):
            if proc.poll() is not None:
                raise SystemExit(f"{module} stopped")
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/openapi.json", timeout=1).close()
                break
            except OSError:
                time.sleep(0.25)
        else:
            raise SystemExit(f"{module} startup timed out")
    processes.append(
        subprocess.Popen(["node", "node_modules/vite/bin/vite.js"], cwd=root / "frontend")
    )
    while all(proc.poll() is None for proc in processes):
        time.sleep(0.5)
except KeyboardInterrupt:
    pass
finally:
    for proc in reversed(processes):
        if proc.poll() is None:
            proc.terminate()
