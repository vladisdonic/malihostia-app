import Link from 'next/link'
import { sk } from '@/copy/sk'
import { requireEditor } from '@/lib/auth/editor'
import { landingContent, landingTargets } from '@/lib/seo/content'
import { saveLandingContent } from './actions'

export default async function ContentPage({ searchParams }: PageProps<'/admin/obsah'>) {
  await requireEditor('/admin/obsah')
  const query = await searchParams
  const targets = await landingTargets()
  const target = targets.find((t) => t.path === query.page) ?? targets[0]
  const content = target ? await landingContent(target.path, target.fallback) : null
  return <div className="flex flex-col gap-6">
    <h1 className="mx-h1">{sk.seo.adminTitle}</h1>
    <p className="mx-body">{sk.seo.adminLead}</p>
    <form className="flex flex-wrap items-end gap-4">
      <div className="adm-field"><label htmlFor="landing-page" className="adm-label">{sk.seo.page}</label><select id="landing-page" className="adm-input" name="page" defaultValue={target?.path}>
        {targets.map((t) => <option key={t.path} value={t.path}>{t.title}</option>)}
      </select></div>
      <button className="mh-btn mh-btn-secondary">{sk.seo.edit}</button>
    </form>
    {query.error ? <p role="alert" className="mx-body">{sk.seo.error}</p> : null}
    {query.saved ? <p role="status" className="mx-body">{sk.seo.saved}</p> : null}
    {target && content ? <form action={saveLandingContent} className="flex max-w-3xl flex-col gap-6" key={target.path}>
      <Link className="mx-link" href={target.path}>{target.title}</Link>
      <input type="hidden" name="path" value={target.path} />
      <div className="adm-field"><label htmlFor="landing-intro" className="adm-label">{sk.seo.intro}</label><textarea id="landing-intro" className="adm-input h-auto" name="intro" rows={6} minLength={20} maxLength={3000} required defaultValue={content.intro} /></div>
      {Array.from({ length: 5 }, (_, i) => <fieldset key={i} className="flex flex-col gap-3">
        <legend className="mx-h3">FAQ {i + 1}</legend>
        <div className="adm-field"><label htmlFor={`question-${i}`} className="adm-label">{sk.seo.question}</label><input id={`question-${i}`} className="adm-input" name={`question-${i}`} maxLength={200} minLength={5} defaultValue={content.faq[i]?.question ?? ''} /></div>
        <div className="adm-field"><label htmlFor={`answer-${i}`} className="adm-label">{sk.seo.answer}</label><textarea id={`answer-${i}`} className="adm-input h-auto" rows={3} name={`answer-${i}`} minLength={10} maxLength={1500} defaultValue={content.faq[i]?.answer ?? ''} /></div>
      </fieldset>)}
      <button className="mh-btn mh-btn-primary w-fit">{sk.seo.save}</button>
    </form> : null}
  </div>
}
