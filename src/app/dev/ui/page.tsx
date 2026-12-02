import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DisplayPreferences } from '@/components/preferences/DisplayPreferences'
import { Scene } from '@/components/media/Scene'
import { sk } from '@/copy/sk'
import { serverEnv } from '@/lib/env.server'
import { cn } from '@/lib/utils/cn'
import { HotelCard } from '@/components/hotel/HotelCard'
import { LockedRows, ParameterRow } from '@/components/hotel/ParameterRow'
import { Zarubna } from '@/components/score/Zarubna'
import { ZarubnaBadge } from '@/components/score/ZarubnaBadge'
import { AddChildChip, AgeChip, FilterChip } from '@/components/search/Chips'
import { Button } from '@/components/ui/Button'

// Internal design-system reference (not a product screen). Labels here are
// token names for developers, so they are not routed through src/copy.

export const metadata: Metadata = {
  title: 'Dizajn systém',
  robots: { index: false, follow: false },
}

type Swatch = { token: string; on?: string; note?: string }

const GROUPS: { title: string; swatches: Swatch[] }[] = [
  {
    title: 'Povrchy',
    swatches: [
      { token: 'canvas', note: 'pozadie stránky' },
      { token: 'surface', note: 'karty, tabuľky, formuláre' },
      { token: 'sunken', note: 'inputy, striedané sekcie' },
      { token: 'line', note: 'vlasové čiary' },
    ],
  },
  {
    title: 'Text',
    swatches: [
      { token: 'ink', note: 'hlavný text, skóre' },
      { token: 'ink-secondary', note: 'popisy, metadáta' },
    ],
  },
  {
    title: 'Značka a akcie',
    swatches: [
      { token: 'smrek', on: 'on-smrek', note: 'primárna akcia' },
      { token: 'smrek-soft', note: 'aktívny filter' },
      { token: 'marhula', on: 'on-marhula', note: 'iba rezervácia' },
      { token: 'marhula-ink', note: 'marhula ako text' },
    ],
  },
  {
    title: 'Premium',
    swatches: [
      { token: 'vres', on: 'on-vres', note: 'iba Premium' },
      { token: 'vres-soft', note: 'zamknutý obsah' },
    ],
  },
  {
    title: 'Stavy overenia a upozornenia',
    swatches: [
      { token: 'overene', note: sk.verification.verified },
      { token: 'podla-hotela', note: sk.verification.hotel_claimed },
      { token: 'od-rodicov', note: sk.verification.parents_reported },
      { token: 'nezname', note: sk.verification.unknown },
      { token: 'pozor', note: 'strop skóre, varovanie' },
      { token: 'pozor-soft', note: 'plocha varovania' },
    ],
  },
  {
    title: 'Zárubňa',
    swatches: [
      { token: 'zarubna', note: 'drevo zárubne' },
      { token: 'zarubna-grain', note: 'letokruhy' },
    ],
  },
]

const BANDS = [
  { id: '0-2', token: 'pupava' },
  { id: '3-6', token: 'slnko' },
  { id: '7-12', token: 'obloha' },
  { id: '13+', token: 'les' },
] as const

const TYPE_SCALE = [
  { cls: 'mh-display', name: 'display', sample: 'Hotely, kde sú deti vítané.' },
  { cls: 'mh-h1', name: 'h1', sample: 'Horský hotel Ďumbierik' },
  { cls: 'mh-h2', name: 'h2', sample: 'Voda a bazén' },
  { cls: 'mh-title-card', name: 'title-card', sample: 'Rodinný rezort Kamzíčí dvor' },
  { cls: 'mh-h3', name: 'h3', sample: 'Pre koho nie je' },
  { cls: 'mh-body', name: 'body', sample: 'Detský bazén má 32 °C a plytkú časť pre batoľatá.' },
  { cls: 'mh-body-strong', name: 'body-strong', sample: 'od 129 € / noc' },
  { cls: 'mh-small', name: 'small', sample: 'Ľubovnianske kúpele · 4★' },
  { cls: 'mh-caption', name: 'caption', sample: 'Overené redakciou' },
  { cls: 'mh-score', name: 'score', sample: '91' },
  { cls: 'mh-hand', name: 'hand', sample: '3–6 rokov' },
] as const

const DIACRITICS = 'ľ ĺ ť ď ň ô ä ŕ š č ž ý á í é ú Ľ Ĺ Ť Ď Ň Ô Ä Ŕ Š Č Ž'

const SPACES = [1, 2, 3, 4, 5, 6, 8, 12, 14, 24] as const
const RADII = ['chip', 'input', 'card', 'sheet', 'full'] as const

function SwatchTile({ token, on, note }: Swatch) {
  return (
    <li className="flex items-center gap-3">
      <span
        className="grid size-14 shrink-0 place-items-center rounded-input border border-line text-[13px] font-semibold"
        style={{ background: `var(--${token})`, color: on ? `var(--${on})` : undefined }}
      >
        {on ? 'Aa' : null}
      </span>
      <span className="min-w-0">
        <code className="block text-[14px] font-semibold text-ink">--{token}</code>
        {note ? <span className="mh-small block text-ink-secondary">{note}</span> : null}
      </span>
    </li>
  )
}

