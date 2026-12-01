# Storitve – Tilen Brunec

**Tehnologije:** Python 3.12, FastAPI, Pydantic, SQLAlchemy, PostgreSQL 17

| Storitev | Mapa | Port (host) | Port (container) | Baza |
|---|---|---|---|---|
| Match Service | [00-MatchService](00-MatchService/) | 8002 | 8000 | `match-db` (host 5434) |
| Rating Service | [01-RatingService](01-RatingService/) | 8003 | 8000 | `rating-db` (host 5435) |

- **Match Service** vodi tekme od termina do potrjenega rezultata (termini, vnos rezultatov obeh ekip, spori, forfeit) in po potrditvi objavi dogodek `MatchCompleted`.
- **Rating Service** posluša `MatchCompleted`, računa Elo rating ekip in igralcev ločeno po igri (all-time + aktivna sezona), vodi zgodovino, sezone, lestvice in decay.

Avtentikacije še ni – vsi endpointi so odprti. Vse poslovne poti imajo predpono `/v1` (kot Tournament Service), `/health` je brez predpone.

## Zagon

```bash
cd 02-StoritveBrunec
cp .env.example .env        # neobvezno, privzete vrednosti so že v docker-compose.yml
docker compose up --build
```

| | Match Service | Rating Service |
|---|---|---|
| Swagger UI | http://localhost:8002/docs | http://localhost:8003/docs |
| OpenAPI JSON | http://localhost:8002/openapi.json | http://localhost:8003/openapi.json |
| Health | http://localhost:8002/health | http://localhost:8003/health |

**Testni podatki (seed):** ob zagonu se tabele ustvarijo samodejno (`create_all`). Če je `SEED_DATA=true` (privzeto v compose) in je tabela prazna, se vstavijo testni podatki – ob ponovnem zagonu se ne podvojijo.
- izklop seeda: `SEED_DATA=false` v `.env`
- ponastavitev baz na začetno stanje: `docker compose down -v && docker compose up --build`

### Okoljske spremenljivke

| Spremenljivka | Storitev | Privzeto | Opis |
|---|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | obe | nastavi compose | povezava do baze storitve (URL se sestavi v kodi) |
| `SEED_DATA` | obe | `true` (compose), `false` (koda) | vstavi testne podatke v prazno bazo |
| `MATCH_COMPLETED_SUBSCRIBERS` | Match | `http://rating-service:8000/v1/events/match-completed` | URL-ji naročnikov na `MatchCompleted`, ločeni z vejico |
| `EVENT_TIMEOUT_SECONDS` | Match | `2` | timeout pri pošiljanju dogodka |
| `MATCH_DB_USER`, `MATCH_DB_PASSWORD` | compose | `match` | uporabnik baze `match-db` |
| `RATING_DB_USER`, `RATING_DB_PASSWORD` | compose | `rating` | uporabnik baze `rating-db` |

## Integracija v root `docker-compose.yml`

Root datoteke ne spreminjam (da ni konfliktov pri mergu). Kdor ureja root `docker-compose.yml`, naj doda spodnji blok pod `services:` oz. `volumes:`. Poti so relativne na root repozitorija.

```yaml
services:
  match-db:
    image: postgres:17-alpine
    environment:
      POSTGRES_DB: match
      POSTGRES_USER: ${MATCH_DB_USER:-match}
      POSTGRES_PASSWORD: ${MATCH_DB_PASSWORD:-match}
    volumes:
      - match-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 5s
      timeout: 3s
      retries: 10
    ports:
      - "5434:5432"

  match-service:
    build: ./02-StoritveBrunec/00-MatchService
    environment:
      DB_HOST: match-db
      DB_NAME: match
      DB_USER: ${MATCH_DB_USER:-match}
      DB_PASSWORD: ${MATCH_DB_PASSWORD:-match}
      SEED_DATA: ${SEED_DATA:-true}
      MATCH_COMPLETED_SUBSCRIBERS: ${MATCH_COMPLETED_SUBSCRIBERS:-http://rating-service:8000/v1/events/match-completed}
    ports:
      - "8002:8000"
    depends_on:
      match-db:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"]
      interval: 10s
      timeout: 3s
      retries: 5

  rating-db:
    image: postgres:17-alpine
    environment:
      POSTGRES_DB: rating
      POSTGRES_USER: ${RATING_DB_USER:-rating}
      POSTGRES_PASSWORD: ${RATING_DB_PASSWORD:-rating}
    volumes:
      - rating-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 5s
      timeout: 3s
      retries: 10
    ports:
      - "5435:5432"

  rating-service:
    build: ./02-StoritveBrunec/01-RatingService
    environment:
      DB_HOST: rating-db
      DB_NAME: rating
      DB_USER: ${RATING_DB_USER:-rating}
      DB_PASSWORD: ${RATING_DB_PASSWORD:-rating}
      SEED_DATA: ${SEED_DATA:-true}
    ports:
      - "8003:8000"
    depends_on:
      rating-db:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"]
      interval: 10s
      timeout: 3s
      retries: 5

volumes:
  match-data:
  rating-data:
```

