# ParameterRow

Jeden parameter hotela s hodnotou a stavom overenia. Riadky sa zoskupujú do kategórie (`mh-cat`) s ikonou a skóre kategórie.

- Konzument dodáva `name`, `value`, `status` (`overene` | `hotel` | `rodicia` | `nezname`) a voliteľne `note` (dátum overenia alebo počet hlásení).
- Stav sa zobrazuje textom a zároveň tvarom bodky, nie iba farbou: plná bodka `overene`, prázdny krúžok `podla-hotela`, polovičný `od-rodicov`, prerušovaný `nezname`.
- Pri `overene` vždy uveď dátum. Pri `rodicia` počet hlásení („Hlásia rodičia · 4×“).
- Neznáma hodnota je „Nevieme“ v `ink-secondary`, nikdy prázdne miesto ani pomlčka.
- Zamknuté riadky (`MaliHostia.ParameterRow.locked(n)`) ukazujú iba počet a štruktúru na `vres-soft`. Reálne hodnoty sa neposielajú ani nerozmazávajú.
- Vo verzii zadarmo je viditeľných 5 parametrov na kategóriu. Zvyšok ide pod jeden zamknutý riadok.
