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
- REST poti trenutno niso zaščitene z JWT.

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

- **REST klic:** Team Service pokliče Player & Auth Service prek `GET /v1/players/{playerId}` in preveri, ali igralec obstaja. Ta pot mora biti implementirana v Player & Auth Service.
- **Prejeti dogodek:** načrtovano je, da Match Service objavi `MatchCompleted`, Team Service pa na podlagi izida posodobi zmage in poraze.
- Posrednika sporočil in natančno shemo dogodka `MatchCompleted` skupina določi skupaj. Poraba dogodka še ni implementirana.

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
