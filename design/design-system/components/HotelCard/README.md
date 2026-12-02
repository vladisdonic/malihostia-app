# HotelCard

Karta hotela vo výsledkoch a kolekciách. Pevný povrch `surface`, sklo iba na prvkoch položených na fotke.

- Konzument dodáva `name`, `place` (obec · hviezdičky), `price` (od / noc), `scores`, `band`, `pros` (presne 3 najsilnejšie stránky pre vybranú skupinu), voliteľne `warning` (jedno úprimné upozornenie) a fotku.
- Názov hotela je `title-card` (Fraunces), metadáta `small` v `ink-secondary`.
- Silné stránky majú ikonu `check` v `smrek`. Upozornenie má ikonu `pozor` na `pozor-soft`, nikdy emoji.
- Cena je `ink` a tabulárne číslice. Checkbox Porovnať má dotykovú plochu min. 44 px.
- Karty v jednom rade majú rovnakú výšku päty; päta sa drží spodku (`margin-top: auto`).
- Nepridávaj tieň. Kartu od `canvas` oddeľuje farba povrchu a 1px `line`.
- Pri reálnych dátach nahraď `scene()` skutočnou fotkou (`next/image`, pomer 4 : 3).
