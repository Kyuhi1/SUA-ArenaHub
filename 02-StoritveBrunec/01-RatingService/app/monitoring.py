import json
import os
import queue
import threading
import time
import uuid
from contextvars import ContextVar
from datetime import datetime, timezone

import pika
from fastapi.responses import JSONResponse

APPLICATION = "RatingService"
RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://arenahub:arenahub@rabbitmq:5672/%2F")
LOG_EXCHANGE = "brunec.logs"
LOG_QUEUE = "brunec.logging"
TEAM_LOG_EXCHANGE = "arenahub.logs"
CORRELATION_HEADER = "X-Correlation-ID"

correlation_id = ContextVar("correlation_id", default="-")
request_url = ContextVar("request_url", default="-")
logs = queue.Queue(maxsize=10000)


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
    try:
        logs.put_nowait(entry)
    except queue.Full:
        pass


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


def send_logs():
    while True:
        entry = logs.get()
        try:
            connection = pika.BlockingConnection(pika.URLParameters(RABBITMQ_URL))
            channel = connection.channel()
            channel.exchange_declare(LOG_EXCHANGE, exchange_type="fanout", durable=True)
            channel.queue_declare(LOG_QUEUE, durable=True)
            channel.queue_bind(LOG_QUEUE, LOG_EXCHANGE)
            channel.exchange_declare(TEAM_LOG_EXCHANGE, exchange_type="fanout", durable=True)
            properties = pika.BasicProperties(content_type="application/json", delivery_mode=2)
            while entry is not None:
                body = json.dumps(entry, ensure_ascii=False).encode()
                channel.basic_publish(LOG_EXCHANGE, "", body, properties)
                channel.basic_publish(TEAM_LOG_EXCHANGE, "", body, properties)
                entry = None if logs.empty() else logs.get_nowait()
            connection.close()
        except Exception as e:
            print(f"RabbitMQ ni dosegljiv: {e!r}", flush=True)
            if entry is not None:
                try:
                    logs.put_nowait(entry)
                except queue.Full:
                    pass
            time.sleep(5)


def start_monitoring():
    threading.Thread(target=send_logs, daemon=True).start()
