import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { Skeleton } from '../common/Loading.jsx'
import { api } from '../../utils/api.js'
import { findPlace } from '../../utils/findPlace.js'
import DealerResults from './DealerResults.jsx'
import Reveal from './Reveal.jsx'

// The map library is large and the map sits at the bottom of the page, so it loads separately, and only when the
// visitor gets near it
const DealerMap = lazy(() => import('../home/DealerMap.jsx'))

// Ihle's factory outlet (Reuterweg 1, Gewerbegebiet Heinzebank, Wolkenstein) as start point of the map
const OUTLET = { lat: 50.6759, lon: 13.1168 }
const START = { center: [OUTLET.lat, OUTLET.lon], zoom: 12 }

// The radius choices of Ihle's old dealer search, in km; 10 km is preselected as there
const RADII = [5, 10, 20, 50]

// The dealers within `radius` km of a place (backend → the old website's dealer service), nearest first
const loadDealers = (place, radius) =>
  api(`/shop/dealers?lat=${place.lat.toFixed(6)}&lon=${place.lon.toFixed(6)}&radius=${radius}`).then((data) => data.dealers)

/**
 * "Find a retailer": text, place search and radius on the left, the map card on the right (factory outlet, the
 * searched place and the dealers as pins); the dealers found in their own panel below both (DealerResults).
 */
export default function LandingDealers() {
  const { t, i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const [radius, setRadius] = useState(10)
  const [target, setTarget] = useState(null)
  const [dealers, setDealers] = useState(null) // null = not searched yet
  const [selected, setSelected] = useState(null) // { index } of the dealer chosen in the list
  const [status, setStatus] = useState('idle') // 'idle' | 'loading' | 'notFound' | 'error'
  const { hash } = useLocation()
  const mapRef = useRef(null)
  const [mapNear, setMapNear] = useState(false)

  // About one screen before the map comes into view
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setMapNear(true)
        observer.disconnect()
      },
      { rootMargin: '100% 0px' },
    )
    observer.observe(mapRef.current)
    return () => observer.disconnect()
  }, [])

  // A dealer chosen in the list below: the map above scrolls into view and shows it
  const choose = (index) => {
    setSelected({ index })
    mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  // Arriving from "Find a retailer" on another page (/#haendler): scroll down here once the page has settled
  useEffect(() => {
    if (hash !== '#haendler') return undefined
    const timer = setTimeout(() => document.getElementById('haendler')?.scrollIntoView({ behavior: 'smooth' }), 150)
    return () => clearTimeout(timer)
  }, [hash])

  // Dealers around a place: the place is shown even when the dealer search fails
  const search = async (place, km) => {
    setStatus('loading')
    setTarget(place)
    setSelected(null)
    try {
      setDealers(await loadDealers(place, km))
      setStatus('idle')
    } catch {
      setDealers(null)
      setStatus('error')
    }
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed || status === 'loading') return

    setStatus('loading')
    try {
      const place = await findPlace(trimmed, i18n.resolvedLanguage)
      if (place) await search(place, radius)
      else setStatus('notFound')
    } catch {
      setStatus('error')
    }
  }

  // A new radius searches the last place again
  const chooseRadius = (km) => {
    setRadius(km)
    if (target && status !== 'loading') search(target, km)
  }

  // "My location" on the map: dealers around that position
  const onLocate = (position) => search({ ...position, label: t('landing.dealers.yourLocation') }, radius)

  const mapSkeleton = <Skeleton className="size-full rounded-none" />

  return (
    <section id="haendler" className="lp-section relative isolate overflow-clip bg-ihle-mist">
      <div className="lp-container">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal className="min-w-0">
            <p className="lp-label">{t('landing.dealers.label')}</p>
            <h2 className="lp-title mt-5 max-w-[37rem]">
              {t('home.dealers.titleLine1')} {t('home.dealers.titleHighlight')} {t('home.dealers.titleRest')}
            </h2>
            <p className="mt-5 max-w-[34rem] text-base leading-[1.65]">{t('landing.dealers.text')}</p>

            <form role="search" onSubmit={onSubmit} className="lp-search mt-8 max-w-[33rem]">
              <MapPin aria-hidden="true" size={18} strokeWidth={1.75} className="ml-3.5 shrink-0 text-ihle-blue" />
              <input
                type="search"
                value={query}
                placeholder={t('home.dealers.placeholder')}
                aria-label={t('home.dealers.placeholder')}
                autoComplete="postal-code"
                enterKeyHint="search"
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit" className="lp-btn lp-btn--yellow min-h-11 px-5 sm:px-7" disabled={status === 'loading'}>
                {t('home.dealers.button')}
              </button>
            </form>

            {/* Radius: 5, 10, 20 or 50 km */}
            <div
              role="group"
              aria-label={t('landing.dealers.radius')}
              className="mt-4 flex flex-wrap items-center gap-1.5 pl-1 sm:gap-2"
            >
              <span className="mr-0.5 text-sm font-medium text-ihle-blue sm:mr-1">{t('landing.dealers.radius')}</span>
              {RADII.map((km) => (
                <button
                  key={km}
                  type="button"
                  aria-pressed={km === radius}
                  onClick={() => chooseRadius(km)}
                  className={`min-h-9 rounded-full px-3 text-sm sm:px-3.5 font-medium transition-colors ${
                    km === radius ? 'bg-ihle-blue text-white' : 'bg-white text-ihle-blue hover:bg-white/70'
                  }`}
                >
                  {km} km
                </button>
              ))}
            </div>

            {/* Result messages (also announced to screen readers) */}
            <p aria-live="polite" className="mt-2 min-h-5 pl-1 text-sm text-[#b64558]">
              {status === 'notFound' && t('home.dealers.notFound')}
              {status === 'error' && t('home.dealers.error')}
            </p>
          </Reveal>

          <Reveal
            delay={0.1}
            className="min-w-0 overflow-hidden rounded-[1.25rem] bg-white shadow-[0_20px_50px_rgb(22_53_91/0.1)]"
          >
            <div ref={mapRef} className="aspect-[4/3.4] sm:aspect-[588/420]">
              {mapNear ? (
                <Suspense fallback={mapSkeleton}>
                  <DealerMap
                    target={target}
                    dealers={dealers}
                    selected={selected}
                    dealerRouteLabel={t('landing.dealers.route')}
                    label={t('home.dealers.mapLabel')}
                    start={START}
                    outlet={{
                      ...OUTLET,
                      name: t('landing.dealers.outlet'),
                      lines: ['Reuterweg 1 · 09429 Wolkenstein', t('footer.addressArea'), t('landing.footer.outlet')],
                      routeLabel: t('landing.dealers.route'),
                    }}
                    locateLabel={t('landing.dealers.locate')}
                    locateError={t('landing.dealers.locateError')}
                    onLocate={onLocate}
                  />
                </Suspense>
              ) : (
                mapSkeleton
              )}
            </div>
          </Reveal>
        </div>

        {dealers && status !== 'loading' && (
          <DealerResults dealers={dealers} radius={radius} selectedIndex={selected?.index} onChoose={choose} />
        )}
      </div>
    </section>
  )
}
