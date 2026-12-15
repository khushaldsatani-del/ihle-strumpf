import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Zap } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import QuickOrder from '../components/cart/QuickOrder.jsx'
import { LoadError, ProductGridSkeleton, Skeleton } from '../components/common/Loading.jsx'
import ShippingNote from '../components/common/ShippingNote.jsx'
import FilterButton from '../components/filters/FilterButton.jsx'
import FilterPanel from '../components/filters/FilterPanel.jsx'
import Pagination from '../components/products/Pagination.jsx'
import ProductCard from '../components/products/ProductCard.jsx'
import SortDropdown from '../components/products/SortDropdown.jsx'
import ViewToggle from '../components/products/ViewToggle.jsx'
import { findCategory, nameOf } from '../data/categories.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useCatalog } from '../context/CatalogContext.jsx'
import useFilters from '../hooks/useFilters.js'
import useMediaQuery from '../hooks/useMediaQuery.js'
import useListUnit from '../hooks/useListUnit.js'
import useRootFontSize from '../hooks/useRootFontSize.js'
import usePrices, { lowestPrice } from '../hooks/usePrices.js'
import { filterProducts } from '../utils/filterProducts.js'
import { productName } from '../utils/productText.js'
import { PAGE_SIZES, readStoredPageSize, readStoredView, storePageSize, storeView } from '../utils/preferences.js'

const SORTS = ['articleNo', 'name', 'price', 'size']
const STORAGE_KEY = 'ihle_filter_open' // remembers whether the filter panel is open (tablet and desktop)
const EASE = [0.22, 1, 0.36, 1]

// localStorage can be unavailable (private mode, blocked site data)
function readStoredOpen() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function storeOpen(open) {
  try {
    localStorage.setItem(STORAGE_KEY, open ? '1' : '0')
  } catch {
    // not remembered, nothing else to do
  }
}

// Gap kept free below the sidebar, and the least height it gets on a very small window
const SIDEBAR_BOTTOM_GAP = 16
const SIDEBAR_MIN_HEIGHT = 240

/**
 * The sidebar sticks below the navbar, but until it does (top of the page) it starts further down. Its height follows
 * the space left on screen below its top edge, so its own scroll area never reaches below the window and the last
 * filters can always be scrolled to, without scrolling the page first. Sets --filter-max-height on the sidebar.
 */
