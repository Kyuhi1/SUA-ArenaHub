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

## Predpogoji

- **Docker Desktop** (Docker Compose 2.20 ali novejši – zaradi `include:`). Za zagon celotnega sistema zadošča samo to.
- Za zagon iz izvorne kode še: **.NET SDK 10** (Tournament), **Python 3.12** (Match, Rating), **Java + Maven** (Player & Auth, Team – v pripravi).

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

Okoljske spremenljivke niso potrebne – privzete vrednosti so v compose datotekah. Če želiš druga gesla baz, kopiraj `.env.example` v `.env` **v mapi člana** (npr. `03-StoritveKuhar/.env`), ne v korenu.

> Team Service (Patrik) še ni vključen, zato prijava ekipe na turnir trenutno vrne `503`. Testni turnir FERI CS2 Winter Cup ima ekipi že prijavljeni, zato ga lahko vseeno začneš.

### Storitve in naslovi

| Storitev | Dokumentacija API | Health | Baza (host) |
|---|---|---|---|
| Tournament Service | http://localhost:8081/scalar | http://localhost:8081/health | `localhost:5433` |
| Match Service | http://localhost:8002/docs | http://localhost:8002/health | `localhost:5434` |
| Rating Service | http://localhost:8003/docs | http://localhost:8003/health | `localhost:5435` |

Znotraj Dockerja se storitve kličejo po imenih (`tournament-service:8080`, `match-service:8000`, `rating-service:8000`).

## Zagon posamezne storitve iz izvorne kode

Princip: **baza (in morebitni nadomestki) teče v Dockerju, storitev pa iz izvorne kode** – tako jo lahko razhroščuješ in spreminjaš brez ponovne gradnje slike.

Pred tem ustavi celoten sistem v korenu (`docker compose down`), sicer se vrata podvojijo.

### Tournament Service (Matic Kuhar)

1. Iz **korena repozitorija** zaženi bazo in Rating Service, ki ga Tournament kliče za seeding:
   ```bash
   docker compose up -d tournament-db rating-service
   ```
2. Iz mape `03-StoritveKuhar/02-TournamentService` zaženi storitev:
   ```bash
   cd 03-StoritveKuhar/02-TournamentService
   dotnet run
   ```
3. Dokumentacija: http://localhost:5033/scalar. Nastavitve za ta način so v `appsettings.Development.json` (baza `localhost:5433`, Rating `localhost:8003`).

Podrobnosti in testni scenarij: [03-StoritveKuhar/02-TournamentService/README.md](03-StoritveKuhar/02-TournamentService/README.md).

### Match in Rating Service (Tilen Brunec)

1. Iz mape `02-StoritveBrunec` zaženi bazi:
   ```bash
   cd 02-StoritveBrunec
   docker compose up -d match-db rating-db
   ```
2. Iz mape storitve (`02-StoritveBrunec/00-MatchService` ali `02-StoritveBrunec/01-RatingService`) pripravi okolje in zaženi:
   ```bash
   cd 00-MatchService
   python3.12 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   DB_PORT=5434 DB_PASSWORD=match SEED_DATA=true uvicorn app.main:app --port 8002
   ```
   Za Rating Service v mapi `01-RatingService`: `DB_PORT=5435 DB_PASSWORD=rating SEED_DATA=true uvicorn app.main:app --port 8003`.
3. Dokumentacija: http://localhost:8002/docs oz. http://localhost:8003/docs.

Podrobnosti, endpointi in primeri: [02-StoritveBrunec/README.md](02-StoritveBrunec/README.md).

### Player & Auth in Team Service (Patrik Bevc)

_V pripravi._

## Docker Hub

_V pripravi._ Ko bodo slike objavljene, bo sistem mogoče zagnati brez izvorne kode in brez gradnje (`docker compose pull && docker compose up -d`).
