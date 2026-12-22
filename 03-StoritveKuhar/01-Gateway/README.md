# Frontend API (API Gateway)

**Lastnik:** Matic Kuhar
**Tehnologije:** C# (ASP.NET Core 10, YARP reverse proxy)

## Namen
Edina vstopna točka za spletni UI. Frontend kliče samo `/api/*` na Gatewayu, Gateway pa zahtevo usmeri na ustrezno storitev ekipe, doda korelacijski ID in združi podatke več storitev, kjer to poenostavi UI.

## Usmerjanje
Pot `/api/{vir}/...` se prepiše v `/v1/{vir}/...` in posreduje storitvi:

| Pot na Gatewayu | Storitev | Naslov v Dockerju |
|---|---|---|
| `/api/tournaments/**` | Tournament Service | `tournament-service:8080` |
| `/api/teams/**`, `/api/invitations/**` | Team Service | `team-service:8080` |
| `/api/players/**`, `/api/auth/**` | Player & Auth Service | `player-auth-service:8080` |
| `/api/matches/**` | Match Service | `match-service:8000` |
| `/api/ratings/**`, `/api/leaderboards/**`, `/api/seasons/**` | Rating Service | `rating-service:8000` |

Primer: `GET /api/tournaments/{id}/bracket` → `GET http://tournament-service:8080/v1/tournaments/{id}/bracket`.

Poti in naslovi so v `appsettings.json` (sekcija `ReverseProxy`), za lokalni zagon jih `appsettings.Development.json` preusmeri na `localhost` (8081, 8083, 8082, 8002, 8003). Vsak posredovan klic ima časovno omejitev 2 s (dogovor ekipe). Če storitev ni dosegljiva, Gateway vrne `502`.

## Lastne operacije
| Metoda | Pot | Opis |
|---|---|---|
| GET | `/api/tournaments/{id}/overview` | Agregacija: turnir (Tournament) + njegove tekme (Match). Če Match Service ne odgovori, vrne turnir z `matches: null`. |
| POST | `/api/logs` | Neuspeli klic Frontenda `{ url, correlationId, message }` objavi v RabbitMQ (`204`). |
| GET | `/health` | Stanje Gatewaya |
| GET | `/openapi/v1.json`, `/scalar` | Pogodba in dokumentacija lastnih operacij (posredovane poti dokumentira vsaka storitev sama) |

## Prečne funkcije
- **Korelacijski ID:** Gateway prevzame glavo `X-Correlation-ID` ali ustvari novo, jo posreduje storitvam in vrne v odgovoru.
- **Beleženje:** koda v mapi `Logging` vsak log izpiše v konzolo in objavi v RabbitMQ (glej [Beleženje](../../README.md#beleženje-logging--messaging)).
- **Napake:** v obliki ProblemDetails (RFC 9457).
- **CORS:** dovoljen izvor razvojnega strežnika Vite (`http://localhost:5173`, nastavitev `Cors:Origins`).

## Zagon
Lokalno (iz `03-StoritveKuhar/01-Gateway`, storitve tečejo v Dockerju):
```bash
dotnet run
```
Gateway posluša na http://localhost:8080.

V Dockerju (iz korena projekta, skupaj z vsemi storitvami):
```bash
docker compose up -d --build
```
Gateway je izpostavljen na portu `8080`, omejitev 0.5 CPU in 256 MB.
