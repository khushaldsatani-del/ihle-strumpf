import { Router } from 'express'
import { dealerQuery, toDealers } from './dealersInput.js'

// Dealer search ("Händlersuche") with a radius, public:
//   GET /api/shop/dealers?lat=50.67&lon=13.11&radius=10   →   { dealers: [{ name, street, postcode, city, …, distanceKm }] }
// The dealers come live from the old website's dealer service (its browser script can't be called from the shop,
// so the backend asks for the shop). Nothing is stored apart from a short memory cache.

// DEALER_API_URL: the service's new address once www.ihle-strumpf.de shows this shop (e.g. on alt.ihle-strumpf.de)
const SOURCE = process.env.DEALER_API_URL || 'https://www.ihle-strumpf.de/haendlersuche/address_api.php'
const TIMEOUT_MS = 8000

// Same place and radius again (people often search twice): answered from memory for 10 minutes
const CACHE_TTL_MS = 10 * 60_000
const CACHE_MAX = 500
const cache = new Map() // key → { at, dealers }

async function fetchDealers({ lat, lon, radius }) {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)},${radius}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.dealers

  const params = new URLSearchParams({ lat: String(lat), lng: String(lon), umkreis: String(radius), limit: '10000' })
  const response = await fetch(`${SOURCE}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: 'application/json' } })
  if (!response.ok) throw new Error(`Dealer service answered ${response.status}`)
  const dealers = toDealers(await response.json())

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value) // the oldest entry
  cache.set(key, { at: Date.now(), dealers })
  return dealers
}

export const shopDealers = Router()

shopDealers.get('/', async (req, res) => {
  const { value, error } = dealerQuery(req.query)
  if (error) return res.status(400).json({ error })
  try {
    const dealers = await fetchDealers(value)
    res.set('Cache-Control', 'public, max-age=300, s-maxage=300')
    res.json({ dealers })
  } catch (failure) {
    console.error('Dealer search failed:', failure.message)
    res.status(502).json({ error: 'unavailable' })
  }
})
