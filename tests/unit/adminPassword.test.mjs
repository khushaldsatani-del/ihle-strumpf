import assert from 'node:assert/strict'
import { test } from 'node:test'

// Settings the backend modules read when they load; nothing connects to a database or mail server here
process.env.DATABASE_URL ??= 'postgres://nobody@localhost:1/none'
process.env.SESSION_SECRET ??= 'x'.repeat(40)
const { adminCodeMail } = await import('../../backend/src/modules/authentication/adminCodeMail.js')
const { adminCodeHash, createToken, readToken, sameHash } = await import('../../backend/src/utils/session.js')

test('admin code email: code, user name and time in both languages, no link, others in German', () => {
  for (const language of ['de', 'en']) {
    const mail = adminCodeMail({ language, username: 'muster', code: '012345', minutes: 15 })
    for (const part of [mail.text, mail.html]) {
      assert.ok(part.includes('012345') && part.includes('muster') && part.includes('15'), language)
      assert.ok(!part.includes('{{') && !part.includes('http') && !part.includes('href'), language)
    }
    assert.ok(!mail.subject.includes('012345'))
  }
  for (const language of ['', 'xx', '__proto__']) assert.equal(adminCodeMail({ language, username: 'a', code: '1', minutes: 15 }).subject, 'Code für Ihr Admin-Passwort')
  assert.ok(adminCodeMail({ language: 'de', username: '<b>', code: '1', minutes: 15 }).html.includes('&lt;b&gt;'))
})

test('admin code: the stored hash depends on code and user name', () => {
  assert.ok(sameHash(adminCodeHash('a', '123456'), adminCodeHash('a', '123456')))
  assert.ok(!sameHash(adminCodeHash('a', '123456'), adminCodeHash('a', '123457')))
  assert.ok(!sameHash(adminCodeHash('a', '123456'), adminCodeHash('b', '123456')))
  assert.ok(!sameHash('', adminCodeHash('a', '')))
})

test('login cookie: a changed one is refused', () => {
  const token = createToken({ role: 'admin', username: 'a' })
  assert.equal(readToken(token).username, 'a')
  for (const bad of [`${token}x`, `x${token}`, token.split('.')[0], `${token.split('.')[0]}.`, '', undefined]) assert.equal(readToken(bad), null)
})
