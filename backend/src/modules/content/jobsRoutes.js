import { Router } from 'express'
import { query } from '../../config/db.js'
import { cleanJob, cleanJobSettings } from './jobsInput.js'

// Training & jobs ("Ausbildung & Jobs bei Ihle"): the admin panel writes them, the shop shows the visible ones on
// /jobs, together with the page settings (application e-mail, training flyer link).
// Public:  GET /api/shop/jobs
// Admin:   GET, POST /api/admin/jobs, PUT /api/admin/jobs/settings, PUT, DELETE /api/admin/jobs/:id

const NOT_MIGRATED = '42P01' // table jobs / job_settings doesn't exist yet (migration 008 not run)

// ids are positive integers (serial); anything else would only cause a database error
const jobId = (value) => (/^\d{1,9}$/.test(value) ? Number(value) : null)

const COLUMNS = 'id, category, texts, visible, sort_order, created_at, updated_at'
// apprenticeships first, then jobs; inside a category by sort order
const ORDER = `ORDER BY category = 'job', sort_order, id`
const EMPTY_SETTINGS = { email: '', flyerUrl: '' }

const toJob = (row, { admin = false } = {}) => ({
  id: row.id,
  category: row.category,
  texts: row.texts,
  ...(admin && { visible: row.visible, sortOrder: row.sort_order, createdAt: row.created_at, updatedAt: row.updated_at }),
})
const toSettings = (row) => (row ? { email: row.email, flyerUrl: row.flyer_url } : EMPTY_SETTINGS)

// The shop's page changes only when an admin saves, but every visitor of /jobs asks for it:
// kept in memory for 30 s and cleared at once by every change on this server
const CACHE_TTL_MS = 30_000
let shopCache = null // { at, body }
const clearJobsCache = () => {
  shopCache = null
}

// ---------- shop (public) ----------

export const shopJobs = Router()

shopJobs.get('/', async (req, res) => {
  if (!shopCache || Date.now() - shopCache.at > CACHE_TTL_MS) {
    let jobs = []
    let settings = EMPTY_SETTINGS
    try {
      const [list, page] = await Promise.all([
        query(`SELECT ${COLUMNS} FROM jobs WHERE visible ${ORDER} LIMIT 200`),
        query('SELECT email, flyer_url FROM job_settings WHERE id = 1'),
      ])
      jobs = list.rows.map((row) => toJob(row))
      settings = toSettings(page.rows[0])
    } catch (error) {
      if (error.code !== NOT_MIGRATED) throw error
    }
    shopCache = { at: Date.now(), body: JSON.stringify({ jobs, settings }) }
  }
  // browsers always ask again (an admin change shows on the next visit); the edge (Vercel) keeps it 30 s
  res.set('Cache-Control', 'public, max-age=0, s-maxage=30')
  res.type('json').send(shopCache.body)
})

// ---------- admin (needs an admin session; app.js puts requireAdmin in front) ----------

export const adminJobs = Router()

// A missing table is shown as a hint in the admin panel, not as a server error
async function adminQuery(res, sql, params) {
  try {
    return await query(sql, params)
  } catch (error) {
    if (error.code !== NOT_MIGRATED) throw error
    res.status(503).json({ error: 'notMigrated' })
    return null
  }
}

// All entries, hidden ones included, and the page settings
adminJobs.get('/', async (req, res) => {
  const list = await adminQuery(res, `SELECT ${COLUMNS} FROM jobs ${ORDER}`)
  if (!list) return
  const page = await adminQuery(res, 'SELECT email, flyer_url FROM job_settings WHERE id = 1')
  if (!page) return
  res.json({ jobs: list.rows.map((row) => toJob(row, { admin: true })), settings: toSettings(page.rows[0]) })
})

// Before /:id, so "settings" is never taken for an id
adminJobs.put('/settings', async (req, res) => {
  const { value, error } = cleanJobSettings(req.body)
  if (error) return res.status(400).json({ error })
  const result = await adminQuery(
    res,
    `INSERT INTO job_settings (id, email, flyer_url) VALUES (1, $1, $2)
     ON CONFLICT (id) DO UPDATE SET email = $1, flyer_url = $2, updated_at = now()
     RETURNING email, flyer_url`,
    [value.email, value.flyerUrl],
  )
  if (!result) return
  clearJobsCache()
  res.json({ settings: toSettings(result.rows[0]) })
})

// Without a sort order a new entry goes to the end of its category
adminJobs.post('/', async (req, res) => {
  const { value, error } = cleanJob(req.body)
  if (error) return res.status(400).json({ error })
  const result = await adminQuery(
    res,
    `INSERT INTO jobs (category, texts, visible, sort_order)
     VALUES ($1, $2, $3, COALESCE($4, (SELECT COALESCE(max(sort_order), 0) + 10 FROM jobs WHERE category = $1)))
     RETURNING ${COLUMNS}`,
    [value.category, value.texts, value.visible, value.sortOrder],
  )
  if (!result) return
  clearJobsCache()
  res.status(201).json({ item: toJob(result.rows[0], { admin: true }) })
})

adminJobs.put('/:id', async (req, res) => {
  const id = jobId(req.params.id)
  if (!id) return res.status(404).json({ error: 'notFound' })
  const { value, error } = cleanJob(req.body)
  if (error) return res.status(400).json({ error })
  const result = await adminQuery(
    res,
    `UPDATE jobs SET category = $2, texts = $3, visible = $4, sort_order = COALESCE($5, sort_order), updated_at = now()
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, value.category, value.texts, value.visible, value.sortOrder],
  )
  if (!result) return
  if (!result.rows[0]) return res.status(404).json({ error: 'notFound' })
  clearJobsCache()
  res.json({ item: toJob(result.rows[0], { admin: true }) })
})

adminJobs.delete('/:id', async (req, res) => {
  const id = jobId(req.params.id)
  if (!id) return res.status(404).json({ error: 'notFound' })
  const result = await adminQuery(res, 'DELETE FROM jobs WHERE id = $1', [id])
  if (!result) return
  if (!result.rowCount) return res.status(404).json({ error: 'notFound' })
  clearJobsCache()
  res.json({ ok: true })
})
