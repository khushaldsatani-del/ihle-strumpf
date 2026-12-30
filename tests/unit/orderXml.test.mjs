// Unit tests: the order file for NAV.  Run: node --test tests/unit
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { XMLParser } from '../../backend/node_modules/fast-xml-parser/src/fxp.js'
import { buildOrderXml, orderTotals } from '../../backend/src/integrations/nav/export/orderXml.js'

const billing = { firstName: 'Webshop 12345 GmbH', lastName: '', company: '', street: 'Weg 1', postcode: '01234', city: 'Ort', country: 'DE' }
const order = (items) => ({ orderNo: '1300100099', createdAt: '2026-10-27T10:00:00Z', receiptNo: '', billing, paymentCode: 'purchaseorder', items })
const customer = { number: '69997', email: 'a@b.de', vatId: '' }

// XML 1.0 allows tab, newline, carriage return and these ranges; everything else makes the file unreadable for NAV
const isValidXmlText = (xml) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/.test(xml) && !/&#x(D[89AB][0-9A-F]{2});/i.test(xml)

describe('orderTotals', () => {
  it('adds the 1 % like the sample orders', () => {
    assert.deepEqual(orderTotals([{ amount: 1, unitPrice: 4.41 }, { amount: 1, unitPrice: 8.07 }]), { lineSum: 12.48, discount: -0.12, shipping: 0, totalNet: 12.6 })
  })
  it('rounds to cents', () => {
    assert.equal(orderTotals([{ amount: 3, unitPrice: 0.1 }]).lineSum, 0.3)
  })
})

describe('buildOrderXml', () => {
  it('writes the full SKU, amount and price per line', () => {
    const xml = buildOrderXml(order([{ sku: '40 000 001 12', amount: 2, unitPrice: 4.41, commission: '' }]), customer)
    assert.match(xml, /<sku>40 000 001 12<\/sku>/)
    assert.match(xml, /<amount>2<\/amount>/)
    assert.match(xml, /<unitPrice>4.41<\/unitPrice>/)
    assert.match(xml, /<commission\/>/)
    assert.match(xml, /<zip>01234<\/zip>/)
  })

  it('escapes markup in customer input (no XML injection)', () => {
    const xml = buildOrderXml(order([{ sku: '40 000 001 12', amount: 1, unitPrice: 1, commission: '</commission><amount>999</amount><x>' }]), customer)
    assert.equal((xml.match(/<amount>/g) || []).length, 1)
    assert.match(xml, /&lt;\/commission&gt;/)
  })

  it('writes umlauts as character references like NAV', () => {
    const xml = buildOrderXml(order([{ sku: '40 000 001 12', amount: 1, unitPrice: 1, commission: 'Müller' }]), customer)
    assert.match(xml, /M&#xFC;ller/)
  })

  it('stays valid XML with emoji and control characters in a commission', () => {
    const xml = buildOrderXml(order([{ sku: '40 000 001 12', amount: 1, unitPrice: 1, commission: 'Frau 😀 Müller\u0001\u0008' }]), customer)
    assert.ok(isValidXmlText(xml), 'contains characters or references XML forbids')
  })

  it('writes the delivery note after the receipt number, escaped like customer input', () => {
    const items = [{ sku: '40 000 001 12', amount: 1, unitPrice: 1, commission: '' }]
    const xml = buildOrderXml({ ...order(items), deliveryNote: 'Rampe 2 & <Tor> 😀\u0001' }, customer)
    assert.match(xml, /<receiptNo\/>\n {2}<deliveryNote>Rampe 2 &amp; &lt;Tor&gt; &#x1F600;<\/deliveryNote>\n {2}<customer>/)
    assert.ok(isValidXmlText(xml), 'contains characters or references XML forbids')
  })

  it('sends the name of the person who ordered as <salesperson>, like the old shop', () => {
    const items = [{ sku: '40 000 001 12', amount: 1, unitPrice: 1, commission: '' }]
    assert.match(buildOrderXml({ ...order(items), orderedBy: 'Müller & Sohn' }, customer), /<salesperson>M&#xFC;ller &amp; Sohn<\/salesperson>/)
    // older orders have no name; NAV needs the element all the same
    assert.match(buildOrderXml(order(items), customer), /<salesperson\/>/)
  })

  it("has every element NAV's import (Codeunit 75001) reads", () => {
    const xml = buildOrderXml(order([{ sku: '40 000 001 12', amount: 1, unitPrice: 1, commission: '' }]), customer)
    const { order: found } = new XMLParser({ parseTagValue: false, isArray: (name) => name === 'item' }).parse(xml)
    for (const key of ['orderNo', 'orderDate', 'salesperson', 'receiptNo']) assert.ok(key in found, key)
    assert.equal(found.customer.number, '69997')
    for (const key of ['firstName', 'lastName', 'street', 'zip', 'city', 'country']) assert.ok(key in found.addresses.shippingAddress, key)
    for (const key of ['sku', 'amount', 'commission']) assert.ok(key in found.items.item[0], key)
    assert.match(found.orderDate, /^\d\d\.\d\d\.\d{4} \d\d:\d\d$/)
    assert.ok(found.orderNo.length <= 20, "NAV's order number field is Code[20]")
  })

  it('writes an empty <deliveryNote/> when the customer left no note', () => {
    const xml = buildOrderXml(order([{ sku: '40 000 001 12', amount: 1, unitPrice: 1, commission: '' }]), customer)
    assert.match(xml, /<deliveryNote\/>/)
  })
})
