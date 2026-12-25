import { Router } from 'express'
import multer from 'multer'
import { gunzipSync } from 'node:zlib'
import { query } from '../../config/db.js'
import { applyImport, hasImportDetailColumns, previewImport } from '../../integrations/nav/import/applyImport.js'
import { buildOrderXml } from '../../integrations/nav/export/orderXml.js'
import { loginAllowed, loginSucceeded, requireAdmin } from '../../middleware/auth.js'
import { savePhoto } from '../photos/photoService.js'
import { clearShopCache, navDescriptions } from '../shop/shopRoutes.js'
import { checkPassword } from '../../utils/passwords.js'
import { openMails } from '../authentication/mailQueue.js'
import { lastLinks } from '../authentication/passwordLinks.js'
import { ADMIN_COOKIE, cookieOptions, createToken } from '../../utils/session.js'
import { STANDARD_VAT_RATE } from '../../utils/vat.js'
import { resetData, resetParts } from './resetData.js'

// Admin API (phase 1, Ihle's brief): log in, check imported articles, customers and orders,
// upload NAV files, download order XML. Every route except login needs an admin session.
const router = Router()

// Vercel accepts request bodies up to ~4.5 MB, so the admin panel gzips XML files before sending
// (a NAV export shrinks to about a tenth) and sends photos in small batches
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024, files: 1 } })
const photoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024, files: 20 } })
const MAX_XML_BYTES = 100 * 1024 * 1024

router.post('/login', async (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  const account = `admin:${username}`
  if (!(await loginAllowed(account, req))) return res.status(429).json({ error: 'tooManyAttempts' })

  const { rows } = await query('SELECT username, name, password_hash FROM admin_users WHERE username = $1', [username])
  // always a full password check, also for unknown names (same response time either way)
  const ok = await checkPassword(password, rows[0]?.password_hash)
  if (!ok) return res.status(401).json({ error: 'wrongCredentials' })
  await loginSucceeded(account, req)
  const user = { role: 'admin', username: rows[0].username, name: rows[0].name }
  res.cookie(ADMIN_COOKIE, createToken(user), cookieOptions())
  res.json({ user })
})

router.post('/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE, { ...cookieOptions(), maxAge: undefined })
  res.json({ ok: true })
})

router.use(requireAdmin)

router.get('/me', (req, res) => {
  res.json({ user: { username: req.admin.username, name: req.admin.name } })
})

const openMail = (mail, link) => (mail && !(link && link.source !== 'shop' && link.at > mail.at) ? mail : null)

