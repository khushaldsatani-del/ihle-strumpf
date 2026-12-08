import { ArrowLeft, Download, Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { PageLoader } from '../components/common/Loading.jsx'
import PlaceholderPage from '../components/common/PlaceholderPage.jsx'
import JobCard from '../components/jobs/JobCard.jsx'
import Reveal from '../components/landing/Reveal.jsx'
import useJobs, { jobText, mailtoLink } from '../hooks/useJobs.js'

// One position (/jobs/:id), laid out like a news article: category, title, the full description from the admin
// panel, then "Apply now" (e-mail with the job in the subject) and the training flyer. Below, the other positions.
export default function JobDetail() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const { data, error, retry } = useJobs()

  if (error) {
    return (
      <PlaceholderPage title={t('jobs.error')}>
        <button type="button" onClick={retry} className="btn-secondary">
          {t('jobs.retry')}
        </button>
      </PlaceholderPage>
    )
  }
  if (!data) return <PageLoader />

  const backLink = (
    <Link
      to="/jobs"
      className="inline-flex min-h-10 items-center gap-2 text-[0.9375rem] font-medium text-ihle-blue/80 transition-colors hover:text-ihle-blue"
    >
      <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
      {t('jobs.back')}
    </Link>
  )

  const item = data.jobs.find((entry) => String(entry.id) === id)
  if (!item) return <PlaceholderPage title={t('jobs.notFound')}>{backLink}</PlaceholderPage>

  const { settings } = data
  const text = jobText(item, i18n.resolvedLanguage)
  const paragraphs = text.text ? text.text.split(/\n\s*\n/) : []
  // the other positions, the same category first, at most three (one row)
  const others = data.jobs
    .filter((entry) => entry.id !== item.id)
    .sort((a, b) => (a.category !== item.category) - (b.category !== item.category))
    .slice(0, 3)

  return (
    <div className="lp">
      <article className="bg-white pb-16 pt-10 lg:pb-20 lg:pt-14">
        <div className="lp-container">
          <div className="mx-auto max-w-[48rem]">
            {backLink}

            <Reveal className="mt-6">
              <p className="lp-caption">{t(`jobs.categories.${item.category}`)}</p>
              <h1 className="type-page-title mt-3">{text.title}</h1>
            </Reveal>

            {paragraphs.length > 0 && (
              <div className="mt-8 lg:mt-10">
                {paragraphs.map((paragraph, index) => (
                  <p key={index} className="type-body mt-4 whitespace-pre-line text-[1.0625rem] first:mt-0">
                    {paragraph}
                  </p>
                ))}
              </div>
            )}

            {(settings.email || settings.flyerUrl) && (
              <div className="mt-10 border-t border-ihle-blue/10 pt-8">
                {settings.email && (
                  <>
                    <p className="type-body">{t('jobs.applyText')}</p>
                    {/* own line and no hyphenation, so the address never breaks in the middle */}
                    <a
                      href={mailtoLink(settings.email)}
                      className="mt-1 inline-flex min-h-11 max-w-full items-center gap-2.5 break-words text-[1.0625rem] font-medium text-ihle-blue underline decoration-ihle-blue/30 underline-offset-4 [hyphens:none] hover:decoration-ihle-blue"
                    >
                      <Mail size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                      {settings.email}
                    </a>
                  </>
                )}
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  {settings.email && (
                    <a href={mailtoLink(settings.email, t('jobs.mailSubject', { title: text.title }))} className="btn-primary">
                      <Mail size={18} strokeWidth={2} aria-hidden="true" />
                      {t('jobs.applyNow')}
                    </a>
                  )}
                  {settings.flyerUrl && (
                    <a href={settings.flyerUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                      <Download size={18} strokeWidth={2} aria-hidden="true" />
                      {t('jobs.flyer')}
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </article>

      {others.length > 0 && (
        <section className="bg-ihle-mist py-16 lg:py-20" aria-labelledby="jobs-others">
          <div className="lp-container">
            <h2 id="jobs-others" className="type-section-title">
              {t('jobs.otherJobs')}
            </h2>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {others.map((entry, index) => (
                <Reveal as="li" key={entry.id} delay={(index % 3) * 0.06}>
                  <JobCard item={entry} showCategory />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}
