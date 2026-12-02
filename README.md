# Malí hostia

> **English:** A catalogue of Slovak hotels with a transparent **Kids Index**: a 0–100 score for four child age groups, an explainable methodology with dealbreaker caps, a price calculator by children's ages, and verified-data workflows for editors and hoteliers. Next.js + Supabase (RLS-tested with pgTAP) + Stripe. Seed hotels are fictional. Docs below are in Slovak; MIT licensed.


Katalóg slovenských hotelov a penziónov s **Detským indexom**: skóre 0–100 pre štyri vekové skupiny detí (0–2, 3–6, 7–12, 13+). Pre každý hotel ukazuje, aké parametre spĺňa (bezpečnosť, strava, vybavenie, okolie…), a kalkulačka spočíta cenu pobytu podľa veku detí.

Ukážkové hotely v seede sú **fiktívne**. Skutočné hotely sa dopĺňajú len cez admin s ručným schválením.

## Funkcie

- Detský index s metodikou, stropmi pri dealbreakeroch a stavom „Málo údajov“ pod 50 % pokrytia (čisté funkcie v `src/lib/domain/`, 100 % pokrytie testami)
- Vyhľadávanie, filtre, mapa výsledkov, porovnanie hotelov a kolekcie
- Cenová kalkulačka podľa veku detí, pravidiel hotela a kapacity izby
- Účet cez magic link, rodinný profil, uložené zoznamy a zdieľanie
- Premium cez Stripe (Embedded Checkout), Customer Portal a webhooky
- Recenzie rodičov s moderáciou a agregáciou do parametrov
- Hotelieri: prevzatie profilu, návrhy zmien, štatistiky bez cookies
- Admin: katalóg, metodika s náhľadom dopadu, AI extrakcia parametrov z webu hotela so schválením redaktorom, import z OpenStreetMap, dotazníky pre hotely
- SEO: JSON-LD, sitemapy, Open Graph, slovenčina ako jediný jazyk
- Prístupnosť (axe, WCAG 2.2 AA), Light aj Dark, znížená priehľadnosť

## Stack

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Base UI · Supabase (Postgres, Auth, Storage, RLS) · Stripe · Resend · Sentry · Vercel.

## Rýchly štart

Potrebuješ Node podľa `.nvmrc`, Docker a [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started). Podrobne: [`docs/ONBOARDING.md`](docs/ONBOARDING.md).

```bash
npm ci
cp .env.example .env.local   # doplň hodnoty
supabase start
supabase db reset            # migrácie + demo seed
npm run dev                  # http://localhost:3100
```

## Kontroly

```bash
npm run typecheck
npm run lint
npm run test           # unit testy
npm run test:coverage  # doménová logika 100 %
npm run test:db        # pgTAP testy RLS (beží lokálny Supabase)
npm run test:e2e       # Playwright
```

## Dokumentácia

- [`docs/OPERATIONS.md`](docs/OPERATIONS.md): prevádzka a produkcia
- [`docs/LAUNCH.md`](docs/LAUNCH.md): checklist spustenia
- [`docs/phase-9-seo.md`](docs/phase-9-seo.md): SEO
- [`design/design-system/`](design/design-system): dizajn systém (tokeny, komponenty)

Údaje prevádzkovateľa pre právne stránky sú v `src/lib/legal/operator.ts` (`null` = nevyplnené). Právne texty si pred ostrým použitím dá skontrolovať právnik.

## Licencia

[MIT](LICENSE) © 2026 vladisdonic. Údaje z OpenStreetMap: © prispievatelia OpenStreetMap (ODbL).
