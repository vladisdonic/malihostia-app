Malí hostia je katalóg slovenských hotelov s Detským indexom: skóre 0–100 zvlášť pre štyri vekové skupiny detí. Rozhranie má pôsobiť ako prémiový cestovateľský magazín s precíznosťou Apple aplikácie a ručne kresleným detailom z detskej knižky. Tri slová: teplý, dôveryhodný, hravý s mierou. Primárny používateľ je unavený rodič večer na mobile, často s dieťaťom na ruke.

## Hlas a texty

- Celé UI je po slovensky so správnou diakritikou (ľ ĺ ť ď ň ô ä ŕ). Každý font v systéme ju má celú.
- Vykanie, srdečné a ľudské. Krátke vety, konkrétne čísla, jemný humor, žiadny pátos ani výkričníky.
- Pomenúvaj veci tak, ako ich pozná rodič: „rodinná izba“, „postieľka“, „prístelka“, „rekreačný poukaz“.
- Úprimnosť je súčasť značky. Upozornenia píš rovno a vecne: „Bazén nie je oplotený, pri batoľatách buďte v strehu.“
- Nikdy emoji. Nikdy prázdne frázy („Objavte dokonalú dovolenku“).
- Príklady:
  - prázdne výsledky: „Takú kombináciu sme nenašli. Skúste uvoľniť filter Animátori po slovensky.“
  - málo údajov: „O tomto hoteli zatiaľ vieme málo. Boli ste tam? Pomôžte ostatným rodičom.“
  - paywall: „Koľko vás to bude stáť naozaj? Kalkulačka ráta s vekom každého dieťaťa.“
  - po platbe: „Hotovo. Premium platí do 26. 9. 2027.“
  - 404: „Toto dieťa sa nám niekde zatúlalo. Vráťme sa na začiatok.“
- Dátumy slovensky (`3. 9. 2026`), ceny `129 €` s medzerou pred menou, rozsahy vekov s pomlčkou `3–6`.

## Farby

- Stránka stojí na `canvas`, obsahové karty na `surface`, inputy a striedané sekcie na `sunken`. Čisto biele alebo čierne pozadie sa nepoužíva.
- Text je `ink`, popisy `ink-secondary`. Obe držia AA na všetkých povrchoch v oboch témach.
- `smrek` je značka a primárna akcia (text na ňom `on-smrek`). `marhula` je výhradne rezervácia a ručné akcenty (text na nej `on-marhula`, nikdy biela). Ako text použi `marhula-ink`.
- `vres` patrí iba Premium: zámky, Premium tlačidlo, štítok. Zamknutý obsah stojí na `vres-soft`. Brand zelenú nikdy nedávaj na zamknuté veci.
- Stavy overenia: `overene`, `podla-hotela`, `od-rodicov`, `nezname`. Vždy s textom a vlastným tvarom bodky, nie iba farbou.
- Upozornenia a zastropené skóre: `pozor` na `pozor-soft`.

### Vekové skupiny

Každá skupina má jednu farbu, jedno poradie a jeden názov, všade rovnako (Zárubňa, chipy, mapa, grafy):

| Skupina | Token | Názov |
| --- | --- | --- |
| 0–2 | `pupava` / `pupava-soft` | bábätko |
| 3–6 | `slnko` / `slnko-soft` | škôlkar |
| 7–12 | `obloha` / `obloha-soft` | školák |
| 13+ | `les` / `les-soft` | tínedžer |

Farby skupín sú značky (ryska, stĺpec, bodka) s kontrastom ≥ 3 : 1. Text na nich nepíš; popis skupiny je vždy `ink` vedľa značky alebo na `*-soft`.

## Typografia

- `display`, `h1`, `h2`, `title-card`: Fraunces (Google Fonts), editoriálny serif s optickou veľkosťou. Iba nadpisy a názvy hotelov, zarovnané vľavo, `text-wrap: balance`.
- `h3`, `body`, `body-strong`, `small`, `caption`, `score`: Figtree. Čísla skóre a ceny vždy `font-variant-numeric: tabular-nums`.
- `hand`: Caveat. Vekové značky na Zárubni a najviac 1–2 ručné poznámky na obrazovku. Nikdy na odseky ani tlačidlá.
- Veľké písmená iba v `caption` (eyebrow, štítok Premium).
- Na mobile zmenši `display` na 40/44 a `h1` na 32/38. Text `body` na 16/24.
- Inter, Roboto ani systémový font ako hlavné písmo nepoužívaj.

## Liquid Glass

