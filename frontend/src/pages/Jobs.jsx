import { RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ApplyBand from '../components/jobs/ApplyBand.jsx'
import JobCard from '../components/jobs/JobCard.jsx'
import Reveal from '../components/landing/Reveal.jsx'
import useJobs, { JOB_CATEGORIES } from '../hooks/useJobs.js'

const BOX = 'rounded-[1.5rem] bg-white shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)]'
const GRID = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6'

// Grey placeholder cards while the entries load
function Skeleton() {
  return (
    <div className={GRID} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className={`${BOX} h-44 space-y-3 p-7`}>
          <div className="h-4 w-4/5 animate-pulse rounded-full bg-ihle-mist" />
          <div className="h-4 w-1/2 animate-pulse rounded-full bg-ihle-mist" />
        </div>
      ))}
    </div>
  )
}

// Training & jobs (footer link "Jobs"), written in the admin panel's Jobs section: per category a heading with the
// number of positions and the titles as cards, 3 per row (click → /jobs/:id with the full description), then the blue
// "Bewerbung" box with the e-mail and the training flyer.
export default function Jobs() {
  const { t } = useTranslation()
  const { data, error, retry } = useJobs()

  let content
  if (error) {
    content = (
      <div className={`${BOX} p-8 text-center`} role="alert">
        <p className="type-body">{t('jobs.error')}</p>
        <button type="button" onClick={retry} className="btn-secondary mt-5">
          <RotateCw size={16} strokeWidth={2} aria-hidden="true" />
          {t('jobs.retry')}
        </button>
      </div>
    )
  } else if (!data) {
    content = <Skeleton />
  } else {
    const groups = JOB_CATEGORIES.map((category) => ({ category, entries: data.jobs.filter((item) => item.category === category) })).filter(
      (group) => group.entries.length,
    )
    content = (
      <div className="space-y-14 lg:space-y-16">
        {groups.length ? (
          groups.map(({ category, entries }) => (
            <section key={category} aria-labelledby={`jobs-${category}`}>
              <h2 id={`jobs-${category}`} className="type-subtitle flex items-center gap-3">
                {t(`jobs.categories.${category}`)}
                <span className="inline-grid h-7 min-w-7 place-items-center rounded-full bg-white px-2 font-sans text-sm font-medium not-italic text-ihle-blue">
                  {entries.length}
                </span>
              </h2>
              <ul className={`${GRID} mt-6`}>
                {entries.map((item, index) => (
                  <Reveal as="li" key={item.id} delay={(index % 3) * 0.06}>
                    <JobCard item={item} />
                  </Reveal>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <div className={`${BOX} px-6 py-14 text-center`}>
            <p className="text-xl font-medium text-ihle-blue">{t('jobs.empty')}</p>
            <p className="type-body mx-auto mt-2 max-w-[28rem]">{t('jobs.emptyText')}</p>
          </div>
        )}
        <ApplyBand settings={data.settings} />
      </div>
    )
  }

  return (
    <div className="lp">
      <section className="bg-ihle-mist pb-16 pt-12 lg:pb-20 lg:pt-16">
        <div className="lp-container">
          <Reveal>
            <p className="lp-label">{t('jobs.label')}</p>
            <h1 className="type-page-title mt-5">{t('jobs.title')}</h1>
            <p className="type-lead mt-4 max-w-[36rem]">{t('jobs.intro')}</p>
          </Reveal>
          <div className="mt-10 lg:mt-14">{content}</div>
        </div>
      </section>
    </div>
  )
}
