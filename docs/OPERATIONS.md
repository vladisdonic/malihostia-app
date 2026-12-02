# Prevádzka a produkcia

Pred každou produkčnou akciou (migrácia, deploy, zásah do dát) sa dohodnite s druhým vývojárom. Launch checklist a runbook: [`docs/LAUNCH.md`](LAUNCH.md).

## Node
Skripty cez `tsx` musia bežať na Node 24, inak supabase-js padá na chýbajúci WebSocket:
```bash
source ~/.nvm/nvm.sh && nvm use
```

## Worktree
`supabase/.temp/*` je v gitignore, takže v novom worktree chýba. Skopíruj z hlavného checkoutu `postgres-version` a `storage-version`. Na prácu s produkciou aj `project-ref`, `pooler-url` a `linked-project.json`.

## Produkčné migrácie
Produkčný projekt: `svhwnplyxblbydaubkxv`. Heslo k databáze netreba, stačí byť prihlásený v Supabase CLI a mať prístup k projektu.
```bash
supabase migration list --linked
supabase db push --linked
```
Migrácie aplikuj pred nasadením kódu, ktorý ich potrebuje.

## Produkčné kľúče
- `vercel env pull --environment=production` citlivé hodnoty nevráti, service role kľúč príde prázdny.
- Ak ho skript potrebuje, získaj ho cez `supabase projects api-keys --project-ref … -o json` do env súboru v gitignore. Nikdy ho nevypisuj a po použití súbor zmaž.

## Vercel build
Produkčný build raz zlyhal na Turbopack chybe `next/font/google`, hoci preview toho istého commitu prešiel. Chyba bola prechodná, pomohol `vercel redeploy` zlyhaného deploymentu. Záložný postup je lokálne `vercel build --prod` a `vercel deploy --prebuilt --prod`.

## Merge PR
Auto-merge je v repe vypnutý. PR sa mergujú merge commitom:
```bash
gh pr merge --merge
```
