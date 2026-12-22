# Team Service

**Lastnik:** Patrik Bevc  
**Tehnologije:** Java 17, Spring Boot, Spring Data JPA, PostgreSQL (Supabase)

## Namen

Storitev upravlja ekipe, njihove člane in pravila članstva. Podpira vloge kapetana, igralca in rezerve, povabila z rokom veljavnosti ter statistiko zmag in porazov.

## Ključna logika

- Velikost ekipe je omejena z nastavljeno največjo velikostjo.
- Člani imajo vlogo kapetana, igralca ali rezerve.
- Povabilo velja 48 ur; povabljeni igralec ga lahko sprejme ali zavrne.
- Igralec je lahko član največ ene ekipe za posamezno igro.
- Ko je roster zaklenjen, spremembe članstva niso dovoljene.
- Kapetana ni mogoče odstraniti, dokler se njegova vloga ne prenese.
- Team Service preveri igralca prek Player & Auth Service.
- Statistika ekipe vsebuje število zmag in porazov. Posodabljanje ob dogodku `MatchCompleted` še ni implementirano.
- Vse REST poti zahtevajo veljaven access JWT iz Player & Auth Service (ključi z `/.well-known/jwks.json`).

## API

Osnovna pot: `/v1`

| Metoda | Pot | Namen |
|---|---|---|
| GET | `/v1/teams` | Seznam ekip |
| GET | `/v1/teams/{teamId}` | Podrobnosti ekipe, roster in statistika |
| POST | `/v1/teams` | Ustvari ekipo in določi kapetana |
| POST | `/v1/teams/{teamId}/invitations` | Povabi igralca v ekipo |
| PUT | `/v1/teams/{teamId}` | Posodobi ime ali največjo velikost ekipe |
| PUT | `/v1/teams/{teamId}/members/{playerId}` | Spremeni vlogo člana |
| PUT | `/v1/teams/{teamId}/roster-lock` | Zaklene ali odklene roster |
| PUT | `/v1/invitations/{invitationId}/accept` | Sprejme povabilo |
| PUT | `/v1/invitations/{invitationId}/decline` | Zavrne povabilo |
| DELETE | `/v1/teams/{teamId}/members/{playerId}` | Odstrani člana |
| DELETE | `/v1/teams/{teamId}` | Izbriše ekipo, če roster ni zaklenjen |

OpenAPI dokumentacija je na `/v3/api-docs` (YAML: `/v3/api-docs.yaml`), Swagger UI pa na `/swagger-ui/index.html`.

## Dogodki in povezovanje storitev

- **REST klic:** Team Service pokliče Player & Auth Service prek `GET /v1/players/{playerId}/status` in preveri, ali je igralec aktiven. Posreduje access JWT in `X-Correlation-ID` prejete zahteve, zato je klic v logih obeh storitev pod istim correlation ID.
- **Prejeti dogodek:** načrtovano je, da Match Service objavi `MatchCompleted`, Team Service pa na podlagi izida posodobi zmage in poraze.
- Posrednika sporočil in natančno shemo dogodka `MatchCompleted` skupina določi skupaj. Poraba dogodka še ni implementirana.

## Beleženje in heartbeat

Paket `monitoring` je enak kot v [Player & Auth Service](../00-PlayerAuthService/README.md#beleženje-in-heartbeat) (razlikuje se samo ime storitve v `arenahub.application-name`).

- **Correlation ID:** `RequestLogFilter` prevzame glavo `X-Correlation-ID` iz zahteve ali ustvari novo in jo vrne v odgovoru. Teče pred Spring Security, zato zabeleži tudi zavrnjene zahteve (401, 403).
- **Log vsake zahteve** (razen healthchecka `/v3/api-docs`) in pomembnih dogodkov (nova ali izbrisana ekipa, povabilo, nov ali odstranjen član, zaklep rosterja, nedosegljiv Player & Auth Service) se izpiše v konzolo in pošlje v RabbitMQ:
  ```
  2026-12-22 17:43:50,557 INFO http://localhost:8083/v1/teams Correlation: test-1 [TeamService] - POST → 201 (236 ms)
  ```
  V RabbitMQ gre kot JSON na exchange `arenahub.logs` (fanout), od tam v vrsto `arenahub.logging`, iz katere jih prenese Log Service (`POST http://localhost:8084/logs`). Storitev ob prvi povezavi ustvari exchange, vrsto in njuno povezavo, če še ne obstajajo.
- **Izpad RabbitMQ:** zahteve delujejo normalno, logi čakajo v pomnilniku (največ 10000) in se pošljejo, ko je RabbitMQ spet dosegljiv; v konzoli se izpiše »RabbitMQ ni dosegljiv«.
- **Heartbeat:** vsakih 30 s storitev preveri svoj `/v3/api-docs` in `{"imeStoritve": "...", "status": "UP", "odzivniCasMs": 42}` pošlje na vse neprazne naslove `HEARTBEAT_URL_KUHAR`, `HEARTBEAT_URL_BEVC`, `HEARTBEAT_URL_BRUNEC`.

Naslov RabbitMQ in naslove Status Monitorjev v Dockerju nastavi `01-StoritveBevc/docker-compose.yml` (`SPRING_RABBITMQ_*`, `HEARTBEAT_URL_*` iz korenskega `.env`). Lokalno se storitev poveže na `localhost:5672`; brez RabbitMQ deluje, logi le čakajo v pomnilniku.

## Zagon

### Lokalno

1. V IntelliJ Run Configuration nastavi okoljske spremenljivke `DB_HOST`, `DB_USERNAME` in `DB_PASSWORD` za Team Service Supabase projekt.
2. Nastavi `SERVICES_PLAYER_AUTH_BASE_URL` na naslov Player & Auth Service (npr. `http://localhost:8082`, če teče v Dockerju). Team Service zaženi na vratih, ki jih ne uporablja nobena druga storitev, npr. `SERVER_PORT=8083`.
3. V korenski mapi storitve zaženi:

       ./mvnw spring-boot:run

Aplikacija posluša na portu, nastavljenem z `SERVER_PORT` (privzeto 8080).

### Docker

Storitvi Player & Auth in Team sta v skupni datoteki `01-StoritveBevc/docker-compose.yml`, ki jo vključi korenski `docker-compose.yml`.

1. V mapi storitve kopiraj `.env.example` v `.env` in vpiši povezavo do Supabase (`DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`). Datoteka `.env` je v `.gitignore` in se ne oddaja v repozitorij.
2. Iz korena repozitorija zaženi celoten sistem z `docker compose up --build -d` ali samo to storitev z `docker compose up --build -d team-service`.

Iz računalnika je storitev dosegljiva na `http://localhost:8083` (v kontejnerju posluša na 8080), Swagger UI na `http://localhost:8083/swagger-ui/index.html`.

Compose Team Service samodejno nastavi naslov Player & Auth Service (`SERVICES_PLAYER_AUTH_BASE_URL=http://player-auth-service:8080`).
