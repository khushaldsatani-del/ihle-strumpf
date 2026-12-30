import compression from 'compression'
import cookieParser from 'cookie-parser'
import express from 'express'
import { requireAdmin } from './middleware/auth.js'
import adminRoutes from './modules/admin/adminRoutes.js'
import { adminAccess, shopAccess } from './modules/authentication/accessRoutes.js'
import adminPassword from './modules/authentication/adminPassword.js'
import { shopDealers } from './modules/content/dealersRoutes.js'
import { adminJobs, shopJobs } from './modules/content/jobsRoutes.js'
import { adminNews, shopNews } from './modules/content/newsRoutes.js'
import photoRoutes from './modules/photos/photoRoutes.js'
import shopRoutes from './modules/shop/shopRoutes.js'
import { isDraining } from './utils/lifecycle.js'

// Whether a JSON body holds the NUL character anywhere (in a value or a key). PostgreSQL can't store it in text,
// so such a request would end in a database error; it is refused up front as a bad request instead.
function hasNul(value) {
  if (typeof value === 'string') return value.includes('\u0000')
  if (Array.isArray(value)) return value.some(hasNul)
  if (value && typeof value === 'object') return Object.entries(value).some(([key, item]) => key.includes('\u0000') || hasNul(item))
  return false
}

// The Express app, started by server.js (locally and on Render)
const app = express()

app.disable('x-powered-by')
// Behind Render's proxy: trust exactly that one hop (https flag, client address for the login limiter).
// Shop and admin reach the backend through Vercel's /api rewrite, so the address seen here is Vercel's;
// the limiter keys include the customer number, so lockouts still work per account.
app.set('trust proxy', 1)
// JSON answers (e.g. the 3,800 customers for the admin panel) shrink to a fraction; photos are already compressed
app.use(compression({ filter: (req, res) => !req.path.startsWith('/api/photos') && compression.filter(req, res) }))
app.use(express.json({ limit: '1mb' }))
app.use((req, res, next) => (hasNul(req.body) || hasNul(req.query) ? res.status(400).json({ error: 'badRequest' }) : next()))
app.use(cookieParser())

// While this process shuts down, keep-alive connections close after their request, and the health check
// tells the load balancer to send nothing new here
app.use((req, res, next) => {
  if (isDraining()) res.set('Connection', 'close')
  next()
})
app.get('/api/health', (req, res) => (isDraining() ? res.status(503).json({ ok: false }) : res.json({ ok: true })))
app.use('/api/photos', photoRoutes)
// News ("Aktuelles"): public list for the shop, editing only with an admin session
app.use('/api/shop/news', shopNews)
// Training & jobs ("Ausbildung & Jobs"): public list for the shop, editing only with an admin session
app.use('/api/shop/jobs', shopJobs)
// Dealer search with a radius: asks the old website's dealer service (no data stored here)
app.use('/api/shop/dealers', shopDealers)
// Customer number → password or link by email, and setting the password with that link
app.use('/api/shop/access', shopAccess)
app.use('/api/shop', shopRoutes)
app.use('/api/admin/news', requireAdmin, adminNews)
app.use('/api/admin/jobs', requireAdmin, adminJobs)
app.use('/api/admin/access', requireAdmin, adminAccess)
// "Forgot password?" of the admin panel: works without a login
app.use('/api/admin/password', adminPassword)
app.use('/api/admin', adminRoutes)

app.use('/api', (req, res) => res.status(404).json({ error: 'notFound' }))

// Express 5 passes errors from async routes here; details stay in the server log, never in the response
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'tooLarge' })
  if (error.code === 'LIMIT_FILE_COUNT') return res.status(413).json({ error: 'tooManyFiles' })
  if (error.code === 'ERR_BUFFER_TOO_LARGE' || error.code === 'Z_DATA_ERROR') return res.status(400).json({ error: 'invalidXml' })
  // Request errors from express.json (body over 1 MB, broken JSON): the client's fault, so 4xx, not a server error
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'tooLarge' })
  if (error.expose && error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: 'badRequest' })
  console.error(error)
  res.status(500).json({ error: 'serverError' })
})

export default app
