import { Router } from 'express'
import { query } from '../../config/db.js'
import { cleanNews } from './newsInput.js'

// News ("Aktuelles"): the admin panel writes them, the shop shows the visible ones on /news. Text only (title, text,
// optional link); the picture columns of migration 007 are no longer used.
// Public:  GET /api/shop/news
// Admin:   GET, POST /api/admin/news, PUT, DELETE /api/admin/news/:id

const NOT_MIGRATED = '42P01' // table news doesn't exist yet (migration 007 not run)

// ids are positive integers (serial); anything else would only cause a database error
const newsId = (value) => (/^\d{1,9}$/.test(value) ? Number(value) : null)

const COLUMNS = `id, to_char(published_on, 'YYYY-MM-DD') AS published_on, texts, link_url, visible, created_at, updated_at`

const toNews = (row, { admin = false } = {}) => ({
  id: row.id,
  publishedOn: row.published_on,
  texts: row.texts,
  linkUrl: row.link_url,
  ...(admin && { visible: row.visible, createdAt: row.created_at, updatedAt: row.updated_at }),
})

// The shop's list changes only when an admin saves, but every visitor of /news asks for it:
// kept in memory for 30 s and cleared at once by every change on this server
const CACHE_TTL_MS = 30_000
let shopCache = null // { at, body }
const clearNewsCache = () => {
  shopCache = null
}

// ---------- shop (public) ----------

export const shopNews = Router()

shopNews.get('/', async (req, res) => {
  if (!shopCache || Date.now() - shopCache.at > CACHE_TTL_MS) {
    let news = []
    try {
      const { rows } = await query(`SELECT ${COLUMNS} FROM news WHERE visible ORDER BY published_on DESC, id DESC LIMIT 200`)
      news = rows.map((row) => toNews(row))
    } catch (error) {
      if (error.code !== NOT_MIGRATED) throw error
    }
    shopCache = { at: Date.now(), body: JSON.stringify({ news }) }
  }
  res.set('Cache-Control', 'public, max-age=60, s-maxage=60')
  res.type('json').send(shopCache.body)
})

// ---------- admin (needs an admin session; app.js puts requireAdmin in front) ----------

export const adminNews = Router()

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

// All entries, drafts included, newest first
adminNews.get('/', async (req, res) => {
  const result = await adminQuery(res, `SELECT ${COLUMNS} FROM news ORDER BY published_on DESC, id DESC`)
  if (result) res.json({ news: result.rows.map((row) => toNews(row, { admin: true })) })
})

adminNews.post('/', async (req, res) => {
  const { value, error } = cleanNews(req.body)
  if (error) return res.status(400).json({ error })
  const result = await adminQuery(
    res,
    `INSERT INTO news (published_on, texts, link_url, visible) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [value.publishedOn, value.texts, value.linkUrl, value.visible],
  )
  if (!result) return
  clearNewsCache()
  res.status(201).json({ item: toNews(result.rows[0], { admin: true }) })
})

adminNews.put('/:id', async (req, res) => {
  const id = newsId(req.params.id)
  if (!id) return res.status(404).json({ error: 'notFound' })
  const { value, error } = cleanNews(req.body)
  if (error) return res.status(400).json({ error })
  const result = await adminQuery(
    res,
    `UPDATE news SET published_on = $2, texts = $3, link_url = $4, visible = $5, updated_at = now() WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, value.publishedOn, value.texts, value.linkUrl, value.visible],
  )
  if (!result) return
  if (!result.rows[0]) return res.status(404).json({ error: 'notFound' })
  clearNewsCache()
  res.json({ item: toNews(result.rows[0], { admin: true }) })
})

adminNews.delete('/:id', async (req, res) => {
  const id = newsId(req.params.id)
  if (!id) return res.status(404).json({ error: 'notFound' })
  const result = await adminQuery(res, 'DELETE FROM news WHERE id = $1', [id])
  if (!result) return
  if (!result.rowCount) return res.status(404).json({ error: 'notFound' })
  clearNewsCache()
  res.json({ ok: true })
})
