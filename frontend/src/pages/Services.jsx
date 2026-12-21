import { Factory, Globe, Handshake, Layers, Lightbulb, Presentation, Ruler, ShieldCheck, Stamp, Warehouse } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import PageClosing from '../components/common/PageClosing.jsx'
import Reveal from '../components/landing/Reveal.jsx'

// Ihle's ten services, sorted into three groups (texts: services.<group>.title and services.<group>.<key>)
const GROUPS = [
  {
    group: 'making',
    items: [
      { key: 'custom', icon: Ruler },
      { key: 'logos', icon: Stamp },
      { key: 'development', icon: Lightbulb },
      { key: 'inHouse', icon: Factory },
      { key: 'mdr', icon: ShieldCheck },
    ],
  },
  {
    group: 'range',
    items: [
      { key: 'stock', icon: Warehouse },
      { key: 'lasting', icon: Layers },
      { key: 'worldwide', icon: Globe },
    ],
  },
  {
    group: 'advice',
    items: [
      { key: 'onSite', icon: Handshake },
      { key: 'training', icon: Presentation },
    ],
  },
]

// Title and one sentence; the photo's own light grey runs into the section colour
function ServicesHero() {
  const { t } = useTranslation()

  return (
    <section className="relative overflow-hidden bg-ihle-mist">
      <div className="lp-container flex items-center py-12 sm:py-16 lg:min-h-[28rem] lg:py-20">
        <Reveal className="lg:max-w-[40%]">
          <h1 className="type-page-title hyphens-none">{t('pages.services')}</h1>
          <p className="type-lead mt-6 max-w-[30rem] text-pretty">{t('services.lead')}</p>
        </Reveal>
      </div>
      <img
        src="/images/hero/slides/sock-on-1000.webp"
        srcSet="/images/hero/slides/sock-on-1000.webp 1000w, /images/hero/slides/sock-on-2000.webp 2000w"
        sizes="(min-width: 1024px) 50vw, 100vw"
        alt=""
        width="2000"
        height="1333"
        fetchPriority="high"
        className="h-64 w-full object-cover sm:h-96 lg:absolute lg:inset-y-0 lg:right-0 lg:h-full lg:w-1/2"
      />
    </section>
  )
}

// One group: its title on the left, the services as calm lines on the right. Desktop: the title stays below the
// header while its services scroll past, and leaves together with the last one when the next group comes.
function ServiceGroup({ group, items }) {
  const { t } = useTranslation()

  return (
    <section className="grid gap-6 lg:grid-cols-2 lg:gap-0">
      <Reveal className="lg:pr-12">
        <h2 className="type-section-title text-balance lg:sticky lg:top-36">{t(`services.${group}.title`)}</h2>
      </Reveal>
      <ul className="border-b border-ihle-blue/15">
        {items.map(({ key, icon: Icon }, index) => (
          <Reveal
            as="li"
            key={key}
            delay={index * 0.04}
            className="flex items-center gap-5 border-t border-ihle-blue/15 py-5 sm:gap-7 lg:py-11"
          >
            <Icon size={28} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ihle-accent" />
            <span className="min-w-0 text-lg leading-snug text-ihle-blue lg:text-2xl">{t(`services.${group}.${key}`)}</span>
          </Reveal>
        ))}
      </ul>
    </section>
  )
}

// Services page: hero, three groups of services, and the shared closing section
export default function Services() {
  return (
    <div className="lp">
      <ServicesHero />

      <div className="lp-section bg-white">
        <div className="lp-container grid gap-16 lg:gap-24">
          {GROUPS.map((entry) => (
            <ServiceGroup key={entry.group} {...entry} />
          ))}
        </div>
      </div>

      <PageClosing />
    </div>
  )
}
