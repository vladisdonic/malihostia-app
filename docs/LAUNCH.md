# Launch Malí hostia (Fáza 10)

Checklist pred spustením produkcie. Automatická časť: `npm run launch:check -- --url https://malihostia.sk --env-file .env.launch.local` (súbor s `CRON_SECRET` produkcie, necommituje sa). Skript overí verejné stránky, SEO súbory, bezpečnostné hlavičky, Stripe webhook a konfiguráciu nasadenia cez `/api/launch` (odpovedá len áno/nie, nikdy nie hodnoty).

Legenda: **[kód]** hotové v repe · **[ty]** potrebuje rozhodnutie alebo prístup majiteľa · **[po deployi]** overiť na produkcii.

## 1. Prevádzkovateľ a právne texty

- [kód] Stránky `/obchodne-podmienky`, `/ochrana-sukromia`, `/kontakt` (texty `src/copy/legal.ts`), nezávislosť v `/metodika`, provízia pri odkazoch na rezerváciu (`rel="sponsored nofollow"` + text).
- [ty] Doplniť prevádzkovateľa v `src/lib/legal/operator.ts` (obchodné meno, sídlo, IČO, DIČ/IČ DPH, zápis v registri). Kým chýba, stránky ukazujú „doplníme pred spustením“.
- [ty] Právnik skontroluje obchodné podmienky, ochranu osobných údajov a znenie súhlasu pred platbou (`sk.paywall.consent`). Potom `LEGAL_REVIEWED = true`; pri zmene textov zvýšiť `TERMS_VERSION` / `CONSENT_TEXT_VERSION` v `src/lib/billing/consent.ts`.
- [ty] Zmluvy o spracúvaní (DPA) so Supabase, Vercel, Resend, Sentry – väčšinou sa akceptujú v ich nastaveniach.

## 2. Doména

`malihostia.sk` zatiaľ nie je zaregistrovaná (whois 2026-09-28).

- [ty] Registrovať `malihostia.sk` (SK-NIC registrátor).
- [ty] `vercel domains add malihostia.sk` v projekte `malihostia`, `www.malihostia.sk` → presmerovanie na apex; DNS podľa Vercelu (A `76.76.21.21`, CNAME `cname.vercel-dns.com` pre www).
- [ty] Vercel env **Production**: `NEXT_PUBLIC_SITE_URL=https://malihostia.sk` (canonical, sitemap, e-maily, Stripe návratové URL).
- [kód] `robots.txt` povolí indexovanie len na produkcii; previews a demo hotely sú `noindex`.

## 3. E-maily a prihlasovanie

- [ty] Resend: overiť doménu (SPF, DKIM, DMARC), vytvoriť API kľúč. Vercel Production: `RESEND_API_KEY`, `RESEND_FROM_EMAIL=Malí hostia <noreply@malihostia.sk>`.
- [ty] Schránka `redakcia@malihostia.sk` (kontakt na stránkach a v e-mailoch).
- [ty] Supabase (projekt `svhwnplyxblbydaubkxv`) → Auth: vlastné SMTP cez Resend, potom slovenské šablóny magic linku; `site_url` a Redirect URLs na `https://malihostia.sk/**`.
- [ty] Google OAuth: autorizovaná doména a redirect URI na novej doméne, obrazovka súhlasu s odkazmi na podmienky a ochranu súkromia.

## 4. Databáza

- [ty] Aplikovať na produkčnú DB všetky migrácie od `2026092805_billing.sql` po poslednú (kontrola `migrations` v `launch:check`).
- [ty] Demo katalóg na produkcii skryť (`is_demo = true` → `status = 'hidden'`) a cez `/admin` pridať reálne hotely (AI extrakcia + kontrola redaktorom). Kontroly `real-hotels` a `no-demo-hotels`.
- [kód] Import kandidátov z OpenStreetMap: `npm run import:osm -- --region liptov --env-file .env.production.local` (dry run), potom s `--apply`. Kandidáti sa posudzujú v `/admin/import`; založené hotely sú koncepty bez parametrov. Migrácie `2026093001_hotel_import_candidates.sql` a `2026093002_admin_hotel_list.sql` musia byť aplikované predtým.
- [kód] Import fáza 2: migrácie `2026100600_osm_source.sql`, `2026100601_suggestion_origin.sql`, `2026100602_hotel_questionnaires.sql` pred kódom. Hotely so základom zverejniť v `/admin/hotely`; okolie `npm run enrich:osm -- --region liptov --env-file .env.production.local` (dry run, potom `--apply`) a schváliť v `/admin/okolie`; potom dotazníky z `/admin/hotely` (vyžadujú Resend, bod 3).
- [ty] Právnik: licencia ODbL pri preberaní polohy a kontaktov z OSM (atribúcia je v päte a v metodike; share-alike pri odvodenej databáze).
- [ty] `ADMIN_EMAILS` na Verceli (redaktori dostanú rolu pri prihlásení).
- [ty] Zálohy: denné zálohy Supabase; pri platenom pláne zapnúť PITR.

