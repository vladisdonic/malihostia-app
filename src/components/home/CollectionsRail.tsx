'use client'

import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'

/** Horizontal rail with a progress thumb (mobile) and arrows (desktop). */
export function CollectionsRail({ head, children }: { head: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(0)
  const [edges, setEdges] = useState({ start: true, end: false })

  const onScroll = () => {
    const el = ref.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    const p = max > 0 ? el.scrollLeft / max : 0
    setProgress(p)
    setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft > max - 4 })
  }
  const step = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.7 })

  return (
    <section className="mx-section flex flex-col gap-3.5 desktop:gap-5" aria-labelledby="home-collections">
      <div className="mx-wrap home-rail-head flex items-end justify-between gap-3">
        {head}
        <div className="home-arrows">
          <button className="home-arrow" type="button" aria-label="Predchádzajúce kolekcie" disabled={edges.start} onClick={() => step(-1)}>
            <Icon name="sipkaVlavo" size={22} />
          </button>
          <button className="home-arrow" type="button" aria-label="Ďalšie kolekcie" disabled={edges.end} onClick={() => step(1)}>
            <Icon name="sipkaVpravo" size={22} />
          </button>
        </div>
      </div>
      <div className="home-rail" ref={ref} onScroll={onScroll}>
        {children}
      </div>
      <div className="home-track" aria-hidden="true">
        <span className="home-thumb" style={{ left: `${progress * 66}%` }} />
      </div>
    </section>
  )
}
