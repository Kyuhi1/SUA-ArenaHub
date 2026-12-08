# Frontend

**Lastnik:** Matic Kuhar
**Tehnologije:** Vite, React, TypeScript, React Router

## Namen
Spletni uporabniški vmesnik ArenaHub v temi "Lobby Versus". Komunicira izključno prek Gatewaya (`/api/*`).

## Povezava s storitvami
- **Klici:** `src/api.ts` (`api()` za dejanja, `useApi()` za nalaganje). Vse poti gredo na `/api/...`; v razvoju jih Vite proxy pošlje na Gateway (`localhost:8080`).
- **Prijava (JWT):** Player & Auth vrne access in refresh žeton, ki se hranita v `localStorage`. Vsak klic pošlje `Authorization: Bearer …`; ob 401 se žeton enkrat osveži (`/auth/refresh`), sicer sledi preusmeritev na `/prijava`. Brez prijave so vse strani preusmerjene na prijavo.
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
_TODO: večstopenjski Dockerfile (node:alpine → nginx:alpine) s proxyjem `/api` na Gateway._
