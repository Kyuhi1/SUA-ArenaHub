# ArenaHub

Platforma za organizacijo amaterskih e-športnih turnirjev, zgrajena iz mikrostoritev.
Projekt pri predmetu Storitveno usmerjene arhitekture (SUA).

Idejna zasnova: [00-Documentation/00-IdejaProjekta.pdf](00-Documentation/00-IdejaProjekta.pdf)

## Ekipa in storitve

| Član | Storitve | Tehnologije | Mapa |
|---|---|---|---|
| Matic Kuhar | Frontend, Frontend API (API Gateway), Tournament Service, Log Service, Status Monitor (v oblaku) | C# (ASP.NET Core, REST), Vite + React | [03-StoritveKuhar](03-StoritveKuhar/) |
| Tilen Brunec | Match Service, Rating Service | Python, FastAPI | [02-StoritveBrunec](02-StoritveBrunec/) |
| Patrik Bevc | Player & Auth Service, Team Service | Java, Spring Boot | [01-StoritveBevc](01-StoritveBevc/) |

## Struktura repozitorija

```
00-Documentation/     # idejna zasnova, navodila za priključitev storitev
01-StoritveBevc/      # storitve Patrika Bevca
02-StoritveBrunec/    # storitve Tilna Brunca (+ docker-compose.yml, .env.example)
03-StoritveKuhar/     # storitve Matica Kuharja (+ docker-compose.yml, .env.example)
docker-compose.yml    # zagon celotnega sistema (include compose datotek vseh članov, RabbitMQ)
.env.example          # predloga za skupne naslove HEARTBEAT_URL_*
```

## Zagon celotnega sistema (Docker)

Vse ukaze poganjaj iz **korena repozitorija** (mapa, v kateri je ta README).

1. Kloniraj repozitorij in se premakni vanj:
   ```bash
   git clone https://github.com/Kyuhi1/SUA-ArenaHub.git
   cd SUA-ArenaHub
   ```
