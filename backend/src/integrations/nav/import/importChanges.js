// What an import changes, record by record, for the import history in the admin panel.
// No database here (the stored rows are passed in), so the unit tests can use it.
//
// One entry per new or changed record:
//   { key: "40 000", name: "Diabetiker Socke klassisch", change: "updated", kinds: ["price", "translations"],
//     lines: [{ field: "price", part: "40 000 001 12", from: 4.7, to: 4.9 }, { field: "translations", part: "fr name", from: "…", to: "…" }] }
// New records: change "created", no lines, plus a short info (articles: number of SKUs and the VK01 price range).
// kinds says which kinds of change a record has (for the summary counts); lines hold old → new for the list download.

const text = (value) => (value === undefined || value === null ? '' : String(value))
const sameText = (a, b) => text(a) === text(b)
const money = (value) => (value === undefined || value === null || value === '' ? null : Number(value))

// Article fields compared one to one (stored column → field of the parsed record)
const PRODUCT_FIELDS = [
  ['name', 'name'],
  ['description', 'description'],
  ['category', 'category'],
  ['product_group', 'productGroup'],
  ['material', 'material'],
  ['unit', 'unit'],
]

// SKU fields: field name → how the stored and the new value are compared and written
const VARIANT_FIELDS = [
  ['price', (variant) => money(variant.price)],
  ['price2', (variant) => money(variant.price2)],
  ['vat', (variant) => text(variant.vat)],
  ['blocked', (variant) => Boolean(variant.blocked)],
  ['size', (variant) => text(variant.size)],
  ['color', (variant) => `${text(variant.color)} ${text(variant.colorName)}`.trim()],
]

const TRANSLATION_FIELDS = ['name', 'description', 'material', 'application', 'circumference', 'remark']

// current: the stored article as loaded in applyImport.js (variants with price, price2, vat, …); next: the parsed record
export function productChanges(current, next) {
  const lines = []
  for (const [column, field] of PRODUCT_FIELDS) {
    if (!sameText(current[column], next[field])) lines.push({ field, from: text(current[column]), to: text(next[field]) })
  }

  const addedPictures = next.pictures.filter((file) => !current.pictures.includes(file))
  if (addedPictures.length) lines.push({ field: 'pictures', from: '', to: addedPictures.join(', ') })

  // A file without <Translations> keeps the stored ones (applyImport.js), so it changes nothing here either
  if (Object.keys(next.translations || {}).length) {
    const languages = new Set([...Object.keys(current.translations || {}), ...Object.keys(next.translations)])
    for (const language of [...languages].sort()) {
      for (const field of TRANSLATION_FIELDS) {
        const from = text(current.translations?.[language]?.[field])
        const to = text(next.translations[language]?.[field])
        if (from !== to) lines.push({ field: 'translations', part: `${language} ${field}`, from, to })
      }
    }
  }

  const stored = new Map(current.variants.map((variant) => [variant.sku, variant]))
  for (const variant of next.variants) {
    const old = stored.get(variant.sku)
    if (!old) {
      lines.push({ field: 'newSku', part: variant.sku, from: '', to: [variant.colorName, variant.size].filter(Boolean).join(', ') })
      continue
    }
    for (const [field, read] of VARIANT_FIELDS) {
      const from = read(old)
      const to = read(variant)
      if (from !== to) lines.push({ field, part: variant.sku, from, to })
    }
  }
  return lines
}

const ADDRESS_FIELDS = ['company', 'firstName', 'lastName', 'street', 'postcode', 'city', 'country', 'phone']
const addressText = (address) =>
  address ? [address.company, [address.firstName, address.lastName].filter(Boolean).join(' '), address.street, `${text(address.postcode)} ${text(address.city)}`.trim(), address.country, address.phone].filter(Boolean).join(', ') : ''

// Customer fields compared one to one (stored column → field of the parsed record → name in the history)
const CUSTOMER_FIELDS = [
  ['email', 'email', 'email'],
  ['price_group', 'priceGroup', 'priceGroup'],
  ['customer_group', 'group', 'customerGroup'],
  ['payment_code', 'paymentCode', 'paymentCode'],
  ['payment_method', 'paymentMethod', 'paymentMethod'],
  ['shipping_agent', 'shippingAgent', 'shippingAgent'],
]

// current: the stored customer row; next: the parsed record. Addresses are compared field by field, so the order of the
// fields inside the stored address makes no difference.
export function customerChanges(current, next) {
  const lines = []
  for (const [column, key, field] of CUSTOMER_FIELDS) {
    if (!sameText(current[column], next[key])) lines.push({ field, from: text(current[column]), to: text(next[key]) })
  }
  for (const field of ADDRESS_FIELDS) {
    if (!sameText(current.billing?.[field], next.billing[field])) lines.push({ field: 'billing', part: field, from: text(current.billing?.[field]), to: text(next.billing[field]) })
  }
  const oldShipping = current.shipping_addresses || []
  const count = Math.max(oldShipping.length, next.shippingAddresses.length)
  for (let index = 0; index < count; index += 1) {
    const from = oldShipping[index]
    const to = next.shippingAddresses[index]
    const same = from && to && ADDRESS_FIELDS.every((field) => sameText(from[field], to[field]))
    if (!same) lines.push({ field: 'shippingAddresses', part: String(index + 1), from: addressText(from), to: addressText(to) })
  }
  return lines
}

const priceRange = (variants) => {
  const prices = variants.map((variant) => variant.price)
  return prices.length ? [Math.min(...prices), Math.max(...prices)] : null
}

// The display name of a record of each file type
function recordName(type, record) {
  if (type === 'items') return record.name
  if (type === 'customers') return [record.billing.firstName, record.billing.lastName].filter(Boolean).join(' ')
  return record.description
}

const recordKey = (type, record) => (type === 'items' ? record.articleNo : type === 'customers' ? record.number : record.code)

// At most this many records and old → new lines per record are stored; the summary counts stay exact
export const MAX_STORED_CHANGES = 3000
const MAX_LINES_PER_RECORD = 200

// All new and changed records of one import: { list, summary }.
// existing: Map key → stored row (articles and customers) or key → description (code lists)
export function describeChanges(type, diff, existing) {
  const summary = { created: diff.created.length, updated: diff.updated.length, kinds: {} }
  const list = []

  for (const record of diff.created) {
    const entry = { key: recordKey(type, record), name: recordName(type, record), change: 'created', kinds: [], lines: [] }
    if (type === 'items') entry.info = { skus: record.variants.length, price: priceRange(record.variants) }
    if (type === 'customers') entry.info = { city: record.billing.city }
    list.push(entry)
  }

  for (const record of diff.updated) {
    const key = recordKey(type, record)
    let lines
    if (type === 'items') lines = productChanges(existing.get(key), record)
    else if (type === 'customers') lines = customerChanges(existing.get(key), record)
    else lines = [{ field: 'codeDescription', from: text(existing.get(key)), to: text(record.description) }]
    const kinds = [...new Set(lines.map((line) => line.field))]
    // A record counted as changed although no field differs (e.g. only the order inside the stored address) gets
    // its own kind, so the admin sees it instead of an empty line
    if (!kinds.length) kinds.push('noVisibleChange')
    for (const kind of kinds) summary.kinds[kind] = (summary.kinds[kind] || 0) + 1
    list.push({ key, name: recordName(type, record), change: 'updated', kinds, lines: lines.slice(0, MAX_LINES_PER_RECORD) })
  }

  return { list: list.slice(0, MAX_STORED_CHANGES), summary }
}
