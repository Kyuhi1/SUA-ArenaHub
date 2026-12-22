# Storitve – Tilen Brunec

**Tehnologije:** Python 3.12, FastAPI, Pydantic, SQLAlchemy, PostgreSQL 17, PyJWT, RabbitMQ (pika)

| Storitev | Mapa | Port (host) | Port (container) | Baza |
|---|---|---|---|---|
| Match Service | [00-MatchService](00-MatchService/) | 8002 | 8000 | `match-db` (host 5434) |
| Rating Service | [01-RatingService](01-RatingService/) | 8003 | 8000 | `rating-db` (host 5435) |
| Status Monitor (v oblaku) | [02-StatusMonitor](02-StatusMonitor/) | – | `$PORT` | Render Postgres |
| Log Service | [03-LogService](03-LogService/) | 8004 | 8000 | `brunec-log-db` (host 5437) |

- **Match Service** vodi tekme od termina do potrjenega rezultata (termini, vnos rezultatov obeh ekip, spori, forfeit) in po potrditvi objavi dogodek `MatchCompleted`.
- **Rating Service** posluša `MatchCompleted`, računa Elo rating ekip in igralcev ločeno po igri (all-time + aktivna sezona), vodi zgodovino, sezone, lestvice in decay.
- **Status Monitor** teče v oblaku, sprejema heartbeate vseh storitev ekipe in vrača njihovo stanje (UP/DOWN).
- **Log Service** ob klicu prenese loge Match in Rating Service iz moje vrste v RabbitMQ v svojo bazo.

Vse poslovne poti imajo predpono `/v1` (kot Tournament Service), `/health` je brez predpone.

## Zagon

```bash
cd 02-StoritveBrunec
cp .env.example .env        # neobvezno, privzete vrednosti so že v docker-compose.yml
docker compose up --build
```

| | Match Service | Rating Service | Log Service |
|---|---|---|---|
| Swagger UI | http://localhost:8002/docs | http://localhost:8003/docs | http://localhost:8004/docs |
| OpenAPI JSON | http://localhost:8002/openapi.json | http://localhost:8003/openapi.json | http://localhost:8004/openapi.json |
| Health | http://localhost:8002/health | http://localhost:8003/health | http://localhost:8004/health |

RabbitMQ in Player & Auth Service (JWKS) sta v korenskem `docker-compose.yml`, zato celoten sistem zaganjaj **iz korena** (`docker compose up --build -d`). Sam zagon v tej mapi deluje, le da so zaščiteni klici `503` (JWKS ni dosegljiv), logi pa čakajo v pomnilniku (»RabbitMQ ni dosegljiv«).

**Testni podatki (seed):** ob zagonu se tabele ustvarijo samodejno (`create_all`). Če je `SEED_DATA=true` (privzeto v compose) in je tabela prazna, se vstavijo testni podatki – ob ponovnem zagonu se ne podvojijo.
- izklop seeda: `SEED_DATA=false` v `.env`
- ponastavitev baz na začetno stanje: `docker compose down -v && docker compose up --build`

### Okoljske spremenljivke

| Spremenljivka | Storitev | Privzeto | Opis |
|---|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Match, Rating, Log | nastavi compose | povezava do baze storitve (URL se sestavi v kodi) |
| `SEED_DATA` | Match, Rating | `true` (compose), `false` (koda) | vstavi testne podatke v prazno bazo |
| `MATCH_COMPLETED_SUBSCRIBERS` | Match | `http://rating-service:8000/v1/events/match-completed,http://tournament-service:8080/v1/events/match-completed` | URL-ji naročnikov na `MatchCompleted`, ločeni z vejico |
| `EVENT_TIMEOUT_SECONDS` | Match | `2` | timeout pri pošiljanju dogodka |
| `PLAYER_AUTH_JWK_SET_URI` | Match, Rating | `http://player-auth-service:8080/.well-known/jwks.json` | javni ključi Player & Auth Service (kot pri Team Service) |
| `JWT_ISSUER` | Match, Rating | `http://localhost:8080` | pričakovan `iss` v žetonu |
| `RABBITMQ_URL` | Match, Rating, Log | `amqp://arenahub:arenahub@rabbitmq:5672/%2F` | skupni RabbitMQ |
| `HEARTBEAT_URL_KUHAR`, `HEARTBEAT_URL_BEVC`, `HEARTBEAT_URL_BRUNEC` | Match, Rating, Log | prazno (korenski `.env`) | Status Monitor vsakega člana, cel naslov POST klica |
| `HEARTBEAT_INTERVAL_SECONDS` | Match, Rating, Log | `30` | interval heartbeatov |
| `MATCH_DB_USER`, `MATCH_DB_PASSWORD` | compose | `match` | uporabnik baze `match-db` |
| `RATING_DB_USER`, `RATING_DB_PASSWORD` | compose | `rating` | uporabnik baze `rating-db` |
| `BRUNEC_LOG_DB_USER`, `BRUNEC_LOG_DB_PASSWORD` | compose | `log` | uporabnik baze `brunec-log-db` |

