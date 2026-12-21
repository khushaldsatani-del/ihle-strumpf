import { formatMoney } from './format.js'

// Texts and files for what one import did (components/ImportDetails.jsx). The rows come from
// GET /api/admin/imports/:id; how they are built: backend/src/integrations/nav/import/importChanges.js

// The admin page of a record (articles: /products/40000, customers: /customers/12345); null for code lists
export function recordPath(type, key) {
  if (type === 'items') return `/products/${String(key).replace(/\s+/g, '')}`
  if (type === 'customers') return `/customers/${encodeURIComponent(key)}`
  return null
}

// Up to this many rows are listed on the page; more are summarised and offered as a file
export const INLINE_ROWS = 10

// SKU fields: one line per SKU, summarised per article
const SKU_FIELDS = new Set(['price', 'price2', 'vat', 'blocked', 'size', 'color'])
const MONEY_FIELDS = new Set(['price', 'price2'])

const shorten = (text, max = 60) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

// One old or new value as text
export function valueText(t, field, value) {
  if (value === null || value === undefined || value === '') return '–'
  if (MONEY_FIELDS.has(field)) return formatMoney(value)
  if (field === 'blocked') return t(value ? 'import.details.yes' : 'import.details.no')
  if (field === 'vat') return `${value} %`
  return String(value)
}

const fieldLabel = (t, field) => t(`import.fields.${field}`, { defaultValue: field })

// What changed in one record, as table rows { field, part, from, to } (several per record).
// SKU fields are combined per article: "Preis VK01 · 3 SKUs · 4,70 € → 4,90 €"; other changes get one row each.
export function changeRows(t, entry) {
  if (entry.kinds.includes('noVisibleChange')) return [{ field: fieldLabel(t, 'noVisibleChange'), part: '', from: '', to: '' }]
  const byField = new Map()
  entry.lines.forEach((line) => byField.set(line.field, [...(byField.get(line.field) || []), line]))
  return [...byField].flatMap(([field, lines]) => {
    const label = fieldLabel(t, field)
    if (SKU_FIELDS.has(field)) {
      const part = lines.length === 1 ? lines[0].part : t('import.details.skus', { count: lines.length })
      const same = lines.every((line) => line.from === lines[0].from && line.to === lines[0].to)
      if (same) return [{ field: label, part, from: valueText(t, field, lines[0].from), to: valueText(t, field, lines[0].to) }]
      // different values per SKU: the range for prices, else "different" (the file has every SKU)
      const range = (values) => {
        const sorted = [...new Set(values)].sort((a, b) => a - b)
        return sorted.length === 1 ? valueText(t, field, sorted[0]) : `${valueText(t, field, sorted[0])} – ${valueText(t, field, sorted.at(-1))}`
      }
      return MONEY_FIELDS.has(field)
        ? [{ field: label, part, from: range(lines.map((line) => line.from)), to: range(lines.map((line) => line.to)) }]
        : [{ field: label, part, from: t('import.details.various'), to: t('import.details.various') }]
    }
    if (field === 'newSku') return lines.map((line) => ({ field: label, part: line.part, from: '–', to: line.to || '–' }))
    if (field === 'pictures') return [{ field: label, part: `+${lines[0].to.split(', ').length}`, from: '–', to: shorten(lines[0].to, 80) }]
    if (field === 'translations') {
      return lines.map((line) => {
        const [language, key] = line.part.split(' ')
        return { field: label, part: `${language.toUpperCase()} · ${fieldLabel(t, key === 'description' ? 'description' : key)}`, from: shorten(valueText(t, field, line.from)), to: shorten(valueText(t, field, line.to)) }
      })
    }
    if (field === 'billing') {
      return lines.map((line) => ({ field: label, part: t(`import.addressParts.${line.part}`, { defaultValue: line.part }), from: valueText(t, field, line.from), to: valueText(t, field, line.to) }))
    }
    if (field === 'shippingAddresses') return lines.map((line) => ({ field: label, part: `Nr. ${line.part}`, from: valueText(t, field, line.from), to: valueText(t, field, line.to) }))
    return [{ field: label, part: '', from: shorten(valueText(t, field, lines[0].from)), to: shorten(valueText(t, field, lines[0].to)) }]
  })
}

