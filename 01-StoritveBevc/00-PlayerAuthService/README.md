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

OpenAPI dokumentacija bo na voljo v YAML obliki na `/v3/api-docs.yaml`, Swagger UI pa na `/swagger-ui.html`, ko bo dodana konfiguracija Springdoc.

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

Ukaza zaženi iz mape Player & Auth Service:

```bash
docker build -t player-auth-service .
docker run --rm --name player-auth-service --env-file .env.local -p 8080:8080 player-auth-service
```

Datoteka `.env.local` mora vsebovati `DB_HOST`, `DB_USERNAME` in `DB_PASSWORD`. Je lokalna konfiguracija in se ne oddaja v repozitorij.

Aplikacija posluša na `http://localhost:8080`. Za ustavitev kontejnerja pritisni `Ctrl+C`.