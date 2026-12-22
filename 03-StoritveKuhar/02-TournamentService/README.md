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
| Registration | tournamentId, teamId (UUID ekipe iz Team Service), seed |
| BracketMatch | tournamentId, round, position, teamAId, teamBId, winnerTeamId, matchId (UUID tekme v Match Service) |

### Življenjski cikel
`DRAFT → REGISTRATION → IN_PROGRESS → FINISHED`, iz `DRAFT` ali `REGISTRATION` lahko → `CANCELLED`.
(Faza `SEEDING` se izvede znotraj operacije start; `FINISHED` nastavi dogodek `MatchCompleted` za finale.)

### Pravila
- Turnir se ureja samo v `DRAFT`, ekipe se prijavljajo in odjavljajo samo v `REGISTRATION`.
- Ekipa mora obstajati in igrati isto igro (preveri Team Service); največ `maxTeams` ekip.
- Storitev hrani samo ID ekipe (UUID) – ime in sestava ekipe sta v Team Service.
- Imena iger so v skupnem zapisu z velikimi črkami (`cs2` → `CS2`, `League of Legends` → `LEAGUE OF LEGENDS`).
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
| POST | `/v1/tournaments/{id}/registrations` | prijava ekipe `{ teamId }` | 201, 401, 404, 409, 422, 503 |
| POST | `/v1/tournaments/{id}/start` | seeding + bracket → IN_PROGRESS, tekme v Match Service; ponovni klic ustvari manjkajoče tekme | 200, 404, 409 |
| PUT | `/v1/tournaments/{id}` | uredi turnir (samo DRAFT) | 200, 400, 404, 409 |
| PUT | `/v1/tournaments/{id}/status` | `{ status: REGISTRATION \| CANCELLED }` | 200, 400, 404, 409 |
| DELETE | `/v1/tournaments/{id}` | izbriši (samo DRAFT/CANCELLED) | 204, 404, 409 |
| DELETE | `/v1/tournaments/{id}/registrations/{teamId}` | odjava ekipe (samo REGISTRATION) | 204, 404, 409 |
| GET | `/health` | stanje storitve in baze | 200, 503 |

Napake so v obliki ProblemDetails (RFC 9457).

### Sodelovanje z drugimi storitvami
| Klic | Namen | Ob izpadu |
|---|---|---|
| Team Service `GET /v1/teams/{teamId}` | preverjanje ekipe ob prijavi (posreduje JWT uporabnika iz glave `Authorization`) | 503, prijava začasno ni mogoča |
| Rating Service `GET /v1/ratings?game=&teamIds=` | ratingi za seeding | naključni seeding |
| Match Service `POST /v1/matches` | ob startu in ob napredovanju ustvari tekme kroga (ID tekme se shrani kot `matchId`) | turnir vseeno začne, tekme ostanejo brez `matchId`; ustvari jih ponovni `start` ali naslednji rezultat |

Klici imajo časovno omejitev 2 s. Naslovi so v konfiguraciji (`Services__Team`, `Services__Rating`, `Services__Match`).

## Dogodki
Posluša `MatchCompleted` iz Match Service na `POST /v1/events/match-completed` (naslov je v `MATCH_COMPLETED_SUBSCRIBERS` Match Service; endpoint ni izpostavljen prek Gatewaya):

1. zmagovalec se zapiše v tekmo bracketa (`winnerTeamId`),
2. ko sta znana zmagovalca tekem (r, 2q-1) in (r, 2q), nastane tekma (r+1, q) in se ustvari v Match Service,
3. ko je znan zmagovalec finala, je turnir `FINISHED`.

Tekma, ki ni del bracketa, in ponovljen dogodek se prezreta (odgovor `204`).

## Beleženje
Koda v mapi `Logging` vsak log izpiše v konzolo in objavi v RabbitMQ (glej [Beleženje](../../README.md#beleženje-logging--messaging)). Storitev prevzame `X-Correlation-ID` iz zahteve ali ustvari novega in ga pošlje v klicih Team, Rating in Match Service.

## Zagon

Tournament Service za seeding kliče Rating Service (Tilen), za prijave pa Team Service (Patrik), zato ga zaganjaj skupaj z ostalimi storitvami **iz korena repozitorija**:

```bash
docker compose up --build -d
docker compose ps        # vse storitve morajo biti (healthy)
```

- `http://localhost:8081/health` vrne `Healthy`, na `http://localhost:8081/scalar` je dokumentacija z gumbom *Test Request* za vsako operacijo.
- `docker compose down` ustavi storitve, `docker compose down -v` pobriše še baze (ob naslednjem zagonu se testni podatki naložijo znova).

Storitev deluje tudi sama (`docker compose up --build -d` v mapi `03-StoritveKuhar`), le da je takrat Rating Service nedosegljiv (naključni seeding) in prijave vračajo `503`.

### Lokalni razvoj (`dotnet run`)

V Dockerju naj tečeta baza in Rating Service, storitev pa zaženi iz izvorne kode. Iz korena repozitorija:

```bash
docker compose up -d tournament-db rating-service
cd 03-StoritveKuhar/02-TournamentService
dotnet run
```

Nastavitve za ta način so v `appsettings.Development.json`: baza na `localhost:5433`, Rating Service na `localhost:8003`, Team Service na `localhost:8083` (dogovorjena vrata, ko bo storitev na voljo). Dokumentacija: http://localhost:5033/scalar.

## Testiranje

Testni podatki se naložijo sami (`SeedTestData`) in uporabljajo skupne testne ID-je (korenski README): turnir **FERI CS2 Winter Cup** (`c0000000-0000-4000-8000-000000000001`) je v stanju `REGISTRATION`, ekipi `a0000000-…-000000000001` in `a0000000-…-000000000002` sta že prijavljeni.

Najhitreje testiraš v Scalarju. Priporočen vrstni red:

1. `GET /v1/tournaments?status=REGISTRATION` – turnir FERI CS2 Winter Cup.
2. `POST /v1/tournaments/c0000000-0000-4000-8000-000000000001/start` → `200` in bracket ekipa 1 – ekipa 2; seeda določi rating iz Rating Service, tekma je ustvarjena v Match Service (`matchId`). V `docker compose logs tournament-service` je vrstica »seeding po ratingu«.
3. `GET .../bracket` in `GET .../registrations` – tekme in seedi so shranjeni, turnir je `IN_PROGRESS`; ponovni start vrne `409`. Tekmo vidiš tudi v Match Service: `GET http://localhost:8002/v1/matches/{matchId}`.
4. Življenjski cikel na novem turnirju: `POST /v1/tournaments` → `PUT .../status` `REGISTRATION` → `PUT .../status` `CANCELLED` → `DELETE` → `204`. Prepovedani koraki (npr. urejanje po odprtju prijav) vrnejo `409`.
5. Prijava ekipe na turnir v stanju `REGISTRATION`: ID ekipe CS2 iz `GET http://localhost:8083/v1/teams` → `201`, ponovna prijava → `409`, ekipa druge igre ali neobstoječ UUID → `422`, ID, ki ni UUID → `400`.

**Izpadi:** `docker compose stop team-service` (iz korena) – prijava vrne `503`, ostalo deluje. `docker compose stop rating-service` – start turnirja uspe z naključnim seedingom, v dnevniku je opozorilo. `docker compose stop match-service` – start uspe, tekme pa ostanejo brez `matchId` (opozorilo v dnevniku); ko storitev spet deluje, jih ustvari ponovni `start`. Storitev znova zaženeš z `docker compose start <ime>`.
