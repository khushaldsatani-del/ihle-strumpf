import assert from 'node:assert/strict'
import { test } from 'node:test'

const load = async (value) => {
  if (value === undefined) delete process.env.LOGIN_ONLY_FOR
  else process.env.LOGIN_ONLY_FOR = value
  return (await import(`../../backend/src/modules/authentication/maintenance.js?${encodeURIComponent(value)}`)).loginOpen
}

test('login maintenance: only the test customer without a setting', async () => {
  for (const setting of [undefined, '']) {
    const loginOpen = await load(setting)
    assert.equal(loginOpen('69997'), true)
    for (const number of ['', '1234', '6999', '699970', 'all', undefined]) assert.equal(loginOpen(number), false, String(number))
  }
})

test('login maintenance: a list of numbers, or open for all', async () => {
  const list = await load('69997, 10001')
  assert.deepEqual(['69997', '10001', '10002'].map(list), [true, true, false])
  const all = await load('all')
  assert.equal(all('10002'), true)
})
