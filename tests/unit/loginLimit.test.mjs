// Unit tests: the brake on password guessing. Uses the in-memory count (no database in these tests).
import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

process.env.DATABASE_URL ??= 'postgres://nobody@localhost:1/none'
process.env.SESSION_SECRET ??= 'x'.repeat(40)
const { pool } = await import('../../backend/src/config/db.js')
mock.method(pool, 'query', async () => {
  throw Object.assign(new Error('no such table'), { code: '42P01' })
})
const { loginAllowed, loginSucceeded } = await import('../../backend/src/middleware/auth.js')

const from = (address, ip = '76.76.21.1') => ({ headers: { 'x-forwarded-for': `${address}, ${ip}` }, ip })
const tries = async (account, count, request) => {
  const results = await Promise.all(Array.from({ length: count }, (_, index) => loginAllowed(account, request(index))))
  return results.filter(Boolean).length
}

test('8 tries per visitor, also when all are sent at the same moment', async () => {
  assert.equal(await tries('customer:1', 30, () => from('1.1.1.1')), 8)
})

test('a stranger does not lock out the customer', async () => {
  await tries('customer:2', 20, () => from('2.2.2.2'))
  assert.equal(await loginAllowed('customer:2', from('3.3.3.3')), true)
})

test('forged visitor addresses end at the wider limit of the real address', async () => {
  assert.equal(await tries('customer:3', 100, (index) => from(`4.4.4.${index}`)), 40)
})

test('the right password clears the count', async () => {
  await tries('customer:4', 7, () => from('5.5.5.5'))
  await loginSucceeded('customer:4', from('5.5.5.5'))
  assert.equal(await tries('customer:4', 8, () => from('5.5.5.5')), 8)
})
