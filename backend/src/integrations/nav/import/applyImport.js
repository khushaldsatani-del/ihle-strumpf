import { query, transaction } from '../../../config/db.js'
import { photoName } from '../../../modules/photos/photoService.js'
import { describeChanges } from './importChanges.js'
import { parseNavXml } from './parseNavXml.js'

// Import of a NAV file: preview (what would change) and apply (save it). Both start from the same file,
// so the admin's "confirm" sends the file again; nothing is kept between the two requests.
// Rules: SKUs and pictures in the file are added or updated, never deleted (a partial file loses nothing);
// an article is blocked only when all of its SKUs are blocked. The same holds for the code lists (categories, groups).

const variantKey = (variant) =>
  `${variant.sku}|${variant.price}|${variant.price2}|${variant.blocked}|${variant.size}|${variant.color}|${variant.colorName}`

async function loadProducts(articleNos) {
  const { rows } = await query(
    `SELECT p.article_no, p.name, p.description, p.category, p.product_group, p.material, p.unit, p.pictures,
            coalesce(to_jsonb(p) -> 'translations', '{}'::jsonb) AS translations, p.blocked,
            coalesce(json_agg(json_build_object('sku', v.sku, 'color', v.color, 'size', v.size, 'price', v.price,
              'price2', v.price2, 'vat', v.vat, 'blocked', v.blocked, 'colorName', v.color_name)) FILTER (WHERE v.sku IS NOT NULL), '[]') AS variants
       FROM products p LEFT JOIN variants v ON v.article_no = p.article_no
      WHERE p.article_no = ANY($1)
      GROUP BY p.article_no`,
    [articleNos],
  )
  return new Map(rows.map((row) => [row.article_no, row]))
}

// Same translations, whatever the key order: { de: {…}, en: {…}, fr: {…} } compared language by language and
// field by field (name, description and the product details material, application, circumference, remark)
const TRANSLATION_FIELDS = ['name', 'description', 'material', 'application', 'circumference', 'remark']
const sameTranslations = (a = {}, b = {}) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => TRANSLATION_FIELDS.every((field) => (a[key]?.[field] || '') === (b[key]?.[field] || '')))
}

function productChanged(current, next) {
  if (
    current.name !== next.name ||
    current.description !== next.description ||
    current.category !== next.category ||
    current.product_group !== next.productGroup ||
    current.material !== next.material ||
    current.unit !== next.unit ||
    // pictures are only ever added, so a new name in the file is a change
    next.pictures.some((file) => !current.pictures.includes(file)) ||
    // a file without <Translations> (NAV's older export) changes nothing about them
    (Object.keys(next.translations || {}).length > 0 && !sameTranslations(current.translations, next.translations))
  )
    return true
  const stored = new Map(current.variants.map((variant) => [variant.sku, variantKey({ ...variant, price: Number(variant.price), price2: Number(variant.price2) })]))
  return next.variants.some((variant) => stored.get(variant.sku) !== variantKey(variant))
}

async function loadCustomers(numbers) {
  const { rows } = await query(
    'SELECT number, email, price_group, payment_code, billing, shipping_addresses FROM customers WHERE number = ANY($1)',
    [numbers],
  )
  return new Map(rows.map((row) => [row.number, row]))
}

const customerKey = (customer) =>
  JSON.stringify([customer.email, customer.priceGroup, customer.paymentCode, customer.billing, customer.shippingAddresses])

const storedCustomerKey = (row) =>
  JSON.stringify([row.email, row.price_group, row.payment_code, row.billing, row.shipping_addresses])

// Code lists: the file type → the kind stored in nav_codes
const CODE_KINDS = { categories: 'category', groups: 'group' }

async function loadCodes(kind) {
  const { rows } = await query('SELECT code, description FROM nav_codes WHERE kind = $1', [kind])
  return new Map(rows.map((row) => [row.code, row.description]))
}

async function saveCodes(client, kind, records) {
  await client.query(
    `INSERT INTO nav_codes (kind, code, description, updated_at)
     SELECT $1, r.code, r.description, now() FROM jsonb_to_recordset($2::jsonb) AS r(code text, description text)
     ON CONFLICT (kind, code) DO UPDATE SET description = EXCLUDED.description, updated_at = now()`,
    [kind, JSON.stringify(records)],
  )
}

