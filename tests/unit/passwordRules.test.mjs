import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MIN_ADMIN_PASSWORD, passwordProblem } from '../../backend/src/utils/passwordRules.js'
import { passwordOk } from '../../frontend/src/utils/passwordRules.js'

const GOOD = ['Abcdef1!', 'Größe-12', 'ПарольЯ1?', 'Ab1 defg#', 'Aa1€aaaa', `Aa1!${'x'.repeat(196)}`]
const WEAK = ['abcdef1!', 'ABCDEF1!', 'Abcdefg!', 'Abcdefg1', 'Abcdef 1', 'E\u0301abcdef1', '12345678', '!!!!!!!!']
const SHORT = ['', 'Aa1!', 'Abcde1!']

test('new passwords: upper and lower case, number, special character and 8 characters', () => {
  for (const password of GOOD) assert.equal(passwordProblem(password), null, password)
  for (const password of WEAK) assert.equal(passwordProblem(password), 'passwordTooWeak', password)
  for (const password of [...SHORT, `Aa1!${'x'.repeat(197)}`]) assert.equal(passwordProblem(password), 'passwordTooShort')
})

test('admin passwords need 10 characters', () => {
  assert.equal(passwordProblem('Abcdefg1!', MIN_ADMIN_PASSWORD), 'passwordTooShort')
  assert.equal(passwordProblem('Abcdefgh1!', MIN_ADMIN_PASSWORD), null)
})

test('shop and backend agree', () => {
  for (const password of [...GOOD, ...WEAK, ...SHORT]) assert.equal(passwordOk(password), passwordProblem(password) === null, password)
})
