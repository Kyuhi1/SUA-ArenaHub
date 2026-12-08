# Storitve – Patrik Bevc

**Tehnologije:** Java, Spring Boot

| Storitev | Mapa |
|---|---|
| Player & Auth Service | [00-PlayerAuthService](00-PlayerAuthService/) |
| Team Service | [01-TeamService](01-TeamService/) |

## Testni podatki

Supabase vsebuje skupne testne ekipe in igralce (ID-ji `a0000000-…-NN` in `b0000000-…-NN`, tabela v [02-StoritveBrunec/README.md](../02-StoritveBrunec/README.md)), zato se ujemajo s seedi Tournament, Match in Rating. Skripti sta idempotentni in se poženeta z `psql` nad bazo iz `.env`:

- [00-PlayerAuthService/seed.sql](00-PlayerAuthService/seed.sql) – 82 igralcev skupnih ekip (brez veljavnega gesla, prijava z njimi ni mogoča),
- [01-TeamService/seed.sql](01-TeamService/seed.sql) – 18 ekip s člani (prvi igralec je kapetan).