// What the file would change, without saving anything.
// details: also what changed in each record (for the import history; only applyImport asks for it)
export async function previewImport(xml, { details = false } = {}) {
  const parsed = parseNavXml(xml)
  if (!parsed.type) return { error: parsed.error }

  const diff = { created: [], updated: [], unchanged: [] }
  let existing
  if (parsed.type === 'items') {
    existing = await loadProducts(parsed.records.map((record) => record.articleNo))
    for (const record of parsed.records) {
      const current = existing.get(record.articleNo)
      if (!current) diff.created.push(record)
      else if (productChanged(current, record)) diff.updated.push(record)
      else diff.unchanged.push(record)
    }
  } else if (CODE_KINDS[parsed.type]) {
    existing = await loadCodes(CODE_KINDS[parsed.type])
    for (const record of parsed.records) {
      if (!existing.has(record.code)) diff.created.push(record)
      else if (existing.get(record.code) !== record.description) diff.updated.push(record)
      else diff.unchanged.push(record)
    }
  } else {
    existing = await loadCustomers(parsed.records.map((record) => record.number))
    for (const record of parsed.records) {
      const current = existing.get(record.number)
      if (!current) diff.created.push(record)
      else if (storedCustomerKey(current) !== customerKey(record)) diff.updated.push(record)
      else diff.unchanged.push(record)
    }
  }
  // For products: how many of their listed pictures are already uploaded (only those articles show in the shop)
  if (parsed.type === 'items') {
    const stems = [...new Set(parsed.records.flatMap((record) => record.pictures.map(photoName)))]
    const { rows } = await query('SELECT name FROM photos WHERE name = ANY($1)', [stems])
    const uploaded = new Set(rows.map((row) => row.name))
    for (const record of parsed.records) record.photoCount = record.pictures.filter((file) => uploaded.has(photoName(file))).length
  }
  const result = { type: parsed.type, rowCount: parsed.rowCount, errors: parsed.errors, diff }
  if (details) result.changes = describeChanges(parsed.type, diff, existing)
  return result
}

