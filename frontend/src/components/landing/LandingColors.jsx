import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import BrandText from './BrandText.jsx'
import Reveal from './Reveal.jsx'

// Colour swatches in three groups: all 22 colours of Ihle's colour range, with the shades of the old website
// (ihle-strumpf.de, Produktdetails). Names: home.colors.names.<id> in the translation files.
// light = gets a thin outline on the white page; fleck = the darker and lighter yarn of a mottled colour.
const GROUPS = [
  {
    key: 'classic',
    colors: [
      { id: 'black', hex: '#000000' },
      { id: 'marine', hex: '#242a5e' },
      { id: 'gray', hex: '#8f8f8f' },
      { id: 'anthracite', hex: '#565a5b' },
      { id: 'graphite', hex: '#746564' },
      { id: 'brown', hex: '#4c292a' },
      { id: 'white', hex: '#ffffff', light: true },
      { id: 'silver', hex: '#d3d3d3' },
      { id: 'beige', hex: '#e2cea7' },
      { id: 'nature', hex: '#f1e8d9', light: true },
      { id: 'pearl', hex: '#d6a278' },
    ],
  },
  {
    key: 'mottled',
    colors: [
      { id: 'beigeMottled', hex: '#c9b89f', fleck: ['#b39a7c', '#ddd0ba'] },
      { id: 'denimBlueMelange', hex: '#6b99ba', fleck: ['#447aa3', '#a9bac6'] },
      { id: 'lightGreyMelange', hex: '#a6a4a5', fleck: ['#8a8888', '#c6c5c5'] },
      { id: 'darkGreyMelange', hex: '#6c6968', fleck: ['#504c4b', '#8a8787'] },
    ],
  },
  {
    key: 'colourful',
    colors: [
      { id: 'yellow', hex: '#fedd02' },
      { id: 'red', hex: '#e1203e' },
      { id: 'green', hex: '#1c6434' },
      { id: 'pink', hex: '#e895b7' },
      { id: 'purple', hex: '#5d2491' },
      { id: 'turquoise', hex: '#59a5af' },
      { id: 'royalBlue', hex: '#284199' },
    ],
  },
]

// "Colours": text and button on the left, the colour swatches on the right.
export default function LandingColors() {
  const { t } = useTranslation()

  return (
    <section className="lp-section bg-white">
      <div className="lp-container grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,46.5rem)] lg:gap-14">
        <Reveal className="min-w-0">
          <p className="lp-label">{t('landing.colors.label')}</p>
          <h2 className="lp-title mt-5 max-w-[26rem]">
            {t('home.colors.subtitleLine1')} {t('home.colors.subtitleLine2')}
          </h2>
          <p className="type-body mt-5 max-w-[28rem]">
            <BrandText>{t('home.colors.text')}</BrandText>
          </p>
          <Link to="/products" className="lp-btn lp-btn--yellow mt-8">
            {t('home.colors.cta')}
            <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
          </Link>
        </Reveal>

        <Reveal
          delay={0.1}
          className="min-w-0"
        >
          {GROUPS.map(({ key, colors }, index) => (
            <div key={key} className={index > 0 ? 'mt-8 border-t border-ihle-blue/10 pt-8' : ''}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg leading-tight">{t(`landing.colors.groups.${key}`)}</h3>
                <span className="lp-caption">{t('landing.colors.tones', { count: colors.length })}</span>
              </div>
              <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-x-3 gap-y-6">
                {colors.map(({ id, hex, light, fleck }) => (
                  <li key={id} className="lp-swatch-item flex flex-col items-center">
                    <span
                      aria-hidden="true"
                      className={`lp-swatch ${light ? 'lp-swatch--light' : ''} ${fleck ? 'lp-swatch--mottled' : ''}`}
                      style={{
                        backgroundColor: hex,
                        ...(fleck && { '--fleck-dark': fleck[0], '--fleck-light': fleck[1] }),
                      }}
                    />
                    <span className="mt-2.5 text-center text-xs font-medium leading-tight text-ihle-ink">
                      {t(`home.colors.names.${id}`)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  )
}