// A new record in one line: articles with their SKUs and VK01 price, customers with their city
export function createdInfo(t, entry) {
  if (!entry.info) return ''
  if (entry.info.skus !== undefined) {
    const [min, max] = entry.info.price || []
    const price = min === undefined ? '' : min === max ? formatMoney(min) : `${formatMoney(min)} – ${formatMoney(max)}`
    return [t('import.details.skus', { count: entry.info.skus }), price && `${t('import.fields.price')} ${price}`].filter(Boolean).join(' · ')
  }
  return entry.info.city || ''
}

// Saves rows as a CSV file Excel opens directly (semicolons as German Excel expects, BOM for the umlauts)
function saveCsv(fileName, rows) {
  const cell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
  const text = rows.map((row) => row.map(cell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}\r\n`], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

const baseName = (entry) => entry.fileName.replace(/\.xml$/i, '')

export function downloadErrors(t, entry, errors) {
  saveCsv(`${baseName(entry)}_${t('import.details.fileSuffix.errors')}_${entry.id}.csv`, [
    [t('import.errorList.entry'), t('import.errorList.value'), t('import.errorList.reason')],
    ...errors.map((error) => [error.row, error.value, t(`import.errors.${error.message}`, { defaultValue: error.message })]),
  ])
}

// The changes of one record for the file: the same change on several SKUs is one row ("Preis VK01: 4,70 € → 4,90 €"
// for 3 SKUs, listed in one cell); every other change gets its own row. [field, part, from, to]
function fileRows(t, change) {
  if (change.kinds.includes('noVisibleChange')) return [[fieldLabel(t, 'noVisibleChange'), '', '', '']]
  const groups = new Map()
  for (const line of change.lines) {
    // SKU fields: one group per field and old → new value; other lines stay single
    const key = SKU_FIELDS.has(line.field) ? `${line.field}|${line.from}|${line.to}` : `${groups.size}|single`
    if (!groups.has(key)) groups.set(key, { ...line, parts: [] })
    if (line.part) groups.get(key).parts.push(line.part)
  }
  // "fr name" → "FR · Name", "city" → "Ort", like the table on the page
  const partText = (field, part) => {
    if (field === 'translations') {
      const [language, key] = part.split(' ')
      return `${language.toUpperCase()} · ${fieldLabel(t, key)}`
    }
    if (field === 'billing') return t(`import.addressParts.${part}`, { defaultValue: part })
    return part
  }
  return [...groups.values()].map((group) => [
    fieldLabel(t, group.field),
    group.parts.length > 1 ? `${t('import.details.skus', { count: group.parts.length })}: ${group.parts.join(', ')}` : partText(group.field, group.parts[0] || ''),
    valueText(t, group.field, group.from),
    valueText(t, group.field, group.to),
  ])
}

// One block per record: number, name, kind and link on its first row only, then one row per change
export function downloadChanges(t, entry, show, changes) {
  const kind = t(`import.counts.${show}`)
  // the full admin address of each record, so the file works as a list of links too
  const linkOf = (key) => {
    const path = recordPath(entry.type, key)
    return path ? `${window.location.origin}${path}` : ''
  }
  const rows = changes.flatMap((change) => {
    const lines = change.change === 'created' ? [['', '', '', createdInfo(t, change)]] : fileRows(t, change)
    return lines.map(([field, part, from, to], index) =>
      index === 0 ? [change.key, change.name, kind, field, part, from, to, linkOf(change.key)] : ['', '', '', field, part, from, to, ''],
    )
  })
  saveCsv(`${baseName(entry)}_${t(`import.details.fileSuffix.${show}`)}_${entry.id}.csv`, [
    [t('import.details.csv.key'), t('import.details.csv.name'), t('import.details.csv.change'), t('import.details.csv.field'), t('import.details.csv.part'), t('import.details.csv.from'), t('import.details.csv.to'), t('import.details.csv.link')],
    ...rows,
  ])
}
