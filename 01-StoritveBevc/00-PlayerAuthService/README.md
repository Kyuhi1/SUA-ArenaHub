# Player & Auth Service

**Lastnik:** Patrik Bevc  
**Tehnologije:** Java 17, Spring Boot, Spring Data JPA, PostgreSQL (Supabase)

## Namen

Storitev upravlja podatke o igralcih: profile, vloge, status in povezane igralne račune, kot sta Riot in Steam.

## API

Osnovna pot: `/v1`

Načrtovane REST operacije:

| Metoda | Pot | Namen |
|---|---|---|
| GET | `/v1/players` | Seznam igralcev |
| GET | `/v1/players/{playerId}` | Podatki o igralcu |
| GET | `/v1/players/{playerId}/status` | Status igralca; pot uporabi Team Service |
| POST | `/v1/players` | Ustvari igralca |
| POST | `/v1/players/{playerId}/game-accounts` | Poveže igralni račun z igralcem |
| PUT | `/v1/players/{playerId}` | Posodobi podatke igralca |
| PUT | `/v1/players/{playerId}/game-accounts/{accountId}` | Posodobi povezani igralni račun |
| DELETE | `/v1/players/{playerId}/game-accounts/{accountId}` | Odstrani povezavo z igralnim računom |
| DELETE | `/v1/players/{playerId}` | Deaktivira ali odstrani igralca |

OpenAPI dokumentacija je na `/v3/api-docs` (YAML: `/v3/api-docs.yaml`), Swagger UI pa na `/swagger-ui/index.html`.

## Dogodki

- **REST klic:** Team Service pokliče `GET /v1/players/{playerId}/status`, da preveri status igralca pred pošiljanjem povabila.
- **Načrtovan dogodek:** ob prepovedi igralca storitev objavi `PlayerBanned`. Team Service dogodek uporabi za označitev članstva kot neaktivnega. Dogodek bo implementiran, ko bo skupina uskladila posrednika sporočil in njegovo pogodbo.

## Zagon

### Lokalno

1. V IntelliJ Run Configuration nastavi okoljske spremenljivke `DB_HOST`, `DB_USERNAME` in `DB_PASSWORD`.
2. V korenski mapi storitve zaženi:

   ```bash
   ./mvnw spring-boot:run
   ```

3. Ko aplikacija teče, preveri OpenAPI dokumentacijo na `http://localhost:8080/v3/api-docs.yaml`.

### Docker

Storitvi Player & Auth in Team sta v skupni datoteki `01-StoritveBevc/docker-compose.yml`, ki jo vključi korenski `docker-compose.yml`.

1. V mapi storitve kopiraj `.env.example` v `.env` in vpiši povezavo do Supabase (`DB_HOST`, `DB_USERNAME`, `DB_PASSWORD`). Datoteka `.env` je v `.gitignore` in se ne oddaja v repozitorij.
2. Iz korena repozitorija zaženi celoten sistem z `docker compose up --build -d` ali samo to storitev z `docker compose up --build -d player-auth-service`.

Iz računalnika je storitev dosegljiva na `http://localhost:8082` (v kontejnerju posluša na 8080), Swagger UI na `http://localhost:8082/swagger-ui/index.html`.
