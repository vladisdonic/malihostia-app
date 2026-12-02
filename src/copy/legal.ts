// Legal pages (brief §17): Obchodné podmienky, Ochrana osobných údajov,
// Kontakt. Working drafts describing what the product actually does; the
// final wording must be reviewed by a lawyer before launch (LEGAL_REVIEWED).

export interface LegalSection {
  title: string
  paragraphs?: string[]
  items?: string[]
}

export const legal = {
  missing: 'doplníme pred spustením',
  draft: 'Pracovná verzia. Konečné znenie pred spustením služby skontroluje právnik.',
  version: (date: string) => `Účinné od ${date}`,
  operatorLines: {
    name: 'Prevádzkovateľ',
    address: 'Sídlo',
    companyId: 'IČO',
    taxId: 'DIČ',
    register: 'Zápis',
    email: 'E-mail',
  },

  terms: {
    title: 'Obchodné podmienky',
    description: 'Obchodné podmienky služby Malí hostia: bezplatný katalóg, predplatné Premium, recenzie a profily hotelov.',
    sections: [
      {
        title: '1. Úvod',
        paragraphs: [
          'Malí hostia je katalóg hotelov a penziónov na Slovensku, ktorý pre každý vek dieťaťa ukazuje, ako sa hotel hodí pre rodiny (Detský index). Tieto podmienky upravujú používanie webu malihostia.sk, účtu a predplatného Premium.',
          'Službu prevádzkuje prevádzkovateľ uvedený na konci týchto podmienok. Používaním účtu alebo zaplatením Premium s podmienkami súhlasíte.',
        ],
      },
      {
        title: '2. Účet',
        items: [
          'Účet si založíte prihlásením cez odkaz poslaný na e-mail alebo cez Google. Heslo nepoužívame.',
          'Účet je určený pre osoby staršie ako 18 rokov. O deťoch ukladáme len rok a mesiac narodenia, nikdy mená ani fotky.',
          'Účet môžete kedykoľvek zmazať v profile. Aktívne predplatné sa tým zruší.',
        ],
      },
      {
        title: '3. Bezplatná časť a Premium',
        items: [
          'Vyhľadávanie hotelov, Detský index, základné parametre a odkaz na rezerváciu sú bezplatné a bez registrácie.',
          'Premium odomkne všetky parametre hotelov, rozšírené filtre, porovnanie hotelov a cenovú kalkulačku pre vašu rodinu.',
          'Premium je ročné predplatné za 14,90 € vrátane DPH. Obnovuje sa automaticky raz ročne za rovnakú cenu, kým ho nezrušíte. Zmenu ceny vám oznámime e-mailom najmenej 30 dní vopred.',
          'Sedem dní pred obnovením vám pošleme e-mail s pripomienkou.',
          'Predplatné zrušíte kedykoľvek v profile. Premium vám zostane do konca zaplateného obdobia a ďalšia platba už nepríde. Za začaté obdobie peniaze nevraciame, ak zákon neurčuje inak.',
          'Platby spracúva Stripe. Údaje o platobnej karte neukladáme. Faktúru nájdete v profile v časti Predplatné.',
        ],
      },
      {
        title: '4. Odstúpenie od zmluvy',
        paragraphs: [
          'Premium je digitálny obsah, ktorý sprístupníme hneď po zaplatení. Pred platbou vás požiadame o výslovný súhlas so začatím poskytovania pred uplynutím 14-dňovej lehoty na odstúpenie. Udelením súhlasu strácate právo na odstúpenie od zmluvy. Súhlas ukladáme s časom a verziou podmienok.',
        ],
      },
      {
        title: '5. Reklamácie',
        items: [
          'Ak Premium nefunguje tak, ako sme sľúbili, napíšte nám na kontaktný e-mail. Reklamáciu vybavíme bez zbytočného odkladu, najneskôr do 30 dní.',
          'Ak nie ste spokojní s vybavením, môžete sa obrátiť na Slovenskú obchodnú inšpekciu alebo iný subjekt alternatívneho riešenia sporov (zoznam vedie Ministerstvo hospodárstva SR).',
        ],
      },
      {
        title: '6. Údaje v katalógu',
        items: [
          'Detský index je orientačné hodnotenie podľa verejnej metodiky. Údaje overuje redakcia, doplňujú ich hotely a rodičia; pri každom údaji uvádzame, odkiaľ pochádza.',
          'Hotely menia vybavenie, ceny aj služby. Pred rezerváciou si dôležité veci overte priamo u hotela. Ceny v kalkulačke sú orientačné.',
          'Rezervácia a platba za pobyt prebiehajú u partnera alebo hotela, nie u nás. Za odkaz môžeme získať províziu, cenu pre vás to neovplyvní.',
          'Hotel si nemôže kúpiť vyššie skóre ani lepšie miesto vo výsledkoch.',
          'Nepresný údaj nám môžete nahlásiť priamo pri parametri hotela.',
        ],
      },
      {
        title: '7. Recenzie rodičov',
        items: [
          'Recenziu môže napísať prihlásený rodič o pobyte, ktorý absolvoval. Píšte len to, čo ste zažili.',
          'Nezverejňujeme mená ani tváre detí, urážky, reklamu a obsah, ktorý porušuje práva iných. Každú recenziu pred zverejnením kontroluje redakcia a môže ju odmietnuť.',
          'Odoslaním recenzie nám dávate bezplatný súhlas zverejniť ju na Malí hostia, a to aj po zmazaní účtu, vtedy už bez vášho mena.',
          'Za každé 3 zverejnené recenzie získate Premium na 1 rok. Odmena nemá peňažnú hodnotu a nedá sa previesť.',
        ],
      },
      {
        title: '8. Profily hotelov',
        items: [
          'Zástupca hotela môže prevziať profil hotela. Vlastníctvo overíme e-mailom na doméne hotela alebo telefonátom na číslo z webu hotela.',
          'Hotel môže navrhovať doplnenie údajov. Zverejníme ich až po overení redakciou so štítkom „Podľa hotela“. Skóre sa počíta podľa rovnakej metodiky pre všetkých.',
        ],
      },
      {
        title: '9. Záverečné ustanovenia',
        items: [
          'Podmienky môžeme zmeniť. Predplatiteľom zmenu oznámime e-mailom najmenej 30 dní vopred; ak s ňou nesúhlasíte, predplatné môžete zrušiť.',
          'Vzťahy neupravené týmito podmienkami sa riadia právom Slovenskej republiky. Dozorným orgánom je Slovenská obchodná inšpekcia.',
        ],
      },
    ] satisfies LegalSection[],
  },

  privacy: {
    title: 'Ochrana osobných údajov',
    description: 'Aké osobné údaje Malí hostia spracúva, prečo, ako dlho a aké máte práva.',
    lead: 'Zbierame len to, čo služba naozaj potrebuje. O deťoch ukladáme iba rok a mesiac narodenia, nikdy mená ani fotky. Reklamné cookies nepoužívame.',
    sections: [
      {
        title: 'Kto údaje spracúva',
        paragraphs: [
          'Prevádzkovateľ je uvedený v časti Prevádzkovateľ nižšie. S otázkami o osobných údajoch nám píšte na kontaktný e-mail.',
        ],
      },
      {
        title: 'Aké údaje, prečo a ako dlho',
        items: [
          'Účet: e-mail, nepovinne meno a domovské mesto. Na poskytovanie služby (zmluva). Do zmazania účtu.',
          'Rodina: rok a mesiac narodenia detí, aby sme vám ukázali skóre pre ich vek. Zmluva. Do zmazania účtu alebo dieťaťa z profilu.',
          'Zoznamy hotelov a zdieľané zoznamy. Zmluva. Do zmazania účtu.',
          'Premium: identifikátor zákazníka v Stripe, stav predplatného a súhlas so začatím poskytovania digitálneho obsahu (čas a verzia podmienok). Zmluva a zákonné povinnosti. Účtovné doklady uchovávame 10 rokov podľa zákona o účtovníctve.',
          'Recenzie a ich fotky. Zmluva. Zverejnené recenzie zostanú po zmazaní účtu bez vášho mena.',
          'Pozvánky na recenziu e-mailom 14 dní po kliknutí na rezerváciu, len ak ste ich v profile zapli (súhlas). Súhlas odvoláte v profile.',
          'Žiadosti hotelierov o prevzatie profilu vrátane poznámky s kontaktom. Oprávnený záujem overiť, že profil preberá hotel. Poznámku zmažeme 1 rok po rozhodnutí.',
          'Dotazník pre ubytovanie: verejný kontaktný e-mail ubytovania, na ktorý dotazník posielame, a meno a funkcia osoby, ktorá ho vyplnila (verejne ich nezobrazujeme). Oprávnený záujem mať v katalógu presné údaje od ubytovania. Uchovávame, kým je ubytovanie v katalógu; ďalšie dotazníky odhlásite odkazom v e-maile.',
          'Štatistika pre hotely: počítame zobrazenia, uloženia a kliky na rezerváciu. Návštevy rozlišujeme kódom, ktorý sa každý deň mení, bez cookies a bez ukladania IP adries. Hotel vidí len denné súčty, podrobné záznamy mažeme po 90 dňoch. Oprávnený záujem.',
          'Chybové hlásenia a technické záznamy servera (napríklad IP adresa pri požiadavke), aby služba fungovala bezpečne. Oprávnený záujem. Najviac 90 dní.',
        ],
      },
      {
        title: 'Komu údaje odovzdávame',
        paragraphs: ['Údaje nepredávame. Pomáhajú nám tieto spoločnosti ako sprostredkovatelia:'],
        items: [
          'Supabase – databáza a prihlasovanie, servery v EÚ (Frankfurt).',
          'Vercel – prevádzka webu, servery v EÚ (Frankfurt).',
          'Stripe – spracovanie platieb; pri platbách je samostatným prevádzkovateľom.',
          'Resend – odosielanie e-mailov.',
          'Sentry – chybové hlásenia.',
          'Google – len ak sa prihlásite cez Google.',
          'Pri prenose mimo EÚ sa spoliehame na rozhodnutie o primeranosti (EU-U.S. Data Privacy Framework) alebo štandardné zmluvné doložky.',
        ],
      },
      {
        title: 'Cookies',
        paragraphs: [
          'Používame len nevyhnutné cookies na prihlásenie a zapamätanie aktívneho profilu. Vzhľad (svetlý alebo tmavý režim) si pamätá váš prehliadač. Návštevnosť meriame bez cookies, preto sa vás na súhlas nepýtame.',
        ],
      },
      {
        title: 'Vaše práva',
        items: [
          'Máte právo na prístup k údajom, ich opravu, vymazanie, obmedzenie spracúvania, prenosnosť a právo namietať.',
          'Súhlas s pozvánkami na recenzie odvoláte kedykoľvek v profile.',
          'Účet so všetkými údajmi zmažete sami v profile. Ostatné žiadosti vybavíme do 30 dní na kontaktnom e-maile.',
          'Sťažnosť môžete podať Úradu na ochranu osobných údajov Slovenskej republiky (dataprotection.gov.sk).',
        ],
      },
    ] satisfies LegalSection[],
  },

  contact: {
    title: 'Kontakt',
    description: 'Kontakt na redakciu Malí hostia: otázky, reklamácie, nahlásenie nepresností a profily hotelov.',
    lead: 'Napíšte nám. Odpovedáme v pracovné dni, zvyčajne do 2 dní.',
    topics: [
      { title: 'Nepresný údaj o hoteli', body: 'Najrýchlejšie ho nahlásite priamo pri parametri na stránke hotela.' },
      { title: 'Predplatné a reklamácie', body: 'Predplatné zrušíte a faktúry nájdete v profile. S ostatným vám pomôžeme e-mailom.' },
      { title: 'Ste z hotela?', body: 'Profil hotela prevezmete sami na stránke Pre hotely.' },
      { title: 'Osobné údaje', body: 'Žiadosti podľa GDPR vybavíme do 30 dní.' },
    ],
    operatorTitle: 'Prevádzkovateľ',
  },
}