// Everything the admin pages show, in one request. Fine for the test phase (hundreds of articles and
// customers); when the order history grows, orders move to their own paged endpoint.
router.get('/data', async (req, res) => {
  const [products, customers, orders, imports, photoStats, names, links, mails] = await Promise.all([
    // photos: the article's NAV pictures that are uploaded, in NAV's order, with a version for cache-busting
    query(
      `SELECT p.*,
              coalesce(json_agg(json_build_object('sku', v.sku, 'color', v.color, 'colorName', v.color_name, 'size', v.size,
                'price', v.price, 'price2', v.price2, 'vat', v.vat, 'blocked', v.blocked) ORDER BY v.sku)
                FILTER (WHERE v.sku IS NOT NULL), '[]') AS variants,
              (SELECT coalesce(json_agg(json_build_object('name', ph.name, 'v', floor(extract(epoch FROM ph.uploaded_at))::bigint)
                        ORDER BY pic.n), '[]')
                 FROM unnest(p.pictures) WITH ORDINALITY AS pic(file, n)
                 JOIN photos ph ON ph.name = lower(regexp_replace(pic.file, '\\.(jpe?g|png|webp|tiff?)$', '', 'i'))) AS photos
         FROM products p LEFT JOIN variants v ON v.article_no = p.article_no
        GROUP BY p.article_no ORDER BY p.article_no`,
    ),
    query('SELECT * FROM customers ORDER BY number'),
    query(
      `SELECT o.*, json_agg(json_build_object('sku', i.sku, 'amount', i.amount, 'unitPrice', i.unit_price,
              'commission', i.commission, 'vatRate', i.vat_rate) ORDER BY i.line_no) AS items
         FROM orders o JOIN order_items i ON i.order_no = o.order_no
        GROUP BY o.order_no ORDER BY o.created_at DESC`,
    ),
    // never the long lists (error_list, change_list): GET /imports/:id loads them when an import is opened
    hasImportDetailColumns().then((ready) =>
      query(
        ready
          ? `SELECT id, created_at, file_name, type, created, updated, unchanged, errors, change_summary,
                    error_list IS NOT NULL AS details_saved
               FROM import_runs ORDER BY created_at DESC LIMIT 50`
          : 'SELECT * FROM import_runs ORDER BY created_at DESC LIMIT 50',
      ),
    ),
    query(`SELECT count(*)::int AS total, max(uploaded_at) AS last FROM photos`),
    navDescriptions(),
    lastLinks(),
    openMails(),
  ])

  const body = JSON.stringify({
    // NAV's descriptions of category and product group codes (nav_ShopItemCategories/-ProductGroup.xml)
    navNames: { categories: Object.fromEntries(names.category), groups: Object.fromEntries(names.group) },
    products: products.rows.map((row) => ({
      articleNo: row.article_no,
      name: row.name,
      description: row.description,
      category: row.category,
      productGroup: row.product_group,
      material: row.material,
      unit: row.unit,
      pictures: row.pictures,
      // names and short texts from NAV's <Translations> (empty before migration 003 or with NAV's older export)
      translations: row.translations || {},
      photos: row.photos,
      variants: row.variants.map((variant) => ({ ...variant, price: Number(variant.price), price2: Number(variant.price2) })),
      blocked: row.blocked,
      source: row.source,
      updatedAt: row.updated_at,
    })),
    customers: customers.rows.map((row) => ({
      number: row.number,
      email: row.email,
      priceGroup: row.price_group,
      group: row.customer_group,
      paymentCode: row.payment_code,
      paymentMethod: row.payment_method,
      shippingAgent: row.shipping_agent,
      salesperson: row.salesperson,
      vatId: row.vat_id,
      billing: row.billing,
      shippingAddresses: row.shipping_addresses,
      hasLogin: Boolean(row.password_hash),
      // blocked by Ihle, and the last link to set a password: { at, source: 'shop' | 'admin' | 'copy' }
      accessBlocked: Boolean(row.access_blocked),
      lastLink: links.get(row.number) || null,
      // an email the customer asked for that has not gone out: { status: 'waiting' | 'failed', at }
      // (not when a link was sent or copied in the admin after it)
      openMail: openMail(mails.get(row.number), links.get(row.number)),
      source: row.source,
      updatedAt: row.updated_at,
    })),
    orders: orders.rows.map((row) => ({
      orderNo: row.order_no,
      date: row.created_at,
      customerNumber: row.customer_number,
      receiptNo: row.receipt_no,
      billing: row.billing,
      shippingAddress: row.shipping_address,
      // the customer's "Anmerkung zur Lieferung"; empty when none (and before migration 004)
      deliveryNote: row.delivery_note || '',
      shippingCost: Number(row.shipping_cost),
      // orders from before migration 004 have no rate stored; NAV's only rate then was 19 %
      items: row.items.map((item) => ({
        ...item,
        unitPrice: Number(item.unitPrice),
        vatRate: item.vatRate == null ? STANDARD_VAT_RATE : Number(item.vatRate),
      })),
      status: row.status,
    })),
    imports: imports.rows.map((row) => ({
      id: row.id,
      date: row.created_at,
      fileName: row.file_name,
      type: row.type,
      created: row.created,
      updated: row.updated,
      unchanged: row.unchanged,
      errors: row.errors,
      // counts per kind of change ({ price: 480, … }) and whether the rows were saved (runs before migration 010: no)
      summary: row.change_summary || null,
      detailsSaved: Boolean(row.details_saved),
    })),
    photoStats: photoStats.rows[0],
  })
  // The uncompressed size, so the admin panel can show real loading progress (gzip drops Content-Length)
  res.set('X-Body-Length', String(Buffer.byteLength(body))).type('json').send(body)
})

// The uploaded XML as text; gzip-compressed uploads (starting with 1f 8b) are unpacked, with a size cap
function readUpload(req) {
  if (!req.file) return null
  const buffer = req.file.buffer
  const gzipped = buffer[0] === 0x1f && buffer[1] === 0x8b
  return (gzipped ? gunzipSync(buffer, { maxOutputLength: MAX_XML_BYTES }) : buffer).toString('utf8')
}

// The original file name, without the .gz the admin panel adds when it compresses
const uploadName = (req) => req.file.originalname.replace(/\.gz$/i, '')

router.post('/import/preview', upload.single('file'), async (req, res) => {
  const xml = readUpload(req)
  if (!xml) return res.status(400).json({ error: 'noFile' })
  const result = await previewImport(xml)
  if (result.error) return res.status(400).json({ error: result.error })
  res.json(result)
})

