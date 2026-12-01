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
| PUT | `/v1/tournaments/{id}/status` | `{ status: REGISTRATION \| CANCELLED }` | 200, 400, 404, 409 |
| DELETE | `/v1/tournaments/{id}` | izbriši (samo DRAFT/CANCELLED) | 204, 404, 409 |
| DELETE | `/v1/tournaments/{id}/registrations/{teamId}` | odjava ekipe (samo REGISTRATION) | 204, 404, 409 |
| GET | `/health` | stanje storitve in baze | 200, 503 |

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

Potrebuješ samo Docker. Vse ukaze poganjaj iz mape `03-StoritveKuhar`.

**1. Zaženi storitev.** Dokler Team in Rating Service nista pripravljena, ju nadomesti WireMock (`docker-compose.mock.yml`):

```bash
docker compose -f docker-compose.yml -f docker-compose.mock.yml up --build -d
docker compose ps        # vse tri storitve morajo biti (healthy)
```

Ko bosta pravi storitvi na voljo, zadošča `docker compose up --build -d`.

**2. Preveri, da živi.** `http://localhost:8081/health` vrne `Healthy`, na `http://localhost:8081/scalar` pa je dokumentacija z gumbom *Test Request* za vsako operacijo.

**3. Ustavi.** `docker compose down` ustavi storitve, `docker compose down -v` pobriše še bazo (ob naslednjem zagonu se testni podatki naložijo znova).

### Lokalni razvoj (`dotnet run`)

V Dockerju naj tečeta samo baza in mock, storitev pa zaženi iz IDE ali terminala:

```bash
docker compose -f docker-compose.yml -f docker-compose.mock.yml up -d tournament-db external-mock
cd 02-TournamentService && dotnet run
```

Nastavitve za ta način so v `appsettings.Development.json` (baza na `localhost:5433`, mock na `localhost:8090`).

## Testiranje

Testni podatki se naložijo sami (`SeedTestData`) in uporabljajo dogovorjene ID-je ekipe (tabela v `02-StoritveBrunec/README.md`): turnir **FERI CS2 Winter Cup** je v stanju `REGISTRATION`, ekipi `1` (Natus Vincere) in `2` (FaZe Clan) sta že prijavljeni. Team mock pozna ekipe `1`–`3` (CS2) in `9` (League of Legends); vse ostale zanj ne obstajajo.

Najhitreje testiraš v Scalarju ali z `TournamentService.http` (nastavi `@host = http://localhost:8081`). Priporočen vrstni red:

1. `GET /v1/tournaments?status=REGISTRATION` – poišči id turnirja FERI CS2 Winter Cup.
2. `POST .../registrations` z `{ "teamId": "3" }` → `201`. Še enkrat → `409`, `9` → `422` (druga igra), `99` → `422` (ne obstaja).
3. `POST .../start` → `200` in bracket: ekipa 3 (Vitality) ima bye, 1 (NAVI) igra proti 2 (FaZe) – seedi po ratingu 1388, 1339, 1281.
4. `GET .../bracket` in `GET .../registrations` – tekme in seedi so shranjeni, turnir je `IN_PROGRESS`.
5. Življenjski cikel na novem turnirju: `POST /v1/tournaments` → `PUT .../status` `REGISTRATION` → `PUT .../status` `CANCELLED` → `DELETE` → `204`. Prepovedani koraki (npr. urejanje po odprtju prijav) vrnejo `409`.

**Izpad drugih storitev:** ustavi mock z `docker compose -f docker-compose.yml -f docker-compose.mock.yml stop external-mock`. Prijava ekipe zdaj vrne `503`, start turnirja pa vseeno uspe z naključnim seedingom (v `docker compose logs tournament-service` je opozorilo). Mock nato znova zaženi z `start external-mock`.