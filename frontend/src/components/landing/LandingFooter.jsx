import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import BrandText from './BrandText.jsx'
import LanguagePills from './LanguagePills.jsx'

const PHONE = '+49 (0) 37369 84690'
const EMAIL = 'info@ihle-strumpf.de'
const YEAR = new Date().getFullYear()

const QUICK_LINKS = [
  { to: '/products', labelKey: 'landing.nav.products' },
  { to: '/material', labelKey: 'nav.material' },
  { to: '/services', labelKey: 'nav.services' },
  { to: '/about', labelKey: 'nav.about' },
  { to: '/news', labelKey: 'footer.news' },
  { to: '/catalog', labelKey: 'footer.catalog' },
  { to: '/jobs', labelKey: 'footer.jobs' },
]

const LEGAL_LINKS = [
  { to: '/imprint', labelKey: 'footer.imprint' },
  { to: '/privacy', labelKey: 'footer.privacy' },
  { to: '/terms', labelKey: 'footer.terms' },
]

const INSTAGRAM = 'https://www.instagram.com/ihlestrumpf'
// The two seals: white logo with a short caption (proper names, the same in every language)
const SEALS = [
  {
    src: 'ddb.svg',
    width: 35,
    height: 32,
    lines: ['Deutscher', 'Diabetiker Bund'],
    title: 'Deutscher Diabetiker Bund – Offizieller Förderer',
  },
  { src: 'tuev.svg', width: 32, height: 32, lines: ['TÜV SÜD', 'DIN ISO 9001'], title: 'TÜV SÜD – DIN ISO 9001:2015' },
]

// Instagram, then the two seals, as plain white logos on the blue (no boxes).
// SVGs from Wikimedia Commons (public domain), reduced to white: images/footer/*.svg
function Badges() {
  return (
    <div className="mt-7 space-y-5">
      <a
        href={INSTAGRAM}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-9 items-center gap-2.5 text-[0.9375rem]"
      >
        <img src="/images/footer/instagram.svg" alt="" width="20" height="20" className="size-5" />
        <span>
          <span className="sr-only">Instagram: </span>@ihlestrumpf
        </span>
      </a>
      <ul className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-white/15 pt-5">
        {SEALS.map(({ src, width, height, lines, title }) => (
          <li key={src} title={title} className="flex items-center gap-2.5">
            <img src={`/images/footer/${src}`} alt="" width={width} height={height} loading="lazy" className="h-8 w-auto" />
            <span className="text-xs leading-snug text-white/70">
              <span className="sr-only">{title}</span>
              <span aria-hidden="true">
                {lines[0]}
                <br />
                {lines[1]}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Footer of every page: dark Ihle blue, three columns (about, quick links, contact), legal links and languages.
// No newsletter: Ihle doesn't want one.
export default function LandingFooter() {
  const { t } = useTranslation()
  return (
    <footer className="lp-footer relative overflow-hidden bg-ihle-blue text-white/80">
      {/* Phones (below 640): less space, quick links in two columns, languages in three */}
      <div className="lp-container pt-20 max-sm:pt-12 lg:pt-24">
        <div className="grid gap-12 max-sm:gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          <div>
            <Link to="/" aria-label={t('nav.home')} className="inline-block">
              <img
                src="/images/landing/logo-ihle-white.svg"
                alt=""
                width="233"
                height="95"
                className="w-[9.4rem] max-sm:w-[7.5rem]"
              />
            </Link>
            <p className="mt-6 max-w-[17rem] max-sm:mt-4 max-sm:max-w-[22rem] text-[0.9375rem] leading-relaxed [&_strong]:text-white">
              <BrandText>{t('landing.footer.about')}</BrandText>
            </p>
            <Badges />
          </div>

          <nav aria-label={t('footer.quickLinks')}>
            <h2 className="text-lg font-medium not-italic text-white">{t('footer.quickLinks')}</h2>
            <ul className="mt-4 space-y-1 max-sm:mt-2 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-6 max-sm:space-y-0">
              {QUICK_LINKS.map(({ to, labelKey }) => (
                <li key={to}>
                  <Link to={to} className="inline-flex min-h-9 items-center text-[0.9375rem] max-sm:min-h-11">
                    {t(labelKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-lg font-medium not-italic text-white">{t('footer.contact')}</h2>
            <address className="mt-4 space-y-2.5 max-sm:space-y-1 text-[0.9375rem] not-italic leading-relaxed">
              <p>Ihle Strumpf GmbH</p>
              <p>Reuterweg 1 · 09429 Wolkenstein</p>
              <p>{t('footer.addressArea')}</p>
              <p>
                <a href={`tel:${PHONE.replace(/[^\d+]/g, '')}`}>Tel. {PHONE}</a>
              </p>
              <p>
                <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              </p>
              <p>{t('landing.footer.outlet')}</p>
            </address>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-5 max-sm:mt-10 max-sm:gap-6 border-t border-white/15 py-7 text-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 max-sm:gap-x-5">
            <p className="max-sm:w-full">© {YEAR} Ihle Strumpf GmbH</p>
            {LEGAL_LINKS.map(({ to, labelKey }) => (
              <Link key={to} to={to}>
                {t(labelKey)}
              </Link>
            ))}
          </div>

          <LanguagePills className="max-sm:grid max-sm:grid-cols-3" />
        </div>
      </div>
    </footer>
  )
}
