import assert from 'node:assert/strict'
import { test } from 'node:test'

// Settings the backend modules read when they load; nothing connects to a database or mail server here
process.env.DATABASE_URL ??= 'postgres://nobody@localhost:1/none'
process.env.SESSION_SECRET ??= 'x'.repeat(40)
const { firstEmail, maskEmail } = await import('../../backend/src/modules/authentication/passwordLinks.js')
const { accessMail } = await import('../../backend/src/modules/authentication/accessMail.js')
const { passwordMark } = await import('../../backend/src/utils/session.js')

test('email from NAV: the first valid address counts', () => {
  assert.equal(firstEmail('a@example.com'), 'a@example.com')
  assert.equal(firstEmail(' kaputt; b@example.com, c@example.com'), 'b@example.com')
  assert.equal(firstEmail('Muster <d@example.com>'), 'd@example.com')
  for (const bad of ['', null, 'kein', 'a@b', 'a@@example.com', '@example.com']) assert.equal(firstEmail(bad), null)
})

test('masked email shows neither the address nor the company', () => {
  assert.equal(maskEmail('kontakt@muster-shop.de'), 'k•••@m•••.de')
})

test('email text: link and number in every language, unknown languages in German, HTML escaped', () => {
  const link = 'https://shop.example/set-password?token=abc_-1'
  for (const language of ['de', 'en', 'fr', 'it', 'es', 'nl', 'cs', 'ru', 'sv']) {
    const mail = accessMail({ language, number: '10001', link, hours: 24 })
    for (const part of [mail.text, mail.html]) {
      assert.ok(part.includes(link) && part.includes('10001') && part.includes('24'), language)
      assert.ok(!part.includes('{{'), language)
    }
  }
  for (const language of ['xx', '__proto__', 'constructor']) assert.equal(accessMail({ language, number: '1', link, hours: 24 }).subject, 'Ihr Zugang zum Ihle Shop')
  assert.ok(accessMail({ language: 'de', number: '<b>1</b>', link, hours: 24 }).html.includes('&lt;b&gt;1'))
})

test('login mark changes with the password', () => {
  assert.equal(passwordMark('a'), passwordMark('a'))
  assert.notEqual(passwordMark('a'), passwordMark('b'))
})