function ThemePanel({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <section
      aria-labelledby={`panel-${theme}`}
      className={cn(
        theme === 'light' ? 'mh-light' : 'mh-dark',
        'flex flex-col gap-14 rounded-sheet border border-line bg-canvas p-4 text-ink desktop:p-8',
      )}
    >
      <h2 id={`panel-${theme}`} className="mh-h2">
        {theme === 'light' ? sk.preferences.themeLight : sk.preferences.themeDark}
      </h2>

      {GROUPS.map((g) => (
        <div key={g.title} className="flex flex-col gap-4">
          <h3 className="mh-caption text-ink-secondary">{g.title}</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {g.swatches.map((s) => (
              <SwatchTile key={s.token} {...s} />
            ))}
          </ul>
        </div>
      ))}

      <div className="flex flex-col gap-4">
        <h3 className="mh-caption text-ink-secondary">Vekové skupiny</h3>
        <ul className="grid gap-3">
          {BANDS.map((b) => {
            const band = sk.ageBands[b.id]
            return (
              <li
                key={b.id}
                className="flex min-h-11 items-center gap-3 rounded-full py-2 pl-3 pr-4"
                style={{ background: `var(--${b.token}-soft)` }}
              >
                <span className="h-5 w-1.5 rounded-full" style={{ background: `var(--${b.token})` }} />
                <span className="mh-body-strong tabular-nums">{band.label}</span>
                <span className="mh-small text-ink-secondary">{band.name}</span>
                <code className="ml-auto text-[13px] text-ink-secondary">
                  --{b.token} / --{b.token}-soft
                </code>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="mh-caption text-ink-secondary">Sklo nad fotkou</h3>
        {(['tatry', 'bazen'] as const).map((kind) => (
          <div key={kind} className="relative h-56 overflow-hidden rounded-card">
            <Scene kind={kind} />
            <div className="relative flex h-full flex-col justify-between p-3">
              <div className="mh-glass flex min-h-11 items-center justify-between gap-3 rounded-full px-4">
                <span className="font-semibold">Malí hostia</span>
                <span className="mh-small text-ink-secondary">.mh-glass</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="mh-glass mh-glass-strong inline-flex min-h-11 items-center gap-2 rounded-full px-4">
                  <span className="text-[22px] font-bold tabular-nums">91</span>
                  <span className="mh-small text-ink-secondary">.mh-glass-strong</span>
                </span>
                <span className="mh-glass mh-glass-strong inline-flex min-h-11 items-center rounded-full px-4 font-semibold text-smrek">
                  smrek na skle
                </span>
                <span className="mh-glass mh-glass-strong inline-flex min-h-11 items-center rounded-full px-4 font-semibold text-vres">
                  vres na skle
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="mh-caption text-ink-secondary">Typografia</h3>
        <ul className="flex flex-col gap-4">
          {TYPE_SCALE.map((t) => (
            <li key={t.name} className="flex flex-col gap-1 border-t border-line pt-3">
              <code className="text-[13px] text-ink-secondary">{t.name}</code>
              <span className={t.cls}>{t.sample}</span>
            </li>
          ))}
        </ul>
        <div className="grid gap-2 rounded-card border border-line bg-surface p-4">
          <p className="mh-h2">{DIACRITICS}</p>
          <p className="mh-body">{DIACRITICS}</p>
          <p className="mh-hand">{DIACRITICS}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="mh-caption text-ink-secondary">Rozostupy</h3>
        <ul className="flex flex-col gap-2">
          {SPACES.map((n) => (
            <li key={n} className="flex items-center gap-3">
              <code className="w-24 text-[13px] text-ink-secondary">--space-{n}</code>
              <span className="h-3 rounded-full bg-smrek" style={{ width: `var(--space-${n})` }} />
              <span className="mh-small tabular-nums text-ink-secondary">{n * 4} px</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="mh-caption text-ink-secondary">Zaoblenia, tiene, fokus</h3>
        <ul className="flex flex-wrap gap-4">
          {RADII.map((r) => (
            <li key={r} className="flex flex-col items-center gap-2">
              <span
                className="size-16 border border-line bg-surface"
                style={{ borderRadius: `var(--radius-${r})` }}
              />
              <code className="text-[13px] text-ink-secondary">{r}</code>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-4">
          <span
            className="grid h-16 w-40 place-items-center rounded-card bg-surface text-[13px]"
            style={{ boxShadow: 'var(--shadow-glass)' }}
          >
            shadow-glass
          </span>
          <span
            className="grid h-16 w-40 place-items-center rounded-card bg-surface text-[13px]"
            style={{ boxShadow: 'var(--shadow-sheet)' }}
          >
            shadow-sheet
          </span>
          <span
            className="grid h-16 w-40 place-items-center rounded-full bg-surface text-[13px]"
            style={{ boxShadow: 'var(--focus-ring)' }}
          >
            focus-ring
          </span>
        </div>
      </div>
    </section>
  )
}

const SAMPLE = {
  '0-2': { score: 91 },
  '3-6': { score: 88 },
  '7-12': { score: 74 },
  '13+': { score: 58 },
} as const

function ComponentsPanel({ theme }: { theme: 'light' | 'dark' }) {
  return (
    <section
      className={cn(
        theme === 'light' ? 'mh-light' : 'mh-dark',
        'flex flex-col gap-10 rounded-sheet border border-line bg-canvas p-4 text-ink desktop:p-8',
      )}
      aria-label={`Komponenty, ${theme === 'light' ? 'svetlá' : 'tmavá'} téma`}
    >
      <h2 className="mh-h2">Komponenty</h2>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary">Hľadať hotely</Button>
        <Button variant="secondary">Porovnať</Button>
        <Button variant="ghost">Zavrieť</Button>
        <Button variant="premium">Získať Premium</Button>
        <Button variant="booking">Dostupnosť</Button>
        <Button variant="primary" disabled>
          Uložiť
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <AgeChip band="0-2" pressed hint="0–2">1 rok</AgeChip>
        <AgeChip band="3-6" hint="3–6">4 roky</AgeChip>
        <AgeChip band="7-12" hint="7–12">9 rokov</AgeChip>
        <AgeChip band="13+" hint="13+">14 rokov</AgeChip>
        <AddChildChip />
      </div>
      <div className="flex flex-wrap gap-2">
        <FilterChip pressed>Bazén</FilterChip>
        <FilterChip>Detské menu</FilterChip>
        <FilterChip locked>Kuchynka v izbe</FilterChip>
      </div>
      <div className="grid gap-4 rounded-card bg-surface p-4">
        <Zarubna scores={SAMPLE} active={['0-2', '3-6']} label="ukážka" />
        <Zarubna scores={{ ...SAMPLE, '0-2': { score: 58, cappedBy: 'Neoplotený bazén' } }} label="zastropené" animate={false} />
        <Zarubna scores={{}} label="málo údajov" animate={false} />
      </div>
      <div className="relative h-28 overflow-hidden rounded-card">
        <Scene kind="bazen" />
        <div className="relative flex h-full items-end gap-2 p-3">
          <ZarubnaBadge scores={SAMPLE} band="0-2" />
          <ZarubnaBadge scores={{}} band="0-2" />
        </div>
      </div>
      <HotelCard
        href="/hotel/hotel-zajaci-skok"
        name="Hotel Zajačí skok"
        place="Tatranská Lomnica · 4★"
        priceFrom={129}
        scores={SAMPLE}
        band="0-2"
        pros={['Detský bazén 32 °C', 'Animátori po slovensky', 'Postieľka zdarma']}
        warning="Tínedžeri sa môžu nudiť, chýba športové vyžitie."
        scene="bazen"
        gallery
      />
      <div className="mh-cat">
        <ul className="mh-params">
          <ParameterRow name="Detský bazén" value="Áno, 32 °C" status="verified" note="Overené redakciou · 3. 9. 2026" />
          <ParameterRow name="Animácie pri bazéne" value="Denne 10–12 h" status="hotel_claimed" note="Podľa hotela" />
          <ParameterRow name="Tobogan" value="Od 6 rokov" status="parents_reported" note="Hlásia rodičia · 4×" />
          <ParameterRow name="Plavčík" value="Nevieme" status="unknown" note="Neznáme" />
          <LockedRows count={7} action={<Button variant="premium" size="sm">Odomknúť</Button>} />
        </ul>
      </div>
    </section>
  )
}

export default function DevUiPage() {
  if (process.env.NODE_ENV === 'production' && !serverEnv().ENABLE_DEV_UI) notFound()

  return (
    <main className="mx-auto flex max-w-[1280px] flex-col gap-8 px-4 py-8 desktop:px-8">
      <header className="flex flex-col gap-4">
        <p className="mh-caption text-ink-secondary">{sk.brand.name}</p>
        <h1 className="mh-h1">Dizajn systém</h1>
        <p className="mh-body max-w-[60ch] text-ink-secondary">
          Tokeny zo súboru design/design-system/tokens.css. Panely nižšie majú vynútenú tému, prepínač
          mení tému celej stránky a zníženú priehľadnosť skla.
        </p>
        <DisplayPreferences />
      </header>
      <div className="grid gap-8 desktop:grid-cols-2">
        <ThemePanel theme="light" />
        <ThemePanel theme="dark" />
      </div>
      <div className="grid gap-8 desktop:grid-cols-2">
        <ComponentsPanel theme="light" />
        <ComponentsPanel theme="dark" />
      </div>
    </main>
  )
}
