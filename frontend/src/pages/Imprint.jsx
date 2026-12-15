import { Fragment } from 'react'
import { Globe, Mail, MapPin, Phone, Printer } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Skeleton } from '../components/common/Loading.jsx'
import Reveal from '../components/landing/Reveal.jsx'
import { useLegalTexts } from '../data/legal/index.js'

// Imprint (Impressum, footer link). The text is in the visitor's language (data/legal); German is Ihle's
// original, the other languages are translations of it. Phone numbers are written like in the footer.
const PHONE = '+49 (0) 37369 84690'
const FAX = '+49 (0) 37369 846919'
const EMAIL = 'info@ihle-strumpf.de'
const WEBSITE = 'https://www.ihle-strumpf.de'
const tel = (number) => `tel:${number.replace('(0)', '').replace(/[^\d+]/g, '')}`

const CARD = 'rounded-[1.5rem] bg-white p-6 shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)] sm:p-8'
const TITLE = 'text-lg font-medium not-italic text-ihle-blue sm:text-xl'

// One contact line: round icon, then the value (a link where it can be one)
function ContactRow({ icon: Icon, children }) {
  return (
    <li className="flex items-start gap-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ihle-accent-soft text-ihle-accent">
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0 pt-2 text-base text-ihle-blue">{children}</div>
    </li>
  )
}

// A titled block of running text (disclaimer, copyright): one paragraph over the full card width
function TextCard({ title, children, delay }) {
  return (
    <Reveal delay={delay} className={CARD}>
      <h2 className={TITLE}>{title}</h2>
      <p className="type-body mt-4 text-pretty">{children}</p>
    </Reveal>
  )
}

// The customer service sentence with its {phone}, {email} and {contact} parts as links
function ServiceText({ text, contactLabel }) {
  const links = {
    phone: (
      <a href={tel(PHONE)} className="contact-link whitespace-nowrap">
        {PHONE}
      </a>
    ),
    email: (
      <a href={`mailto:${EMAIL}`} className="contact-link">
        {EMAIL}
      </a>
    ),
    contact: (
      <Link to="/contact" className="contact-link">
        {contactLabel}
      </Link>
    ),
  }
  return text.split(/\{(phone|email|contact)\}/).map((part, index) => <Fragment key={index}>{links[part] ?? part}</Fragment>)
}

export default function Imprint() {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage
  const texts = useLegalTexts(lang)
  const imprint = texts?.imprint

  return (
    <div className="lp">
      <section className="bg-ihle-mist pb-12 pt-12 lg:pb-16 lg:pt-16">
        <div className="lp-container">
          <Reveal>
            <p className="lp-label">{t('footer.imprint')}</p>
            <h1 className="type-page-title mt-5">Ihle Strumpf GmbH</h1>
            {lang !== 'de' && <p className="lp-caption mt-5">{t('imprint.translationNote')}</p>}
          </Reveal>
        </div>
      </section>

      <section className="bg-white py-12 lg:py-16">
        {imprint ? (
          <div className="lp-container grid gap-5">
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Address and contact */}
              <Reveal className={CARD}>
                <h2 className={TITLE}>{imprint.contactTitle}</h2>
                <ul className="mt-6 grid gap-4">
                  <ContactRow icon={MapPin}>
                    <address className="not-italic leading-relaxed">
                      <strong className="font-semibold">Ihle Strumpf GmbH</strong>
                      <br />
                      Reuterweg 1, Gewerbepark Heinzebank
                      <br />
                      09429 Wolkenstein, {imprint.country}
                    </address>
                  </ContactRow>
                  <ContactRow icon={Phone}>
                    <a href={tel(PHONE)} className="contact-link">
                      {PHONE}
                    </a>
                  </ContactRow>
                  <ContactRow icon={Printer}>
                    {imprint.fax} {FAX}
                  </ContactRow>
                  <ContactRow icon={Mail}>
                    <a href={`mailto:${EMAIL}`} className="contact-link">
                      {EMAIL}
                    </a>
                  </ContactRow>
                  <ContactRow icon={Globe}>
                    <a href={WEBSITE} target="_blank" rel="noopener noreferrer" className="contact-link">
                      www.ihle-strumpf.de
                    </a>
                  </ContactRow>
                </ul>
              </Reveal>

              {/* Management, register and tax details */}
              <Reveal delay={0.06} className={CARD}>
                <h2 className={TITLE}>{imprint.companyTitle}</h2>
                <dl className="mt-6 divide-y divide-ihle-blue/10">
                  {imprint.details.map(([label, value]) => (
                    <div key={label} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                      <dt className="text-sm font-medium text-body">{label}</dt>
                      <dd className="text-base text-ihle-blue">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Reveal>
            </div>

            {/* Customer service */}
            <Reveal delay={0.08} className="rounded-[1.5rem] bg-ihle-mist p-6 sm:p-8">
              <h2 className={TITLE}>{imprint.serviceTitle}</h2>
              <p className="type-body mt-4 text-pretty">
                <ServiceText text={imprint.service} contactLabel={imprint.contactLink} />
              </p>
            </Reveal>

            <TextCard title={imprint.disclaimerTitle} delay={0.1}>
              {imprint.disclaimer}
            </TextCard>
            <TextCard title={imprint.copyrightTitle} delay={0.12}>
              {imprint.copyright}
            </TextCard>
          </div>
        ) : (
          // the text of this language is loading (a moment, the first time only)
          <div className="lp-container grid gap-5 lg:grid-cols-2" aria-busy="true">
            <Skeleton className="h-72 w-full rounded-[1.5rem]" />
            <Skeleton className="h-72 w-full rounded-[1.5rem]" />
          </div>
        )}
      </section>
    </div>
  )
}
