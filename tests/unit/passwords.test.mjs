import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkPassword } from '../../backend/src/utils/passwords.js'
import { bcryptCompare, bcryptHash } from '../../backend/src/utils/passwordThreads.js'

test('passwords: hash and check in the separate thread, also many at once', async () => {
  const hash = await bcryptHash('Größe-1234')
  assert.match(hash, /^\$2[ab]\$12\$/)
  assert.deepEqual(await Promise.all([checkPassword('Größe-1234', hash), checkPassword('falsch', hash), checkPassword(undefined, hash)]), [true, false, false])
})

test('passwords: no stored password never matches, and an error of one check does not stop the next', async () => {
  assert.equal(await checkPassword('x', null), false)
  await assert.rejects(bcryptCompare('x', 12345))
  assert.equal(await checkPassword('x', ''), false)
})