- Sklo je vrstva navigácie a ovládania nad obsahom, nie dekorácia obsahu. Patrí na: horný capsule, spodný tab bar, vyhľadávanie, bottom sheet s filtrami, ovládanie mapy, paywall, toolbar porovnania a odznak skóre na fotke.
- Karty hotelov, texty, tabuľky parametrov a formuláre sú vždy na pevných povrchoch.
- Materiál: `glass-tint`, `backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate))`, okraj `glass-edge`, tieň `shadow-glass` (obsahuje odlesk hornej hrany). Nad fotkou vždy `glass-tint-strong`.
- Tvary sú kapsuly (`radius-full`) a sústredné zaoblenia: vnútorný polomer = vonkajší mínus padding (karta `radius-card` 24 → vnorený prvok s 8 px paddingom `radius-input` 16).
- Pri `prefers-reduced-transparency` a bez podpory `backdrop-filter` použi `glass-solid`.
- Na jednej obrazovke najviac 3 sklenené vrstvy naraz (výkon na lacných Androidoch).

## Zárubňa

Detský index sa zobrazuje ako rysky na dverovej zárubni, kde rodičia ceruzkou značia rast detí. Je to podpis značky.

- Veľký variant (`Zarubna`) na detaile hotela a v metodike, vždy na pevnom povrchu. Malý variant (`ZarubnaBadge`) na fotkách, vždy na skle.
- Poradie zdola nahor: 0–2, 3–6, 7–12, 13+. Dĺžka rysky zodpovedá skóre, číslo je `ink`.
- Skupiny detí aktuálnej rodiny sú zvýraznené a označené „· vaše deti“, ostatné stlmené.
- Pri nedostatku údajov nikdy nezobrazuj číslo: prerušovaná ryska a „Málo údajov“.
- Zastropené skóre vysvetli textom v `pozor`.

## Priestor, tvary, povrchy

- Rozostupy na báze 4 px (`space-1` až `space-24`). Mobil: okraj `space-4`, sekcie `space-14`. Desktop: okraj `space-8`, obsah max. 1280 px, sekcie `space-24`.
- Karty bez tieňa, oddelené farbou povrchu a 1px `line`. Tiene (`shadow-glass`, `shadow-sheet`) iba pre plávajúce sklo.
- Kompozície sú asymetrické a editoriálne: veľký nadpis vľavo, fotka presahujúca mriežku, kurzívny popisok pod fotkou. Nepoužívaj mriežku troch rovnakých kariet ako hlavný prvok stránky.
- Dotykové plochy min. 44 × 44 px, primárne akcie v spodnej tretine obrazovky na mobile.
- Fokus klávesnicou je vždy `focus-ring`.

## Pohyb

- Pružinové prechody (napr. `cubic-bezier(.3, 1.5, .5, 1)` na stlačenie, spring v `motion` v aplikácii), žiadne lineárne ani prehnane skákavé.
- Jeden orchestrovaný moment na obrazovku: dokreslenie Zárubne, morph vyhľadávania alebo prechod karty do detailu (zdieľaná fotka + odznak).
- Tab bar sa pri scrolle nadol zmenší na kompaktnú kapsulu.
- `prefers-reduced-motion`: iba prelínanie cez opacity, Zárubňa sa zobrazí hneď dokreslená.

## Fotky a ilustrácie

- Reálne slovenské prostredie: Tatry, Liptov, kúpele, hotelový bazén s deťmi v pohybe. Teplé prirodzené svetlo, jemné zrno. Žiadne stock fotky dokonalých modelových rodín a žiadne fotky detí bez súhlasu.
- Kým nie sú fotky, použi `MaliHostia.scene('tatry' | 'bazen')` s popisom, čo na fotke má byť.
- Ilustrácie sú ručne kreslené ceruzkové/pastelové línie. Používaj ich iba na prázdne stavy, onboarding a chybové stránky.

## Ikonografia

- Vlastná lineárna sada na mriežke 24 px, ťah 1,75 px, zaoblené konce (`MaliHostia.icon`). Farbu preberá z `currentColor`.
- Osem ikon kategórií: postieľka (Izba), detská stolička (Jedlo), kačička (Voda a bazén), balón (Program), štít so zásuvkou (Bezpečnosť), hojdačka (Okolie), šálka (Oddych pre rodičov), kočík (Prístupnosť).
- Chýbajúce ikony doplň v rovnakom ťahu. Najbližšia hotová sada je Phosphor Regular.

## Zadarmo a Premium

- Nájsť hotel a ísť na rezerváciu funguje vždy bez paywallu.
- Zamknutý obsah ukazuje štruktúru a počet („+ 7 ďalších parametrov v Premium“), nikdy rozmazaný reálny text. Reálne hodnoty sa klientovi neposielajú.
- Najviac jedna výzva na Premium na obrazovku, žiadne vyskakovacie okná po čase.
