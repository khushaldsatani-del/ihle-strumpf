import { RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Reveal from '../components/landing/Reveal.jsx'
import NewsCard from '../components/news/NewsCard.jsx'
import useNews from '../hooks/useNews.js'

const CARD_SHAPE = 'rounded-[1.5rem] bg-white shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)]'

// Grey placeholder cards while the news load
function Skeleton() {
  return (
    <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className={`${CARD_SHAPE} aspect-square p-7 sm:p-8`}>
          <div className="space-y-3">
            <div className="h-3 w-28 animate-pulse rounded-full bg-ihle-mist" />
            <div className="h-5 w-4/5 animate-pulse rounded-full bg-ihle-mist" />
            <div className="h-3 w-full animate-pulse rounded-full bg-ihle-mist" />
          </div>
        </div>
      ))}
    </div>
  )
}

// News ("Aktuelles", footer link): written in the admin panel's News section. Square text cards, newest first.
export default function News() {
  const { t } = useTranslation()
  const { news, error, retry } = useNews()

  return (
    <div className="lp">
      <section className="bg-ihle-mist pb-16 pt-12 lg:pb-20 lg:pt-16">
        <div className="lp-container">
          <Reveal>
            <p className="lp-label">{t('news.label')}</p>
            <h1 className="type-page-title mt-5">{t('news.title')}</h1>
            <p className="type-lead mt-4 max-w-[36rem]">{t('news.intro')}</p>
          </Reveal>

          {error ? (
            <div className={`${CARD_SHAPE} mt-10 p-8 text-center lg:mt-12`} role="alert">
              <p className="type-body">{t('news.error')}</p>
              <button type="button" onClick={retry} className="btn-secondary mt-5">
                <RotateCw size={16} strokeWidth={2} aria-hidden="true" />
                {t('news.retry')}
              </button>
            </div>
          ) : !news ? (
            <Skeleton />
          ) : !news.length ? (
            <div className={`${CARD_SHAPE} mt-10 px-6 py-14 text-center lg:mt-12`}>
              <p className="text-xl font-medium text-ihle-blue">{t('news.empty')}</p>
              <p className="type-body mx-auto mt-2 max-w-[28rem]">{t('news.emptyText')}</p>
            </div>
          ) : (
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3">
              {news.map((item, index) => (
                <Reveal as="li" key={item.id} delay={(index % 3) * 0.06}>
                  <NewsCard item={item} />
                </Reveal>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