V root `.env.example` dodati:

```env
MATCH_DB_USER=match
MATCH_DB_PASSWORD=match
RATING_DB_USER=rating
RATING_DB_PASSWORD=rating
SEED_DATA=true
MATCH_COMPLETED_SUBSCRIBERS=http://rating-service:8000/v1/events/match-completed
```

Ko Tournament in Team Service dobita endpoint za dogodek, se njune URL-je doda v `MATCH_COMPLETED_SUBSCRIBERS` (glej spodaj). Tournament Service naj ima `Services__Rating=http://rating-service:8000`.

## Dogovorjeni testni ID-ji

Enake ID-je naj uporabljajo seedi vseh storitev (Player, Team, Tournament), da se podatki ujemajo.

### Turnirji

| tournament_id | Ime | Igra |
|---|---|---|
| 1 | FERI CS2 Winter Cup | CS2 |
| 2 | Maribor LoL League | League of Legends |
| 3 | Rocket League LAN Party | Rocket League |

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
| 9 | T1 | League of Legends | 41 Faker, 42 Zeus, 43 Oner, 44 Gumayusi, 45 Keria |
| 10 | Gen.G | League of Legends | 46 Kiin, 47 Canyon, 48 Chovy, 49 Peyz, 50 Lehends |
| 11 | Fnatic | League of Legends | 51 Oscarinin, 52 Razork, 53 Humanoid, 54 Noah, 55 Jun |
| 12 | G2 Esports LoL | League of Legends | 56 BrokenBlade, 57 Yike, 58 Caps, 59 Hans Sama, 60 Mikyx |
| 13 | Team Liquid | League of Legends | 61 Impact, 62 UmTi, 63 APA, 64 Yeon, 65 CoreJJ |
| 14 | Cloud9 | League of Legends | 66 Fudge, 67 Blaber, 68 Jojopyun, 69 Berserker, 70 Vulcan |
| 15 | Team BDS | Rocket League | 71 M0nkey M00n, 72 ExoTiiK, 73 Seikoo |
| 16 | Karmine Corp | Rocket League | 76 Vatira, 77 Atow, 78 dralii |
| 17 | Gentle Mates | Rocket League | 81 Rise, 82 Radosin, 83 juicy |
| 18 | Complexity | Rocket League | 86 Atomic, 87 Daniel, 88 Torment |

### Kaj je v seedu

**Match Service** (ID-ji tekem 1–13):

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
| GET | `/v1/ratings?game=&teamIds=1,2,3&season_id=` | Tournament (seeding) | ratingi več ekip naenkrat |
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

Match Service po prehodu v COMPLETED pošlje `HTTP POST` (JSON) na vsak URL iz `MATCH_COMPLETED_SUBSCRIBERS`. Timeout je 2 s; če naročnik ni dosegljiv, se napaka zalogira, tekma ostane COMPLETED (dogodek se ne ponovi).

```json
{
  "event_id": "0b5e8f3c-6a43-4a8e-9a55-0f2f1f6f4b0e",
  "match_id": 14,
  "tournament_id": 1,
  "round": 3,
  "game": "CS2",
  "team_a_id": 7,
  "team_a_name": "Astralis",
  "team_a_player_ids": [31, 32, 33, 34, 35],
  "team_b_id": 8,
  "team_b_name": "Heroic",
  "team_b_player_ids": [36, 37, 38, 39, 40],
  "score_a": 16,
  "score_b": 9,
  "winner_team_id": 7,
  "completed_at": "2026-12-01T18:14:57.861449+00:00"
}
```

`*_name` in `*_player_ids` so lahko `null`. Porabnik naj dogodek obdela idempotentno (`match_id` oz. `event_id`) in vrne 2xx.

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

