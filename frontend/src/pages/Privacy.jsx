import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import Reveal from '../components/landing/Reveal.jsx'
import { PRIVACY } from '../data/privacy.js'

const CARD = 'rounded-[1.5rem] bg-white shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)]'
const EMAIL = 'info@ihle-strumpf.de'
const anchor = (number) => `privacy-${number}`

// A text with [missing information] highlighted and the e-mail address as a link
function Text({ children }) {
  return children.split(/(\[[^\]]+\]|info@ihle-strumpf\.de)/).map((part, index) => {
    if (part === EMAIL)
      return (
        <a key={index} href={`mailto:${EMAIL}`} className="contact-link wrap-anywhere">
          {EMAIL}
        </a>
      )
    if (part.startsWith('['))
      return (
        <mark key={index} className="rounded bg-ihle-accent-soft px-1.5 py-0.5 text-ihle-blue">
          {part}
        </mark>
      )
    return part
  })
}

// Privacy policy (footer link), built like the terms page: a short head, then the contents (sticky on desktop) next to
// the sections. German is the original; until Ihle approves the text, every other language shows the English one.
export default function Privacy() {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage
  const { draft, status, sections } = PRIVACY[lang] ?? PRIVACY.en

  return (
    <div className="lp">
      <section className="bg-ihle-mist pb-12 pt-12 lg:pb-16 lg:pt-16">
        <div className="lp-container">
          <Reveal>
            <h1 className="type-page-title">{t('footer.privacy')}</h1>
            <p className="type-lead mt-4">
              Ihle Strumpf GmbH · <Text>{status}</Text>
            </p>
            {lang !== 'de' && <p className="lp-caption mt-5">{t('terms.translationNote')}</p>}
            {draft && (
              <p className="mt-6 flex max-w-[44rem] items-center gap-3 rounded-xl border border-ihle-accent/40 bg-white px-4 py-3 text-ihle-blue">
                <TriangleAlert size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-ihle-accent" />
                {draft}
              </p>
            )}
          </Reveal>
        </div>
      </section>

      <section className="bg-white py-12 lg:py-16">
        <div className="lp-container grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14">
          <nav aria-label={t('terms.contents')} className="lg:sticky lg:top-32 lg:self-start">
            <p className="lp-caption">{t('terms.contents')}</p>
            <ol className="mt-4 grid gap-1 text-sm max-lg:sm:grid-cols-2">
              {sections.map(({ title }, index) => (
                <li key={index}>
                  <a
                    href={`#${anchor(index + 1)}`}
                    className="flex gap-2 rounded-lg px-2 py-1.5 text-body transition-colors hover:bg-ihle-mist hover:text-ihle-blue"
                  >
                    <span className="w-6 shrink-0 font-semibold tabular-nums text-ihle-blue">{index + 1}.</span>
                    <span className="min-w-0">{title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="grid min-w-0 gap-5">
            {sections.map(({ title, blocks }, index) => (
              <section key={index} id={anchor(index + 1)} className={`${CARD} scroll-mt-32 p-6 sm:p-8`}>
                <h2 className="flex items-baseline gap-3 text-lg font-medium not-italic text-ihle-blue sm:text-xl">
                  <span className="shrink-0 tabular-nums text-ihle-accent">{index + 1}.</span>
                  <span className="min-w-0">{title}</span>
                </h2>
                <div className="type-body mt-4 grid gap-3 text-pretty">
                  {blocks.map((block, number) =>
                    Array.isArray(block) ? (
                      <ul key={number} className="grid list-disc gap-1.5 pl-5 marker:text-ihle-accent">
                        {block.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p key={number}>
                        <Text>{block}</Text>
                      </p>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
