import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { PageLoader } from '../components/common/Loading.jsx'
import PlaceholderPage from '../components/common/PlaceholderPage.jsx'
import Reveal from '../components/landing/Reveal.jsx'
import NewsCard from '../components/news/NewsCard.jsx'
import useNews, { newsText, useNewsDate } from '../hooks/useNews.js'

// One news entry (/news/:id): date, title, the full text and, when set, a button to the linked website.
// Below it up to three other entries.
export default function NewsArticle() {
  const { t, i18n } = useTranslation()
  const { id } = useParams()
  const { news, error, retry } = useNews()
  const formatDate = useNewsDate()

  if (error) {
    return (
      <PlaceholderPage title={t('news.error')}>
        <button type="button" onClick={retry} className="btn-secondary">
          {t('news.retry')}
        </button>
      </PlaceholderPage>
    )
  }
  if (!news) return <PageLoader />

  const item = news.find((entry) => String(entry.id) === id)
  if (!item) {
    return (
      <PlaceholderPage title={t('news.notFound')}>
        <Link to="/news" className="btn-secondary">
          <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
          {t('news.back')}
        </Link>
      </PlaceholderPage>
    )
  }

  const text = newsText(item, i18n.resolvedLanguage)
  const paragraphs = text.text ? text.text.split(/\n\s*\n/) : []
  const others = news.filter((entry) => entry.id !== item.id).slice(0, 3)

  return (
    <div className="lp">
      <article className="bg-white pb-16 pt-10 lg:pb-20 lg:pt-14">
        <div className="lp-container">
          <div className="mx-auto max-w-[48rem]">
            <Link
              to="/news"
              className="inline-flex min-h-10 items-center gap-2 text-[0.9375rem] font-medium text-ihle-blue/80 transition-colors hover:text-ihle-blue"
            >
              <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
              {t('news.back')}
            </Link>

            <Reveal className="mt-6">
              <time dateTime={item.publishedOn} className="lp-caption">
                {formatDate(item.publishedOn)}
              </time>
              <h1 className="type-page-title mt-3">{text.title}</h1>
            </Reveal>
          </div>


          <div className="mx-auto mt-8 max-w-[48rem] lg:mt-10">
            {paragraphs.map((paragraph, index) => (
              <p key={index} className="type-body mt-4 whitespace-pre-line text-[1.0625rem] first:mt-0">
                {paragraph}
              </p>
            ))}

            {item.linkUrl && (
              <a href={item.linkUrl} target="_blank" rel="noopener noreferrer" className="btn-primary mt-8 max-sm:w-full">
                {text.linkLabel || t('news.more')}
                <ArrowUpRight size={18} strokeWidth={2} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </article>

      {others.length > 0 && (
        <section className="bg-ihle-mist py-16 lg:py-20">
          <div className="lp-container">
            <h2 className="type-section-title">{t('news.otherNews')}</h2>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((entry, index) => (
                <Reveal as="li" key={entry.id} delay={index * 0.06}>
                  <NewsCard item={entry} />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}
