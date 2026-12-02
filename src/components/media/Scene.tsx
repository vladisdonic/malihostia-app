import { useId } from 'react'

// Photo stand-in until real photography exists (MaliHostia.scene in the
// design system). The fills represent photo pixels, not UI colors, so they are
// intentionally not tokens. Replace with next/image once hotels have photos.
export type SceneKind = 'tatry' | 'bazen' | 'izba'

export function Scene({ kind, label }: { kind: SceneKind; label?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }

  if (kind === 'izba') {
    return (
      <svg className="absolute inset-0 block size-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" {...a11y}>
        <rect width="400" height="300" fill="#ecdcc6" />
        <rect y="220" width="400" height="80" fill="#c9ab86" />
        <rect x="60" y="40" width="130" height="150" rx="6" fill="#b9d3e3" />
        <path d="M60 150 110 110 150 135 190 100V190H60Z" fill="#a3b6c5" />
        <path d="M125 40v150M60 115h130" fill="none" stroke="#f7efe3" strokeWidth="6" />
        <path d="M40 300 110 220h90l-40 80Z" fill="#fdebcc" opacity=".55" />
        <rect x="220" y="150" width="140" height="90" rx="6" fill="#f7efe3" />
        <path
          d="M232 160v70M252 160v70M272 160v70M292 160v70M312 160v70M332 160v70M348 160v70M220 160h140M220 230h140M226 240v24M354 240v24"
          fill="none"
          stroke="#8a6d4f"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  if (kind === 'bazen') {
    return (
      <svg
        className="absolute inset-0 block size-full"
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        {...a11y}
      >
        <defs>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1c6b7a" />
            <stop offset="1" stopColor="#082f3a" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="#0d2a31" />
        <rect y="70" width="400" height="230" fill={`url(#${id}w)`} />
        <rect width="400" height="70" fill="#231f1b" />
        <circle cx="60" cy="34" r="5" fill="#f6c77a" />
        <circle cx="200" cy="30" r="5" fill="#f6c77a" />
        <circle cx="340" cy="34" r="5" fill="#f6c77a" />
        <path
          d="M50 120c20-6 40 6 60 0M190 110c20-6 40 6 60 0M320 125c15-5 30 5 45 0M90 210c25-7 50 7 75 0M240 240c25-7 50 7 75 0"
          fill="none"
          stroke="#9fd6de"
          strokeOpacity=".35"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <ellipse cx="60" cy="150" rx="6" ry="22" fill="#f6c77a" opacity=".25" />
        <ellipse cx="200" cy="140" rx="6" ry="24" fill="#f6c77a" opacity=".25" />
        <circle cx="140" cy="180" r="24" fill="none" stroke="#ee8f5b" strokeWidth="11" />
        <path d="M140 156v11M140 193v11M116 180h11M153 180h11" stroke="#fbf7f1" strokeWidth="11" />
        <circle cx="290" cy="200" r="15" fill="#f2d25a" />
        <circle cx="298" cy="190" r="8" fill="#f2d25a" />
      </svg>
    )
  }

  return (
    <svg
      className="absolute inset-0 block size-full"
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      {...a11y}
    >
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b9d3e3" />
          <stop offset=".75" stopColor="#f5dcc6" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${id}s)`} />
      <circle cx="300" cy="84" r="28" fill="#fdebcc" />
      <path d="M0 190 42 146l30 16 40-58 30 28 30-42 36 46 34-22 40 32 40-50 38 38 40-22v188H0Z" fill="#a3b6c5" />
      <path
        d="m110 104 12 12 8-4 10 18M170 90l10 14 8-3M320 102l12 14 7-3"
        fill="none"
        stroke="#f4f1ec"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M0 222 50 186l40 16 40-38 44 40 46-30 40 26 50-32 42 26 48-16v122H0Z" fill="#6c8595" />
      <path d="M0 246c30-10 50 2 80-8s50 4 80-6 60 6 90-4 60 4 90-6 40 2 60-2v80H0Z" fill="#2e4d43" />
      <path d="M0 276c90-14 240-8 400-18v42H0Z" fill="#9db86f" />
    </svg>
  )
}
