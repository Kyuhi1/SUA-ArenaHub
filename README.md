# ArenaHub

Platforma za organizacijo amaterskih e-športnih turnirjev, zgrajena iz mikrostoritev.
Projekt pri predmetu Storitveno usmerjene arhitekture (SUA).

Idejna zasnova: [00-Documentation/00-IdejaProjekta.pdf](00-Documentation/00-IdejaProjekta.pdf)

## Ekipa in storitve

| Član | Storitve | Tehnologije | Mapa |
|---|---|---|---|
| Matic Kuhar | Frontend, Frontend API (API Gateway), Tournament Service | C# (ASP.NET Core, REST), Vite + React | [03-StoritveKuhar](03-StoritveKuhar/) |
| Tilen Brunec | Match Service, Rating Service | Python, FastAPI | [02-StoritveBrunec](02-StoritveBrunec/) |
| Patrik Bevc | Player & Auth Service, Team Service | Java, Spring Boot | [01-StoritveBevc](01-StoritveBevc/) |

## Struktura repozitorija

```
00-Documentation/     # idejna zasnova in projektna dokumentacija
01-StoritveBevc/      # storitve Patrika Bevca
02-StoritveBrunec/    # storitve Tilna Brunca (+ docker-compose.yml, .env.example)
03-StoritveKuhar/     # storitve Matica Kuharja (+ docker-compose.yml, .env.example)
docker-compose.yml    # zagon celotnega sistema (include compose datotek vseh članov)
```

## Zagon celotnega sistema (Docker)

Vse ukaze poganjaj iz **korena repozitorija** (mapa, v kateri je ta README).

1. Kloniraj repozitorij in se premakni vanj:
   ```bash
   git clone https://github.com/Kyuhi1/SUA-ArenaHub.git
   cd SUA-ArenaHub
   ```
2. Zgradi in zaženi vse storitve (prvič traja nekaj minut):
   ```bash
   docker compose up --build -d
   ```
3. Počakaj, da so vse storitve zdrave – v stolpcu STATUS mora pisati `(healthy)`:
   ```bash
   docker compose ps
   ```
4. Odpri dokumentacijo API-jev (tabela spodaj) in preizkusi operacije. Testni podatki se naložijo samodejno.
5. Ustavitev: `docker compose down`. Ponastavitev baz na testne podatke: `docker compose down -v`.

### Okoljske spremenljivke (`.env`)

Okoljske spremenljivke niso potrebne – vse imajo privzete vrednosti v compose datotekah. `.env.example` posameznega člana je samo predloga, ki pove, katere spremenljivke lahko spremeniš; Docker jo ignorira, upošteva samo datoteko `.env` (ta je v `.gitignore`).

### Storitve in naslovi

| Storitev | Dokumentacija API | Health | Baza (host) |
|---|---|---|---|
| Tournament Service | http://localhost:8081/scalar | http://localhost:8081/health | `localhost:5433` |
| Match Service | http://localhost:8002/docs | http://localhost:8002/health | `localhost:5434` |
| Rating Service | http://localhost:8003/docs | http://localhost:8003/health | `localhost:5435` |

Znotraj Dockerja se storitve kličejo po imenih (`tournament-service:8080`, `match-service:8000`, `rating-service:8000`).

## Testiranje storitev

Zaženi celoten sistem iz korena s sveže naloženimi testnimi podatki (`docker compose down -v && docker compose up --build -d`). Zahteve pošiljaj v dokumentaciji API-ja (*Try it out* / *Test Request*) ali s `curl`. ID-ji ekip, igralcev in tekem so v tabeli v [02-StoritveBrunec/README.md](02-StoritveBrunec/README.md).

Napake so pri Tournament v obliki ProblemDetails (`title`, `detail`, `status`), pri Match in Rating pa `{"detail": "..."}`.

### Tournament Service – `http://localhost:8081`

| # | Zahteva | Pričakovano |
|---|---|---|
| 1 | `GET /v1/tournaments` | `200`, trije testni turnirji |
| 2 | `GET /v1/tournaments?status=REGISTRATION` | `200`, samo FERI CS2 Winter Cup (id si zapomni) |
| 3 | `POST /v1/tournaments/{id}/start` | `200`, bracket NAVI (1) – FaZe (2); seed določi rating iz Rating Service |
| 4 | `POST /v1/tournaments/{id}/start` še enkrat | `409` – turnir ni več v stanju REGISTRATION |
| 5 | `POST /v1/tournaments` `{"name":"Test","game":"CS2","minTeams":2,"maxTeams":4,"registrationDeadline":"2027-01-15T18:00:00Z"}` | `201`, stanje `DRAFT` |
| 6 | `PUT /v1/tournaments/{novi id}/status` `{"status":"REGISTRATION"}` | `200`, stanje `REGISTRATION` |
| 7 | `PUT /v1/tournaments/{novi id}/status` `{"status":"CANCELLED"}`, nato `DELETE /v1/tournaments/{novi id}` | `200`, nato `204` |
| 8 | `POST /v1/tournaments` z imenom `"X"` | `400` z napako po poljih |

