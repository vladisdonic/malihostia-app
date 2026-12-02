// Short celebration after purchase (Premium prototype). Decorative only;
// hidden with prefers-reduced-motion in CSS.

const COLORS = ['var(--pupava)', 'var(--slnko)', 'var(--obloha)', 'var(--les)', 'var(--marhula)', 'var(--vres)']

const PIECES = Array.from({ length: 28 }, (_, i) => ({
  cls: `pm-cf${['', ' r', ' l'][i % 3]}${[' d1', ' d2', ' d3'][(i * 7) % 3]}`,
  left: `${6 + ((i * 37) % 88)}%`,
  top: `${18 + ((i * 13) % 22)}%`,
  background: COLORS[i % COLORS.length],
  animationDelay: `${(i * 53) % 260}ms`,
}))

export function Confetti() {
  return (
    <div className="pm-confetti" aria-hidden="true">
      {PIECES.map((p, i) => (
        <span key={i} className={p.cls} style={{ left: p.left, top: p.top, background: p.background, animationDelay: p.animationDelay }} />
      ))}
    </div>
  )
}
