# Zárubňa

Detský index hotela zobrazený ako rysky na dverovej zárubni, kde rodičia ceruzkou značia, ako deti rastú. Je to hlavný vizuálny prvok produktu.

## Čo dodáva konzument
- `scores`: objekt s kľúčmi `0-2`, `3-6`, `7-12`, `13+`. Hodnota je číslo 0–100, `null` (málo údajov) alebo `{ score, cappedBy }` pre zastropené skóre.
- `active`: vekové skupiny detí aktuálnej rodiny. Ostatné rysky sa stlmia a pri aktívnych sa objaví „· vaše deti“. Prázdne pole = všetky rovnocenné.
- `animate`: predvolene `true`. Rysky sa dokreslia zdola nahor (od najmladších) a čísla sa objavia.

```js
MaliHostia.Zarubna.mount(el, { scores: { '0-2': 91, '3-6': 88, '7-12': 74, '13+': 58 }, active: ['0-2', '3-6'] })
```

## Pravidlá
- Poradie je vždy zdola nahor: 0–2, 3–6, 7–12, 13+. Rovnako ako na skutočnej zárubni, najmenšie dieťa je najnižšie.
- Dĺžka rysky je úmerná skóre. Číslo je vždy `ink`, farba rysky je farba vekovej skupiny (`pupava`, `slnko`, `obloha`, `les`).
- Vekový popis na lište je v rodine `hand` (Caveat). Je to jediné miesto, kde sa ručné písmo používa na údaje.
- Pri `null` nikdy nekresli číslo. Prerušovaná ryska `nezname` + „Málo údajov“ + výzva rodičom.
- Zastropené skóre: verdikt nahradí text v `pozor` („Zastropené: neoplotený bazén“).
- Verdikty: ≥ 85 „Raj pre …“, 70–84 „Veľmi vhodné“, 50–69 „Dá sa“, < 50 „Skôr nie“.
- SVG má `role="img"` a `aria-label` so všetkými štyrmi skóre a verdiktmi.

## Nerob
- Nerob z nej koláčový graf ani krúžky. Metafora zárubne je to, čo si ľudia zapamätajú.
- Nedávaj ju na sklo. Veľká Zárubňa stojí na pevnom povrchu (`canvas` alebo `surface`). Na fotke sa používa ZarubnaBadge.