router.post('/import/confirm', upload.single('file'), async (req, res) => {
  const xml = readUpload(req)
  if (!xml) return res.status(400).json({ error: 'noFile' })
  const result = await applyImport(xml, { fileName: uploadName(req), admin: req.admin.username })
  if (result.error) return res.status(400).json({ error: result.error })
  clearShopCache()
  res.json({ run: result.run })
})

// Deletes imported data before a fresh import: { parts, orders, password }, see resetData.js. The admin's own password
// is asked again, so an open panel alone can't empty the shop.
router.post('/reset', async (req, res) => {
  const parts = resetParts(req.body?.parts)
  if (!parts) return res.status(400).json({ error: 'nothingChosen' })
  const account = `admin:${req.admin.username}`
  if (!(await loginAllowed(account, req))) return res.status(429).json({ error: 'tooManyAttempts' })
  const { rows } = await query('SELECT password_hash FROM admin_users WHERE username = $1', [req.admin.username])
  // 400, not 401: the session is fine, only this password was wrong
  if (!(await checkPassword(String(req.body?.password || ''), rows[0]?.password_hash))) return res.status(400).json({ error: 'wrongPassword' })
  await loginSucceeded(account, req)

  const result = await resetData(parts, req.body?.orders)
  if (result.error) return res.status(409).json({ error: result.error })
  clearShopCache()
  console.warn(`Data deleted by admin "${req.admin.username}":`, JSON.stringify(result.deleted))
  res.json(result)
})

// Product photos, a few per request; each is resized and stored. Returns one result per file.
router.post('/photos', photoUpload.array('files', 20), async (req, res) => {
  const files = req.files || []
  if (!files.length) return res.status(400).json({ error: 'noFile' })
  const results = []
  for (const file of files) {
    try {
      results.push(await savePhoto(file.originalname, file.buffer))
    } catch (error) {
      // one file that can't be saved never stops the others
      console.error('Photo not saved:', error.message)
      results.push({ name: file.originalname, error: 'serverError' })
    }
  }
  clearShopCache()
  res.json({ results })
})

// What one import did, row by row: the rows that failed and the new and changed records
// (null for runs from before migration 010, which kept only the counts)
router.get('/imports/:id', async (req, res) => {
  const id = /^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : null
  if (!id) return res.status(404).json({ error: 'notFound' })
  if (!(await hasImportDetailColumns())) {
    const { rowCount } = await query('SELECT 1 FROM import_runs WHERE id = $1', [id])
    return rowCount ? res.json({ id, errors: null, changes: null }) : res.status(404).json({ error: 'notFound' })
  }
  const { rows } = await query('SELECT error_list, change_list FROM import_runs WHERE id = $1', [id])
  if (!rows[0]) return res.status(404).json({ error: 'notFound' })
  res.json({ id, errors: rows[0].error_list, changes: rows[0].change_list })
})

async function loadOrder(orderNo) {
  const { rows } = await query(
    `SELECT o.*, c.email, c.salesperson, c.vat_id,
            json_agg(json_build_object('sku', i.sku, 'amount', i.amount, 'unitPrice', i.unit_price, 'commission', i.commission)
                     ORDER BY i.line_no) AS items
       FROM orders o JOIN customers c ON c.number = o.customer_number JOIN order_items i ON i.order_no = o.order_no
      WHERE o.order_no = $1 GROUP BY o.order_no, c.number`,
    [orderNo],
  )
  return rows[0]
}

// The order as NAV's XML file, for the manual import while the shop runs on Vercel (no SFTP there)
router.get('/orders/:orderNo/xml', async (req, res) => {
  const row = await loadOrder(req.params.orderNo)
  if (!row) return res.status(404).json({ error: 'notFound' })
  const xml = buildOrderXml(
    {
      orderNo: row.order_no,
      createdAt: row.created_at,
      receiptNo: row.receipt_no,
      deliveryNote: row.delivery_note || '',
      billing: row.billing,
      shippingAddress: row.shipping_address,
      paymentCode: row.payment_code,
      shippingCost: Number(row.shipping_cost),
      items: row.items.map((item) => ({ ...item, unitPrice: Number(item.unitPrice) })),
    },
    { number: row.customer_number, email: row.email, salesperson: row.salesperson, vatId: row.vat_id },
  )
  res.type('application/xml').attachment(`${row.order_no}.xml`).send(xml)
})

router.post('/orders/:orderNo/exported', async (req, res) => {
  const { rowCount } = await query(
    "UPDATE orders SET status = 'exported', exported_at = now() WHERE order_no = $1 AND status = 'new'",
    [req.params.orderNo],
  )
  res.json({ ok: true, changed: rowCount })
})

export default router
