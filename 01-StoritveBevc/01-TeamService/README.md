# Team Service

**Lastnik:** Patrik Bevc  
**Tehnologije:** Java 17, Spring Boot, Spring Data JPA, PostgreSQL (Supabase)

## Namen

Storitev upravlja ekipe, njihove člane in pravila članstva. Podpira vloge kapetana, igralca in rezerve, povabila z rokom veljavnosti ter statistiko zmag in porazov.

## Ključna logika

- Velikost ekipe in dovoljene vloge članov so določene glede na igro.
- Povabilo ima rok veljavnosti; povabljeni igralec ga lahko sprejme ali zavrne.
- Igralec je lahko član največ ene ekipe za posamezno igro.
- Po začetku turnirja je sestava zaklenjena. Prenosi so mogoči samo v dovoljenem transfer windowu.
- Pred povabilom ali dodajanjem člana Team Service preveri igralca prek Player & Auth Service.
- Statistika ekipe se posodobi ob prejemu dogodka MatchCompleted.

## API

Osnovna pot: /v1

Predlagane REST operacije:

| Metoda | Pot | Namen |
|---|---|---|
| GET | /v1/teams?gameId={gameId} | Seznam ekip, po želji filtriran po igri |
| GET | /v1/teams/{teamId} | Podatki o ekipi, roster in statistika |
| POST | /v1/teams | Ustvari ekipo in določi kapetana |
| POST | /v1/teams/{teamId}/invitations | Povabi igralca v ekipo |
| PUT | /v1/teams/{teamId} | Posodobi podatke ekipe |
| PUT | /v1/teams/{teamId}/members/{playerId} | Spremeni vlogo člana |
| PUT | /v1/invitations/{invitationId}/accept | Sprejmi še veljavno povabilo |
| PUT | /v1/invitations/{invitationId}/decline | Zavrni povabilo |
| DELETE | /v1/teams/{teamId}/members/{playerId} | Odstrani člana ali zapusti ekipo |
| DELETE | /v1/teams/{teamId} | Izbriše ekipo, če pravila turnirja to dovoljujejo |

Poti so načrt pogodbe; OpenAPI dokumentacijo dodaj po vključitvi Springdoc odvisnosti. Predvidena lokacija dokumentacije je /v3/api-docs.yaml, uporabniški vmesnik pa /swagger-ui.html.

## Dogodki in povezovanje storitev

- **REST klic:** Team Service pokliče Player & Auth Service prek GET /v1/players/{playerId}/status, da preveri, ali je igralec aktiven, preden mu pošlje povabilo ali ga doda v roster. URL druge storitve se nastavi z okoljsko spremenljivko.
- **Prejeti dogodek:** Match Service objavi MatchCompleted. Team Service na podlagi izida posodobi zmage in poraze ekipe.
- Posrednika sporočil in natančno shemo dogodka MatchCompleted skupina določi skupaj.

## Zagon

### Lokalno

1. V IntelliJ Run Configuration nastavi okoljske spremenljivke DB_HOST, DB_USERNAME in DB_PASSWORD za Team Service Supabase projekt.
2. V korenski mapi storitve zaženi:

       ./mvnw spring-boot:run

Aplikacija posluša na http://localhost:8080.

### Docker

Ukaza zaženi iz mape Team Service:

    docker build -t team-service .
    docker run --rm --name team-service --env-file .env.local -p 8081:8080 team-service

Datoteka .env.local mora vsebovati DB_HOST, DB_USERNAME in DB_PASSWORD za ločen Team Service Supabase projekt. Ne dodajaj je v repozitorij.

Aplikacija je iz računalnika dosegljiva na http://localhost:8081. Dockerjev kontejner znotraj omrežja posluša na portu 8080.