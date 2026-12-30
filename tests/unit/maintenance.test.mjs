import assert from 'node:assert/strict'
import { test } from 'node:test'

const load = async (value) => {
  if (value === undefined) delete process.env.LOGIN_ONLY_FOR
  else process.env.LOGIN_ONLY_FOR = value
  return (await import(`../../backend/src/modules/authentication/maintenance.js?${encodeURIComponent(value)}`)).loginOpen
}

test('login: open for everyone without a setting', async () => {
  for (const setting of [undefined, '', 'all']) {
    const loginOpen = await load(setting)
    for (const number of ['69997', '1234']) assert.equal(loginOpen(number), true)
  }
})

test('login maintenance: only the numbers of the list', async () => {
  const list = await load('69997, 10001')
  assert.deepEqual(['69997', '10001', '10002'].map(list), [true, true, false])
  const one = await load('69997')
  for (const number of ['', '1234', '6999', '699970', 'all', undefined]) assert.equal(one(number), false, String(number))
})