2. Pripravi datoteke `.env` (glej [Okoljske spremenljivke](#okoljske-spremenljivke-env)).
3. Če ju še nimaš, ustvari ključa JWT za Player & Auth Service (ukaz obstoječa prepiše). Vsak član ima svoja, v Git ju ne dodajaj. Na Windows ukaze zaženi v Git Bash:
   ```bash
   mkdir -p 01-StoritveBevc/00-PlayerAuthService/secrets
   ```
   ```bash
   openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out 01-StoritveBevc/00-PlayerAuthService/secrets/jwt-private.pem
   ```
   ```bash
   openssl pkey -in 01-StoritveBevc/00-PlayerAuthService/secrets/jwt-private.pem -pubout -out 01-StoritveBevc/00-PlayerAuthService/secrets/jwt-public.pem
   ```
   Na Linuxu dodaj še `chmod 644` za oba ključa, da ju lahko bere uporabnik v vsebniku.
4. Zgradi in zaženi vse storitve (prvič traja nekaj minut):
   ```bash
   docker compose up --build -d
   ```
5. Počakaj, da so vse storitve zdrave – v stolpcu STATUS mora pisati `(healthy)`:
   ```bash
   docker compose ps
   ```
6. Odpri aplikacijo na http://localhost:3000 ali dokumentacijo API-jev (tabela spodaj) in preizkusi operacije. Testni podatki se naložijo samodejno (Player & Auth in Team uporabljata podatke iz Supabase).
7. Ustavitev: `docker compose down`. Ponastavitev baz na testne podatke: `docker compose down -v`.

### Okoljske spremenljivke (`.env`)

`.env.example` je predloga, ki pove, katere spremenljivke obstajajo; Docker jo ignorira in upošteva samo datoteko `.env` (ta je v `.gitignore`).

- **Player & Auth in Team Service (Supabase) – obvezno.** Pred prvim zagonom v mapah `01-StoritveBevc/00-PlayerAuthService` in `01-StoritveBevc/01-TeamService` kopiraj `.env.example` v `.env` in vpiši povezavo do Supabase (`DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`). Brez tega `docker compose up` javi, da `.env` ne obstaja. Vrednosti dobiš pri Patriku. Če storitvi v dnevniku izpisujeta `tenant/user not found`, je projekt v Supabase zaustavljen; Patrik ga obnovi z *Restore*.
- **Status Monitor – neobvezno.** V korenu kopiraj `.env.example` v `.env`; vsebuje naslove `HEARTBEAT_URL_*`, na katere storitve javljajo svoje stanje. Naslov Status Monitorja za Frontend se vgradi ob gradnji, zato po spremembi uporabi `--build`.
- **Ostale storitve – neobvezno.** Imajo privzete vrednosti v compose datotekah; `.env` v mapi člana (npr. `03-StoritveKuhar/.env`) jih prepiše.

### Storitve in naslovi

| Storitev | Dokumentacija API (Swagger / Scalar) | OpenAPI | Baza |
|---|---|---|---|
| Frontend | http://localhost:3000 | – | – |
| API Gateway | http://localhost:8080/scalar | `/openapi/v1.json` | – |
| RabbitMQ (upravljalni vmesnik) | http://localhost:15672 | – | – |
| Status Monitor (v oblaku) | https://sua-arenahub.onrender.com/swagger | `/swagger/v1/swagger.json` | Render |
| Tournament Service | http://localhost:8081/scalar | `/openapi/v1.json` | Docker, `localhost:5433` |
| Match Service | http://localhost:8002/docs | `/openapi.json` | Docker, `localhost:5434` |
| Rating Service | http://localhost:8003/docs | `/openapi.json` | Docker, `localhost:5435` |
| Log Service | http://localhost:8084/scalar | `/openapi/v1.json` | Docker, `localhost:5436` |
| Player & Auth Service | http://localhost:8082/swagger-ui/index.html | `/v3/api-docs` | Supabase |
| Team Service | http://localhost:8083/swagger-ui/index.html | `/v3/api-docs` | Supabase |

Znotraj Dockerja se storitve kličejo po imenih (`tournament-service:8080`, `match-service:8000`, `rating-service:8000`, `player-auth-service:8080`, `team-service:8080`).

### Beleženje (Logging & Messaging)

Storitve loge objavljajo v RabbitMQ (`rabbitmq:5672`, upravljalni vmesnik http://localhost:15672, uporabnik in geslo `arenahub`). Tam čakajo, dokler jih Log Service ob klicu `POST /logs` ne prenese v svojo bazo.

```
Frontend ──► Gateway ──► exchange arenahub.logs (fanout) ──► vrsta arenahub.logging ──► Log Service ──► log-db
             Tournament ──►┘
```

- **Correlation ID:** glava `X-Correlation-ID`. Storitev jo prevzame iz zahteve (ali ustvari novo) in pošlje v vseh svojih klicih.
- **Zapis v konzoli:** `2026-12-22 16:26:04,797 INFO http://localhost:8080/api/tournaments Correlation: 123 [Gateway] - GET → 200 (12 ms)`
- **Sporočilo v RabbitMQ** je JSON, vsa polja so obvezna, čas je v UTC, `level` je `INFO`, `WARN` ali `ERROR`:
  ```json
  {"timestamp":"2026-12-22T16:26:04.797Z","level":"INFO","url":"http://...","correlationId":"123","application":"Gateway","message":"GET → 200 (12 ms)"}
  ```

Loge trenutno pošiljajo Frontend, Gateway in Tournament Service. Za ostale storitve glej [navodila za priključitev](00-Documentation/01-PrikljucitevStoritev.md).

### Stanje storitev (Status Monitor)

Storitve vsakih 30 s pošljejo heartbeat na naslove `HEARTBEAT_URL_KUHAR`, `HEARTBEAT_URL_BEVC` in `HEARTBEAT_URL_BRUNEC` (Status Monitor vsakega člana v oblaku). Trenutno stanje je na http://localhost:3000/status, tudi brez prijave. Trenutno javljajo Gateway, Tournament in Log Service; ostale priključiš po [navodilih](00-Documentation/01-PrikljucitevStoritev.md).

### Skupna pravila podatkov

- **ID-ji** vseh entitet, ki potujejo med storitvami (turnir, ekipa, igralec, tekma), so **UUID**.
- **Imena iger** so v skupnem zapisu z velikimi črkami (`CS2`, `LEAGUE OF LEGENDS`, `ROCKET LEAGUE`); vsaka storitev vhod pretvori v ta zapis, zato `cs2` ali `League of Legends` deluje enako.
- **Vsaka storitev hrani samo svoje podatke.** Druge entitete pozna le po ID-ju (npr. Tournament hrani ID ekipe, ime ekipe pa je samo v Team Service).

**Skupni testni ID-ji** (seedi vseh storitev jih uporabljajo enako): ekipa *N* = `a0000000-0000-4000-8000-0000000000NN`, igralec *N* = `b0000000-…-0000000000NN`, turnir *N* = `c0000000-…-0000000000NN`, tekma *N* = `d0000000-…-0000000000NN` (npr. ekipa 7 = `a0000000-0000-4000-8000-000000000007`). Seznam ekip in tekem je v [02-StoritveBrunec/README.md](02-StoritveBrunec/README.md).

## Testiranje storitev

Zaženi celoten sistem iz korena s sveže naloženimi testnimi podatki (`docker compose down -v && docker compose up --build -d`). Zahteve pošiljaj v dokumentaciji API-ja (*Try it out* / *Test Request*) ali s `curl`. V tabelah je `T7` okrajšava za ID ekipe 7 (`a0000000-0000-4000-8000-000000000007`), `D3` za tekmo 3 in `C1` za turnir 1.

Napake so pri Tournament v obliki ProblemDetails (`title`, `detail`, `status`), pri Match in Rating `{"detail": "..."}`, pri Player & Auth in Team pa v privzeti obliki Spring Boot (`status`, `error`, `path`).

### Tournament Service – `http://localhost:8081`

| # | Zahteva | Pričakovano |
|---|---|---|
| 1 | `GET /v1/tournaments` | `200`, trije testni turnirji |
| 2 | `GET /v1/tournaments?game=league of legends` | `200`, Maribor LoL League (igra `LEAGUE OF LEGENDS`) |
| 3 | `POST /v1/tournaments/C1/start` | `200`, bracket T1 – T2; seed določi rating iz Rating Service, tekma je ustvarjena v Match Service (`matchId`, vidna z `GET http://localhost:8002/v1/matches/{matchId}`) |
| 4 | `POST /v1/tournaments/C1/start` še enkrat | `409` – turnir ni več v stanju REGISTRATION |
| 5 | `POST /v1/tournaments` `{"name":"Test","game":"cs2","minTeams":2,"maxTeams":4,"registrationDeadline":"2027-01-15T18:00:00Z"}` | `201`, stanje `DRAFT`, igra `CS2` |
| 6 | `PUT /v1/tournaments/{novi id}/status` `{"status":"REGISTRATION"}` | `200`, stanje `REGISTRATION` |
| 7 | `POST /v1/tournaments/{novi id}/registrations` `{"teamId":"<id ekipe CS2 iz GET /v1/teams v Team Service>"}` | `201`; ekipa druge igre → `422`; neobstoječ UUID → `422`; ID, ki ni UUID → `400` |
| 8 | `PUT /v1/tournaments/{novi id}/status` `{"status":"CANCELLED"}`, nato `DELETE /v1/tournaments/{novi id}` | `200`, nato `204` |
| 9 | `POST /v1/tournaments` z imenom `"X"` | `400` z napako po poljih |

Celoten scenarij (urejanje, odjave, izpadi): [03-StoritveKuhar/02-TournamentService/README.md](03-StoritveKuhar/02-TournamentService/README.md).

### Match Service – `http://localhost:8002`

Glavni tok tekme – vsak korak vrne `200` (ustvarjanje `201`) in polje `status`:

| # | Zahteva | Pričakovan `status` |
|---|---|---|
| 1 | `POST /v1/matches` `{"tournament_id":"C1","round":3,"game":"cs2","team_a_id":"T7","team_b_id":"T8"}` | `201`, `SCHEDULED`, igra `CS2`, nov `id` (UUID) |
| 2 | `POST /v1/matches/{id}/schedule/propose` `{"team_id":"T7","proposed_at":"2026-12-05T18:00:00Z"}` | `SCHEDULED` (predlog shranjen) |
| 3 | `POST /v1/matches/{id}/schedule/confirm` `{"team_id":"T8"}` | `READY` |
| 4 | `POST /v1/matches/{id}/start` | `IN_PROGRESS` |
| 5 | `POST /v1/matches/{id}/results` `{"team_id":"T7","score_a":16,"score_b":9}` | `AWAITING_CONFIRMATION` |
| 6 | `POST /v1/matches/{id}/results` `{"team_id":"T8","score_a":16,"score_b":9}` | `COMPLETED`, `winner_team_id` T7 – objavi `MatchCompleted` |

Spor: `POST /v1/matches/D3/disputes/1/resolve` `{"score_a":1,"score_b":2,"resolution":"VOD"}` → `COMPLETED`. Neujemanje rezultatov na tekmi D5 (T1 pošlje `2:0`, T3 `0:2`) → `DISPUTED`; `POST /v1/matches/D5/disputes/2/resolve` `{"rematch":true}` → `SCHEDULED`.

Napake: ekipa proti sami sebi → `400`; `POST /v1/matches/D8/start` (tekma še ni READY) → `409`; neobstoječ UUID → `404`; ID, ki ni UUID → `422`; rezultat na zaključeni tekmi → `409`.

### Rating Service – `http://localhost:8003`

| # | Zahteva | Pričakovano |
|---|---|---|
| 1 | `GET /v1/ratings/teams/T7?game=CS2` (po tekmi zgoraj) | rating ekipe T7 se je zvišal (1150 → 1159), `games_played` +1 |
| 2 | `GET /v1/ratings/TEAM/T7/history?game=CS2` | vnos z `match_id` tekme zgoraj (`old_rating` → `new_rating`) |
| 3 | `GET /v1/ratings?game=CS2&teamIds=T1,T2,T3` | `200`, trije ratingi (ta klic uporablja Tournament za seeding) |
| 4 | `GET /v1/leaderboards?game=League of Legends&limit=3` | `200`, lestvica LEAGUE OF LEGENDS, T9 na 1. mestu |
| 5 | `POST /v1/seasons` `{"name":"Season 2","game":"CS2"}` | `409` – CS2 že ima aktivno sezono |
| 6 | `POST /v1/seasons/2/close`, nato znova | `200` `CLOSED`, nato `409` |
| 7 | `POST /v1/ratings/decay?days=30&amount=25` | `200`, `affected` > 0 (neaktivne ekipe in igralci) |
| 8 | `GET /v1/ratings?game=CS2&teamIds=1,2` | `400` – ID-ji morajo biti UUID |

### Team Service – `http://localhost:8083`

| # | Zahteva | Pričakovano |
|---|---|---|
| 1 | `GET /v1/teams` | `200`, ekipe iz Supabase (`id`, `name`, `game`, statistika) |
| 2 | `GET /v1/teams/{id}` | `200`, ekipa s sestavo (`members`) |
| 3 | `GET /v1/teams/{neobstoječ UUID}` | `404` |
| 4 | `GET /v1/teams/3` | `400` – ID mora biti UUID |

### Log Service – `http://localhost:8084`

| # | Zahteva | Pričakovano |
|---|---|---|
| 1 | `GET http://localhost:8080/api/tournaments` z glavo `X-Correlation-ID: demo-123` | `200`; log čaka v RabbitMQ |
| 2 | `POST /logs` | `200`, `{"saved": n}`; vrsta se izprazni |
| 3 | `GET /logs/{danes}/{danes}` (npr. `/logs/2026-12-22/2026-12-22`) | `200`; klic `demo-123` je v logih storitev `Gateway` in `TournamentService` |
| 4 | `DELETE /logs` | `204`, baza je prazna |

### Neodvisnost storitev (izpadi)

Vsaka storitev potrebuje samo svojo bazo; storitve drugih članov so opcijske. Preizkusi iz korena:

| Preizkus | Ukaz | Pričakovano |
|---|---|---|
| Storitev sama | `docker compose down && docker compose up -d tournament-service` (enako za ostale) | zažene se samo storitev in njena baza, stanje `(healthy)` |
| Team ne deluje → Tournament | `docker compose stop team-service`, nato prijava ekipe | `503` »Team Service ni dosegljiv«, ostale operacije delujejo |
| Rating ne deluje → Tournament | `docker compose stop rating-service`, nato start turnirja | `200`, naključni seeding, v `docker compose logs tournament-service` opozorilo |
| Rating ne deluje → Match | `docker compose stop rating-service`, nato zaključi tekmo | tekma je `COMPLETED`, v `docker compose logs match-service` »MatchCompleted … not delivered« |
| Match ne deluje | `docker compose stop match-service`, nato start turnirja | turnir se začne, tekme ostanejo brez `matchId` (opozorilo v dnevniku); Rating deluje normalno |
| RabbitMQ ne deluje | `docker compose stop rabbitmq`, nato poljubna zahteva | storitve delujejo, logi čakajo v pomnilniku in se pošljejo po `docker compose start rabbitmq`; `POST /logs` vrne `503` |
| Baza izpade med delovanjem | `docker compose stop tournament-db` | `/health` → `503`, zahteve → `500`; po `docker compose start tournament-db` se storitev obnovi sama |
| Baza ni dosegljiva ob zagonu storitve | `docker compose stop tournament-db && docker compose restart tournament-service` | storitev se ponovno zaganja (`Restarting`), po `docker compose start tournament-db` je `(healthy)` |

Storitev znova zaženeš z `docker compose start <ime>`.

## Docker Hub

_V pripravi._ Ko bodo slike objavljene, bo sistem mogoče zagnati brez izvorne kode in brez gradnje (`docker compose pull && docker compose up -d`).
