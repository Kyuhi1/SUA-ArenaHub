import time
import uuid
from contextvars import ContextVar
from datetime import datetime, timezone

from fastapi.responses import JSONResponse

APPLICATION = "MatchService"
CORRELATION_HEADER = "X-Correlation-ID"

correlation_id = ContextVar("correlation_id", default="-")
request_url = ContextVar("request_url", default="-")


def log(level: str, message: str):
    now = datetime.now(timezone.utc)
    millis = now.microsecond // 1000
    entry = {
        "timestamp": f"{now:%Y-%m-%dT%H:%M:%S}.{millis:03d}Z",
        "level": level,
        "url": request_url.get(),
        "correlationId": correlation_id.get(),
        "application": APPLICATION,
        "message": message,
    }
    print(
        f"{now:%Y-%m-%d %H:%M:%S},{millis:03d} {level} {entry['url']} "
        f"Correlation: {entry['correlationId']} [{APPLICATION}] - {message}",
        flush=True,
    )


def correlation_headers() -> dict:
    return {CORRELATION_HEADER: correlation_id.get()}


async def log_requests(request, call_next):
    if request.url.path == "/health":
        return await call_next(request)

    cid = request.headers.get(CORRELATION_HEADER) or str(uuid.uuid4())
    correlation_id.set(cid)
    request_url.set(str(request.url))
    start = time.time()
    try:
        response = await call_next(request)
    except Exception as e:
        log("ERROR", f"{request.method} → unhandled error: {e!r}")
        response = JSONResponse({"detail": "Internal server error"}, status_code=500)
    duration = int((time.time() - start) * 1000)

    level = "INFO"
    if response.status_code >= 400:
        level = "WARN"
    if response.status_code >= 500:
        level = "ERROR"
    log(level, f"{request.method} → {response.status_code} ({duration} ms)")
    response.headers[CORRELATION_HEADER] = cid
    return response
