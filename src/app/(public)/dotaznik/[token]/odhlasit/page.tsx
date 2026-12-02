import type { Metadata } from 'next'
import { sk } from '@/copy/sk'
import { OptOutForm } from '@/components/questionnaire/OptOutForm'

// Opt-out needs a click (POST): link scanners in mail servers only GET.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: sk.questionnaire.metaTitle, robots: { index: false, follow: false } }

export default async function QuestionnaireOptOutPage({ params }: PageProps<'/dotaznik/[token]/odhlasit'>) {
  const { token } = await params
  return (
    <article className="ls">
      <h1 className="mx-h1 mt-7">{sk.questionnaire.optOutTitle}</h1>
      <p className="mx-body">{sk.questionnaire.optOutBody}</p>
      <OptOutForm token={token} />
    </article>
  )
}
