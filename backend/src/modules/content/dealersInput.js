// Dealer search ("Händlersuche"): checks the shop's question and cleans the old website's answer.
// For now the dealers come live from the old website's dealer service (ihle-strumpf.de/haendlersuche), as Ihle asked:
// "erstmal einfach übernehmen". When the old website is switched off, the list has to move into our own database.

// The radius choices of the old website, in km; 10 km is its default
export const DEALER_RADII = [5, 10, 20, 50]
export const DEFAULT_RADIUS = 10
// A safety limit only: the old service has none, and a 50 km radius around a big city stays well below it
export const MAX_DEALERS = 500

const number = (value) => (typeof value === 'string' && /^-?\d{1,3}(\.\d{1,12})?$/.test(value.trim()) ? Number(value) : NaN)

/** The search point and radius from the query string, or { error } when they make no sense. */
export function dealerQuery(query = {}) {
  const lat = number(query.lat)
  const lon = number(query.lon)
  if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) return { error: 'invalidPosition' }
  const radius = query.radius === undefined ? DEFAULT_RADIUS : Number(query.radius)
  if (!DEALER_RADII.includes(radius)) return { error: 'invalidRadius' }
  return { value: { lat, lon, radius } }
}

const text = (value, max = 200) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

// Only plain host names and paths become links (the old service stores e.g. "www.example.de")
function website(value) {
  const raw = text(value, 200).replace(/^https?:\/\//i, '')
  return /^[a-z0-9.-]+\.[a-z]{2,}([/?#][\w\-./?#=&%~+:]*)?$/i.test(raw) ? `https://${raw}` : ''
}

const email = (value) => {
  const raw = text(value, 200)
  return /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(raw) ? raw : ''
}

/** One dealer of the old service ({ Name, Name2, Adresse, …, lat, lng, entfernung }) in the shop's shape, or null. */
export function toDealer(row) {
  if (!row || typeof row !== 'object') return null
  const lat = Number(row.lat)
  const lon = Number(row.lng)
  const name = text(row.Name)
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return {
    name,
    name2: text(row.Name2),
    street: text(row.Adresse),
    street2: text(row.Adresse2),
    postcode: text(row.PLZ, 12),
    city: text(row.Ort),
    phone: text(row.Telefon, 40),
    email: email(row.EMail),
    website: website(row.WWW),
    lat,
    lon,
    distanceKm: Number.isFinite(Number(row.entfernung)) ? Math.round(Number(row.entfernung) * 10) / 10 : null,
  }
}

/** The whole answer of the old service: cleaned, nearest first, at most MAX_DEALERS. */
export function toDealers(rows) {
  if (!Array.isArray(rows)) return []
  return rows
    .map(toDealer)
    .filter(Boolean)
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
    .slice(0, MAX_DEALERS)
}
