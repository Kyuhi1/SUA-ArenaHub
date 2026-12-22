# Frontend

**Lastnik:** Matic Kuhar
**Tehnologije:** Vite, React, TypeScript, React Router

## Namen
Spletni uporabniški vmesnik ArenaHub v temi "Lobby Versus". Komunicira izključno prek Gatewaya (`/api/*`).

## Povezava s storitvami
- **Klici:** `src/api.ts` (`api()` za dejanja, `useApi()` za nalaganje). Vse poti gredo na `/api/...`; v razvoju jih Vite proxy pošlje na Gateway (`localhost:8080`).
- **Prijava (JWT):** Player & Auth vrne access in refresh žeton, ki se hranita v `localStorage`. Vsak klic pošlje `Authorization: Bearer …`; ob 401 se žeton enkrat osveži (`/auth/refresh`), sicer sledi preusmeritev na `/prijava`. Brez prijave so vse strani preusmerjene na prijavo.
- **Beleženje:** vsak klic dobi svoj `X-Correlation-ID`; neuspeli klic se zabeleži na `POST /api/logs` (Gateway ga objavi v RabbitMQ).
- **Imena ekip:** `src/teams.tsx` naloži ekipe iz Team Service za vse strani. Če ekipe Team Service ne pozna (testni podatki storitev še niso usklajeni), se prikaže kratek ID, npr. `Ekipa a000…01`.
- **Napake** storitev (ProblemDetails, FastAPI, Spring) se prikažejo kot berljivo sporočilo na strani.

## Strani
| Pot | Stran | Storitev |
|---|---|---|
| `/prijava` | Prijava in registracija | Player & Auth |
| `/` | Lobby: naslednja tekma, odprti turnirji, bracket | vse |
| `/turnirji` | Seznam turnirjev, nov turnir | Tournament |
| `/turnirji/:id` | Podrobnosti, prijave ekip, bracket, dejanja organizatorja | Tournament (→ Team, Rating, Match) |
| `/ekipe` | Ekipe, zasedba, vloge, zaklep, povabila (po ID-ju igralca/povabila) | Team, Player & Auth |
| `/tekme` | Termin, začetek, rezultat, spor | Match (→ Rating) |
| `/lestvice` | Lestvica po igri, zgodovina ratinga | Rating |
| `/status` | Stanje storitev (tudi brez prijave) | Status Monitor v oblaku |
| `/profil` | Profil, igralni računi (Riot/Steam), moje ekipe, odjava | Player & Auth, Team |

## Struktura
```
src/
  main.tsx            # usmerjanje (React Router)
  api.ts              # klici prek Gatewaya, seja (JWT), tipi odgovorov
  teams.tsx           # ekipe iz Team Service (imena, moje ekipe)
  index.css           # skupni slog in barve teme
  components/
    Layout.tsx        # glava z menijem, zahteva prijavo
    Bracket.tsx       # bracket po krogih
    MatchDetail.tsx   # podrobnosti tekme: termin, rezultat, spor
    TournamentFields.tsx  # polja obrazca turnirja
    ui.tsx            # ikone, značke, grbi, zavihki, modalna okna, sporočila
  data/
    games.ts          # igre (ikone, barve), statusi, kratice
  pages/              # ena datoteka na stran
```

## Zagon (lokalno)
Iz direktorija `03-StoritveKuhar/00-Frontend`:
```bash
npm install
npm run dev
```
Stran se odpre na http://localhost:5173. Gateway in storitve morajo teči (`docker compose up -d` v korenu projekta).

Preverjanje pred commitom:
```bash
npm run build
npm run lint
```

## Docker
Večstopenjski `Dockerfile`: `node:24-alpine` zgradi aplikacijo (`npm run build`), `nginx:alpine` jo streže.
`nginx.conf` posreduje `/api/*` na `gateway:8080` (kot Vite proxy v razvoju), neznane poti vrne kot `index.html` (React Router), `/health` služi za healthcheck.

```bash
docker compose up -d --build frontend
```

Aplikacija je na http://localhost:3000.

Naslov Status Monitorja za stran `/status` pride iz `HEARTBEAT_URL_KUHAR` (korenski `.env`). Vgradi se ob gradnji, zato po spremembi znova zgradi sliko. Pri `npm run dev` ga nastavi z `VITE_HEARTBEAT_URL`.
