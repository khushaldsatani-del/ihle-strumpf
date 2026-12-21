import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import Reveal from '../landing/Reveal.jsx'

// Last section of the material, services and about pages: on the grey Ihle fabric ("Fond"), the way to the products
// or to a retailer
export default function PageClosing() {
  const { t } = useTranslation()

  return (
    <section className="relative isolate overflow-hidden bg-ihle-mist">
      <img
        src="/images/landing/fond-2400.webp"
        srcSet="/images/landing/fond-1200.webp 1200w, /images/landing/fond-2400.webp 2400w"
        sizes="100vw"
        alt=""
        width="2400"
        height="1059"
        loading="lazy"
        className="absolute inset-0 -z-10 size-full object-cover object-right"
      />
      <Reveal className="lp-container py-20 lg:py-28">
        <h2 className="type-section-title max-w-[32rem] text-balance hyphens-none">{t('material.closing.title')}</h2>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/products" className="btn-primary">
            {t('home.hero.cta')}
            <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
          </Link>
          <Link to="/#haendler" className="btn-secondary">
            {t('landing.hero.findDealer')}
          </Link>
        </div>
      </Reveal>
    </section>
  )
}
