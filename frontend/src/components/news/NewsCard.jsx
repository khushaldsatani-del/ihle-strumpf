import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { newsText, useNewsDate } from '../../hooks/useNews.js'

// The round arrow next to "Read more" and the link text
const ROUND = 'lp-round size-9 bg-ihle-mist transition-colors'

// One news card: square, text only (date, title, text).
// The text is cut after a few lines (paragraphs kept). Only when something is cut off does the card lead to the
// article page ("Read more", the whole card is clickable); when everything fits, the card shows the full text and,
// if the news has a link, that link right in the card.
export default function NewsCard({ item }) {
  const { t, i18n } = useTranslation()
  const formatDate = useNewsDate()
  const text = newsText(item, i18n.resolvedLanguage)

  // Whether the title or the text is cut off: measured in the browser, again on every size change
  const titleRef = useRef(null)
  const textRef = useRef(null)
  const [cut, setCut] = useState(false)
  useEffect(() => {
    const overflows = (element) => Boolean(element) && element.scrollHeight > element.clientHeight + 1
    const observer = new ResizeObserver(() => setCut(overflows(titleRef.current) || overflows(textRef.current)))
    for (const element of [titleRef.current, textRef.current]) if (element) observer.observe(element)
    return () => observer.disconnect()
  }, [text.title, text.text])

  return (
    <article
      className={`group relative flex aspect-square h-full w-full flex-col rounded-[1.5rem] bg-white p-7 shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)] transition-shadow sm:p-8 ${
        cut ? 'hover:shadow-[0_28px_60px_-34px_rgb(22_53_91/0.55)]' : ''
      }`}
    >
      <time dateTime={item.publishedOn} className="lp-caption">
        {formatDate(item.publishedOn)}
      </time>
      <h2 ref={titleRef} className="mt-3 line-clamp-3 text-2xl font-medium not-italic leading-snug text-ihle-blue">
        {/* when cut: the title link covers the whole card (after:inset-0), so a click anywhere opens the article */}
        {cut ? (
          <Link
            to={`/news/${item.id}`}
            className="after:absolute after:inset-0 after:z-10 focus-visible:outline-none focus-visible:after:rounded-[1.5rem] focus-visible:after:ring-2 focus-visible:after:ring-ihle-accent"
          >
            {text.title}
          </Link>
        ) : (
          text.title
        )}
      </h2>
      {text.text && (
        <p ref={textRef} className="type-body mt-3 line-clamp-5 whitespace-pre-line">
          {text.text}
        </p>
      )}

      {cut ? (
        <span className="mt-auto flex items-center gap-3 pt-6 text-[0.9375rem] font-medium text-ihle-blue" aria-hidden="true">
          {t('news.readMore')}
          <span className={`${ROUND} group-hover:bg-ihle-accent group-hover:text-white`}>
            <ArrowRight size={16} strokeWidth={1.75} />
          </span>
        </span>
      ) : (
        item.linkUrl && (
          <a
            href={item.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group/link mt-auto flex w-fit items-center gap-3 pt-6 text-[0.9375rem] font-medium text-ihle-blue"
          >
            {text.linkLabel || t('news.more')}
            <span className={`${ROUND} group-hover/link:bg-ihle-accent group-hover/link:text-white`} aria-hidden="true">
              <ArrowUpRight size={16} strokeWidth={1.75} />
            </span>
          </a>
        )
      )}
    </article>
  )
}
