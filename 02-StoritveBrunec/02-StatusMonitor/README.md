# Status Monitor

**Lastnik:** Tilen Brunec
**Tehnologije:** Python 3.12, FastAPI, SQLAlchemy, PostgreSQL
**Oblak:** Render (Docker storitev in baza PostgreSQL), https://arenahub-status-brunec.onrender.com (Swagger: `/docs`)
**Vrata:** `$PORT` (Render), privzeto 8000
**OpenAPI:** `/openapi.json`, Swagger UI: `/docs`

## Namen
Sprejema heartbeate storitev in vrača njihovo stanje. Teče v oblaku, zato ni del `docker-compose.yml`. Poti, telo in odgovori so enaki kot pri [Maticovem Status Monitorju](../../03-StoritveKuhar/04-StatusMonitor/README.md), zato Status Page v Frontendu deluje z obema.

## API
Heartbeat endpointi so dostopni brez JWT.

| Metoda | Pot | Opis | Odgovori |
|---|---|---|---|
| POST | `/heartbeat` | storitev javi, da deluje | 201, 422 |
| GET | `/heartbeat` | trenutni status vseh storitev | 200 |
| GET | `/heartbeat/{imeStoritve}` | status in čas zadnjega heartbeata storitve | 200, 404 |
| GET | `/heartbeat/{imeStoritve}/history?limit=100` | zadnji heartbeati (odzivni časi) storitve, najnovejši prvi | 200 |
| GET | `/health` | stanje storitve in baze | 200, 503 |

Telo zahteve POST:
```json
{ "imeStoritve": "uporabniki-api", "status": "UP", "odzivniCasMs": 42 }
```

Odgovor GET (en element):
```json
{ "id": 9, "imeStoritve": "MatchService", "status": "UP", "odzivniCasMs": 13, "cas": "2026-12-22T16:57:47.150830Z" }
```

Storitev je `DOWN`, če je tako javila sama ali če zadnjih `HEARTBEAT_TIMEOUT_SECONDS` (privzeto 90 s, tri izpuščeni heartbeati) ni poslala heartbeata.

## Okoljske spremenljivke
| Spremenljivka | Privzeto | Opis |
|---|---|---|
| `DATABASE_URL` | `postgresql+psycopg://status:status@localhost:5432/status` | povezava do baze; sprejme tudi `postgres://` in `postgresql://` (Render, Neon) |
| `HEARTBEAT_TIMEOUT_SECONDS` | `90` | po koliko sekundah brez heartbeata je storitev `DOWN` |
| `PORT` | `8000` | vrata, ki jih nastavi Render |

## Pošiljanje heartbeatov
Match, Rating in Log Service (`app/monitoring.py`) 5 s po zagonu in nato vsakih 30 s preverijo svoj `/health` in rezultat pošljejo na vse nastavljene naslove `HEARTBEAT_URL_KUHAR`, `HEARTBEAT_URL_BEVC`, `HEARTBEAT_URL_BRUNEC` (korenski `.env`). Prazen naslov se preskoči, napaka pri pošiljanju se samo izpiše. Imena: `MatchService`, `RatingService`, `BrunecLogService`.

## Namestitev v oblak (Render)
Repozitorij je javen, zato Render sliko zgradi neposredno iz njega (Docker Hub ni potreben). Storitev in baza morata biti v **isti regiji** (`Frankfurt`).

### Ročno (dashboard)
1. Prijava na https://dashboard.render.com.
2. **Baza:** *New → Postgres*, Name `arenahub-status-brunec-db`, Region `Frankfurt`, Instance Type `Free` → *Create Database*. Ko je `Available`, pod *Connections* kopiraj **Internal Database URL**.
3. **Storitev:** *New → Web Service → Public Git Repository* `https://github.com/Kyuhi1/SUA-ArenaHub` in nastavi:
   - Name: `arenahub-status-brunec`, Language: `Docker`, Branch: `main`, Region: `Frankfurt`, Instance Type: `Free`
   - Root Directory: `02-StoritveBrunec/02-StatusMonitor`
   - Health Check Path: `/health`
   - Environment Variables: `DATABASE_URL` = Internal Database URL iz koraka 2, `HEARTBEAT_TIMEOUT_SECONDS` = `90`
4. Po deployu preveri `https://arenahub-status-brunec.onrender.com/docs` in pošlji testni heartbeat:
   ```bash
   curl -X POST https://arenahub-status-brunec.onrender.com/heartbeat -H "Content-Type: application/json" -d '{"imeStoritve":"test","status":"UP","odzivniCasMs":1}'
   curl https://arenahub-status-brunec.onrender.com/heartbeat
   ```
5. V korenski `.env` vpiši `HEARTBEAT_URL_BRUNEC=https://arenahub-status-brunec.onrender.com/heartbeat`, naslov pošlji ekipi in zaženi `docker compose up --build -d`.

### Blueprint
Namesto korakov 2 in 3: *New → Blueprint*, repozitorij `Kyuhi1/SUA-ArenaHub`, Blueprint Path `02-StoritveBrunec/02-StatusMonitor/render.yaml`. Ustvari bazo in storitev z enakimi nastavitvami.

Brezplačna storitev na Renderju po 15 minutah brez zahtev zaspi; prva zahteva jo zbudi v približno minuti (heartbeati vsakih 30 s jo držijo budno). Brezplačna baza poteče 30 dni po nastanku.

## Lokalni zagon
```bash
docker run -d --name status-db -e POSTGRES_DB=status -e POSTGRES_USER=status -e POSTGRES_PASSWORD=status -p 5438:5432 postgres:17-alpine
docker build -t arenahub-status-brunec .
docker run --rm -p 8005:8000 -e DATABASE_URL=postgresql://status:status@host.docker.internal:5438/status arenahub-status-brunec
```
Swagger: http://localhost:8005/docs.
