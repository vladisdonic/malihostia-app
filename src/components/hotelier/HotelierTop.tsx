import Link from 'next/link'
import { sk } from '@/copy/sk'

export function HotelierTop() {
  return (
    <header className="hx-top mh-glass">
      <Link className="mx-wordmark" href="/pre-hotely">
        {sk.brand.name}
      </Link>
      <span className="hx-ptag">{sk.hotelier.tag}</span>
      <nav className="hx-top-nav" aria-label={sk.hotelier.title}>
        <Link href="/">{sk.hotelier.forParents}</Link>
      </nav>
    </header>
  )
}

export function ClaimStepper({ step }: { step: 0 | 1 | 2 }) {
  return (
    <ol className="hx-stepper" aria-label={sk.forHotels.claim}>
      {sk.hotelier.claimSteps.map((label, i) => (
        <li key={label} className={i <= step ? 'on' : undefined} aria-current={i === step ? 'step' : undefined}>
          <i />
          {label}
        </li>
      ))}
    </ol>
  )
}