Celoten scenarij (urejanje, odjave, izpadi): [03-StoritveKuhar/02-TournamentService/README.md](03-StoritveKuhar/02-TournamentService/README.md).

### Match Service – `http://localhost:8002`

Glavni tok tekme – vsak korak vrne `200` (ustvarjanje `201`) in polje `status`:

| # | Zahteva | Pričakovan `status` |
|---|---|---|
| 1 | `POST /v1/matches` `{"tournament_id":1,"round":3,"game":"CS2","team_a_id":7,"team_a_name":"Astralis","team_b_id":8,"team_b_name":"Heroic"}` | `201`, `SCHEDULED`, `id` = 14 |
| 2 | `POST /v1/matches/14/schedule/propose` `{"team_id":7,"proposed_at":"2026-12-05T18:00:00Z"}` | `SCHEDULED` (predlog shranjen) |
| 3 | `POST /v1/matches/14/schedule/confirm` `{"team_id":8}` | `READY` |
| 4 | `POST /v1/matches/14/start` | `IN_PROGRESS` |
| 5 | `POST /v1/matches/14/results` `{"team_id":7,"score_a":16,"score_b":9}` | `AWAITING_CONFIRMATION` |
| 6 | `POST /v1/matches/14/results` `{"team_id":8,"score_a":16,"score_b":9}` | `COMPLETED`, `winner_team_id` 7 – objavi `MatchCompleted` |

Spor: `POST /v1/matches/3/disputes/1/resolve` `{"score_a":1,"score_b":2,"resolution":"VOD"}` → `COMPLETED`. Neujemanje rezultatov na tekmi 5 (ekipa 1 pošlje `2:0`, ekipa 3 `0:2`) → `DISPUTED`; `POST /v1/matches/5/disputes/2/resolve` `{"rematch":true}` → `SCHEDULED`.

Napake: ekipa proti sami sebi → `400`; `POST /v1/matches/8/start` (tekma še ni READY) → `409`; `GET /v1/matches/999` → `404`; rezultat na zaključeni tekmi → `409`.

### Rating Service – `http://localhost:8003`

| # | Zahteva | Pričakovano |
|---|---|---|
| 1 | `GET /v1/ratings/teams/7?game=CS2` (po tekmi 14 zgoraj) | rating Astralis se je zvišal (1150 → 1159), `games_played` +1 |
| 2 | `GET /v1/ratings/TEAM/7/history?game=CS2` | vnos z `match_id` 14 (`old_rating` → `new_rating`) |
| 3 | `GET /v1/ratings?game=CS2&teamIds=1,2,3` | `200`, trije ratingi (ta klic uporablja Tournament za seeding) |
| 4 | `GET /v1/leaderboards?game=CS2&limit=3` | `200`, lestvica, Team Vitality na 1. mestu |
| 5 | `POST /v1/seasons` `{"name":"Season 2","game":"CS2"}` | `409` – CS2 že ima aktivno sezono |
| 6 | `POST /v1/seasons/2/close`, nato znova | `200` `CLOSED`, nato `409` |
| 7 | `POST /v1/ratings/decay?days=30&amount=25` | `200`, `affected` > 0 (neaktivne ekipe in igralci) |
| 8 | `GET /v1/ratings?game=CS2&teamIds=abc` | `400` |

### Neodvisnost storitev (izpadi)

Vsaka storitev potrebuje samo svojo bazo; storitve drugih članov so opcijske. Preizkusi iz korena:

| Preizkus | Ukaz | Pričakovano |
|---|---|---|
| Storitev sama | `docker compose down && docker compose up -d tournament-service` (enako `match-service`, `rating-service`) | zažene se samo storitev in njena baza, stanje `(healthy)` |
| Rating ne deluje → Tournament | `docker compose stop rating-service`, nato start turnirja | `200`, naključni seeding, v `docker compose logs tournament-service` opozorilo |
| Rating ne deluje → Match | `docker compose stop rating-service`, nato zaključi tekmo | tekma je `COMPLETED`, v `docker compose logs match-service` »MatchCompleted … not delivered« |
| Match ne deluje | `docker compose stop match-service` | Tournament in Rating delujeta normalno |
| Baza izpade med delovanjem | `docker compose stop tournament-db` | `/health` → `503`, zahteve → `500`; po `docker compose start tournament-db` se storitev obnovi sama |
| Baza ni dosegljiva ob zagonu storitve | `docker compose stop tournament-db && docker compose restart tournament-service` | storitev se ponovno zaganja (`Restarting`), po `docker compose start tournament-db` je `(healthy)` |

Storitev znova zaženeš z `docker compose start <ime>`.

## Docker Hub

_V pripravi._ Ko bodo slike objavljene, bo sistem mogoče zagnati brez izvorne kode in brez gradnje (`docker compose pull && docker compose up -d`).
