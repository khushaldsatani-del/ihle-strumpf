// Unit tests: what an import changes, record by record, for the admin's import history (no database needed).
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { customerChanges, describeChanges, productChanges } from '../../backend/src/integrations/nav/import/importChanges.js'

// A stored article as applyImport.js loads it (prices as the database returns them)
const stored = () => ({
  article_no: '40 000',
  name: 'Diabetiker Socke klassisch',
  description: 'Umhängerand',
  category: 'DIABETES P',
  product_group: '201 KLAS',
  material: '',
  unit: 'PAAR',
  pictures: ['40000_001_01.jpg'],
  translations: { en: { name: 'Diabetic sock', description: '' } },
  variants: [
    { sku: '40 000 001 12', color: '001', colorName: 'schwarz', size: '35-38', price: '4.70', price2: '4.20', vat: '19', blocked: false },
    { sku: '40 000 001 13', color: '001', colorName: 'schwarz', size: '39-42', price: '4.70', price2: '4.20', vat: '19', blocked: false },
  ],
})

// The same article as parseNavXml.js reads it from a file
const parsed = () => ({
  articleNo: '40 000',
  name: 'Diabetiker Socke klassisch',
  description: 'Umhängerand',
  category: 'DIABETES P',
  productGroup: '201 KLAS',
  material: '',
  unit: 'PAAR',
  pictures: ['40000_001_01.jpg'],
  translations: { en: { name: 'Diabetic sock', description: '' } },
  variants: [
    { sku: '40 000 001 12', color: '001', colorName: 'schwarz', size: '35-38', price: 4.7, price2: 4.2, vat: '19', blocked: false },
    { sku: '40 000 001 13', color: '001', colorName: 'schwarz', size: '39-42', price: 4.7, price2: 4.2, vat: '19', blocked: false },
  ],
})

describe('productChanges', () => {
  it('finds nothing when only the number format differs (4.70 stored, 4.7 in the file)', () => {
    assert.deepEqual(productChanges(stored(), parsed()), [])
  })

  it('lists a new price per SKU with old and new value', () => {
    const next = parsed()
    next.variants[0].price = 4.9
    assert.deepEqual(productChanges(stored(), next), [{ field: 'price', part: '40 000 001 12', from: 4.7, to: 4.9 }])
  })

  it('lists a changed VAT code even when nothing else changed', () => {
    const next = parsed()
    next.variants[0].vat = '7'
    assert.deepEqual(productChanges(stored(), next), [{ field: 'vat', part: '40 000 001 12', from: '19', to: '7' }])
  })

  it('lists new SKUs, added pictures, changed texts and translations', () => {
    const next = parsed()
    next.name = 'Diabetiker Socke Klassik'
    next.pictures = ['40000_001_01.jpg', '40000_002_01.jpg']
    next.translations = { en: { name: 'Diabetic sock classic', description: '' }, fr: { name: 'Chaussette', description: '' } }
    next.variants.push({ sku: '40 000 002 12', color: '002', colorName: 'marine', size: '35-38', price: 4.7, price2: 4.2, vat: '19', blocked: false })
    const fields = productChanges(stored(), next).map((line) => `${line.field}${line.part ? ` ${line.part}` : ''}`)
    assert.deepEqual(fields, ['name', 'pictures', 'translations en name', 'translations fr name', 'newSku 40 000 002 12'])
  })

  it('ignores translations when the file has none (they are kept)', () => {
    const next = parsed()
    next.translations = {}
    assert.deepEqual(productChanges(stored(), next), [])
  })
})

describe('customerChanges', () => {
  const row = {
    email: 'a@b.de',
    price_group: 'VK01',
    payment_code: 'debit',
    // jsonb from the database: keys in another order than the parser writes them
    billing: { city: 'Lenningen', phone: '', street: 'Weg 1', company: '', country: 'DE', lastName: '', postcode: '73252', firstName: 'Müller GmbH' },
    shipping_addresses: [],
  }
  const record = {
    email: 'a@b.de',
    priceGroup: 'VK01',
    paymentCode: 'debit',
    billing: { company: '', firstName: 'Müller GmbH', lastName: '', street: 'Weg 1', postcode: '73252', city: 'Lenningen', country: 'DE', phone: '' },
    shippingAddresses: [],
  }

  it('finds no change when only the key order of the stored address differs', () => {
    assert.deepEqual(customerChanges(row, record), [])
  })

  it('lists a changed customer group, payment method and shipping agent', () => {
    const before = { ...row, customer_group: 'A', payment_method: 'RECHNUNG', shipping_agent: 'GLS' }
    const next = { ...record, group: 'B', paymentMethod: 'BANKEINZUG', shippingAgent: 'DHL' }
    assert.deepEqual(customerChanges(before, next), [
      { field: 'customerGroup', from: 'A', to: 'B' },
      { field: 'paymentMethod', from: 'RECHNUNG', to: 'BANKEINZUG' },
      { field: 'shippingAgent', from: 'GLS', to: 'DHL' },
    ])
  })

  it('shows a delivery address of which only the phone number changed, and a new one', () => {
    const address = { ...record.billing, phone: '1' }
    const before = { ...row, shipping_addresses: [address] }
    const lines = customerChanges(before, { ...record, shippingAddresses: [{ ...address, phone: '2' }, address] })
    assert.deepEqual(lines.map(({ field, part }) => [field, part]), [['shippingAddresses', '1'], ['shippingAddresses', '2']])
    assert.notEqual(lines[0].from, lines[0].to)
  })

  it('lists a changed price group and address field', () => {
    const next = { ...record, priceGroup: 'VK02', billing: { ...record.billing, city: 'Kirchheim' } }
    assert.deepEqual(customerChanges(row, next), [
      { field: 'priceGroup', from: 'VK01', to: 'VK02' },
      { field: 'billing', part: 'city', from: 'Lenningen', to: 'Kirchheim' },
    ])
  })
})

describe('describeChanges', () => {
  it('counts each kind of change once per record and keeps new records with a short info', () => {
    const changedPrice = parsed()
    changedPrice.variants.forEach((variant) => (variant.price = 4.9))
    const created = { ...parsed(), articleNo: '40 100', name: 'Neu' }
    const { list, summary } = describeChanges('items', { created: [created], updated: [changedPrice], unchanged: [] }, new Map([['40 000', stored()]]))
    assert.deepEqual(summary, { created: 1, updated: 1, kinds: { price: 1 } })
    assert.deepEqual(list[0], { key: '40 100', name: 'Neu', change: 'created', kinds: [], lines: [], info: { skus: 2, price: [4.7, 4.7] } })
    assert.equal(list[1].lines.length, 2)
  })

  it('marks a record counted as changed without any visible difference', () => {
    const { list, summary } = describeChanges('items', { created: [], updated: [parsed()], unchanged: [] }, new Map([['40 000', stored()]]))
    assert.deepEqual(list[0].kinds, ['noVisibleChange'])
    assert.deepEqual(summary.kinds, { noVisibleChange: 1 })
  })

  it('describes a changed code description', () => {
    const { list } = describeChanges('groups', { created: [], updated: [{ code: '110 US', description: 'Unterschenkel' }], unchanged: [] }, new Map([['110 US', '']]))
    assert.deepEqual(list[0].lines, [{ field: 'codeDescription', from: '', to: 'Unterschenkel' }])
  })
})
