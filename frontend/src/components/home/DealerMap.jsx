import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LocateFixed, LoaderCircle } from 'lucide-react'

// OpenFreeMap "Liberty": a modern vector map (OpenStreetMap data), free, no API key, drawn sharp on every screen
const STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'

// Escapes text for the small pieces of HTML Leaflet needs (pins, info window)
const escape = (text) =>
  String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

// A map pin (drawn in CSS, see .map-pin in global.css); variant: 'outlet' (Ihle red, pulsing), 'place' (Ihle blue),
// 'dealer' (Ihle red, still)
const pin = (variant) =>
  L.divIcon({
    className: '',
    html: `<span class="map-pin map-pin--${variant}"><span class="map-pin__pulse"></span><span class="map-pin__head"></span></span>`,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    popupAnchor: [0, -40],
    tooltipAnchor: [0, -40],
  })

// Info window of a dealer from the dealer search: name, address, phone, e-mail, website and the route
function dealerPopup(dealer, routeLabel) {
  const route = `https://www.google.com/maps/dir/?api=1&destination=${dealer.lat},${dealer.lon}`
  const lines = [dealer.name2, dealer.street, dealer.street2, `${dealer.postcode} ${dealer.city}`.trim()].filter(Boolean)
  const links = [
    dealer.phone && `<a href="tel:${escape(dealer.phone.replace(/[^\d+]/g, ''))}">${escape(dealer.phone)}</a>`,
    dealer.email && `<a href="mailto:${escape(dealer.email)}">${escape(dealer.email)}</a>`,
    dealer.website &&
      `<a href="${escape(dealer.website)}" target="_blank" rel="noopener noreferrer">${escape(dealer.website.replace(/^https?:\/\//, ''))}</a>`,
  ].filter(Boolean)
  return (
    `<p class="map-popup__title">${escape(dealer.name)}</p>` +
    lines.map((line) => `<p class="map-popup__line">${escape(line)}</p>`).join('') +
    links.map((link) => `<p class="map-popup__line map-popup__link">${link}</p>`).join('') +
    `<a class="map-popup__route" href="${route}" target="_blank" rel="noopener noreferrer">${escape(routeLabel)} →</a>`
  )
}

// Your own position: a blue dot with a soft halo
const youAreHere = L.divIcon({ className: '', html: '<span class="map-you"></span>', iconSize: [22, 22], iconAnchor: [11, 11] })

/**
 * Real, interactive map (Leaflet with the OpenFreeMap "Liberty" vector map, OpenStreetMap data).
 * - outlet = { lat, lon, name, lines: [..], routeLabel }: a red pin with an info window (address, opening hours and a
 *   link that opens the route in Google Maps)
 * - target = { lat, lon, label }: the place someone searched for; the map flies there and sets a blue pin
 * - dealers = [{ name, street, postcode, city, phone, email, website, lat, lon }]: the dealers found around the target,
 *   as red pins with an info window (dealerRouteLabel: the route link); the map shows the target and all of them
 * - selected = { index }: a dealer chosen in the list; the map flies there and opens its info window
 *   (a new object for every click, so choosing the same dealer again works)
 * - locateLabel / locateError: the "my location" button (asks the browser for the position);
 *   onLocate({ lat, lon }) is called with the position found
 * The map is only created once it scrolls into view, so no map data is requested before that.
 */