function useFitToScreen(ref, active) {
  useEffect(() => {
    if (!active) return undefined
    let frame = 0
    const fit = () => {
      frame = 0
      const node = ref.current
      if (!node) return
      const top = Math.max(node.getBoundingClientRect().top, 0)
      const height = Math.max(window.innerHeight - top - SIDEBAR_BOTTOM_GAP, SIDEBAR_MIN_HEIGHT)
      node.style.setProperty('--filter-max-height', `${Math.round(height)}px`)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(fit)
    }
    fit()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    // the content above can change height without a scroll (e.g. when the products have loaded)
    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [ref, active])
}

/**
 * Product list: title, filter and sort bar, the filter panel and a grid of products.
 * The filter panel opens below the "Filter" button and makes room for itself:
 * - desktop (from 1024px): sidebar on the left, the grid goes from 4 columns to 3
 * - tablet (768–1023px): narrower sidebar, the grid goes from 3 columns to 2
 * - phone: the panel opens across the full width above the products (2 columns stay)
 * The products can be shown as a grid or as a list (the two icons after "Sort by").
 * Prices and the order fields are only shown to logged-in customers (see ProductCard / OrderForm).
 */
export default function Products() {
  const { t, i18n } = useTranslation()
  const panelId = useId()
  const api = useFilters()
  const { filters, activeCount } = api
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const isTablet = useMediaQuery('(min-width: 768px)')
  const rem = useRootFontSize()
  const unit = useListUnit() // --u in styles/product-list.css
  const sideBySide = isTablet // sidebar next to the grid; below that the panel sits above the grid
  const [sidebarOpen, setSidebarOpen] = useState(readStoredOpen)
  const sidebarRef = useRef(null)
  useFitToScreen(sidebarRef, sideBySide && sidebarOpen)
  const [phoneOpen, setPhoneOpen] = useState(false)
  // Quick order by full article number (logged-in customers): closed at first, so two rows of cards still fit
  const [quickOpen, setQuickOpen] = useState(false)
  const quickId = useId()
  const { isLoggedIn } = useAuth()
  const catalog = useCatalog()
  const priceData = usePrices() // null for guests
  const [sort, setSort] = useState('articleNo')
  const [view, setView] = useState(readStoredView)
  const [pageSize, setPageSize] = useState(readStoredPageSize)
  const [searchParams, setSearchParams] = useSearchParams()
  const toolbarRef = useRef(null)
  const changeView = (next) => {
    setView(next)
    storeView(next)
  }

  const panelOpen = sideBySide ? sidebarOpen : phoneOpen
  const setPanelOpen = (open) => {
    if (sideBySide) {
      setSidebarOpen(open)
      storeOpen(open)
    } else {
      setPhoneOpen(open)
    }
  }

  // Sorting (ascending). Ties are ordered by article number.
  const text = (a, b) => a.localeCompare(b, i18n.resolvedLanguage, { numeric: true })
  const smallestSize = (product) => Math.min(...product.sizes.map((size) => parseFloat(size) || Infinity))
  const compare = {
    // by the name shown, i.e. the translated one when NAV has it
    name: (a, b) => text(productName(a, i18n.resolvedLanguage), productName(b, i18n.resolvedLanguage)),
    articleNo: (a, b) => text(a.articleNo, b.articleNo),
    size: (a, b) => smallestSize(a) - smallestSize(b),
    // only possible for logged-in customers; guests have no price data
    price: (a, b) => (priceData ? (lowestPrice(priceData, a) ?? 0) - (lowestPrice(priceData, b) ?? 0) : 0),
  }
  const products = filterProducts(catalog.products, filters).sort(
    (a, b) => compare[sort](a, b) || text(a.articleNo, b.articleNo),
  )

  // Pages: the page number is in the URL (?page=2); changing a filter starts again at page 1
  const pageCount = Math.max(1, Math.ceil(products.length / pageSize))
  const page = Math.min(Math.max(parseInt(searchParams.get('page'), 10) || 1, 1), pageCount)
  const pageItems = products.slice((page - 1) * pageSize, page * pageSize)

  const setPage = (next) =>
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous)
        if (next <= 1) params.delete('page')
        else params.set('page', String(next))
        return params
      },
      { preventScrollReset: true },
    )
  const goToPage = (next) => {
    setPage(next)
    toolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const changePageSize = (size) => {
    setPageSize(size)
    storePageSize(size)
    setPage(1)
  }
  const changeSort = (next) => {
    setSort(next)
    setPage(1)
  }

  // Title: the chosen product group (when it is the only one), else the category, else "All products"
  const category = findCategory(filters.category, catalog.categories)
  const group = filters.group.length === 1 ? category?.groups.find(({ code }) => code === filters.group[0]) : null

  // Grid of product cards; the loading placeholders use the same grid, so nothing jumps when products arrive
  const gridClass = `shop-grid grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:gap-x-8 lg:gap-y-14 ${
    sideBySide && sidebarOpen ? 'lg:grid-cols-3' : 'md:grid-cols-3 lg:grid-cols-4'
  }`

  // Sidebar width in the unit of its text, turned into px for the open/close animation, so the column always fits
  // what is in it (desktop: the compact list's unit, tablet: rem)
  const sidebarWidth = isDesktop ? 17 * unit : 15.5 * rem
  const sidebarGap = isDesktop ? 1.75 * unit : 1.25 * rem
  const panel = (
    <FilterPanel
      id={panelId}
      api={api}
      products={catalog.products}
      resultCount={products.length}
      onClose={() => setPanelOpen(false)}
      footer={!sideBySide}
    />
  )

  return (
    <div style={{ '--u': `${unit}px` }} className="shop-page mx-auto max-w-[96rem] px-4 pb-20 pt-10 sm:px-8 lg:px-16 lg:pt-5">
      <h1 className="type-page-title text-center wrap-anywhere">
        {group ? nameOf(t, group) : category ? nameOf(t, category) : t('categories.all')}
      </h1>

      {/* Filter button on the left, number of products and sorting on the right */}
      <div ref={toolbarRef} className="shop-toolbar mt-8 flex scroll-mt-28 flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:mt-2">
        {/* phones: Schnellbestellung goes below Filter (the view buttons sit next to Filter), then count and sorting */}
        <div className="flex flex-wrap items-center gap-3">
          <FilterButton open={panelOpen} count={activeCount} controls={panelId} onClick={() => setPanelOpen(!panelOpen)} />
          {isLoggedIn && (
            <button
              type="button"
              className="shop-chip"
              aria-expanded={quickOpen}
              aria-controls={quickId}
              onClick={() => setQuickOpen(!quickOpen)}
            >
              <Zap size={16} strokeWidth={1.75} aria-hidden="true" />
              {t('quickOrder.title')}
            </button>
          )}
        </div>

        <div className="shop-toolbar__right flex flex-wrap items-center justify-end gap-x-5 gap-y-3 text-sm text-heading sm:gap-x-8">
          {catalog.status === 'loading' ? (
            <Skeleton className="h-4 w-20" />
          ) : (
            <p aria-live="polite">{t('products.count', { count: products.length })}</p>
          )}
          <SortDropdown
            label={t('products.sortBy')}
            value={sort}
            options={SORTS.map((key) => ({
              value: key,
              label: t(`products.sort.${key}`),
              // guests see no prices, so they cannot sort by price either
              disabled: key === 'price' && !isLoggedIn,
              hint: key === 'price' && !isLoggedIn ? t('products.sortLoginHint') : null,
            }))}
            onChange={changeSort}
          />
          <ViewToggle view={view} onChange={changeView} />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isLoggedIn && quickOpen && (
          <motion.div
            key="quick-order"
            id={quickId}
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <div className="pt-4">
              <QuickOrder focusOnOpen />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6 md:mt-8 md:flex md:items-start lg:mt-5">
        <AnimatePresence initial={false}>
          {/* Tablet and desktop: sidebar that grows from the left and pushes the grid */}
          {sideBySide && sidebarOpen && (
            <motion.aside
              ref={sidebarRef}
              key="filter-sidebar"
              className="filter-sidebar"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: sidebarWidth + sidebarGap, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <motion.div
                style={{ width: sidebarWidth }}
                initial={{ x: -40 }}
                animate={{ x: 0 }}
                exit={{ x: -40 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                {panel}
              </motion.div>
            </motion.aside>
          )}

          {/* Phone: the panel opens downwards and pushes the products down */}
          {!sideBySide && phoneOpen && (
            <motion.div
              key="filter-stack"
              className="filter-stack overflow-hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <div className="pb-8">{panel}</div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="min-w-0 flex-1">
          {catalog.status === 'loading' ? (
            <ProductGridSkeleton count={pageSize > 8 ? 8 : pageSize} className={gridClass} />
          ) : catalog.status === 'error' ? (
            <div className="py-12">
              <LoadError text={t('products.loadError')} onRetry={catalog.reload} />
            </div>
          ) : products.length > 0 && view === 'list' ? (
            // List view: one product per row, picture on the left
            <ul className="product-list">
              {pageItems.map((product) => (
                <ProductCard key={product.id} product={product} layout="list" colors={filters.color} />
              ))}
            </ul>
          ) : products.length > 0 ? (
            <ul className={gridClass} data-orders={isLoggedIn}>
              {pageItems.map((product) => (
                <ProductCard key={product.id} product={product} colors={filters.color} />
              ))}
            </ul>
          ) : (
            <p className="py-24 text-center text-lg text-body" role="status">
              {t('products.empty')}
            </p>
          )}

          {products.length > 0 && (
            <Pagination
              page={page}
              pageSize={pageSize}
              pageSizes={PAGE_SIZES}
              total={products.length}
              onPage={goToPage}
              onPageSize={changePageSize}
            />
          )}
        </div>
      </div>
      <ShippingNote />
    </div>
  )
}
