import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inflateRawSync } from 'node:zlib'
import { customerSheets } from '../../admin/src/utils/customerExport.js'
import { columnLetter, xlsxFile } from '../../admin/src/utils/xlsx.js'

const t = (key) => key.split('.').at(-1)
const formatDate = (iso) => iso.slice(0, 10)
const address = (extra) => ({ company: '', firstName: 'Muster GmbH', lastName: '', street: 'Weg 1', postcode: '08340', city: 'Ort', country: 'DE', phone: '+49 3771 0', ...extra })
const customer = (number, extra) => ({
  number, email: 'a@example.com', priceGroup: 'VK01', group: 'G', paymentCode: 'debit', paymentMethod: 'BANKEINZUG', shippingAgent: 'GLS',
  billing: address(), shippingAddresses: [], hasLogin: false, updatedAt: '2026-12-22T10:00:00Z', ...extra,
})

// Reads the files back through the zip's directory
async function unzip(blob) {
  const buffer = Buffer.from(await blob.arrayBuffer())
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
  let at = buffer.readUInt32LE(end + 16)
  const files = {}
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    const nameLength = buffer.readUInt16LE(at + 28)
    const name = buffer.toString('utf8', at + 46, at + 46 + nameLength)
    const start = buffer.readUInt32LE(at + 42) + 30 + nameLength
    files[name] = inflateRawSync(buffer.subarray(start, start + buffer.readUInt32LE(at + 20))).toString('utf8')
    at += 46 + nameLength
  }
  return files
}

test('customer export: one row per customer, one row per delivery address', () => {
  const [customers, shipping] = customerSheets(t, [
    customer('20002', { hasLogin: true, shippingAddresses: [address({ city: 'A' }), address({ city: 'B' })] }),
    customer('10001'),
  ], formatDate)
  const cell = (sheet, row, column) => sheet.rows[row][sheet.header.indexOf(column)]
  assert.deepEqual(customers.rows.map((row) => row[0]), ['10001', '20002'])
  assert.equal(cell(customers, 0, 'postcode'), '08340')
  assert.equal(cell(customers, 0, 'hasLogin'), 'notActivated')
  assert.equal(cell(customers, 1, 'hasLogin'), 'active')
  assert.equal(cell(customers, 1, 'shippingCount'), 2)
  assert.deepEqual(shipping.rows.map((row) => [row[0], row[1], row[shipping.header.indexOf('city')]]), [['20002', 1, 'A'], ['20002', 2, 'B']])
  for (const sheet of [customers, shipping]) for (const row of sheet.rows) assert.equal(row.length, sheet.header.length)
})

test('customer export: the Company column appears only when NAV fills it', () => {
  assert.ok(!customerSheets(t, [customer('1')], formatDate)[0].header.includes('company'))
  assert.ok(customerSheets(t, [customer('1', { billing: address({ company: 'X' }) })], formatDate)[0].header.includes('company'))
})

test('xlsx: texts stay texts (leading zeros, +49, formulas), special characters are escaped', async () => {
  const files = await unzip(await xlsxFile([{ name: 'A & B', header: ['x'], rows: [['08340'], ['=1+1'], ['Müller & "Söhne" <x>\u0001'], [7], ['']] }]))
  const sheet = files['xl/worksheets/sheet1.xml']
  assert.match(sheet, /<c r="A2" t="inlineStr"><is><t xml:space="preserve">08340<\/t>/)
  assert.match(sheet, /<c r="A3" t="inlineStr"><is><t xml:space="preserve">=1\+1<\/t>/)
  assert.match(sheet, /Müller &amp; &quot;Söhne&quot; &lt;x&gt;<\/t>/)
  assert.match(sheet, /<c r="A5"><v>7<\/v><\/c>/)
  assert.match(files['xl/workbook.xml'], /name="A &amp; B"/)
})

test('xlsx: column letters', () => {
  assert.deepEqual([0, 25, 26, 51, 52, 701, 702].map(columnLetter), ['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA'])
})
