# Status Monitor

**Lastnik:** Patrik Bevc  
**Tehnologije:** Java 17, Spring Boot, Spring Data JPA, PostgreSQL  
**Oblak:** Render (Docker storitev in baza PostgreSQL)

## Namen

Sprejema heartbeate storitev in vrača njihovo stanje. Teče v oblaku, zato ni del `docker-compose.yml`. API je enak kot pri Status Monitorjih ostalih članov, zato vse storitve pošiljajo vsem.

## API

Swagger UI: `/swagger-ui/index.html`, OpenAPI: `/v3/api-docs`

| Metoda | Pot | Opis | Odgovori |
|---|---|---|---|
| POST | `/heartbeat` | storitev javi svoje stanje | 201, 400 |
| GET | `/heartbeat` | trenutni status vseh storitev | 200 |
| GET | `/heartbeat/{imeStoritve}` | status in čas zadnjega heartbeata storitve | 200, 404 |
| GET | `/heartbeat/{imeStoritve}/history` | zadnjih 100 heartbeatov storitve, najnovejši prvi | 200 |

Telo zahteve POST (`status` je `UP` ali `DOWN`, velikost črk ni pomembna):

```json
{ "imeStoritve": "TeamService", "status": "UP", "odzivniCasMs": 42 }
```

Odgovor (enak pri vseh klicih GET):

```json
{ "id": "dca42f09-…", "imeStoritve": "TeamService", "status": "UP", "odzivniCasMs": 42, "cas": "2026-12-22T18:26:12.418Z" }
```

Storitev je `DOWN`, če je tako javila sama ali če zadnjih 90 s ni poslala heartbeata (`status-monitor.max-silence`). Zgodovina vrača stanje, kot ga je storitev javila. Klici GET so dostopni z vseh naslovov (CORS), da jih Frontend bere neposredno iz brskalnika.

## Namestitev v oblak (Render)

Render gradi iz GitHub repozitorija, zato morajo biti spremembe na veji, ki jo izbereš (`render.yaml` uporablja `main`).

### Z Blueprintom (priporočeno)

1. Na https://render.com izberi *New → Blueprint* in poveži repozitorij `Kyuhi1/SUA-ArenaHub`.
2. *Blueprint Path*: `01-StoritveBevc/02-StatusMonitor/render.yaml`.
3. Potrdi. Render ustvari bazo `arenahub-status-bevc-db` in storitev `arenahub-status-bevc` (Frankfurt, Free) ter storitvi sam poda podatke baze.

### Ročno

1. **Baza:** *New → Postgres*, Region `Frankfurt`, Instance Type `Free`.
2. **Storitev:** *New → Web Service*, izberi repozitorij in nastavi:
   - Language `Docker`, Branch `main`, Region `Frankfurt`, Instance Type `Free`
   - Root Directory: `01-StoritveBevc/02-StatusMonitor`
   - Environment Variables: `PORT=8080`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` (podatki baze pod *Connections*; `DB_HOST` je *Hostname*, ne cel URL), za hitrejši zagon še `JAVA_TOOL_OPTIONS=-XX:TieredStopAtLevel=1 -XX:+UseSerialGC` in `SPRING_MAIN_LAZY_INITIALIZATION=true`.

### Po namestitvi

1. Odpri `https://<ime>.onrender.com/swagger-ui/index.html` in preveri, da storitev deluje.
2. Naslov `https://<ime>.onrender.com/heartbeat` pošlji ekipi; v korenski `.env` (in `.env.example`) se vpiše kot `HEARTBEAT_URL_BEVC`.
3. Iz korena repozitorija zaženi `docker compose up --build -d`. Po približno 30 s mora `GET https://<ime>.onrender.com/heartbeat` vrniti storitve, ki pošiljajo heartbeate.

Brezplačna storitev na Renderju po 15 minutah brez zahtev zaspi. Ker ima samo 0,1 CPU, se zbuja približno minuto, zato prvi heartbeat po premoru lahko spodleti, naslednji uspe. Brezplačna baza poteče 30 dni po nastanku.

## Zagon lokalno

Potrebna je baza PostgreSQL, npr. v Dockerju:

```bash
docker run -d --name status-db -p 5440:5432 -e POSTGRES_PASSWORD=status -e POSTGRES_DB=status postgres:17-alpine
```

V IntelliJ Run Configuration nastavi `DB_HOST=localhost`, `DB_PORT=5440`, `DB_NAME=status`, `DB_USERNAME=postgres`, `DB_PASSWORD=status` (po potrebi `PORT`, privzeto 8080) ali v mapi storitve zaženi:

```bash
DB_HOST=localhost DB_PORT=5440 DB_NAME=status DB_USERNAME=postgres DB_PASSWORD=status PORT=8085 ./mvnw spring-boot:run
```

Tabela `heartbeats` se ustvari ob zagonu.
