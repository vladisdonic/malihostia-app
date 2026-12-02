'use client'

import { sk } from '@/copy/sk'
import { Icon, type IconName } from '@/components/ui/Icon'
import { useCatalogFacts } from '@/components/viewer/CatalogFacts'
import { cn } from '@/lib/utils/cn'

/** The five Premium perks with icons (Premium prototype). */
export function PremiumPerks({ className }: { className?: string }) {
  const { parameterCount } = useCatalogFacts()
  const last = sk.paywall.perks.length - 1
  return (
    <ul className={cn('pm-perks', className)}>
      {sk.paywall.perks.map((p, i) => (
        <li key={p.icon}>
          <span className="pm-perk-ic">
            <Icon name={p.icon as IconName} size={22} />
          </span>
          <div>
            <b>
              {p.title(parameterCount)}
              {i === last ? <span className="pm-soon">{sk.paywall.soon}</span> : null}
            </b>
            <span>{p.text}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}
