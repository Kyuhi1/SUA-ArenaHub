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

OpenAPI dokumentacija bo na voljo na `/v3/api-docs.yaml`, Swagger UI pa na `/swagger-ui.html`, ko bo dodana Springdoc odvisnost.

## Dogodki in povezovanje storitev

- **REST klic:** Team Service pokliče Player & Auth Service prek `GET /v1/players/{playerId}` in preveri, ali igralec obstaja. Ta pot mora biti implementirana v Player & Auth Service.
- **Prejeti dogodek:** načrtovano je, da Match Service objavi `MatchCompleted`, Team Service pa na podlagi izida posodobi zmage in poraze.
- Posrednika sporočil in natančno shemo dogodka `MatchCompleted` skupina določi skupaj. Poraba dogodka še ni implementirana.

## Zagon

### Lokalno

1. V IntelliJ Run Configuration nastavi okoljske spremenljivke `DB_HOST`, `DB_USERNAME` in `DB_PASSWORD` za Team Service Supabase projekt.
2. Nastavi `PLAYER_AUTH_BASE_URL` na naslov Player & Auth Service. Če Player Auth teče lokalno na portu 8080, Team Service zaženi na drugem portu, na primer z `SERVER_PORT=8081`.
3. V korenski mapi storitve zaženi:

       ./mvnw spring-boot:run

Aplikacija posluša na portu, nastavljenem z `SERVER_PORT` (privzeto 8080).

### Docker

Ukaza zaženi iz mape Team Service:

    docker build -t team-service .
    docker run --rm --name team-service --env-file .env.local -p 8081:8080 team-service

Datoteka `.env.local` mora vsebovati `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD` in `PLAYER_AUTH_BASE_URL`. Če sta oba servisa v istem Docker omrežju, naj `PLAYER_AUTH_BASE_URL` kaže na ime Player Auth kontejnerja. Datoteke `.env.local` ne dodajaj v repozitorij.

Aplikacija je iz računalnika dosegljiva na `http://localhost:8081`. V kontejnerju posluša na portu 8080.