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
02-StoritveBrunec/    # storitve Tilna Brunca
03-StoritveKuhar/     # storitve Matica Kuharja
docker-compose.yml    # zagon celotnega sistema
.env.example          # predloga okoljskih spremenljivk (kopiraj v .env)
```

## Zagon
_TODO: `docker compose up`._
