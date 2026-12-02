// Malí hostia — vanilla helpers exposed as window.MaliHostia (no React needed).
// Each *.html() returns an HTML/SVG string; the app re-implements these as React components.

export type BandId = '0-2' | '3-6' | '7-12' | '13+';
export type ScoreEntry = number | null | { score: number | null; cappedBy?: string };
export type Scores = Partial<Record<BandId, ScoreEntry>>;

export interface Band { id: BandId; label: string; name: string; plural: string; token: 'pupava' | 'slnko' | 'obloha' | 'les' }

export interface ZarubnaOptions {
  /** Score per age band; null = too little data (never invent a number). */
  scores: Scores;
  /** Age bands of the current family's children; others are dimmed. Empty = all equal. */
  active?: BandId[];
  /** Draw-on animation, bottom (0–2) to top (13+). Default true; off under prefers-reduced-motion. */
  animate?: boolean;
}

export interface ZarubnaBadgeOptions { scores: Scores; band: BandId }

export interface Hotel {
  name: string;
  /** "Obec · 4★" */
  place: string;
  /** "129 €" — price from, per night */
  price: string;
  scores: Scores;
  band: BandId;
  /** Exactly 3 strongest points for the selected band. */
  pros: string[];
  /** One honest warning, optional. */
  warning?: string;
  scene?: 'tatry' | 'bazen';
  photoLabel?: string;
}

export interface Parameter {
  name: string;
  value: string;
  status: 'overene' | 'hotel' | 'rodicia' | 'nezname';
  /** Verification date or report count ("3. 9. 2026", "4×"). */
  note?: string;
}

export interface SearchValues { kam?: string; kedy?: string; kto?: string; strong?: boolean }

export type IconName =
  | 'postielka' | 'stolicka' | 'kacicka' | 'balon' | 'stit' | 'ihrisko' | 'salka' | 'kocik'
  | 'check' | 'pozor' | 'zamok' | 'srdce' | 'externy' | 'hladat' | 'objavuj' | 'zoznamy' | 'profil' | 'plus' | 'filtre';

declare global {
  interface Window {
    MaliHostia: {
      BANDS: Band[];
      CATEGORIES: { key: string; label: string; icon: IconName }[];
      verdict(score: number | null, band: Band): string;
      icon(name: IconName, size?: number): string;
      /** Photo stand-in until real photography exists. */
      scene(kind: 'tatry' | 'bazen', label?: string): string;
      Zarubna: { html(o: ZarubnaOptions): string; mount(el: Element, o: ZarubnaOptions): Element };
      ZarubnaBadge: { html(o: ZarubnaBadgeOptions): string };
      HotelCard: { html(h: Hotel): string };
      ParameterRow: { html(p: Parameter): string; locked(count: number): string };
      GlassNav: { search(v?: SearchValues): string; tabBar(active?: 'objavuj' | 'hladat' | 'zoznamy' | 'profil', strong?: boolean): string };
    };
  }
}
