# Frontend

**Lastnik:** Matic Kuhar
**Tehnologije:** Vite, React, TypeScript, React Router

## Namen
Spletni uporabniški vmesnik ArenaHub v temi "Lobby Versus". Komunicira izključno prek Gatewaya.

**Trenutno stanje:** postavitev vseh strani s statično vsebino (`src/data/mock.ts`). Povezava s storitvami sledi v naslednjem koraku.

## Strani
| Pot | Stran | Storitev (po povezavi) |
|---|---|---|
| `/prijava` | Prijava in registracija | Player & Auth |
| `/` | Lobby: naslednja tekma, odprti turnirji, bracket | vse |
| `/turnirji` | Seznam turnirjev, nov turnir | Tournament |
| `/turnirji/:id` | Podrobnosti, prijave ekip, bracket, dejanja organizatorja | Tournament (→ Team, Rating, Match) |
| `/ekipe` | Ekipe, zasedba, povabila | Team |
| `/tekme` | Termin, začetek, rezultat, spor | Match (→ Rating) |
| `/lestvice` | Lestvica po igri, zgodovina ratinga | Rating |
| `/profil` | Profil igralca, moje ekipe, izbris računa | Player & Auth, Team |

## Struktura
```
src/
  main.tsx            # usmerjanje (React Router)
  index.css           # skupni slog in barve teme
  components/
    Layout.tsx        # glava z menijem
    ui.tsx            # ikone, značke, grbi, zavihki, modalna okna
  data/
    games.ts          # igre (ikone, barve), statusi, kratice
    mock.ts           # statični testni podatki (zamenjajo jih klici API)
  pages/              # ena datoteka na stran
```

## Zagon (lokalno)
Iz direktorija `03-StoritveKuhar/00-Frontend`:
```bash
npm install
npm run dev
```
Stran se odpre na http://localhost:5173.

Preverjanje pred commitom:
```bash
npm run build
npm run lint
```

## Docker
_TODO: večstopenjski Dockerfile (node:alpine → nginx:alpine) s proxyjem `/api` na Gateway._
