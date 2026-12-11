"""Local web interface for MathSolver. Uses only the Python standard library."""
from __future__ import annotations

import json
import mimetypes
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import calculator
import mathservice

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
MAX_BODY = 64 * 1024


class Handler(BaseHTTPRequestHandler):
    server_version = "MathSolver/1.0"

    def _send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
        self._send(status, body, "application/json; charset=utf-8")

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            target = WEB / "index.html"
        elif path in ("/app.css", "/app.js"):
            target = WEB / path.lstrip("/")
        elif path == "/api/health":
            self._json(200, {"ok": True, "name": "MathSolver"})
            return
        else:
            self._json(404, {"ok": False, "error": "Страница не найдена"})
            return
        try:
            content = target.read_bytes()
        except OSError:
            self._json(500, {"ok": False, "error": "Файл интерфейса не найден"})
            return
        mime = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
        if mime.startswith("text/") or mime in ("application/javascript",):
            mime += "; charset=utf-8"
        self._send(200, content, mime)

    def do_POST(self) -> None:
        if urlparse(self.path).path != "/api/solve":
            self._json(404, {"ok": False, "error": "Маршрут не найден"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY:
                self._json(413, {"ok": False, "error": "Слишком большой или пустой запрос"})
                return
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("Ожидался JSON-объект")
            action = payload.pop("action", "")
            if action == "calculate":
                expression = str(payload.get("expression", "")).strip()
                if not expression or len(expression) > 500:
                    raise ValueError("Введите выражение длиной до 500 символов")
                result = calculator.solve(expression)
                self._json(200, {
                    "ok": result.error is None,
                    "kind": "calculation",
                    "expression": result.expression,
                    "result": str(result.result) if result.result is not None else None,
                    "steps": [{"title": step.title, "detail": step.detail} for step in result.steps],
                    "error": result.error,
                })
                return
            result = mathservice.api_handle(action, payload)
            self._json(200, result)
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as exc:
            self._json(400, {"ok": False, "error": str(exc)})
        except Exception:
            self._json(500, {"ok": False, "error": "Внутренняя ошибка сервера"})

    def log_message(self, fmt: str, *args) -> None:
        print("[MathSolver] " + fmt % args)


def main() -> None:
    import argparse
    parser = argparse.ArgumentParser(description="Запуск веб-интерфейса MathSolver")
    parser.add_argument("--host", default="127.0.0.1", help="Адрес привязки (по умолчанию только локальный компьютер)")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("Порт должен быть в диапазоне 1..65535")
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"MathSolver открыт: http://{args.host}:{args.port}")
    print("Для остановки нажмите Ctrl+C")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\\nОстановка MathSolver...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
