import { Boxes, CalendarDays, GraduationCap, PackageCheck, PenLine, Scissors, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import PageClosing from '../components/common/PageClosing.jsx'
import Reveal from '../components/landing/Reveal.jsx'

// Text: Ihle's "Über uns" (Florian Humpisch, 17 Dec 2026), paragraphs word for word in German; locale keys about.*

// "From the design to the production to the packaging" (text: about.solutions.steps.<key>)
const STEPS = [
  { key: 'design', icon: PenLine },
  { key: 'production', icon: Scissors },
  { key: 'packaging', icon: PackageCheck },
]

// Facts from the text (about.facts.<key>.value / .label)
const FACTS = [
  { key: 'founded', icon: CalendarDays },
  { key: 'team', icon: UsersRound },
  { key: 'articles', icon: Boxes },
  { key: 'training', icon: GraduationCap },
]

// Text on the left, the photo with a curved edge up to the window's right side (phones and tablets: below the text).
// The photo's left edge follows the container, so the text column keeps its width on very wide screens.
function AboutHero() {
  const { t } = useTranslation()

  return (
    <section className="relative overflow-hidden bg-ihle-mist">
      <div className="lp-container flex items-center py-12 sm:py-16 lg:min-h-[32rem] lg:py-20">
        <Reveal className="lg:max-w-[min(26rem,31vw)]">
          <h1 className="type-page-title hyphens-none">
            {t('about.hero.title')}
            <span className="block opacity-60">{t('about.hero.since')}</span>
          </h1>
          <p className="type-lead mt-6 text-pretty">{t('about.hero.lead')}</p>
        </Reveal>
      </div>

      <img
        src="/images/about/knitting-machine-1000.webp"
        srcSet="/images/about/knitting-machine-1000.webp 1000w, /images/about/knitting-machine-2000.webp 2000w"
        sizes="(min-width: 1024px) 90vw, 140vw"
        alt=""
        width="2000"
        height="762"
        fetchPriority="high"
        className="h-64 w-full object-cover [clip-path:ellipse(110%_100%_at_60%_100%)] sm:h-96 lg:absolute lg:inset-y-0 lg:right-0 lg:left-[max(38%,calc(50%-10.75rem))] lg:h-full lg:w-auto lg:[clip-path:ellipse(100%_125%_at_100%_12%)]"
      />
    </section>
  )
}

// Photo left, production and range right
function AboutStory() {
  const { t } = useTranslation()

  return (
    <section className="bg-white pt-14 lg:pt-20">
      <div className="lp-container grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <img
            src="/images/about/sewing.webp"
            alt=""
            width="1000"
            height="667"
            loading="lazy"
            className="aspect-[4/3] w-full rounded-[1.25rem] object-cover object-[85%_50%] lg:aspect-[8/9]"
          />
        </Reveal>
        <Reveal delay={0.08}>
          <h2 className="type-section-title text-balance">{t('about.story.title')}</h2>
          <p className="type-body mt-6 text-pretty lg:mt-8">{t('about.story.production')}</p>
          <p className="type-body mt-6 text-pretty">{t('about.story.range')}</p>
        </Reveal>
      </div>
    </section>
  )
}

// Custom products with the three steps left, photo between two offset blocks right
function AboutSolutions() {
  const { t } = useTranslation()

  return (
    <section className="lp-section bg-white">
      <div className="lp-container grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <Reveal>
          <h2 className="type-section-title">{t('about.solutions.title')}</h2>
          <p className="type-body mt-6 text-pretty lg:mt-8">{t('about.solutions.intro')}</p>
          <p className="type-body mt-6 text-pretty">{t('about.solutions.process')}</p>
          <ol className="mt-10 grid max-w-[32rem] grid-cols-3 divide-x divide-ihle-blue/20">
            {STEPS.map(({ key, icon: Icon }) => (
              <li key={key} className="flex min-w-0 flex-col items-center gap-3 px-1.5 text-center sm:px-4">
                <Icon size={34} strokeWidth={1.4} aria-hidden="true" className="text-ihle-blue" />
                <span className="w-full hyphens-auto text-[0.8125rem] wrap-break-word leading-snug text-ihle-blue sm:text-[0.9375rem]">
                  {t(`about.solutions.steps.${key}`)}
                </span>
              </li>
            ))}
          </ol>
        </Reveal>

        <Reveal delay={0.08} className="relative isolate p-4 sm:p-6">
          <span aria-hidden="true" className="absolute left-0 top-0 -z-10 h-1/5 w-1/2 bg-ihle-blue" />
          <span aria-hidden="true" className="absolute bottom-0 right-0 -z-10 h-1/5 w-1/2 bg-ihle-blue" />
          <img
            src="/images/about/packing.webp"
            alt=""
            width="1000"
            height="667"
            loading="lazy"
            className="aspect-[4/3] w-full rounded-xl object-cover object-[12%_50%] lg:aspect-[7/8]"
          />
        </Reveal>
      </div>
    </section>
  )
}

// Four facts, each under a round icon
function AboutFacts() {
  const { t } = useTranslation()

  return (
    <section className="bg-white pb-16 lg:pb-28">
      <ul className="lp-container grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
        {FACTS.map(({ key, icon: Icon }, index) => (
          <Reveal as="li" key={key} delay={index * 0.06} className="flex min-w-0 flex-col items-center text-center">
            <span className="grid size-20 place-items-center rounded-full bg-ihle-blue text-white lg:size-28">
              <Icon size={40} strokeWidth={1.4} aria-hidden="true" />
            </span>
            <h3 className="mt-5 w-full hyphens-auto text-[1.0625rem] font-medium not-italic sm:text-xl leading-snug text-ihle-blue wrap-break-word">
              {t(`about.facts.${key}.value`)}
            </h3>
            <p className="type-body mt-1 max-w-[15rem] text-balance leading-snug!">{t(`about.facts.${key}.label`)}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  )
}

// About us page: hero with curved photo, production and range, custom solutions, four facts and the shared closing section
export default function AboutUs() {
  return (
    <div className="lp">
      <AboutHero />
      <AboutStory />
      <AboutSolutions />
      <AboutFacts />
      <PageClosing />
    </div>
  )
}
