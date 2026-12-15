import { useTranslation } from 'react-i18next'
import { Skeleton } from '../components/common/Loading.jsx'
import Reveal from '../components/landing/Reveal.jsx'
import { useLegalTexts, VALID_FROM } from '../data/legal/index.js'

const CARD = 'rounded-[1.5rem] bg-white shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)]'
const anchor = (number) => `agb-${number}`

// Terms and conditions (AGB, footer link and the checkout's "Anzeigen" link): a short head, then the contents
// (sticky on desktop, so every § is one click away) next to the twelve sections. The text is in the visitor's
// language (data/legal); German is Ihle's original, the other languages are translations of it.
export default function Terms() {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage
  const texts = useLegalTexts(lang)
  // "2. Januar 2025" / "2 janvier 2025" …
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(VALID_FROM)

  return (
    <div className="lp">
      <section className="bg-ihle-mist pb-12 pt-12 lg:pb-16 lg:pt-16">
        <div className="lp-container">
          <Reveal>
            <p className="lp-label">{t('footer.terms')}</p>
            <h1 className="type-page-title mt-5 max-w-[44rem]">{t('terms.title')}</h1>
            <p className="type-lead mt-4">Ihle Strumpf GmbH · {t('terms.validFrom', { date })}</p>
            {lang !== 'de' && <p className="lp-caption mt-5">{t('terms.translationNote')}</p>}
          </Reveal>
        </div>
      </section>

      <section className="bg-white py-12 lg:py-16">
        {texts ? (
          <div className="lp-container grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14">
            {/* Contents: a list of links to the sections; on desktop it stays in view while reading */}
            <nav aria-label={t('terms.contents')} className="lg:sticky lg:top-32 lg:self-start">
              <p className="lp-caption">{t('terms.contents')}</p>
              <ol className="mt-4 grid gap-1 text-sm max-lg:sm:grid-cols-2">
                {texts.terms.map(({ title }, index) => (
                  <li key={index}>
                    <a
                      href={`#${anchor(index + 1)}`}
                      className="flex gap-2 rounded-lg px-2 py-1.5 text-body transition-colors hover:bg-ihle-mist hover:text-ihle-blue"
                    >
                      <span className="w-7 shrink-0 font-semibold text-ihle-blue">§ {index + 1}</span>
                      <span>{title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            {/* The sections; numbered paragraphs (1), (2) … like the printed AGB, a single paragraph without number */}
            <div className="grid gap-5">
              {texts.terms.map(({ title, paragraphs }, index) => (
                <section key={index} id={anchor(index + 1)} className={`${CARD} scroll-mt-32 p-6 sm:p-8`}>
                  <h2 className="flex items-baseline gap-3 text-lg font-medium not-italic text-ihle-blue sm:text-xl">
                    <span className="shrink-0 text-ihle-accent">§ {index + 1}</span>
                    {title}
                  </h2>
                  {paragraphs.length === 1 ? (
                    <p className="type-body mt-4 text-pretty">{paragraphs[0]}</p>
                  ) : (
                    <ol className="mt-4 grid gap-3">
                      {paragraphs.map((text, number) => (
                        <li key={number} className="type-body flex gap-3">
                          <span className="w-7 shrink-0 tabular-nums text-ihle-blue/60">({number + 1})</span>
                          <span className="min-w-0 text-pretty">{text}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              ))}

              <p className="lp-caption mt-4">Ihle Strumpf GmbH · Wolkenstein · {date}</p>
            </div>
          </div>
        ) : (
          // the text of this language is loading (a moment, the first time only)
          <div className="lp-container grid gap-5" aria-busy="true">
            <Skeleton className="h-48 w-full rounded-[1.5rem]" />
            <Skeleton className="h-48 w-full rounded-[1.5rem]" />
          </div>
        )}
      </section>
    </div>
  )
}