## 5. Stripe (ostrý režim)

Preview ostáva na sandboxe, ostré kľúče len v Production.

- [ty] Aktivovať ostrý účet (firma, IBAN, identita). Stripe Tax: adresa sídla.
- [kód] `npm run stripe:setup -- --env-file .env.stripe-live.local --site https://malihostia.sk` (súbor s `STRIPE_SECRET_KEY=sk_live_…`). Bez `--apply` len vypíše, čo chýba; s `--apply` vytvorí produkt, cenu 14,90 €/rok s DPH (`lookup_key premium_yearly`), registráciu DPH SK, webhook a zákaznícky portál. Nič nemaže.
- [ty] Vercel **Production**: `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (pk_live), `STRIPE_PRICE_PREMIUM_YEARLY`, `STRIPE_WEBHOOK_SECRET` (vypíše sa raz pri vytvorení webhooku).
- [po deployi] Skutočný nákup vlastnou kartou → Premium sa odomkne, príde e-mail, faktúra v portáli → refund a zrušenie v Dashboarde.

## 6. Monitoring a analytika

- [kód] Analytika bez cookies (`src/components/viewer/SiteAnalytics.tsx`): Vercel Web Analytics + Speed Insights, alebo Plausible. URL sa posielajú bez query stringu (v hľadaní sú veky detí). Udalosti z briefu §17: `search`, `filter_apply`, `hotel_view`, `paywall_view`, `checkout_start`, `premium_activated`, `outbound_click`, `review_submitted`.
- [ty] Vercel → projekt → Analytics a Speed Insights zapnúť; env `NEXT_PUBLIC_ANALYTICS=vercel`. Vlastné udalosti sa vo Vercel Analytics zobrazujú len na pláne Pro; inak `NEXT_PUBLIC_ANALYTICS=plausible` + `NEXT_PUBLIC_PLAUSIBLE_DOMAIN=malihostia.sk` (platený účet Plausible).
- [ty] Sentry projekt: `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, pre source mapy `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`. SDK v prehliadači sa načíta až po načítaní stránky.
- [ty] `AFFILIATE_BOOKING_AID` (Booking.com affiliate), inak odkaz vedie na stránku hotela.

## 7. Vercel

- [ty] Plán **Pro**: Hobby je len na nekomerčné použitie a platený produkt s províziami ním nie je.
- [ty] `CRON_SECRET` (≥ 32 znakov) v Production; crony vo `vercel.json` (hotel-stats 01:30, renewal-reminders 07:00, review-invitations 08:00).
- [ty] `OPENAI_API_KEY` (rotovať – kľúč bol vložený do chatu), `EXTRACTION_MODEL=gpt-6-sol`, `MOCK_AI` a `ENABLE_DEV_UI` nenastavovať.
- [ty] Merge PR #1 → #11 do `main` v poradí (stack), produkcia sa nasadí z `main`.

## 8. Kvalita (overené v Fáze 10)

- [kód] a11y: `e2e/a11y.spec.ts` – axe WCAG 2.2 AA na 13 verejných stránkach, účte, porovnaní a prehľade hoteliera (mobil + desktop), bez serious/critical nálezov. Opravené: posúvanie galérií klávesnicou, vnorené tlačidlá v grafe váh, veľkosť cieľov pinov na mape.
- [kód] Výkon: Stripe.js sa načíta až pri platbe (`@stripe/stripe-js/pure`), Sentry v prehliadači až po načítaní, Zod bez všetkých jazykových lokalizácií (`import * as z`), dekoratívne písmo bez preloadu. Lokálne Lighthouse mobil s reálnym škrtením: Domov 92 (LCP 2,4 s), Detail 98; simulované skóre lokálne 83–84 (lokálny server skresľuje simuláciu).
- [kód] Bezpečnostné hlavičky: HSTS, nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy; bez `X-Powered-By`. CSP zatiaľ nie (Stripe + Sentry + inline skript témy potrebujú nonce) – follow-up.
- [po deployi] PageSpeed Insights (mobil) na `/` a detail reálneho hotela ≥ 90; Rich Results Test; ručný prechod klávesnicou a VoiceOverom (Domov → Výsledky → Detail → Paywall).

## 9. Deň spustenia

1. `npm run launch:check -- --url https://malihostia.sk --env-file .env.launch.local` → všetko ✓.
2. Nákup + refund (bod 5), recenzia, prevzatie profilu hotela.
3. Sentry bez nových chýb, Vercel Analytics zbiera návštevy.
4. Odoslať sitemap do Google Search Console a Bing Webmaster Tools.
