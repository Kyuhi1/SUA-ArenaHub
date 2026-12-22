# Status Monitor

**Lastnik:** Matic Kuhar
**Tehnologije:** C# – ASP.NET Core 10, EF Core + Npgsql, Swagger
**Oblak:** Render (Docker), baza PostgreSQL na Neon

## Namen
Sprejema heartbeate storitev in vrača njihovo stanje. Teče v oblaku, zato ni del `docker-compose.yml`.

## API
Swagger: `/swagger`

| Metoda | Pot | Opis | Odgovori |
|---|---|---|---|
| POST | `/heartbeat` | storitev javi, da deluje | 201, 400 |
| GET | `/heartbeat` | trenutni status vseh storitev | 200 |
| GET | `/heartbeat/{imeStoritve}` | status in čas zadnjega heartbeata storitve | 200, 404 |
| GET | `/heartbeat/{imeStoritve}/history` | zadnjih 100 heartbeatov storitve | 200 |

Telo zahteve POST:
```json
{ "imeStoritve": "uporabniki-api", "status": "UP", "odzivniCasMs": 42 }
```

Storitev je `DOWN`, če je tako javila sama ali če zadnjih 90 s ni poslala heartbeata.

## Pošiljanje heartbeatov
Gateway, Tournament in Log Service (`HeartbeatSender.cs`) vsakih 30 s preverijo svoj `/health` in rezultat pošljejo na vse nastavljene naslove. Naslovi so v `03-StoritveKuhar/.env` (predloga `.env.example`):

| Spremenljivka | Status Monitor |
|---|---|
| `HEARTBEAT_URL_KUHAR` | Matic Kuhar |
| `HEARTBEAT_URL_BEVC` | Patrik Bevc |
| `HEARTBEAT_URL_BRUNEC` | Tilen Brunec |

Vrednost je cel naslov za POST, npr. `https://ime.onrender.com/heartbeat`. Prazna spremenljivka pomeni, da se tja ne pošilja.

Storitve drugih članov se na seznamu pojavijo same, ko začnejo vsakih 30 s pošiljati zgornji POST na `HEARTBEAT_URL_KUHAR`.

## Namestitev v oblak
1. **Neon** (https://neon.com): nov projekt, regija Frankfurt.
2. **Render** (https://render.com): *New → Web Service*, izberi GitHub repozitorij in nastavi:
   - Language: `Docker`, Branch: `main`, Region: `Frankfurt`, Instance Type: `Free`
   - Root Directory: `03-StoritveKuhar/04-StatusMonitor`
   - Environment Variables:
     - `PORT` = `8080`
     - `ConnectionStrings__StatusDb` = `Host=...;Database=...;Username=...;Password=...;SSL Mode=Require;Gss Encryption Mode=Disable` (podatki iz Neona)
3. V `03-StoritveKuhar/.env` vpiši `HEARTBEAT_URL_KUHAR=https://<ime>.onrender.com/heartbeat` in zaženi `docker compose up --build -d`.

Brezplačna storitev na Renderju po 15 minutah brez zahtev zaspi; prva zahteva jo zbudi v približno minuti.
