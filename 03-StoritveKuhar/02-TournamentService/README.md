# Tournament Service

**Lastnik:** Matic Kuhar
**Tehnologije:** C# – ASP.NET Core 10 Web API (Controllers), EF Core + Npgsql, PostgreSQL 17
**Vrata:** 8080 v Dockerju, 8081 na hostu
**OpenAPI:** `/openapi/v1.json`, UI: `/scalar`

## Namen
Upravlja turnirje in njihov življenjski cikel, prijave ekip ter generiranje bracketa.
Je lastnik podatkov o turnirjih; druge storitve do njih dostopajo samo prek tega API-ja.

## Načrt

### Lastni podatki (baza `tournament-db`)
| Entiteta | Polja |
|---|---|
| Tournament | id, name, game, minTeams, maxTeams, registrationDeadline, status, createdAt |
| Registration | tournamentId, teamId, teamName, seed |
| BracketMatch | tournamentId, round, position, teamAId, teamBId, winnerTeamId |

### Življenjski cikel
`DRAFT → REGISTRATION → IN_PROGRESS → FINISHED`, iz `DRAFT` ali `REGISTRATION` lahko → `CANCELLED`.
(Faza `SEEDING` se izvede znotraj operacije start; `FINISHED` pride v fazi z dogodki.)

### Pravila
- Turnir se ureja samo v `DRAFT`, ekipe se prijavljajo in odjavljajo samo v `REGISTRATION`.
- Ekipa mora obstajati in igrati isto igro (preveri Team Service); največ `maxTeams` ekip.
- Start zahteva vsaj `minTeams` ekip. Format: single elimination.
  Velikost bracketa je naslednja potenca 2, najboljši seedi dobijo bye.
- Seeding po ratingu (Rating Service); če ta ni dosegljiv, naključni seeding.

### API (`/v1`)
| Metoda | Pot | Opis | Odgovori |
|---|---|---|---|
| GET | `/v1/tournaments?status=&game=` | seznam turnirjev | 200 |
| GET | `/v1/tournaments/{id}` | podrobnosti | 200, 404 |
| GET | `/v1/tournaments/{id}/registrations` | prijavljene ekipe | 200, 404 |
| GET | `/v1/tournaments/{id}/bracket` | tekme bracketa | 200, 404 |
| POST | `/v1/tournaments` | ustvari turnir (DRAFT) | 201, 400 |
| POST | `/v1/tournaments/{id}/registrations` | prijava ekipe `{ teamId }` | 201, 404, 409, 422, 503 |
| POST | `/v1/tournaments/{id}/start` | seeding + bracket → IN_PROGRESS | 200, 404, 409 |
| PUT | `/v1/tournaments/{id}` | uredi turnir (samo DRAFT) | 200, 400, 404, 409 |
| PUT | `/v1/tournaments/{id}/status` | `{ status: REGISTRATION \| CANCELLED }` | 200, 404, 409 |
| DELETE | `/v1/tournaments/{id}` | izbriši (samo DRAFT/CANCELLED) | 204, 404, 409 |
| DELETE | `/v1/tournaments/{id}/registrations/{teamId}` | odjava ekipe (samo REGISTRATION) | 204, 404, 409 |
| GET | `/health` | stanje storitve | 200 |

Napake so v obliki ProblemDetails (RFC 9457).

### Sodelovanje z drugimi storitvami
| Klic | Namen | Ob izpadu |
|---|---|---|
| Team Service `GET /v1/teams/{teamId}/roster` | preverjanje ekipe ob prijavi | 503, prijava začasno ni mogoča |
| Rating Service `GET /v1/ratings?game=&teamIds=` | ratingi za seeding | naključni seeding |

Klici imajo časovno omejitev 2 s. Naslova sta v konfiguraciji (`Services__Team`, `Services__Rating`).

## Dogodki
Kasnejša faza: objavi `TournamentStarted`, `MatchScheduled`, `TournamentFinished`; posluša `MatchCompleted`.

## Zagon
_TODO (korak 1)._