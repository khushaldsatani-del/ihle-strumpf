import { useState } from 'react'
import { ArrowUpRight, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import BrandText from '../components/landing/BrandText.jsx'
import Reveal from '../components/landing/Reveal.jsx'
import { Flag } from '../components/layout/Flag.jsx'
import { LANGUAGES } from '../i18n/index.js'

// The PDFs stay on Ihle's own website (downloads area of ihle-strumpf.de); size in MB is shown next to each link.
const FILES = 'https://www.ihle-strumpf.de/images/downloads/'
const EDITION = new Date(2026, 3) // April 2026 (the "04_2026" in the file names)

// The catalogue exists in six languages. nl, cs and sv have none, so they start with English.
const CATALOGS = [
  { code: 'de', size: 11 },
  { code: 'en', size: 11 },
  { code: 'fr', size: 11 },
  { code: 'it', size: 28 },
  { code: 'es', size: 27 },
  { code: 'ru', size: 28 },
]
const catalogUrl = (code) => `${FILES}${code.toUpperCase()}_Katalog_Ihle_04_2026.pdf`

// Flyers (German only). colour = the range they belong to (style guide category colours, as in Ranges.jsx)
const FLYERS = [
  { key: 'diabetes', file: 'Ihle_Flyer_Diabetiker.pdf', size: 6, color: '#57a3b1' },
  { key: 'chopart', file: 'Ihle_Flyer_Chopart.pdf', size: 7, color: '#f3997b' },
  { key: 'corset', file: 'Ihle_Flyer_Korsettshirts.pdf', size: 4, color: '#f3997b' },
]

const CARD = 'rounded-[1.5rem] bg-white shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)]'

// "PDF · April 2026 · 11 MB" in the visitor's language
function useMeta() {
  const { i18n } = useTranslation()
  const lang = i18n.resolvedLanguage
  const edition = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(EDITION)
  return (size, withEdition = true) => ['PDF', withEdition && edition, `${size} MB`].filter(Boolean).join(' · ')
}

// The real front page of the catalogue (page 1 of the German PDF, 04/2026), standing slightly tilted like a
// printed catalogue. Image: images/catalog/cover-de.webp; replace it when Ihle sends a new edition.
// href = the PDF in the chosen language (the cover itself is the German one; the editions look the same)
function CatalogCover({ href }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={-1}
      aria-hidden="true"
      className="mx-auto block w-44 shrink-0 sm:w-52"
    >
      <img
        src="/images/catalog/cover-de.webp"
        alt=""
        width="640"
        height="906"
        fetchPriority="high"
        className="block h-auto w-full -rotate-2 rounded-md bg-white shadow-[0_24px_40px_-20px_rgb(22_53_91/0.6),0_0_0_1px_rgb(22_53_91/0.06)] transition-transform duration-500 ease-out hover:rotate-0 hover:scale-[1.02]"
      />
    </a>
  )
}

