import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanJob, cleanJobSettings, validEmail } from '../../backend/src/modules/content/jobsInput.js'

const german = { de: { title: 'Produktionsmechaniker Textil (m/w/d)' } }

test('jobs: German title is required', () => {
  assert.deepEqual(cleanJob({ texts: {} }), { error: 'germanTitleMissing' })
  assert.deepEqual(cleanJob({ texts: { en: { title: 'Only English' } } }), { error: 'germanTitleMissing' })
  assert.deepEqual(cleanJob(null), { error: 'germanTitleMissing' })
})

test('jobs: languages without title are dropped, texts cleaned', () => {
  const { value } = cleanJob({
    texts: { de: { title: ' Ausbildung\n2027 ', text: 'a\r\n\r\n\r\nb' }, en: { title: '  ', text: 'x' }, xx: { title: 'Nope' } },
  })
  assert.deepEqual(value.texts, { de: { title: 'Ausbildung 2027', text: 'a\n\nb' } })
})

test('jobs: category must be known, apprenticeship by default', () => {
  assert.equal(cleanJob({ texts: german }).value.category, 'apprenticeship')
  assert.equal(cleanJob({ texts: german, category: 'job' }).value.category, 'job')
  assert.deepEqual(cleanJob({ texts: german, category: 'boss' }), { error: 'invalidCategory' })
})

test('jobs: sort order is a whole number or empty', () => {
  assert.equal(cleanJob({ texts: german }).value.sortOrder, null)
  assert.equal(cleanJob({ texts: german, sortOrder: '' }).value.sortOrder, null)
  assert.equal(cleanJob({ texts: german, sortOrder: '20' }).value.sortOrder, 20)
  assert.deepEqual(cleanJob({ texts: german, sortOrder: 1.5 }), { error: 'invalidSortOrder' })
  assert.deepEqual(cleanJob({ texts: german, sortOrder: '1; DROP TABLE jobs' }), { error: 'invalidSortOrder' })
  assert.deepEqual(cleanJob({ texts: german, sortOrder: 1e9 }), { error: 'invalidSortOrder' })
})

test('jobs: visible unless explicitly false', () => {
  assert.equal(cleanJob({ texts: german }).value.visible, true)
  assert.equal(cleanJob({ texts: german, visible: false }).value.visible, false)
})

test('jobs settings: e-mail and flyer link', () => {
  assert.equal(validEmail(''), '')
  assert.equal(validEmail(' bewerbung@ihle-strumpf.de '), 'bewerbung@ihle-strumpf.de')
  assert.equal(validEmail('bewerbung(at)ihle-strumpf.de'), null)
  assert.equal(validEmail('a@b.de?subject=x'), null)
  assert.equal(validEmail('a b@c.de'), null)
  assert.deepEqual(cleanJobSettings({ email: 'x@y.de', flyerUrl: 'ihle-strumpf.de/flyer.pdf' }), {
    value: { email: 'x@y.de', flyerUrl: 'https://ihle-strumpf.de/flyer.pdf' },
  })
  assert.deepEqual(cleanJobSettings({ email: 'nope' }), { error: 'invalidEmail' })
  assert.deepEqual(cleanJobSettings({ flyerUrl: 'javascript:alert(1)' }), { error: 'invalidLink' })
  assert.deepEqual(cleanJobSettings(null), { value: { email: '', flyerUrl: '' } })
})
