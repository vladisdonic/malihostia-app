import type { Metadata } from 'next'
import { sk } from '@/copy/sk'
import { trackServer } from '@/lib/analytics/track-server'
import { loadQuestionnaire, markOpened } from '@/lib/questionnaire/load'
import { QuestionnaireForm } from '@/components/questionnaire/QuestionnaireForm'

// Private link for one hotel: never indexed, never cached.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: sk.questionnaire.metaTitle, robots: { index: false, follow: false } }

const t = sk.questionnaire

export default async function QuestionnairePage({ params }: PageProps<'/dotaznik/[token]'>) {
  const { token } = await params
  const lookup = await loadQuestionnaire(token)
  // Unknown, expired and submitted links look the same.
  if (lookup.state !== 'open') {
    return (
      <article className="ls">
        <h1 className="mx-h1 mt-7">{t.closedTitle}</h1>
        <p className="mx-body">{t.closedBody}</p>
      </article>
    )
  }
  const q = lookup.questionnaire
  if (await markOpened(q.id)) await trackServer('questionnaire_open', null, '/dotaznik')

  return (
    <article className="ls">
      <div className="flex flex-col gap-3 mt-7">
        <p className="mx-eyebrow">{t.eyebrow}</p>
        <h1 className="mx-h1">{t.title(q.hotelName)}</h1>
        <p className="mx-body">{t.lead}</p>
        <p className="mx-small">{t.count(q.attributes.length)}</p>
      </div>
      <QuestionnaireForm token={token} hotelName={q.hotelName} attributes={q.attributes} />
    </article>
  )
}
