// Custom line icon set from the design system (24 px grid, 1.75 stroke,
// round caps). Colour comes from currentColor.

const ICONS = {
  postielka: <path d="M3.5 5v15M20.5 5v15M3.5 9h17M3.5 16.5h17M7.8 9v7.5M12 9v7.5M16.2 9v7.5" />,
  stolicka: <path d="M8 3.5h8M9 3.5 8.2 12M15 3.5l.8 8.5M5.5 12h13M8 12l-2 8.5M16 12l2 8.5M7 16.5h10" />,
  kacicka: (
    <>
      <circle cx="8.6" cy="7.4" r="3.1" />
      <path d="M5.6 8.1 3.3 8.8l2.4.9" />
      <path d="M11.4 10.1c.5 1.1 1.3 2 2.3 2.5 1.5.7 3.4.6 4.9-.2 1-.5 1.9.4 1.9 1.9 0 3.6-3.6 5.7-8.5 5.7S4 17.9 4 14.7c0-1.3.6-2.4 1.6-3.1" />
      <circle className="mh-icon-dot" cx="9.4" cy="6.7" r=".65" />
    </>
  ),
  balon: (
    <>
      <ellipse cx="12" cy="9" rx="5.6" ry="6.4" />
      <path d="M11 15.6l1 1 1-1M12 16.6c-1 1.4 1 2.6 0 4.4" />
    </>
  ),
  stit: (
    <>
      <path d="M12 3.2 19 6v5.6c0 4.3-2.9 7.5-7 9.2-4.1-1.7-7-4.9-7-9.2V6Z" />
      <circle cx="12" cy="11.8" r="3.2" />
      <circle className="mh-icon-dot" cx="10.8" cy="11.8" r=".7" />
      <circle className="mh-icon-dot" cx="13.2" cy="11.8" r=".7" />
    </>
  ),
  ihrisko: <path d="M3.5 20.5 7.4 4M20.5 20.5 16.6 4M5.5 4h13M10 4v9M14 4v9M9 13h6" />,
  salka: (
    <>
      <path d="M5 9.5h11V14a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z" />
      <path d="M16 10.8h1.4a2.4 2.4 0 0 1 0 4.8H16" />
      <path d="M8.6 3.6c-.8 1 .8 1.8 0 3M12.2 3.6c-.8 1 .8 1.8 0 3" />
    </>
  ),
  kocik: (
    <>
      <path d="M12 3.2A8 8 0 0 0 4 11.2h8Z" />
      <path d="M4 11.2h13.4c0 2.6-1.4 4.6-4.2 4.6H9.1c-3.2 0-5.1-2-5.1-4.6" />
      <path d="M17.4 11.2 19 6.4h2" />
      <circle cx="7.4" cy="19" r="1.8" />
      <circle cx="15.6" cy="19" r="1.8" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  pozor: (
    <>
      <path d="M12 4.2 21 19.6H3Z" />
      <path d="M12 10.2v4.3" />
      <circle className="mh-icon-dot" cx="12" cy="17.2" r=".85" />
    </>
  ),
  zamok: (
    <>
      <rect x="5" y="10.8" width="14" height="9.4" rx="2.2" />
      <path d="M8.2 10.8V8a3.8 3.8 0 0 1 7.6 0v2.8" />
    </>
  ),
  srdce: <path d="M12 20s-7.6-4.6-7.6-10.1A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.6 2.7C19.6 15.4 12 20 12 20Z" />,
  externy: <path d="M8 16 16 8M9.6 8H16v6.4" />,
  hladat: (
    <>
      <circle cx="11" cy="11" r="6.4" />
      <path d="m15.8 15.8 4.4 4.4" />
    </>
  ),
  objavuj: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="m15.4 8.6-2.1 4.7-4.7 2.1 2.1-4.7Z" />
    </>
  ),
  // Premium perks (Premium prototype).
  parametre: <path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M6 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />,
  kalkulacka: (
    <path d="M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5ZM7.5 7h9v3h-9ZM8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01M16 17.5h.01" />
  ),
  porovnanie: <path d="M4 5h6.5v14H4ZM13.5 5H20v14h-6.5ZM6.5 9h1.5M16 9h1.5M6.5 12.5h1.5M16 12.5h1.5" />,
  zvoncek: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15ZM10 20.5a2 2 0 0 0 4 0" />,
  kalendar: <path d="M5 5.5h14v14H5ZM5 9.5h14M9 3.5v4M15 3.5v4" />,
  stitOk: (
    <>
      <path d="M12 3.2 19 6v5.6c0 4.3-2.9 7.5-7 9.2-4.1-1.7-7-4.9-7-9.2V6Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  zoznamy: <path d="M7 3.8h10v16.4l-5-3.6-5 3.6Z" />,
  profil: (
    <>
      <circle cx="12" cy="8.4" r="3.6" />
      <path d="M5 20c.9-3.8 3.7-5.6 7-5.6s6.1 1.8 7 5.6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  filtre: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
  // Additions in the same stroke (Phosphor Regular as reference).
  sipkaVpravo: <path d="M5 12h14M13 6l6 6-6 6" />,
  sipkaVlavo: <path d="M19 12H5M11 6l-6 6 6 6" />,
  zavriet: <path d="M6 6l12 12M18 6 6 18" />,
  mapa: (
    <>
      <path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5Z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </>
  ),
  zoznam: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  zdielat: (
    <>
      <path d="M12 3.5v11M7.5 8 12 3.5 16.5 8" />
      <path d="M5 13v5.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V13" />
    </>
  ),
  hviezda: <path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6L12 16.6l-5 2.7.9-5.6-4-4 5.6-.8Z" />,
  poloha: (
    <>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
} as const

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className ? `mh-icon ${className}` : 'mh-icon'}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  )
}

export const CATEGORY_ICONS = {
  room: 'postielka',
  food: 'stolicka',
  water: 'kacicka',
  program: 'balon',
  safety: 'stit',
  surroundings: 'ihrisko',
  parents: 'salka',
  access: 'kocik',
} as const satisfies Record<string, IconName>