export default function DealerMap({
  target,
  dealers,
  selected,
  dealerRouteLabel,
  label,
  start,
  outlet,
  locateLabel,
  locateError,
  onLocate,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const placeRef = useRef(null)
  const youRef = useRef(null)
  const targetRef = useRef(target)
  const dealersRef = useRef({ dealers, routeLabel: dealerRouteLabel })
  const dealerLayerRef = useRef(null)
  const dealerMarkersRef = useRef([])
  // the start view and the outlet only matter when the map is created
  const setupRef = useRef({ start, outlet })
  const [locating, setLocating] = useState('idle') // 'idle' | 'busy' | 'error'

  // Shows the searched place and the dealers found around it (if the map already exists): with dealers the map
  // shows the place and all of them, without dealers it flies to the place
  const showResults = () => {
    const map = mapRef.current
    const place = targetRef.current
    if (!map) return
    const { dealers: found, routeLabel } = dealersRef.current

    dealerLayerRef.current?.remove()
    dealerLayerRef.current = null
    dealerMarkersRef.current = []
    if (found?.length) {
      dealerMarkersRef.current = found.map((dealer) =>
        L.marker([dealer.lat, dealer.lon], { icon: pin('dealer'), title: dealer.name }).bindPopup(dealerPopup(dealer, routeLabel), {
          className: 'map-popup',
          closeButton: true,
          maxWidth: 260,
        }),
      )
      dealerLayerRef.current = L.layerGroup(dealerMarkersRef.current).addTo(map)
    }

    placeRef.current?.remove()
    placeRef.current = null
    if (!place) return
    placeRef.current = L.marker([place.lat, place.lon], { icon: pin('place'), keyboard: false })
      .addTo(map)
      .bindTooltip(escape(place.label), { direction: 'top', className: 'map-tooltip' })
    if (found?.length) {
      const points = [[place.lat, place.lon], ...found.map((dealer) => [dealer.lat, dealer.lon])]
      map.flyToBounds(points, { padding: [48, 48], maxZoom: 14, duration: 1.2 })
    } else {
      map.flyTo([place.lat, place.lon], 12, { duration: 1.2 })
    }
  }

  // Create the map when the section becomes visible
  useEffect(() => {
    const container = containerRef.current
    // Leaflet only notices a change of the window size. The box can also grow on its own (on the contact page it
    // stretches to the height of the cards beside it), so the map is told about every size change of its box;
    // otherwise the map picture keeps its first size and the rest of the box stays empty.
    let frame = 0
    const resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => mapRef.current?.invalidateSize())
    })
    resizeObserver.observe(container)

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || mapRef.current) return
        observer.disconnect()
        const { start: view, outlet: shop } = setupRef.current
        // Zoom with the buttons; the mouse wheel keeps scrolling the page. Dragging moves the map.
        const map = L.map(container, { ...view, minZoom: 5, maxZoom: 18, scrollWheelZoom: false, zoomControl: false, dragging: true })
        L.control.zoom({ position: 'topleft', zoomInText: '+', zoomOutText: '−' }).addTo(map)
        maplibreGL({ style: STYLE, attribution: ATTRIBUTION }).addTo(map)

        if (shop) {
          const route = `https://www.google.com/maps/dir/?api=1&destination=${shop.lat},${shop.lon}`
          L.marker([shop.lat, shop.lon], { icon: pin('outlet'), title: shop.name })
            .addTo(map)
            .bindPopup(
              `<p class="map-popup__title">${escape(shop.name)}</p>` +
                shop.lines.map((line) => `<p class="map-popup__line">${escape(line)}</p>`).join('') +
                `<a class="map-popup__route" href="${route}" target="_blank" rel="noopener noreferrer">${escape(shop.routeLabel)} →</a>`,
              { className: 'map-popup', closeButton: true, maxWidth: 260 },
            )
        }
        mapRef.current = map
        showResults()
      },
      { rootMargin: '200px' },
    )
    observer.observe(container)

    return () => {
      observer.disconnect()
      resizeObserver.disconnect()
      cancelAnimationFrame(frame)
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    targetRef.current = target
    dealersRef.current = { dealers, routeLabel: dealerRouteLabel }
    showResults()
  }, [target, dealers, dealerRouteLabel])

  // A dealer chosen in the list: fly there, then open its info window
  useEffect(() => {
    const map = mapRef.current
    const marker = selected && dealerMarkersRef.current[selected.index]
    if (!map || !marker) return
    map.once('moveend', () => marker.openPopup())
    map.flyTo(marker.getLatLng(), 15, { duration: 1 })
  }, [selected])

  // "My location": asks the browser for the position and flies there
  const locate = () => {
    const map = mapRef.current
    if (!map || !navigator.geolocation) {
      setLocating('error')
      return
    }
    setLocating('busy')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        youRef.current?.remove()
        youRef.current = L.marker([coords.latitude, coords.longitude], { icon: youAreHere, keyboard: false }).addTo(map)
        map.flyTo([coords.latitude, coords.longitude], 11, { duration: 1.2 })
        setLocating('idle')
        onLocate?.({ lat: coords.latitude, lon: coords.longitude })
      },
      () => setLocating('error'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }

  return (
    <div className="relative size-full">
      {/* isolate: keeps Leaflet's internal z-indexes below the header and menus */}
      <div ref={containerRef} role="region" aria-label={label} className="dealer-map isolate size-full" />
      <button
        type="button"
        onClick={locate}
        disabled={locating === 'busy'}
        className="absolute right-3 top-3 z-[500] inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-ihle-blue shadow-[0_6px_18px_-8px_rgb(22_53_91/0.45)] transition-colors hover:bg-ihle-mist"
      >
        {locating === 'busy' ? (
          <LoaderCircle size={16} strokeWidth={2} aria-hidden="true" className="animate-spin" />
        ) : (
          <LocateFixed size={16} strokeWidth={2} aria-hidden="true" />
        )}
        {locateLabel}
      </button>
      <p aria-live="polite" className="sr-only">
        {locating === 'error' ? locateError : ''}
      </p>
      {locating === 'error' && (
        <p className="absolute right-3 top-15 z-[500] rounded-full bg-white px-3 py-1.5 text-xs text-[#b64558] shadow">{locateError}</p>
      )}
    </div>
  )
}