## Avtentikacija (JWT)

Žetone izdaja Player & Auth Service (Patrik): RS256, podpisani z RSA ključem, javni ključ je na `/.well-known/jwks.json`. Match in Rating žeton preverita enako kot Team Service – prek JWKS (`PLAYER_AUTH_JWK_SET_URI`), z algoritmom RS256 in izdajateljem `JWT_ISSUER`; zahtevani so `sub`, `iat` in `exp` (v žetonu sta še `name` in `roles`). Skupnega secreta ni.

- Glava: `Authorization: Bearer <token>`; Frontend jo doda sam, Gateway jo posreduje.
- Brez žetona, s poteklim ali neveljavnim žetonom → `401` `{"detail": "Missing bearer token" | "Token has expired" | "Invalid token"}` in glava `WWW-Authenticate: Bearer`. Frontend ob `401` osveži žeton, sporočilo iz `detail` pa prikaže kot napako.
- Če Player & Auth (JWKS) ni dosegljiv → `503` `{"detail": "Player & Auth Service is not reachable"}`.
- Brez žetona: `/health`, `/docs`, `/openapi.json` ter klica, ki ju Tournament Service kliče brez glave `Authorization`: `POST /v1/matches` (ustvarjanje tekem) in `GET /v1/ratings` (seeding). Ko Tournament začne posredovati žeton (kot to že dela za Team Service), se ju zaščiti s premikom iz `service_router` v `router`.
- **Klic med storitvami:** Match ob `MatchCompleted` posreduje prejeti `Authorization` naročnikom, zato je `POST /v1/events/match-completed` v Rating Service zaščiten.
- **Swagger:** gumb *Authorize* (shema `HTTPBearer`) – vpiši samo žeton, brez `Bearer`.

Žeton dobiš z `POST http://localhost:8082/v1/auth/login` (polje `accessToken`, velja 5 min) ali iz `localStorage` (`arenahub.session`) v Frontendu.

## Beleženje (Logging + RabbitMQ)

