# Match Service

**Lastnik:** Tilen Brunec
**Tehnologije:** Python 3.12, FastAPI, SQLAlchemy, PostgreSQL 17, PyJWT, RabbitMQ (pika)
**Port:** 8000 v Dockerju, 8002 na hostu
**OpenAPI:** `/openapi.json`, Swagger UI: `/docs`

## Namen
Vodi tekme od termina do potrjenega rezultata, vključno s spori. Po potrditvi objavi dogodek MatchCompleted.

## Lastni podatki (baza `match-db`)
| Entiteta | Polja |
|---|---|
| Match | id, tournament_id, round, game, team_a_id/name/player_ids, team_b_id/name/player_ids, status, scheduled_at, proposed_at, proposed_by_team_id, report_a, report_b, score_a, score_b, winner_team_id, completed_at, created_at, updated_at |
| Dispute | id, match_id, opened_by_team_id, reason, evidence_url, status (OPEN/RESOLVED), resolution, created_at |

Statusi: `SCHEDULED → READY → IN_PROGRESS → AWAITING_CONFIRMATION → COMPLETED / DISPUTED`, nedovoljen prehod vrne 409.

## API (`/v1`)
| Metoda | Pot | Opis |
|---|---|---|
| POST | `/v1/matches` | ustvari tekmo |
| GET | `/v1/matches`, `/v1/matches/{id}` | branje tekem (filtri `tournament_id`, `status`, `game`) |
| POST | `/v1/matches/{id}/schedule/propose`, `/schedule/confirm` | dogovarjanje termina |
| POST | `/v1/matches/{id}/start` | začetek tekme |
| POST | `/v1/matches/{id}/results` | vnos rezultata ekipe |
| POST/GET | `/v1/matches/{id}/disputes` | spori |
| POST | `/v1/matches/{id}/disputes/{dispute_id}/resolve` | odločitev admina (rezultat ali ponovna tekma) |
| POST | `/v1/matches/{id}/forfeit` | forfeit ob zamudi |
| GET | `/health` | stanje |

## Avtentikacija, beleženje in heartbeat
- **JWT:** vsi endpointi razen `/health`, `/docs`, `/openapi.json` in `POST /v1/matches` (kliče ga Tournament Service brez žetona) zahtevajo `Authorization: Bearer <token>` (RS256, ključ iz `PLAYER_AUTH_JWK_SET_URI`). Neveljaven ali potekel žeton → `401` `{"detail": "..."}`.
- **Logi:** `app/monitoring.py` prevzame ali ustvari `X-Correlation-ID`, ga vrne v odgovoru in ga skupaj s prejetim žetonom posreduje v `MatchCompleted`, zabeleži vsako zahtevo in dogodke ter loge pošlje v RabbitMQ (`brunec.logs` → `brunec.logging` in skupni `arenahub.logs`).
- **Heartbeat:** vsakih 30 s na naslove `HEARTBEAT_URL_*` pod imenom `MatchService`.

## Dogodki
Objavi `MatchCompleted` (HTTP POST na URL-je iz `MATCH_COMPLETED_SUBSCRIBERS`).

Podrobnosti, zagon, primeri in format dogodka: [skupni README](../README.md).
