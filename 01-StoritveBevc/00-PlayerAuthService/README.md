# Player & Auth Service

**Lastnik:** Patrik Bevc  
**Tehnologije:** Java 17, Spring Boot, Spring Security, Spring Data JPA, PostgreSQL (Supabase)

## Namen

Storitev upravlja registracijo in prijavo igralcev, njihove profile, vloge, status ter povezane igralne račune, kot sta Riot in Steam. Gesla hrani v zgoščeni obliki. Ob prijavi izda access in refresh žeton.

## API

Osnovna pot: `/v1`

### Avtentikacija

| Metoda | Pot | Dostop | Namen |
|---|---|---|---|
| POST | `/v1/auth/register` | Javen | Registrira igralca in izda žetona |
| POST | `/v1/auth/login` | Javen | Preveri prijavne podatke in izda žetona |
| POST | `/v1/auth/refresh` | Javen | Z veljavnim refresh žetonom izda nov par žetonov |
| POST | `/v1/auth/logout` | Javen | Razveljavi refresh sejo |

### Igralci in profili

Vse spodnje poti zahtevajo veljaven access JWT, razen če je navedeno drugače.

| Metoda | Pot | Dostop | Namen |
|---|---|---|---|
| GET | `/v1/players` | ADMIN | Seznam igralcev |
| GET | `/v1/players/me` | Prijavljen uporabnik | Profil prijavljenega igralca |
| GET | `/v1/players/{playerId}` | Prijavljen uporabnik | Javni profil igralca; zasebni profil vidi lastnik ali ADMIN |
| GET | `/v1/players/{playerId}/status` | Prijavljen uporabnik | Status igralca; uporablja ga Team Service |
| GET | `/v1/players/{playerId}/game-accounts` | Lastnik ali ADMIN | Seznam povezanih igralnih računov |
| POST | `/v1/players/me/game-accounts` | Prijavljen uporabnik | Poveže Riot ali Steam račun z lastnim profilom |
| PUT | `/v1/players/me/profile` | Prijavljen uporabnik | Posodobi lastni profil in zasebnost |
| PUT | `/v1/players/{playerId}/role` | ADMIN | Spremeni vlogo igralca |
| PUT | `/v1/players/{playerId}/status` | ADMIN | Spremeni status igralca |
| DELETE | `/v1/players/me/game-accounts/{accountId}` | Prijavljen uporabnik | Odstrani igralni račun iz lastnega profila |
| DELETE | `/v1/players/{playerId}` | ADMIN | Deaktivira igralca in razveljavi njegove refresh seje |

Za zaščitene poti pošlji access žeton v glavi:

```http
Authorization: Bearer <accessToken>
```

`/v1/auth/register`, `/v1/auth/login`, `/v1/auth/refresh` in `/v1/auth/logout` so javne poti. Refresh in logout sprejmeta refresh žeton v JSON telesu.

OpenAPI dokumentacija je na `/v3/api-docs` oziroma `/v3/api-docs.yaml`, Swagger UI pa na `/swagger-ui/index.html`.

## Povezovanje storitev in dogodki

- **REST klic:** Team Service pokliče `GET /v1/players/{playerId}/status` in pri tem posreduje veljaven access JWT. Preveri, ali je igralec aktiven, preden mu pošlje povabilo ali ga doda v roster.
- **Načrtovan dogodek:** ob prepovedi igralca naj bi storitev objavila `PlayerBanned`. Team Service bi dogodek uporabil za označitev članstva kot neaktivnega. Objavljanje in poraba dogodka še nista implementirana; skupina mora uskladiti posrednika sporočil in shemo dogodka.

## Zagon

### Lokalno

1. V IntelliJ Run Configuration nastavi `SPRING_PROFILES_ACTIVE=local` ter okoljske spremenljivke `DB_HOST`, `DB_USERNAME` in `DB_PASSWORD`.
2. Preveri, da sta RSA ključa dosegljiva na poteh, določenih z `security.jwt.private-key-location` in `security.jwt.public-key-location` v `application-local.properties`.
3. V korenski mapi storitve zaženi:

   ```bash
   ./mvnw spring-boot:run
   ```

4. Aplikacija privzeto posluša na `http://localhost:8080`. OpenAPI YAML je na `http://localhost:8080/v3/api-docs.yaml`, Swagger UI pa na `http://localhost:8080/swagger-ui/index.html`.

### Docker

Player & Auth in Team uporabljata skupno datoteko `01-StoritveBevc/docker-compose.yml`, ki jo vključuje korenski `docker-compose.yml`.

1. Compose za vsako storitev pričakuje `.env` datoteko. Če uporabljaš `.env.local`, jo v mapi posamezne storitve skopiraj v `.env` ali pa pot `env_file` v Compose prilagodi na `.env.local`. V `.env` vnesi `DB_HOST`, `DB_USERNAME` in `DB_PASSWORD`; teh datotek ne dodajaj v Git.
2. V mapi Player & Auth preveri, da mapa `secrets` vsebuje `jwt-private.pem` in `jwt-public.pem`. Compose jo priklopi v vsebnik samo za branje.
3. Iz korena repozitorija zaženi celoten sistem:

   ```bash
   docker compose up --build -d
   ```

   Samo Player & Auth zaženeš z:

   ```bash
   docker compose up --build -d player-auth-service
   ```

Iz računalnika je Player & Auth dosegljiv na `http://localhost:8082` (v vsebniku posluša na portu 8080). Swagger UI je na `http://localhost:8082/swagger-ui/index.html`.