// Catalogue: cover, title, language choice and the open button
function CatalogCard() {
  const { t, i18n } = useTranslation()
  const meta = useMeta()
  const current = i18n.resolvedLanguage
  const [chosen, setChosen] = useState(null) // null = follow the site language
  const code = chosen ?? (CATALOGS.some((entry) => entry.code === current) ? current : 'en')
  const catalog = CATALOGS.find((entry) => entry.code === code)

  return (
    <Reveal delay={0.08} className={`${CARD} mt-10 grid items-center gap-8 p-6 sm:p-10 md:grid-cols-[auto_minmax(0,1fr)] md:gap-12 lg:mt-12`}>
      <CatalogCover href={catalogUrl(code)} />

      {/* Phones: text centred under the centred cover, languages in two even rows of three, button full width */}
      <div className="min-w-0 max-sm:text-center">
        <p className="lp-caption">{meta(catalog.size)}</p>
        <h2 className="type-section-title mt-3">
          <BrandText>{t('catalog.catalogTitle')}</BrandText>
        </h2>
        <p className="type-body mt-3 max-w-[34rem]">
          <BrandText>{t('catalog.catalogText')}</BrandText>
        </p>

        <p id="catalog-language" className="lp-caption mt-7">
          {t('catalog.language')}
        </p>
        <div role="group" aria-labelledby="catalog-language" className="mt-3 flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-3">
          {CATALOGS.map((entry) => {
            const active = entry.code === code
            const name = LANGUAGES.find((language) => language.code === entry.code)?.name ?? entry.code
            return (
              <button
                key={entry.code}
                type="button"
                lang={entry.code}
                title={name}
                aria-label={name}
                aria-pressed={active}
                onClick={() => setChosen(entry.code)}
                className={`inline-flex h-9 items-center gap-2 rounded-full pl-2.5 pr-3.5 text-[0.8125rem] max-sm:h-11 max-sm:justify-center max-sm:px-2 font-medium uppercase transition-colors ${
                  active
                    ? 'bg-ihle-blue text-white'
                    : 'text-ihle-blue shadow-[inset_0_0_0_1px_rgb(22_53_91/0.2)] hover:shadow-[inset_0_0_0_1px_rgb(22_53_91/0.6)]'
                }`}
              >
                <Flag code={entry.code} className="h-3.5 w-5 rounded-[3px]" />
                {entry.code}
              </button>
            )
          })}
        </div>

        <a href={catalogUrl(code)} target="_blank" rel="noopener noreferrer" className="btn-primary mt-8 max-sm:w-full">
          {t('catalog.open')}
          <ArrowUpRight size={18} strokeWidth={2} aria-hidden="true" />
        </a>
      </div>
    </Reveal>
  )
}

// Catalogue and flyers to download (footer link "Catalogue"). The files are PDFs on ihle-strumpf.de.
export default function Catalog() {
  const { t } = useTranslation()
  const meta = useMeta()

  return (
    <div className="lp">
      <section className="bg-ihle-mist pb-16 pt-12 lg:pb-20 lg:pt-16">
        <div className="lp-container">
          <Reveal>
            <p className="lp-label">{t('catalog.label')}</p>
            <h1 className="type-page-title mt-5">{t('catalog.title')}</h1>
            <p className="type-lead mt-4 max-w-[36rem]">{t('catalog.intro')}</p>
          </Reveal>

          <CatalogCard />
        </div>
      </section>

      <section className="bg-white py-16 lg:py-20">
        <div className="lp-container">
          <Reveal className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div>
              <h2 className="type-section-title">{t('catalog.flyersTitle')}</h2>
              <p className="type-body mt-2">{t('catalog.flyersText')}</p>
            </div>
            <p className="lp-caption flex items-center gap-2">
              <Flag code="de" className="h-3 w-4.5 rounded-[2px]" />
              {t('catalog.germanOnly')}
            </p>
          </Reveal>

          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FLYERS.map(({ key, file, size, color }, index) => (
              <Reveal as="li" key={key} delay={index * 0.06}>
                <a
                  href={`${FILES}${file}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-4 rounded-[1.25rem] bg-ihle-mist p-4 pr-5 transition-colors hover:bg-ihle-accent-soft"
                >
                  {/* small flyer page with a band in the range colour */}
                  <span
                    aria-hidden="true"
                    className="flex aspect-[210/297] w-12 shrink-0 flex-col overflow-hidden rounded-md bg-white shadow-[0_8px_16px_-10px_rgb(22_53_91/0.5)]"
                  >
                    <span className="h-1/3" style={{ backgroundColor: color }} />
                    <span className="grid flex-1 place-items-center text-ihle-blue/40">
                      <FileText size={16} strokeWidth={1.75} />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium leading-snug text-ihle-blue">{t(`catalog.flyers.${key}`)}</span>
                    <span className="type-small mt-0.5 block">{meta(size, false)}</span>
                  </span>
                  <span className="lp-round lp-card-arrow size-10 group-hover:bg-white" aria-hidden="true">
                    <ArrowUpRight size={17} strokeWidth={1.75} />
                  </span>
                </a>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
