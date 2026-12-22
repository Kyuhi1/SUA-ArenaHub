# Rating Service

**Lastnik:** Tilen Brunec
**Tehnologije:** Python 3.12, FastAPI, SQLAlchemy, PostgreSQL 17, PyJWT, RabbitMQ (pika)
**Port:** 8000 v Dockerju, 8003 na hostu
**OpenAPI:** `/openapi.json`, Swagger UI: `/docs`

## Namen
Izračun Elo ratinga ekip in igralcev ločeno po igri ter vzdrževanje sezonskih in all-time lestvic.

## Lastni podatki (baza `rating-db`)
| Entiteta | Polja |
|---|---|
| Rating | id, entity_type (TEAM/PLAYER), entity_id, entity_name, game, season_id (null = all-time), rating, games_played, wins, losses, last_played_at |
| RatingHistory | id, entity_type, entity_id, game, season_id, old_rating, new_rating, match_id, created_at |
| Season | id, name, game, status (ACTIVE/CLOSED), started_at, ended_at |

## Logika
- Elo, začetni rating 1000, K=40 za provisional (`games_played < 10`), sicer K=20.
- Posodobi all-time rating in rating aktivne sezone igre.
- Decay: neaktivnim več kot N dni (privzeto 30) zniža rating za 25, ne pod 1000.
- Dogodek z že obdelanim `match_id` se ignorira.

## API (`/v1`)
| Metoda | Pot | Opis |
|---|---|---|
| POST | `/v1/events/match-completed` | sprejem dogodka MatchCompleted |
| GET | `/v1/ratings?game=&teamIds=` | ratingi več ekip (seeding) |
| GET | `/v1/ratings/teams/{id}`, `/v1/ratings/players/{id}` | rating ekipe / igralca |
| GET | `/v1/ratings/{entity_type}/{entity_id}/history` | zgodovina ratinga |
| GET | `/v1/leaderboards` | lestvica po igri, tipu in sezoni |
| POST/GET | `/v1/seasons`, POST `/v1/seasons/{id}/close` | sezone |
| POST | `/v1/ratings/decay` | decay ob neaktivnosti |
| GET | `/health` | stanje |

## Avtentikacija, beleženje in heartbeat
- **JWT:** vsi endpointi razen `/health`, `/docs`, `/openapi.json` in `GET /v1/ratings` (seeding v Tournament Service brez žetona) zahtevajo `Authorization: Bearer <token>` (RS256, ključ iz `PLAYER_AUTH_JWK_SET_URI`). Neveljaven ali potekel žeton → `401` `{"detail": "..."}`.
- **Logi:** `app/monitoring.py` prevzame ali ustvari `X-Correlation-ID`, ga vrne v odgovoru, zabeleži vsako zahtevo in dogodke ter loge pošlje v RabbitMQ (`brunec.logs` → `brunec.logging` in skupni `arenahub.logs`).
- **Heartbeat:** vsakih 30 s na naslove `HEARTBEAT_URL_*` pod imenom `RatingService`.

## Dogodki
Posluša `MatchCompleted` (Match Service); dogodek mora vsebovati žeton, ki ga Match posreduje iz prejete zahteve.

Podrobnosti, zagon in primeri: [skupni README](../README.md).
