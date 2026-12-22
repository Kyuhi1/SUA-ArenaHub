# Storitve – Patrik Bevc

**Tehnologije:** Java, Spring Boot

| Storitev | Mapa |
|---|---|
| Player & Auth Service | [00-PlayerAuthService](00-PlayerAuthService/) |
| Team Service | [01-TeamService](01-TeamService/) |
| Status Monitor (v oblaku, Render) | [02-StatusMonitor](02-StatusMonitor/) |

## Beleženje in heartbeat

Obe storitvi loge vsake zahteve pošiljata v skupni RabbitMQ (exchange `arenahub.logs`, vrsta `arenahub.logging`) s correlation ID iz glave `X-Correlation-ID`; Team ga posreduje tudi v klicu Player & Auth. Vsakih 30 s pošljeta heartbeat na naslove `HEARTBEAT_URL_*`; moj naslov (`HEARTBEAT_URL_BEVC`) je [Status Monitor](02-StatusMonitor/) na Renderju. Podrobnosti: [Player & Auth README](00-PlayerAuthService/README.md#beleženje-in-heartbeat).

Preverjanje (iz korena, sistem teče):

```bash
curl -H "X-Correlation-ID: test-1" -H "Authorization: Bearer <accessToken>" http://localhost:8080/api/teams
curl -X POST http://localhost:8084/logs
curl http://localhost:8084/logs/<danes>/<danes>
```

V odgovoru zadnjega klica so logi s `test-1` pri `Gateway` in `TeamService`.

## Testni podatki

Supabase vsebuje skupne testne ekipe in igralce (ID-ji `a0000000-…-NN` in `b0000000-…-NN`, tabela v [02-StoritveBrunec/README.md](../02-StoritveBrunec/README.md)), zato se ujemajo s seedi Tournament, Match in Rating. Skripti sta idempotentni in se poženeta z `psql` nad bazo iz `.env`:

- [00-PlayerAuthService/seed.sql](00-PlayerAuthService/seed.sql) – 82 igralcev skupnih ekip (brez veljavnega gesla, prijava z njimi ni mogoča),
- [01-TeamService/seed.sql](01-TeamService/seed.sql) – 18 ekip s člani (prvi igralec je kapetan).
