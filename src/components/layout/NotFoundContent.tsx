import Link from 'next/link'
import { sk } from '@/copy/sk'
import { ButtonLink } from '@/components/ui/Button'

// "Toto dieťa sa nám niekde zatúlalo." — a door frame with one tick missing.
export function NotFoundContent() {
  return (
    <div className="nf">
      <div className="mx-3 desktop:mx-0">
        <svg
          viewBox="0 0 360 300"
          role="img"
          aria-label="Ilustrácia: zárubňa s ceruzkovými ryskami, jedna ryska chýba a malé stopy odchádzajú preč."
          className="h-auto w-full overflow-visible"
        >
          <g className="mx-pencil">
            <rect x="40" y="20" width="34" height="270" rx="3" fill="var(--zarubna)" />
            <path className="nf-ill-2" d="M49 20c-2 60 3 110 0 170s2 60 0 100M62 20c2 50-2 100 1 150s-3 70-1 120" />
            <path className="nf-ill" d="M74 20h150v270" />
            <path className="mh-z-tick mh-z-les" d="M34 82Q60 80 90 83" />
            <path className="mh-z-tick mh-z-obloha" d="M34 132Q60 130 90 133" />
            <path className="mh-z-tick mh-z-slnko" d="M34 182Q60 180 90 183" />
            <path className="mh-z-unknown" d="M34 232H92" />
            <text className="nf-illt" x="100" y="238">
              tu bol?
            </text>
            <g className="nf-walk">
              <ellipse className="nf-foot" cx="250" cy="276" rx="6" ry="10" transform="rotate(70 250 276)" />
              <ellipse className="nf-foot" cx="268" cy="262" rx="6" ry="10" transform="rotate(70 268 262)" />
              <ellipse className="nf-foot nf-f2" cx="292" cy="274" rx="6" ry="10" transform="rotate(70 292 274)" />
              <ellipse className="nf-foot nf-f2" cx="312" cy="260" rx="6" ry="10" transform="rotate(70 312 260)" />
              <ellipse className="nf-foot nf-f3" cx="336" cy="272" rx="6" ry="10" transform="rotate(70 336 272)" />
            </g>
            <path className="nf-ill" d="M300 212c10-8 24-8 34 0" style={{ stroke: 'var(--marhula)', strokeWidth: 3 }} />
            <path className="nf-ill" d="M328 206l8 6-9 5" style={{ stroke: 'var(--marhula)', strokeWidth: 3 }} />
          </g>
        </svg>
      </div>
      <div className="flex flex-col gap-7">
        <section className="flex flex-col gap-3.5">
          <p className="mx-eyebrow">{sk.notFound.eyebrow}</p>
          <h1 className="lp-h1">{sk.notFound.headline}</h1>
          <p className="mx-body text-ink" style={{ fontSize: 20, lineHeight: '28px' }}>
            {sk.notFound.subline}
          </p>
          <p className="mx-body">{sk.notFound.body}</p>
        </section>
        <div className="flex flex-col gap-2 desktop:flex-row">
          <ButtonLink variant="primary" href="/" style={{ height: 56, fontSize: 17 }}>
            {sk.notFound.home}
          </ButtonLink>
          <ButtonLink variant="secondary" href="/hladat" style={{ height: 56, fontSize: 17 }}>
            {sk.notFound.search}
          </ButtonLink>
        </div>
        <section className="flex flex-col gap-2.5">
          <p className="mx-small font-semibold text-ink">{sk.notFound.try}</p>
          <div className="lp-more">
            <Link href="/region/liptov">Liptov s deťmi</Link>
            <Link href="/kolekcie/aquapark-v-hoteli">Aquapark v hoteli</Link>
            <Link href="/metodika">{sk.nav.methodology}</Link>
          </div>
        </section>
      </div>
    </div>
  )
}