// Whether migration 003 (products.translations) has run; until then imports save everything except translations
let translationsColumn = null
async function hasTranslationsColumn(client) {
  if (translationsColumn === null) {
    const { rows } = await client.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'translations'`,
    )
    translationsColumn = rows.length > 0
  }
  return translationsColumn
}

async function saveProducts(client, records) {
  const withTranslations = await hasTranslationsColumn(client)
  const products = records.map((record) => ({
    article_no: record.articleNo,
    name: record.name,
    description: record.description,
    category: record.category,
    product_group: record.productGroup,
    material: record.material,
    unit: record.unit,
    pictures: record.pictures,
    translations: record.translations || {},
  }))
  await client.query(
    `INSERT INTO products (article_no, name, description, category, product_group, material, unit, pictures, source, updated_at)
     SELECT r.article_no, r.name, r.description, r.category, r.product_group, r.material, r.unit,
            ARRAY(SELECT jsonb_array_elements_text(r.pictures)), 'import', now()
       FROM jsonb_to_recordset($1::jsonb) AS r(article_no text, name text, description text, category text,
            product_group text, material text, unit text, pictures jsonb)
     ON CONFLICT (article_no) DO UPDATE SET
       name = EXCLUDED.name, description = EXCLUDED.description, category = EXCLUDED.category,
       product_group = EXCLUDED.product_group, material = EXCLUDED.material, unit = EXCLUDED.unit,
       pictures = products.pictures || ARRAY(SELECT p FROM unnest(EXCLUDED.pictures) AS p WHERE p <> ALL (products.pictures)),
       source = 'import', updated_at = now()`,
    [JSON.stringify(products)],
  )
  if (withTranslations) {
    // a file without <Translations> (NAV's older export) keeps the translations already stored
    await client.query(
      `UPDATE products p SET translations = r.translations
         FROM jsonb_to_recordset($1::jsonb) AS r(article_no text, translations jsonb)
        WHERE p.article_no = r.article_no AND r.translations <> '{}'::jsonb`,
      [JSON.stringify(products.map(({ article_no, translations }) => ({ article_no, translations })))],
    )
  }

  const variants = records.flatMap((record) => record.variants.map((variant) => ({ ...variant, article_no: record.articleNo })))
  await client.query(
    `INSERT INTO variants (sku, article_no, color, color_name, size, price, price2, vat, blocked, updated_at)
     SELECT r.sku, r.article_no, r.color, coalesce(r."colorName", ''), r.size, r.price, r.price2, r.vat, r.blocked, now()
       FROM jsonb_to_recordset($1::jsonb) AS r(sku text, article_no text, color text, "colorName" text, size text,
            price numeric, price2 numeric, vat text, blocked boolean)
     ON CONFLICT (sku) DO UPDATE SET
       article_no = EXCLUDED.article_no, color = EXCLUDED.color, color_name = EXCLUDED.color_name,
       size = EXCLUDED.size, price = EXCLUDED.price,
       price2 = EXCLUDED.price2, vat = EXCLUDED.vat, blocked = EXCLUDED.blocked, updated_at = now()`,
    [JSON.stringify(variants)],
  )

  await client.query(
    `UPDATE products p SET blocked = sub.all_blocked
       FROM (SELECT article_no, bool_and(blocked) AS all_blocked FROM variants WHERE article_no = ANY($1) GROUP BY article_no) sub
      WHERE p.article_no = sub.article_no`,
    [records.map((record) => record.articleNo)],
  )
}

async function saveCustomers(client, records) {
  const customers = records.map((record) => ({
    number: record.number,
    email: record.email,
    price_group: record.priceGroup,
    customer_group: record.group,
    payment_code: record.paymentCode,
    payment_method: record.paymentMethod,
    shipping_agent: record.shippingAgent,
    billing: record.billing,
    shipping_addresses: record.shippingAddresses,
  }))
  // The shop password is never touched by an import
  await client.query(
    `INSERT INTO customers (number, email, price_group, customer_group, payment_code, payment_method, shipping_agent,
                            billing, shipping_addresses, source, updated_at)
     SELECT r.number, r.email, r.price_group, r.customer_group, r.payment_code, r.payment_method, r.shipping_agent,
            r.billing, r.shipping_addresses, 'import', now()
       FROM jsonb_to_recordset($1::jsonb) AS r(number text, email text, price_group text, customer_group text,
            payment_code text, payment_method text, shipping_agent text, billing jsonb, shipping_addresses jsonb)
     ON CONFLICT (number) DO UPDATE SET
       email = EXCLUDED.email, price_group = EXCLUDED.price_group, customer_group = EXCLUDED.customer_group,
       payment_code = EXCLUDED.payment_code, payment_method = EXCLUDED.payment_method,
       shipping_agent = EXCLUDED.shipping_agent, billing = EXCLUDED.billing,
       shipping_addresses = EXCLUDED.shipping_addresses, source = 'import', updated_at = now()`,
    [JSON.stringify(customers)],
  )
}

// At most this many error rows are kept per run (a completely wrong file could have thousands)
const MAX_STORED_ERRORS = 500

// Whether migration 010 (import_runs.error_list, change_list, change_summary) has run. Only "yes" is remembered,
// so a server that started before the migration picks the columns up without a restart.
let detailColumns = false
export async function hasImportDetailColumns(db = { query }) {
  if (!detailColumns) {
    const { rows } = await db.query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'import_runs' AND column_name = 'change_summary'`,
    )
    detailColumns = rows.length > 0
  }
  return detailColumns
}

// The run as the admin panel gets it back (never the long lists)
const RUN_COLUMNS = 'id, created_at, file_name, type, created, updated, unchanged, errors, admin'

// Saves the file's new and changed records in one transaction and logs the run
export async function applyImport(xml, { fileName, admin }) {
  const preview = await previewImport(xml, { details: true })
  if (preview.error) return preview

  const changed = [...preview.diff.created, ...preview.diff.updated]
  const run = await transaction(async (client) => {
    if (changed.length) {
      if (preview.type === 'items') await saveProducts(client, changed)
      else if (CODE_KINDS[preview.type]) await saveCodes(client, CODE_KINDS[preview.type], changed)
      else await saveCustomers(client, changed)
    }
    const values = [fileName, preview.type, preview.diff.created.length, preview.diff.updated.length, preview.diff.unchanged.length, preview.errors.length, admin]
    // What the import did, row by row (migration 010), so the admin panel can show it later; capped, the counts stay exact
    const { rows } = (await hasImportDetailColumns(client))
      ? await client.query(
          `INSERT INTO import_runs (file_name, type, created, updated, unchanged, errors, admin, error_list, change_list, change_summary)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING ${RUN_COLUMNS}`,
          [
            ...values,
            JSON.stringify(preview.errors.slice(0, MAX_STORED_ERRORS)),
            JSON.stringify(preview.changes.list),
            JSON.stringify(preview.changes.summary),
          ],
        )
      : await client.query(
          `INSERT INTO import_runs (file_name, type, created, updated, unchanged, errors, admin)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${RUN_COLUMNS}`,
          values,
        )
    return rows[0]
  })
  // the change details are stored with the run, not sent back
  const answer = { ...preview, run }
  delete answer.changes
  return answer
}
