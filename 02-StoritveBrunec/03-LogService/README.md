# Log Service (Brunec)

**Lastnik:** Tilen Brunec
**Tehnologije:** Python 3.12, FastAPI, SQLAlchemy, PostgreSQL 17, RabbitMQ (pika)
**Port:** 8000 v Dockerju, 8004 na hostu
**OpenAPI:** `/openapi.json`, Swagger UI: `/docs`

## Namen
Ob klicu prenese loge Match in Rating Service iz moje vrste `brunec.logging` (RabbitMQ) v svojo bazo `brunec-log-db` in jih vrača po datumih. Oblika logov: [skupni README](../README.md#beleženje-logging--rabbitmq).

## Lastni podatki (baza `brunec-log-db`)
| Entiteta | Polja |
|---|---|
| LogEntry | id, timestamp (UTC), log_type (INFO/WARN/ERROR), url, correlation_id, app_name, message, raw (originalna vrstica) |

## API
| Metoda | Pot | Opis | Odgovori |
|---|---|---|---|
| POST | `/logs` | prenese vse loge, ki so ob klicu v vrsti `brunec.logging`, v bazo; vrne `{ "saved": n }` | 200, 503 (RabbitMQ ni dosegljiv) |
| GET | `/logs/{datumOd}/{datumDo}` | logi med datumoma `yyyy-MM-dd` (UTC, vključno z obema dnevoma) | 200, 400, 422 |
| DELETE | `/logs` | izbriše vse loge iz baze | 204 |
| GET | `/health` | stanje storitve in baze | 200, 503 |

Sporočilo se iz vrste odstrani šele, ko je log shranjen v bazi. Sporočilo, ki ni veljaven JSON v dogovorjeni obliki, se shrani z `log_type` `ERROR` in originalno vsebino v `raw`, da ne blokira vrste.

Log Service svoje loge piše samo v konzolo (kot Maticov Log Service): če bi jih objavljal, bi vsak `POST /logs` v vrsto dodal nove. Heartbeat pošilja pod imenom `BrunecLogService`.

## Okoljske spremenljivke
| Spremenljivka | Privzeto | Opis |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | nastavi compose | baza `brunec-log-db` |
| `RABBITMQ_URL` | `amqp://arenahub:arenahub@rabbitmq:5672/%2F` | skupni RabbitMQ iz korenskega compose |
| `HEARTBEAT_URL_KUHAR`, `HEARTBEAT_URL_BEVC`, `HEARTBEAT_URL_BRUNEC` | prazno | Status Monitorji članov |

## Testiranje
```bash
curl -X POST http://localhost:8004/logs
curl http://localhost:8004/logs/2026-12-22/2026-12-22
curl -X DELETE http://localhost:8004/logs
```