Enako kot pri ostalih članih ([korenski README](../README.md#beleženje-logging--messaging)):

- **Correlation ID:** glava `X-Correlation-ID`. Middleware (`app/monitoring.py`) jo prevzame iz zahteve ali ustvari nov UUID, vrne v odgovoru in pošlje v vseh odhodnih klicih (`MatchCompleted` na Rating in Tournament). Isti ID je zato v logih Match in Rating Service.
- **Kaj se beleži:** vsaka zahteva (razen `/health`) z metodo, statusom in trajanjem (`INFO` < 400, `WARN` 4xx, `ERROR` 5xx) ter dogodki: nova tekma, termin, sprememba statusa, rezultat, spor (`WARN`), forfeit (`WARN`), zaključek tekme, dostava `MatchCompleted` (`ERROR`, če ne uspe), posodobitev ratingov, sezone, decay in nepričakovane napake (`ERROR`).
- **Zapis v konzoli:**
  ```
  2026-12-22 16:57:10,216 INFO http://rating-service:8000/v1/events/match-completed Correlation: demo-brunec-1 [RatingService] - MatchCompleted 54a5… processed: team a000…07 rating 1159, team a000…08 rating 1102
  ```
- **Sporočilo v RabbitMQ** je JSON v skupni obliki (čas v UTC):
  ```json
  {"timestamp":"2026-12-22T16:57:10.216Z","level":"INFO","url":"http://...","correlationId":"demo-brunec-1","application":"RatingService","message":"..."}
  ```

### RabbitMQ

Uporabljam skupno instanco iz korenskega `docker-compose.yml` (`rabbitmq:5672`, upravljalni vmesnik http://localhost:15672, uporabnik in geslo `arenahub`), svoje ne dodajam.

```
Match, Rating ──► exchange brunec.logs (fanout)   ──► vrsta brunec.logging ──► Log Service (Brunec) ──► brunec-log-db
              └─► exchange arenahub.logs (fanout) ──► vrsta arenahub.logging ──► Log Service (Matic)
```

- **Moj exchange in vrsta:** `brunec.logs` → `brunec.logging` (ustvarita se sama ob prvem logu).
- Vsak log gre tudi v skupni `arenahub.logs`, da je sled `X-Correlation-ID` vidna v Maticovem Log Service skupaj z Gatewayem in Tournamentom.
- Če RabbitMQ ni dosegljiv, storitev deluje naprej: log se izpiše v konzolo, počaka v pomnilniku (največ 10 000) in se pošlje, ko je posrednik spet dosegljiv.

## Stanje storitev (Status Monitor)

Moj Status Monitor ([02-StatusMonitor](02-StatusMonitor/)) ima enake poti kot Maticov (`POST/GET /heartbeat`, `GET /heartbeat/{imeStoritve}`, `GET /heartbeat/{imeStoritve}/history`). Match, Rating in Log Service 5 s po zagonu in nato vsakih 30 s pošljejo heartbeat na vse naslove `HEARTBEAT_URL_*`; prazni se preskočijo, napaka ne vpliva na storitev.

- Naslov na Renderju: https://arenahub-status-brunec.onrender.com (Swagger: https://arenahub-status-brunec.onrender.com/docs; navodila za namestitev: [02-StatusMonitor](02-StatusMonitor/README.md#namestitev-v-oblak-render)).
- Naslov za `.env`: `HEARTBEAT_URL_BRUNEC=https://arenahub-status-brunec.onrender.com/heartbeat`.

## Integracija v celoten sistem

Korenski `docker-compose.yml` to datoteko vključi z `include:`, zato se Match, Rating in Log Service zaženejo skupaj z ostalimi z `docker compose up --build -d` iz korena repozitorija. Tournament Service kliče Rating Service na `http://rating-service:8000`. Imena `brunec-log-db`, `brunec-log-service` in `brunec-log-data` so izbrana, da se ne prekrivajo z Maticovimi `log-db` in `log-service`.

### Kaj je treba dodati v korenske datoteke

Korenskega `docker-compose.yml` ni treba spreminjati (RabbitMQ že obstaja, nove storitve so v mojem compose). Potrebno je samo:

1. **`.env.example` in `.env` (koren):** vpis mojega Status Monitorja
   ```env
   HEARTBEAT_URL_BRUNEC=https://arenahub-status-brunec.onrender.com/heartbeat
   ```
2. **`README.md` (koren), tabela *Storitve in naslovi*:**
   ```
   | Status Monitor Brunec (v oblaku) | https://arenahub-status-brunec.onrender.com/docs | `/openapi.json` | Render |
   | Log Service Brunec | http://localhost:8004/docs | `/openapi.json` | Docker, `localhost:5437` |
   ```
   in v razdelku *Beleženje* stavek »Loge trenutno pošiljajo …« dopolniti z Match in Rating Service.
3. **Neobvezno (Matic):** `MatchClient` in `RatingClient` v Tournament Service naj posredujeta glavo `Authorization` kot `TeamClient`; potem lahko `POST /v1/matches` in `GET /v1/ratings` zahtevata JWT.

## Dogovorjeni testni ID-ji

Vsi ID-ji, ki potujejo med storitvami, so **UUID**. Seedi vseh storitev uporabljajo enake berljive UUID-je, številka *N* iz spodnjih tabel je zadnji del ID-ja:

| Vrsta | ID za številko *N* | Primer (N = 7) |
|---|---|---|
| ekipa | `a0000000-0000-4000-8000-0000000000NN` | `a0000000-0000-4000-8000-000000000007` |
| igralec | `b0000000-0000-4000-8000-0000000000NN` | `b0000000-0000-4000-8000-000000000031` (N = 31) |
| turnir | `c0000000-0000-4000-8000-0000000000NN` | `c0000000-0000-4000-8000-000000000001` |
| tekma | `d0000000-0000-4000-8000-0000000000NN` | `d0000000-0000-4000-8000-000000000003` |

Imena v tabelah so samo za lažje branje dokumentacije – Match in Rating hranita le ID-je (imena ekip in igralcev so v Team oz. Player & Auth Service). Imena iger so v skupnem zapisu z velikimi črkami (`CS2`, `LEAGUE OF LEGENDS`, `ROCKET LEAGUE`); storitvi vhod pretvorita, zato deluje tudi `cs2`.

### Turnirji

| tournament_id | Ime | Igra |
|---|---|---|
| 1 | FERI CS2 Winter Cup | CS2 |
| 2 | Maribor LoL League | LEAGUE OF LEGENDS |
| 3 | Rocket League LAN Party | ROCKET LEAGUE |

### Ekipe in igralci

Vsaka ekipa ima rezerviranih 5 ID-jev igralcev: ekipa `t` → igralci `(t-1)*5+1 … t*5`. Rocket League ekipe uporabljajo samo prve 3.

| team_id | Ekipa | Igra | player_id → nick |
|---|---|---|---|
| 1 | Natus Vincere | CS2 | 1 s1mple, 2 b1t, 3 jL, 4 Aleksib, 5 iM |
| 2 | FaZe Clan | CS2 | 6 karrigan, 7 rain, 8 broky, 9 ropz, 10 frozen |
| 3 | Team Vitality | CS2 | 11 apEX, 12 ZywOo, 13 flameZ, 14 mezii, 15 Spinx |
| 4 | G2 Esports | CS2 | 16 NiKo, 17 m0NESY, 18 huNter-, 19 Snax, 20 malbsMd |
| 5 | MOUZ | CS2 | 21 torzsi, 22 xertioN, 23 Jimpphat, 24 siuhy, 25 Brollan |
| 6 | Team Spirit | CS2 | 26 chopper, 27 donk, 28 sh1ro, 29 magixx, 30 zont1x |
| 7 | Astralis | CS2 | 31 device, 32 Staehr, 33 stavn, 34 jabbi, 35 br0 |
| 8 | Heroic | CS2 | 36 TeSeS, 37 sjuush, 38 nicoodoz, 39 kyxsan, 40 NertZ |
| 9 | T1 | LEAGUE OF LEGENDS | 41 Faker, 42 Zeus, 43 Oner, 44 Gumayusi, 45 Keria |
| 10 | Gen.G | LEAGUE OF LEGENDS | 46 Kiin, 47 Canyon, 48 Chovy, 49 Peyz, 50 Lehends |
| 11 | Fnatic | LEAGUE OF LEGENDS | 51 Oscarinin, 52 Razork, 53 Humanoid, 54 Noah, 55 Jun |
| 12 | G2 Esports LoL | LEAGUE OF LEGENDS | 56 BrokenBlade, 57 Yike, 58 Caps, 59 Hans Sama, 60 Mikyx |
| 13 | Team Liquid | LEAGUE OF LEGENDS | 61 Impact, 62 UmTi, 63 APA, 64 Yeon, 65 CoreJJ |
| 14 | Cloud9 | LEAGUE OF LEGENDS | 66 Fudge, 67 Blaber, 68 Jojopyun, 69 Berserker, 70 Vulcan |
| 15 | Team BDS | ROCKET LEAGUE | 71 M0nkey M00n, 72 ExoTiiK, 73 Seikoo |
| 16 | Karmine Corp | ROCKET LEAGUE | 76 Vatira, 77 Atow, 78 dralii |
| 17 | Gentle Mates | ROCKET LEAGUE | 81 Rise, 82 Radosin, 83 juicy |
| 18 | Complexity | ROCKET LEAGUE | 86 Atomic, 87 Daniel, 88 Torment |

### Kaj je v seedu

**Match Service** (tekme 1–13, ID `d0000000-…-0000000000NN`):

| match | turnir / krog | Ekipi | Status |
|---|---|---|---|
| 1 | 1 / 1 | NAVI – FaZe | COMPLETED 2:1 |
| 2 | 1 / 1 | Vitality – G2 | COMPLETED 16:12 |
| 3 | 1 / 1 | MOUZ – Spirit | DISPUTED (poročili 2:1 in 1:2, odprt spor id 1 z dokazom) |
| 4 | 1 / 1 | Astralis – Heroic | AWAITING_CONFIRMATION (vnesla samo Astralis) |
| 5 | 1 / 2 | NAVI – Vitality | IN_PROGRESS |
| 6 | 1 / 2 | FaZe – G2 | READY |
| 7 | 1 / 2 | MOUZ – Astralis | SCHEDULED, MOUZ je predlagal termin |
| 8 | 1 / 2 | Spirit – Heroic | SCHEDULED |
| 9 | 2 / 1 | T1 – Gen.G | COMPLETED 2:1 |
| 10 | 2 / 1 | Fnatic – G2 LoL | COMPLETED 0:1 |
| 11 | 2 / 1 | Team Liquid – Cloud9 | READY |
| 12 | 3 / 1 | Team BDS – Karmine Corp | COMPLETED 3:2 |
| 13 | 3 / 1 | Gentle Mates – Complexity | SCHEDULED |

**Rating Service:** sezone `Season 0` (CS2, CLOSED, id 1) in `Season 1` (ACTIVE za CS2, LoL, RL – id 2, 3, 4); ratingi vseh ekip in igralcev (all-time in sezonski, ~980–1400), nekateri provisional (`games_played < 10`), nekateri neaktivni > 30 dni (Astralis, Heroic, Team Liquid, Cloud9, Gentle Mates, Complexity) za test decaya; COMPLETED tekme 1, 2, 9, 10, 12 so obdelane skozi isto Elo logiko kot dogodki, zato imajo vnose v zgodovini in so označene kot obdelane.

## Endpointi

### Match Service (`http://match-service:8000`)

| Metoda | Pot | Kdo kliče | Opis |
|---|---|---|---|
| POST | `/v1/matches` | Tournament (ob razporeditvi tekme) | ustvari tekmo v statusu SCHEDULED |
| GET | `/v1/matches?tournament_id=&status=&game=` | Gateway | seznam tekem s filtri |
| GET | `/v1/matches/{id}` | Gateway | podrobnosti tekme |
| POST | `/v1/matches/{id}/schedule/propose` | Gateway (kapetan) | `{team_id, proposed_at}` predlog termina |
| POST | `/v1/matches/{id}/schedule/confirm` | Gateway (kapetan druge ekipe) | `{team_id}` potrdi termin → READY |
| POST | `/v1/matches/{id}/start` | Gateway | READY → IN_PROGRESS |
| POST | `/v1/matches/{id}/results` | Gateway (kapetan) | `{team_id, score_a, score_b}` vnos rezultata |
| POST | `/v1/matches/{id}/disputes` | Gateway (kapetan) | `{team_id, reason, evidence_url}` odpre spor → DISPUTED |
| GET | `/v1/matches/{id}/disputes` | Gateway | spori tekme |
| POST | `/v1/matches/{id}/disputes/{dispute_id}/resolve` | Gateway (admin) | `{score_a, score_b, resolution}` → COMPLETED ali `{rematch: true}` → SCHEDULED |
| POST | `/v1/matches/{id}/forfeit` | Gateway (admin/organizator) | `{team_id}` ekipe, ki je zamudila → druga zmaga 1:0 |
| GET | `/health` | Docker | stanje |

Napake: `{"detail": "..."}` – 400 napačen vnos (ekipa ne igra v tekmi, neodločen izid), 404 ne obstaja, 409 nedovoljen prehod stanja, 422 validacija.

### Rating Service (`http://rating-service:8000`)

| Metoda | Pot | Kdo kliče | Opis |
|---|---|---|---|
| POST | `/v1/events/match-completed` | Match Service (dogodek) | obdela `MatchCompleted`, idempotentno po `match_id` (202) |
| GET | `/v1/ratings?game=&teamIds={uuid},{uuid}&season_id=` | Tournament (seeding) | ratingi več ekip naenkrat |
| GET | `/v1/ratings/teams/{team_id}?game=&season_id=` | Tournament, Gateway | rating ekipe (če ga ni: 1000, `provisional=true`) |
| GET | `/v1/ratings/players/{player_id}?game=&season_id=` | Gateway | rating igralca |
| GET | `/v1/ratings/{TEAM\|PLAYER}/{entity_id}/history?game=&season_id=` | Gateway | zgodovina ratinga |
| GET | `/v1/leaderboards?game=&entity_type=TEAM&season_id=&limit=50` | Gateway | lestvica (brez `season_id` = all-time) |
| POST | `/v1/seasons` | Gateway (admin) | `{name, game}` nova aktivna sezona (409, če že obstaja) |
| GET | `/v1/seasons?game=&status=` | Gateway | seznam sezon |
| POST | `/v1/seasons/{id}/close` | Gateway (admin) | zaključi sezono |
| POST | `/v1/ratings/decay?days=30&amount=25&game=` | admin / cron | znižanje ratinga neaktivnim (ne pod 1000) |
| GET | `/health` | Docker | stanje |

**Elo:** začetni rating 1000, K=40 dokler je `games_played < 10` (provisional), nato K=20. Posodobi se all-time rating in rating aktivne sezone igre. Igralci: če dogodek vsebuje `team_a_player_ids` in `team_b_player_ids`, se vsak igralec posodobi proti povprečnemu ratingu igralcev nasprotne ekipe.

## Življenjski cikel tekme

```
SCHEDULED --propose + confirm--> READY --start--> IN_PROGRESS --1. rezultat--> AWAITING_CONFIRMATION
                                                      |                              |
                                                      |                   2. rezultat se ujema --> COMPLETED
                                                      |                   2. rezultat se ne ujema --> DISPUTED (spor se odpre samodejno)
                                                      +--- POST /disputes (tudi iz AWAITING_CONFIRMATION) --> DISPUTED

DISPUTED --resolve {score_a, score_b}--> COMPLETED
DISPUTED --resolve {rematch: true}--> SCHEDULED (rezultati, termin in predlog se pobrišejo)
SCHEDULED | READY | IN_PROGRESS --forfeit--> COMPLETED
```

Vsak drug prehod vrne **409**. Ob vsakem prehodu v COMPLETED se objavi `MatchCompleted`.

## Dogodek `MatchCompleted`

Match Service po prehodu v COMPLETED pošlje `HTTP POST` (JSON) na vsak URL iz `MATCH_COMPLETED_SUBSCRIBERS`, z glavama `Authorization` (prejeti žeton) in `X-Correlation-ID`. Timeout je 2 s; če naročnik ni dosegljiv, se napaka zalogira, tekma ostane COMPLETED (dogodek se ne ponovi).

```json
{
  "event_id": "0b5e8f3c-6a43-4a8e-9a55-0f2f1f6f4b0e",
  "match_id": "787c6dea-240d-4838-b1db-d6b9a7a94e0a",
  "tournament_id": "c0000000-0000-4000-8000-000000000001",
  "round": 3,
  "game": "CS2",
  "team_a_id": "a0000000-0000-4000-8000-000000000007",
  "team_a_player_ids": ["b0000000-0000-4000-8000-000000000031", "..."],
  "team_b_id": "a0000000-0000-4000-8000-000000000008",
  "team_b_player_ids": ["b0000000-0000-4000-8000-000000000036", "..."],
  "score_a": 16,
  "score_b": 9,
  "winner_team_id": "a0000000-0000-4000-8000-000000000007",
  "completed_at": "2026-12-01T18:14:57.861449+00:00"
}
```

`*_player_ids` so lahko `null`. Porabnik naj dogodek obdela idempotentno (`match_id` oz. `event_id`) in vrne 2xx.

**Kako se naročiš:** v svoji storitvi naredi endpoint, ki sprejme zgornji JSON, in njegov URL dodaj v `MATCH_COMPLETED_SUBSCRIBERS` (ločeno z vejico), npr.:

```env
MATCH_COMPLETED_SUBSCRIBERS=http://rating-service:8000/v1/events/match-completed,http://tournament-service:8080/v1/events/match-completed,http://team-service:8080/v1/events/match-completed
```

- **Matic (Tournament):** napreduje zmagovalca v naslednji krog in za novo tekmo pokliče `POST /v1/matches` (s posnetkom sestav v `team_a_player_ids` / `team_b_player_ids`).
- **Patrik (Team):** posodobi statistiko ekip (zmage, porazi).

## Primeri (curl)

### Glavni scenarij

```bash
M=http://localhost:8002/v1
R=http://localhost:8003/v1
TOKEN=<accessToken iz POST http://localhost:8082/v1/auth/login>
A="Authorization: Bearer $TOKEN"
T7=a0000000-0000-4000-8000-000000000007   # Astralis
T8=a0000000-0000-4000-8000-000000000008   # Heroic
C1=c0000000-0000-4000-8000-000000000001   # FERI CS2 Winter Cup

# 1. ustvari tekmo – odgovor vsebuje nov "id" (UUID), shrani ga v ID
curl -X POST $M/matches -H "Content-Type: application/json" -d "{\"tournament_id\":\"$C1\",\"round\":3,\"game\":\"CS2\",\"team_a_id\":\"$T7\",\"team_b_id\":\"$T8\"}"
ID=<id iz odgovora>

# 2. T7 predlaga termin, T8 potrdi -> READY
curl -H "$A" -X POST $M/matches/$ID/schedule/propose -H "Content-Type: application/json" -d "{\"team_id\":\"$T7\",\"proposed_at\":\"2026-12-05T18:00:00Z\"}"
curl -H "$A" -X POST $M/matches/$ID/schedule/confirm -H "Content-Type: application/json" -d "{\"team_id\":\"$T8\"}"

# 3. start -> IN_PROGRESS
curl -H "$A" -X POST $M/matches/$ID/start

# 4. obe ekipi vneseta enak rezultat -> AWAITING_CONFIRMATION -> COMPLETED (+ MatchCompleted)
curl -H "$A" -X POST $M/matches/$ID/results -H "Content-Type: application/json" -d "{\"team_id\":\"$T7\",\"score_a\":16,\"score_b\":9}"
curl -H "$A" -X POST $M/matches/$ID/results -H "Content-Type: application/json" -d "{\"team_id\":\"$T8\",\"score_a\":16,\"score_b\":9}"

# 5. preveri rating, zgodovino in lestvico
curl -H "$A" "$R/ratings/teams/$T7?game=CS2"
curl -H "$A" "$R/ratings/TEAM/$T7/history?game=CS2"
curl -H "$A" "$R/leaderboards?game=CS2"
curl "$R/ratings?game=CS2&teamIds=$T7,$T8"
```

### Spor in odločitev

```bash
D3=d0000000-0000-4000-8000-000000000003   # MOUZ – Spirit, že DISPUTED s sporom 1
D5=d0000000-0000-4000-8000-000000000005   # NAVI – Vitality, IN_PROGRESS
T1=a0000000-0000-4000-8000-000000000001
T3=a0000000-0000-4000-8000-000000000003

curl -H "$A" $M/matches/$D3/disputes
curl -H "$A" -X POST $M/matches/$D3/disputes/1/resolve -H "Content-Type: application/json" -d '{"score_a":1,"score_b":2,"resolution":"Map 3 awarded to Team Spirit based on VOD"}'

# neujemanje rezultatov na tekmi 5 -> samodejni spor -> ponovna tekma
curl -H "$A" -X POST $M/matches/$D5/results -H "Content-Type: application/json" -d "{\"team_id\":\"$T1\",\"score_a\":2,\"score_b\":0}"
curl -H "$A" -X POST $M/matches/$D5/results -H "Content-Type: application/json" -d "{\"team_id\":\"$T3\",\"score_a\":0,\"score_b\":2}"
curl -H "$A" $M/matches/$D5/disputes          # id samodejno odprtega spora (2)
curl -H "$A" -X POST $M/matches/$D5/disputes/2/resolve -H "Content-Type: application/json" -d '{"rematch":true}'
```

### Ostalo

```bash
D8=d0000000-0000-4000-8000-000000000008
curl -H "$A" -X POST $M/matches/$D8/forfeit -H "Content-Type: application/json" -d '{"team_id":"a0000000-0000-4000-8000-000000000006"}'   # Spirit zamudi -> Heroic zmaga
curl -H "$A" -X POST "$R/ratings/decay?days=30&amount=25"
curl -H "$A" -X POST $R/seasons/2/close
curl -H "$A" -X POST $R/seasons -H "Content-Type: application/json" -d '{"name":"Season 2","game":"CS2"}'
```

## Odstopanja od idejne zasnove (00-Documentation)

- Dogodki gredo zaenkrat prek **HTTP webhookov** (`MATCH_COMPLETED_SUBSCRIBERS`), ne prek posrednika sporočil; ni outbox vzorca, zato se dogodek ob izpadu naročnika ne ponovi.
- Tekma se ustvari s klicem `POST /v1/matches` (namesto dogodka `MatchScheduled`); posnetek sestav se poda v `team_a_player_ids` / `team_b_player_ids`.
- Dogodek nima skupne ovojnice (`eventType`, `version`, `correlationId`), ima pa `event_id`. Polja so v snake_case.
- Rating Service uporablja Elo (MVP), ne Glicko-2. Idempotenca je po `match_id`.
- Enoten model napak je FastAPI `{"detail": ...}` (tudi `401` za JWT).
- Match in Rating ne hranita imen ekip in igralcev (te so v Team oz. Player & Auth Service), samo njihove UUID-je.
