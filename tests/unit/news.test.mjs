import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanNews, validLink } from '../../backend/src/modules/content/newsInput.js'

const german = { de: { title: 'EXPOLIFE 2027', text: 'Kassel' } }

test('news: German title is required', () => {
  assert.deepEqual(cleanNews({ texts: {} }), { error: 'germanTitleMissing' })
  assert.deepEqual(cleanNews({ texts: { en: { title: 'Only English' } } }), { error: 'germanTitleMissing' })
  assert.deepEqual(cleanNews(null), { error: 'germanTitleMissing' })
})

test('news: languages without title are dropped, unknown languages ignored', () => {
  const { value } = cleanNews({ texts: { ...german, en: { title: '  ', text: 'x' }, xx: { title: 'Nope' } } })
  assert.deepEqual(Object.keys(value.texts), ['de'])
})

test('news: texts are trimmed, titles kept on one line, empty lines limited', () => {
  const { value } = cleanNews({ texts: { de: { title: ' Messe\n2027 ', text: 'a\r\n\r\n\r\n\r\nb', linkLabel: ' Mehr ' } } })
  assert.deepEqual(value.texts.de, { title: 'Messe 2027', text: 'a\n\nb', linkLabel: 'Mehr' })
})

test('news: date must be a real calendar day', () => {
  assert.equal(cleanNews({ texts: german, publishedOn: '2027-03-18' }).value.publishedOn, '2027-03-18')
  assert.deepEqual(cleanNews({ texts: german, publishedOn: '2027-02-30' }), { error: 'invalidDate' })
  assert.deepEqual(cleanNews({ texts: german, publishedOn: "1; DROP TABLE news" }), { error: 'invalidDate' })
})

test('news: only web links', () => {
  assert.equal(validLink(''), '')
  assert.equal(validLink('expolife.de'), 'https://expolife.de/')
  assert.equal(validLink('http://example.com/a?b=1'), 'http://example.com/a?b=1')
  assert.equal(validLink('javascript:alert(1)'), null)
  assert.equal(validLink('data:text/html,hi'), null)
  assert.equal(validLink(`https://example.com/${'a'.repeat(600)}`), null)
  assert.deepEqual(cleanNews({ texts: german, linkUrl: 'javascript:alert(1)' }), { error: 'invalidLink' })
})

test('news: visible unless explicitly false', () => {
  assert.equal(cleanNews({ texts: german }).value.visible, true)
  assert.equal(cleanNews({ texts: german, visible: false }).value.visible, false)
})
