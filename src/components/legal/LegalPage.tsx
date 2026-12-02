import { legal, type LegalSection } from '@/copy/legal'
import { formatDate } from '@/lib/format/sk'
import { LEGAL_REVIEWED, OPERATOR } from '@/lib/legal/operator'

// Shared layout of the legal pages: title, version, draft notice until the
// lawyer's review, sections and the operator block.

export function OperatorDetails() {
  const l = legal.operatorLines
  const rows: [string, string | null][] = [
    [l.name, OPERATOR.name],
    [l.address, OPERATOR.address],
    [l.companyId, OPERATOR.companyId],
    [l.taxId, OPERATOR.taxId],
    [l.register, OPERATOR.register],
    [l.email, OPERATOR.email],
  ]
  return (
    <dl className="lg-op">
      {rows
        .filter(([label, value]) => value !== null || label !== l.taxId)
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{label === l.email && value ? <a href={`mailto:${value}`}>{value}</a> : (value ?? <em>{legal.missing}</em>)}</dd>
          </div>
        ))}
    </dl>
  )
}

export function LegalPage({ title, lead, version, sections }: { title: string; lead?: string; version?: string; sections: readonly LegalSection[] }) {
  return (
    <article className="ls lg">
      <header className="flex flex-col gap-2">
        <h1 className="mx-display mt-7">{title}</h1>
        {version ? <p className="mx-small">{legal.version(formatDate(version))}</p> : null}
      </header>
      {!LEGAL_REVIEWED ? <p className="mx-warn">{legal.draft}</p> : null}
      {lead ? <p className="mx-body lg-lead">{lead}</p> : null}
      {sections.map((s) => (
        <section key={s.title} className="lg-sec">
          <h2 className="mx-h3">{s.title}</h2>
          {s.paragraphs?.map((p) => (
            <p key={p} className="mx-body">
              {p}
            </p>
          ))}
          {s.items ? (
            <ul>
              {s.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
      <section className="lg-sec" id="prevadzkovatel">
        <h2 className="mx-h3">{legal.contact.operatorTitle}</h2>
        <OperatorDetails />
      </section>
    </article>
  )
}
