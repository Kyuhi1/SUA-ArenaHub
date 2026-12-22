# Log Service

**Lastnik:** Matic Kuhar
**Tehnologije:** C# – ASP.NET Core 10, EF Core + Npgsql, PostgreSQL 17, RabbitMQ
**Vrata:** 8080 v Dockerju, 8084 na hostu
**OpenAPI:** `/openapi/v1.json`, UI: `/scalar`

## Namen
Ob klicu prenese loge vseh storitev iz RabbitMQ (vrsta `arenahub.logging`) v svojo bazo `log-db` in jih vrača po datumih. Oblika logov: [korenski README](../../README.md#beleženje-logging--messaging).

## API
| Metoda | Pot | Opis | Odgovori |
|---|---|---|---|
| POST | `/logs` | prenese loge, ki so ob klicu v vrsti, v bazo; vrne `{ saved }` | 200, 503 (RabbitMQ ni dosegljiv) |
| GET | `/logs/{datumOd}/{datumDo}` | logi med datumoma `yyyy-MM-dd` (UTC, vključno z obema dnevoma) | 200, 400 |
| DELETE | `/logs` | izbriše vse loge iz baze | 204 |
| GET | `/health` | stanje storitve in baze | 200, 503 |

Sporočilo se iz vrste odstrani šele, ko je log shranjen v bazi.
Log Service svoje loge piše samo v konzolo: če bi jih objavljal, bi vsak `POST /logs` v vrsto dodal nove.

## Zagon
Iz korena repozitorija: `docker compose up --build -d`.
