import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dealerQuery, MAX_DEALERS, toDealer, toDealers } from '../../backend/src/modules/content/dealersInput.js'

// A made-up dealer in the shape of the old website's dealer service
const row = (overrides = {}) => ({
  Name: 'Sanitätshaus Muster',
  Name2: 'Filiale Mitte',
  Adresse: 'Musterstraße 1',
  Adresse2: '',
  PLZ: '09429',
  Ort: 'Wolkenstein',
  Telefon: '037369 12345',
  EMail: 'info@example.de',
  WWW: 'www.example.de',
  lat: '50.6759',
  lng: '13.1168',
  entfernung: 3.456,
  ...overrides,
})

test('dealers: position and radius are checked', () => {
  assert.deepEqual(dealerQuery({ lat: '50.67', lon: '13.11' }), { value: { lat: 50.67, lon: 13.11, radius: 10 } })
  assert.deepEqual(dealerQuery({ lat: '50.67', lon: '13.11', radius: '50' }).value.radius, 50)
  assert.deepEqual(dealerQuery({ lat: '50.67', lon: '13.11', radius: '7' }), { error: 'invalidRadius' })
  assert.deepEqual(dealerQuery({ lat: '91', lon: '13' }), { error: 'invalidPosition' })
  assert.deepEqual(dealerQuery({ lat: 'abc', lon: '13' }), { error: 'invalidPosition' })
  assert.deepEqual(dealerQuery({ lat: ['50'], lon: '13' }), { error: 'invalidPosition' })
  assert.deepEqual(dealerQuery({}), { error: 'invalidPosition' })
})

test('dealers: the old service answer is cleaned', () => {
  const dealer = toDealer(row())
  assert.equal(dealer.name, 'Sanitätshaus Muster')
  assert.equal(dealer.postcode, '09429')
  assert.equal(dealer.website, 'https://www.example.de')
  assert.equal(dealer.email, 'info@example.de')
  assert.equal(dealer.lat, 50.6759)
  assert.equal(dealer.lon, 13.1168)
  assert.equal(dealer.distanceKm, 3.5)
})

test('dealers: unsafe links and broken rows are dropped', () => {
  assert.equal(toDealer(row({ WWW: 'javascript:alert(1)' })).website, '')
  assert.equal(toDealer(row({ WWW: 'http://shop.example.de/filiale?id=3' })).website, 'https://shop.example.de/filiale?id=3')
  assert.equal(toDealer(row({ EMail: 'not an email' })).email, '')
  assert.equal(toDealer(row({ Name: '' })), null)
  assert.equal(toDealer(row({ lat: 'x' })), null)
  assert.equal(toDealer(null), null)
})

test('dealers: nearest first, at most the limit', () => {
  const rows = Array.from({ length: MAX_DEALERS + 20 }, (_, index) => row({ Name: `D${index}`, entfernung: 200 - index }))
  const dealers = toDealers(rows)
  assert.equal(dealers.length, MAX_DEALERS)
  assert.ok(dealers[0].distanceKm <= dealers[1].distanceKm)
  assert.deepEqual(toDealers('nope'), [])
})
