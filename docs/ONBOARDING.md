# Onboarding vývojára

Postup pre nového vývojára.

## Čo potrebuješ
- Kópiu repozitára (fork alebo klon).
- Node 24 cez nvm, Docker, [GitHub CLI](https://cli.github.com) a [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

## Prvé spustenie
```bash
git clone <url-tvojho-repozitara> malihostia
cd malihostia
nvm install
npm ci
```

Pripni verzie lokálneho Supabase (priečinok `.temp` je v gitignore, bez tohto súboru môžu pgTAP testy padať na segfault a upload na `42P10`):
```bash
mkdir -p supabase/.temp
printf '17.6.1.177' > supabase/.temp/postgres-version
printf 'v1.77.5' > supabase/.temp/storage-version
```

Spusti databázu a aplikáciu:
```bash
supabase start
supabase db reset
cp .env.example .env.local
supabase status   # URL a kľúče lokálneho Supabase doplň do .env.local
npm run dev       # http://localhost:3100
```

Prihlásenie lokálne: demo účty (len lokálne) sú v `scripts/seed/demo.ts`, magic linky chodia do Mailpitu na http://127.0.0.1:55324.

## Postup práce

1. Vytvor branch z aktuálneho `main` (`feat/…`, `fix/…`, `chore/…`).
2. Po zmene spusti kontroly (typecheck, lint, test, test:db, test:e2e).
3. Otvor PR do `main` a počkaj na CI a súhlas druhého vývojára.

Merge do `main` nasadzuje produkciu.

## Prístupy a tajomstvá
- Na bežný vývoj stačí lokálny Supabase a Stripe sandbox, produkčné kľúče nepotrebuješ.
- `.env.local` nikdy necommituj. Kľúče si neposielajte cez chat ani e-mail.
- Vercel, Supabase Cloud a Stripe majú vlastné pozvánky. Produkčné operácie: [`docs/OPERATIONS.md`](OPERATIONS.md).