# 1. ustvari tekmo (Astralis – Heroic)
curl -X POST $M/matches -H "Content-Type: application/json" -d '{"tournament_id":1,"round":3,"game":"CS2","team_a_id":7,"team_a_name":"Astralis","team_a_player_ids":[31,32,33,34,35],"team_b_id":8,"team_b_name":"Heroic","team_b_player_ids":[36,37,38,39,40]}'
# -> {"id":14,"status":"SCHEDULED",...}

# 2. Astralis predlaga termin, Heroic potrdi -> READY
curl -X POST $M/matches/14/schedule/propose -H "Content-Type: application/json" -d '{"team_id":7,"proposed_at":"2026-12-05T18:00:00Z"}'
curl -X POST $M/matches/14/schedule/confirm -H "Content-Type: application/json" -d '{"team_id":8}'

# 3. start -> IN_PROGRESS
curl -X POST $M/matches/14/start

# 4. obe ekipi vneseta enak rezultat -> AWAITING_CONFIRMATION -> COMPLETED (+ MatchCompleted)
curl -X POST $M/matches/14/results -H "Content-Type: application/json" -d '{"team_id":7,"score_a":16,"score_b":9}'
curl -X POST $M/matches/14/results -H "Content-Type: application/json" -d '{"team_id":8,"score_a":16,"score_b":9}'

# 5. preveri rating, zgodovino in lestvico
curl "$R/ratings/teams/7?game=CS2"
curl "$R/ratings/TEAM/7/history?game=CS2"
curl "$R/leaderboards?game=CS2"
curl "$R/ratings?game=CS2&teamIds=7,8"
```

### Spor in odločitev

```bash
# seedana tekma 3 (MOUZ – Spirit) je že DISPUTED s sporom 1
curl $M/matches/3/disputes

# admin določi končni rezultat -> COMPLETED + MatchCompleted
curl -X POST $M/matches/3/disputes/1/resolve -H "Content-Type: application/json" -d '{"score_a":1,"score_b":2,"resolution":"Map 3 awarded to Team Spirit based on VOD"}'

# ali: neujemanje rezultatov na tekmi 5 (IN_PROGRESS) -> samodejni spor -> ponovna tekma
curl -X POST $M/matches/5/results -H "Content-Type: application/json" -d '{"team_id":1,"score_a":2,"score_b":0}'
curl -X POST $M/matches/5/results -H "Content-Type: application/json" -d '{"team_id":3,"score_a":0,"score_b":2}'
curl $M/matches/5/disputes          # id samodejno odprtega spora
curl -X POST $M/matches/5/disputes/2/resolve -H "Content-Type: application/json" -d '{"rematch":true}'
# -> status SCHEDULED, rezultati pobrisani

# ročni spor z dokazom (tekma 4 čaka na potrditev)
curl -X POST $M/matches/4/disputes -H "Content-Type: application/json" -d '{"team_id":8,"reason":"Round 24 was played with a disconnected player","evidence_url":"https://www.twitch.tv/videos/2201945736"}'
```

### Ostalo

```bash
curl -X POST $M/matches/8/forfeit -H "Content-Type: application/json" -d '{"team_id":6}'   # Spirit zamudi -> Heroic zmaga
curl -X POST "$R/ratings/decay?days=30&amount=25"
curl -X POST $R/seasons/2/close
curl -X POST $R/seasons -H "Content-Type: application/json" -d '{"name":"Season 2","game":"CS2"}'
```

## Odstopanja od idejne zasnove (00-Documentation)

- Dogodki gredo zaenkrat prek **HTTP webhookov** (`MATCH_COMPLETED_SUBSCRIBERS`), ne prek posrednika sporočil; ni outbox vzorca, zato se dogodek ob izpadu naročnika ne ponovi.
- Tekma se ustvari s klicem `POST /v1/matches` (namesto dogodka `MatchScheduled`); posnetek sestav se poda v `team_a_player_ids` / `team_b_player_ids`.
- Dogodek nima skupne ovojnice (`eventType`, `version`, `correlationId`), ima pa `event_id`. Polja so v snake_case.
- Rating Service uporablja Elo (MVP), ne Glicko-2. Idempotenca je po `match_id`.
- Brez avtentikacije, enoten model napak je FastAPI `{"detail": ...}`.
