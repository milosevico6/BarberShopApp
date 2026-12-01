# BarberBook — frontend

React 19 + TypeScript (strict) + Vite, Tailwind CSS v4, React Router, TanStack Query, Zustand,
React Hook Form + Zod. Testovi: Vitest + Testing Library + MSW.

## Pokretanje

Prvo pokreni backend: u folderu `backend` izvrši `dotnet run --project src/BarberBook.Api --launch-profile https`.

```powershell
npm install
npm run dev
```

Otvori http://localhost:5173. Vite prosleđuje `/api` i `/hubs` na `https://localhost:7001`
(vidi `vite.config.ts`), pa su frontend i API na istom originu, bez CORS-a.
Ako backend radi na drugom portu: `$env:BACKEND_URL="https://localhost:7123"; npm run dev`.

## Komande

| Komanda | Šta radi |
|---|---|
| `npm run dev` | razvojni server |
| `npm test` | testovi (jednom) |
| `npm run test:watch` | testovi u watch režimu |
| `npm run typecheck` | TypeScript provera |
| `npm run lint` | oxlint |
| `npm run format` | Prettier |
| `npm run build` | produkcioni build u `dist/` |

## Struktura

```
src/
  app/          router, provideri, layout, zaštita ruta po ulozi
  pages/        po ruti (public/, kasnije client/, barber/, admin/)
  features/     po domenu: auth/, salon/, ... (api.ts, schemas.ts, types.ts, components/)
  components/   deljene komponente; ui/ = osnovne komponente u shadcn stilu
  lib/          http klijent (refresh tokena), datumi u zoni salona, tema
  mocks/        MSW handleri i test podaci
```

## Dizajn

Tokeni su u `src/index.css`:
- **Boje:** pločica, grafit, hrom, Barbicid plava za akcenat, koža za greške. Svaka ima i tamnu varijantu.
- **Pismo:** Big Shoulders za naslove (natpis sa izloga), Public Sans za tekst.

Tema se bira dugmetom u zaglavlju. Ima tri stanja: uređaj, svetla i tamna.
