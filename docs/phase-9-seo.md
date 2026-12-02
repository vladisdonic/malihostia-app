# Fáza 9: SEO/GEO

## Rozsah

- Verejné metadata, canonicals, Open Graph/Twitter a iba existujúce slovenské jazykové alternatívy. CZ sa doplní až so skutočnými prekladmi.
- `Hotel`/`LodgingBusiness`, `BreadcrumbList`, `ItemList`, viditeľné FAQ + `FAQPage`, `Organization`, `WebSite` a regionálny `SearchAction`.
- Vybavenie iba zo známych free parametrov. `aggregateRating` iba z vlastných publikovaných recenzií, nie z Detského indexu; odmeňovanie rodičov je transparentne uvedené pri recenziách.
- Regionálne a vekové úvody, kolekcie, redakčné override cez `/admin/obsah`. Editor publikuje plain-text úvod a 1–5 FAQ; rovnaký obsah sa zobrazí aj v JSON-LD.
- Sitemap index a segmenty (5 000 hotelov), robots a `/llms.txt`. Demo/draft hotely a súkromné URL v sitemap nie sú. Prázdne či čisto demo landingy a demo detail majú `noindex`. Preview má `noindex` a zakázaný crawl.
- OG PNG 1200 × 630 so Zárubňou a dostupnou licencovanou fotografiou. Fallback bez fotografie, bez vymyslených hodnôt. Fotografie sa čítajú iba z vlastného Supabase Storage, s časovým a veľkostným limitom.

## Deployment

1. Aplikovať predchádzajúce migrácie a `2026092810_seo_content.sql`.
2. Nasadiť aplikáciu s kanonickým `NEXT_PUBLIC_SITE_URL`; indexovať iba produkčné prostredie.
3. Overiť reálny publikovaný non-demo hotel, sitemap, canonical, OG a editáciu obsahu cez účet editora.
4. Rich Results Test a Search Console URL Inspection vykonať aj na živej produkčnej URL. Technická validácia negarantuje zobrazenie rich result.

Preview pred migráciou používa predvolené verejné úvody a FAQ; chýbajúca tabuľka je jediná tolerovaná chyba čítania. Admin publikovanie vyžaduje migráciu. Iné databázové chyby sa neskrývajú.

Migrácia je aditívna, bez backfillu; rollback aplikácie nevyžaduje zmazanie tabuľky ani redakčného obsahu. V tejto fáze neprebehla cloud migrácia ani merge do produkcie.

## Overenie

Lokálne prešlo: 248 unit testov, 100 % pokrytie doménovej logiky, 155 pgTAP kontrol, 7 API integračných testov a 8 SEO E2E scenárov (mobil/desktop). Typecheck, lint a production build prešli.

Príkazy: `npm run typecheck`, `npm run lint`, `npm run test:coverage`, `supabase test db`, `npm run test:integration`, `npm run build`, `npx playwright test e2e/seo.spec.ts`.

E2E používa výhradne lokálny Supabase, vytvára izolované non-demo/draft fixtures a potom ich odstráni. Overuje editor → publikovanie → anon, XSS text, rovnaký obsah FAQ/JSON-LD, Premium sentinel v HTML aj RSC, sitemap, 404, obrázky, jazykové alternatívy a screenshoty mobil/desktop.

Lighthouse SEO: domov aj detail dosiahli **100** na lokálnom production builde s `VERCEL_ENV=production`. Detail bol výslovne syntetický non-demo fixture, aby sa otestovala indexovateľná vetva. Demo detail má zámerne `noindex`; jeho SEO skóre nie je akceptačný cieľ. Produkčné dáta sa nemenili.

Schema.org validator: schémy z renderovaného HTML domova, regiónu, kolekcie a syntetického hotela (WebSite/Organization, Hotel, BreadcrumbList, ItemList, FAQPage) mali **0 chýb a 0 upozornení**. Google Rich Results Test v režime vloženého kódu vyžadoval prihlásenie („Prihláste sa a skúste to znova“); jeho úspech nie je potvrdený a ostáva akceptačnou kontrolou pri nasadení.

## Aktuálna podpora Google

- [Google Search updates](https://developers.google.com/search/updates): FAQ rich results skončili v máji 2026; dokumentácia bola odstránená v júni. Viditeľné FAQ ostáva užitočný obsah, jeho Schema.org validita je samostatná otázka.
- [Sitelinks search box](https://developers.google.com/search/blog/2024/10/sitelinks-search-box): odstránený od novembra 2024. `SearchAction` preto nie je prísľub rozšíreného výsledku.
- [Google Search updates](https://developers.google.com/search/updates): júnové vysvetlenie `/llms.txt` — nie je potrebný pre Google Search a nemení ranking.
