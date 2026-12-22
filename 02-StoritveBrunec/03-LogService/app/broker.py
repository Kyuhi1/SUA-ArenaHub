import json
import os
from datetime import datetime, timezone

import pika
from sqlalchemy.orm import Session

from .models import LogEntry

RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://arenahub:arenahub@rabbitmq:5672/%2F")
LOG_EXCHANGE = "brunec.logs"
LOG_QUEUE = "brunec.logging"


def format_line(timestamp: datetime, level: str, url: str, correlation_id: str, application: str, message: str) -> str:
    return (
        f"{timestamp:%Y-%m-%d %H:%M:%S},{timestamp.microsecond // 1000:03d} {level} {url} "
        f"Correlation: {correlation_id} [{application}] - {message}"
    )


def parse_log(body: bytes) -> LogEntry:
    text = body.decode("utf-8", errors="replace")
    try:
        data = json.loads(text)
        timestamp = datetime.fromisoformat(data["timestamp"]).astimezone(timezone.utc)
        entry = LogEntry(
            timestamp=timestamp,
            log_type=data["level"],
            url=data["url"],
            correlation_id=data["correlationId"],
            app_name=data["application"],
            message=data["message"],
        )
        entry.raw = format_line(timestamp, entry.log_type, entry.url, entry.correlation_id, entry.app_name, entry.message)
        return entry
    except (ValueError, KeyError, TypeError):
        return LogEntry(
            timestamp=datetime.now(timezone.utc),
            log_type="ERROR",
            url="-",
            correlation_id="-",
            app_name="-",
            message="Invalid log message",
            raw=text,
        )


def move_logs_to_database(db: Session) -> int:
    connection = pika.BlockingConnection(pika.URLParameters(RABBITMQ_URL))
    try:
        channel = connection.channel()
        channel.exchange_declare(LOG_EXCHANGE, exchange_type="fanout", durable=True)
        queue = channel.queue_declare(LOG_QUEUE, durable=True)
        channel.queue_bind(LOG_QUEUE, LOG_EXCHANGE)

        saved = 0
        last_tag = None
        for _ in range(queue.method.message_count):
            method, _properties, body = channel.basic_get(LOG_QUEUE, auto_ack=False)
            if method is None:
                break
            db.add(parse_log(body))
            last_tag = method.delivery_tag
            saved += 1

        db.commit()
        if last_tag is not None:
            channel.basic_ack(last_tag, multiple=True)
        return saved
    finally:
        if connection.is_open:
            connection.close()
