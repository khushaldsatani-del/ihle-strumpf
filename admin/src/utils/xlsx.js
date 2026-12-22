// A small Excel file writer (.xlsx = a zip of XML files), so no extra package is needed.
// Why not CSV: Excel turns "08340" into 8340 and long phone numbers into 4,9E+11 when it opens a CSV. Here every
// text is stored as text, so postcodes, phone and customer numbers stay exactly as they are in the database.

// Characters XML doesn't allow (stray control characters) are dropped
const escapeXml = (value) =>
  String(value)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

// 0 → A, 25 → Z, 26 → AA
export function columnLetter(index) {
  let letters = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters
  return letters
}

function cellXml(value, ref, style) {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'number') return `<c r="${ref}"${style}><v>${value}</v></c>`
  return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'

// One sheet: bold header that stays visible while scrolling, filter arrows, columns as wide as their content
function sheetXml({ header, rows }) {
  const all = [header, ...rows]
  const range = `A1:${columnLetter(header.length - 1)}${all.length}`
  const widths = header.map((_, column) => Math.min(48, Math.max(8, ...all.slice(0, 500).map((row) => String(row[column] ?? '').length)) + 3))
  const cols = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')
  const data = all
    .map((row, r) => `<row r="${r + 1}">${row.map((value, c) => cellXml(value, `${columnLetter(c)}${r + 1}`, r === 0 ? ' s="1"' : '')).join('')}</row>`)
    .join('')
  return (
    `${HEAD}<worksheet xmlns="${MAIN}">` +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    `<cols>${cols}</cols><sheetData>${data}</sheetData><autoFilter ref="${range}"/>` +
    // no green "number stored as text" corners: these are texts on purpose
    `<ignoredErrors><ignoredError sqref="${range}" numberStoredAsText="1"/></ignoredErrors></worksheet>`
  )
}

function workbookFiles(sheets) {
  const each = (make) => sheets.map((sheet, i) => make(sheet, i + 1)).join('')
  return {
    '[Content_Types].xml':
      `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      each((_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`) +
      '</Types>',
    '_rels/.rels': `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><sheets>` +
      // Excel allows 31 characters in a sheet name
      each((sheet, n) => `<sheet name="${escapeXml(sheet.name.slice(0, 31))}" sheetId="${n}" r:id="rId${n}"/>`) +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">` +
      each((_, n) => `<Relationship Id="rId${n}" Type="${RELS}/worksheet" Target="worksheets/sheet${n}.xml"/>`) +
      `<Relationship Id="rId${sheets.length + 1}" Type="${RELS}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml':
      `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>',
    ...Object.fromEntries(sheets.map((sheet, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet)])),
  }
}

// ---------- zip ----------

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value
})
function crc32(bytes) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

// Old browsers without CompressionStream store the files uncompressed (zip method 0 instead of 8)
const canDeflate = 'CompressionStream' in globalThis
const pack = async (bytes) =>
  canDeflate ? new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()) : bytes

// Numbers as little-endian bytes: [size, value], …
function littleEndian(...fields) {
  const bytes = []
  for (const [size, value] of fields) for (let i = 0; i < size; i++) bytes.push((value >>> (8 * i)) & 0xff)
  return Uint8Array.from(bytes)
}

async function zip(files) {
  const parts = []
  const directory = []
  let offset = 0
  for (const [path, content] of Object.entries(files)) {
    const name = new TextEncoder().encode(path)
    const raw = new TextEncoder().encode(content)
    const packed = await pack(raw)
    // version 2.0, UTF-8 names, method, time 00:00 on 1.1.1980, checksum, sizes, name length, no extra field
    const info = [[2, 20], [2, 0x0800], [2, canDeflate ? 8 : 0], [2, 0], [2, 0x21], [4, crc32(raw)], [4, packed.length], [4, raw.length], [2, name.length], [2, 0]]
    const local = littleEndian([4, 0x04034b50], ...info)
    parts.push(local, name, packed)
    directory.push(littleEndian([4, 0x02014b50], [2, 20], ...info, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), name)
    offset += local.length + name.length + packed.length
  }
  const directorySize = directory.reduce((sum, part) => sum + part.length, 0)
  const count = Object.keys(files).length
  const end = littleEndian([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, directorySize], [4, offset], [2, 0])
  return new Blob([...parts, ...directory, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

// sheets: [{ name, header: ['…'], rows: [[…]] }] → the Excel file as a Blob
export const xlsxFile = (sheets) => zip(workbookFiles(sheets))
