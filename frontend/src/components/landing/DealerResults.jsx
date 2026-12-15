import { useRef, useState, useSyncExternalStore } from 'react'
import { ChevronLeft, ChevronRight, Globe, Mail, MapPin, Phone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import SortDropdown from '../products/SortDropdown.jsx'

// Rows per page: 10 to start with, 15, 20 or 30 to choose
const PAGE_SIZES = [10, 15, 20, 30]
const FIRST_PAGE_SIZE = 10

// Page numbers to show: the first three, the last two, and the current page with its neighbours ("< 1 2 3 … 9 10 >");
// on phones (compact) only the first, the last and the current page with its neighbours.
// '…' marks a gap, a gap of a single page shows that page instead
function pageList(page, pageCount, compact) {
  const ends = compact ? [1, pageCount] : [1, 2, 3, pageCount - 1, pageCount]
  const wanted = new Set([...ends, page - 1, page, page + 1])
  const pages = [...wanted].filter((number) => number >= 1 && number <= pageCount).sort((a, b) => a - b)
  return pages.flatMap((number, index) => {
    const gap = index > 0 ? number - pages[index - 1] : 1
    if (gap === 2) return [number - 1, number]
    return gap > 2 ? ['…', number] : [number]
  })
}

// Phones: true below 640 px, updated when the window size changes
const PHONE = '(max-width: 639px)'
const subscribe = (onChange) => {
  const query = window.matchMedia(PHONE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const usePhone = () => useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches)

/**
 * Page navigation below the dealers, in the look of the product list's: "1–15 of 59", rows per page and the page
 * numbers. Texts: the product list's (products.range, products.show, products.pages.*).
 */
function DealerPages({ page, pageSize, total, onPage, onPageSize }) {
  const { t } = useTranslation()
  const compact = usePhone()
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-sm text-ihle-blue">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p aria-live="polite">{t('products.range', { from, to, total })}</p>
        <SortDropdown
          label={t('products.show')}
          value={pageSize}
          options={PAGE_SIZES.map((size) => ({ value: size, label: String(size) }))}
          onChange={onPageSize}
          openUp
        />
      </div>

      {pageCount > 1 && (
        <nav aria-label={t('products.pages.label')} className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            className="page-btn"
            aria-label={t('products.pages.previous')}
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          {pageList(page, pageCount, compact).map((item, index) =>
            item === '…' ? (
              <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-ihle-muted">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                className="page-btn"
                aria-label={t('products.pages.page', { page: item })}
                aria-current={item === page ? 'page' : undefined}
                onClick={() => onPage(item)}
              >
                {item}
              </button>
            ),
          )}
          <button
            type="button"
            className="page-btn"
            aria-label={t('products.pages.next')}
            disabled={page >= pageCount}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  )
}

/**
 * The dealers found by the dealer search, in their own white panel below the search and the map:
 * the number found, one row per dealer (name, address, phone, e-mail, distance, website) and the page navigation
 * ("1–10 of 59", rows per page, < 1 2 3 … 9 10 >).
 * selectedIndex marks the dealer shown on the map; onChoose(index) shows another one (index in the whole list).
 */
export default function DealerResults({ dealers, radius, selectedIndex, onChoose }) {
  const { t, i18n } = useTranslation()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(FIRST_PAGE_SIZE)
  const panelRef = useRef(null)

  // A new search starts on page 1 (a new list is a new array)
  const [shownList, setShownList] = useState(dealers)
  if (shownList !== dealers) {
    setShownList(dealers)
    setPage(1)
  }

  // Changing the page: the top of the panel comes back into view if it scrolled away
  const goTo = (number) => {
    setPage(number)
    const panel = panelRef.current
    if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const changePageSize = (size) => {
    setPageSize(size)
    setPage(1)
  }

  const distance = new Intl.NumberFormat(i18n.resolvedLanguage, {
    maximumFractionDigits: 1,
  })
  const first = (page - 1) * pageSize
  const shown = dealers.slice(first, first + pageSize)

  return (
    <div
      ref={panelRef}
      className="dealer-results mt-12 scroll-mt-28 overflow-hidden rounded-[1.5rem] bg-white shadow-[0_20px_50px_-30px_rgb(22_53_91/0.35)] lg:mt-14"
    >
      <div className="flex items-center gap-3 border-b border-ihle-blue/10 px-5 py-4 sm:px-8 sm:py-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ihle-mist text-ihle-blue">
          <MapPin size={17} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <p aria-live="polite" className="text-base font-medium text-ihle-blue sm:text-lg">
          {dealers.length ? t('landing.dealers.found', { count: dealers.length, radius }) : t('landing.dealers.none', { radius })}
        </p>
      </div>

      {dealers.length > 0 && (
        <>
          <ul className="divide-y divide-ihle-blue/10">
            {shown.map((dealer, offset) => {
              const index = first + offset
              const active = index === selectedIndex
              return (
                <li
                  key={`${dealer.name}-${dealer.lat}-${dealer.lon}`}
                  className={`group relative grid gap-x-8 gap-y-2 px-5 py-4 transition-colors sm:px-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.3fr)_6.5rem] md:items-center ${
                    active ? 'bg-ihle-mist' : 'hover:bg-ihle-mist/60'
                  }`}
                >
                  {/* the red bar marks the dealer shown on the map */}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 w-[3px] bg-[#b64558] transition-opacity ${active ? 'opacity-100' : 'opacity-0'}`}
                  />

                  {/* name: covers the whole row (after:inset-0), so a click anywhere shows the dealer on the map */}
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onChoose(index)}
                      aria-pressed={active}
                      className="text-left text-[0.9375rem] font-medium leading-snug text-ihle-blue after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ihle-blue"
                    >
                      {dealer.name}
                    </button>
                    {dealer.name2 && <p className="text-[0.8125rem] leading-snug text-ihle-muted">{dealer.name2}</p>}
                  </div>

                  <p className="text-sm leading-relaxed text-ihle-ink">
                    {[dealer.street, dealer.street2].filter(Boolean).join(', ')}
                    <br />
                    {`${dealer.postcode} ${dealer.city}`.trim()}
                  </p>

                  <div className="relative z-10 flex min-w-0 flex-col items-start gap-1 text-sm text-ihle-ink">
                    {dealer.phone && (
                      <a
                        href={`tel:${dealer.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex items-center gap-2 hover:text-ihle-blue hover:underline"
                      >
                        <Phone size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-ihle-muted" />
                        {dealer.phone}
                      </a>
                    )}
                    {dealer.email && (
                      <a
                        href={`mailto:${dealer.email}`}
                        className="inline-flex max-w-full items-center gap-2 hover:text-ihle-blue hover:underline"
                      >
                        <Mail size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-ihle-muted" />
                        <span className="break-all">{dealer.email}</span>
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2 md:justify-end">
                    {dealer.distanceKm !== null && (
                      <span className="rounded-full bg-ihle-mist px-2.5 py-1 text-xs font-medium tabular-nums text-ihle-blue group-hover:bg-white">
                        {distance.format(dealer.distanceKm)} km
                      </span>
                    )}
                    {dealer.website ? (
                      <a
                        href={dealer.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={dealer.website.replace(/^https?:\/\//, '')}
                        aria-label={dealer.website.replace(/^https?:\/\//, '')}
                        className="relative z-10 grid size-8 place-items-center rounded-full border border-ihle-blue/15 text-ihle-blue transition-colors hover:border-ihle-blue hover:bg-ihle-blue hover:text-white"
                      >
                        <Globe size={14} strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    ) : (
                      // the same space without a website, so all distance pills line up
                      <span aria-hidden="true" className="hidden size-8 md:block" />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="border-t border-ihle-blue/10 px-5 py-4 sm:px-8">
            <DealerPages page={page} pageSize={pageSize} total={dealers.length} onPage={goTo} onPageSize={changePageSize} />
          </div>
        </>
      )}
    </div>
  )
}
