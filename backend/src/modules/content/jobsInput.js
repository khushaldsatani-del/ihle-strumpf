// Checks and cleans a job entry and the jobs page settings sent by the admin panel. No database here, so the unit
// tests can use it. Same rules as the news (newsInput.js).
import { NEWS_LANGUAGES, validLink } from './newsInput.js'

export const JOB_LANGUAGES = NEWS_LANGUAGES
// Order on the shop page: apprenticeships first, then jobs
export const JOB_CATEGORIES = ['apprenticeship', 'job']
export const JOB_LIMITS = { title: 160, text: 2000, email: 254, sortOrder: 100000 }

// A simple address check: one @, a dot in the domain, no spaces or characters that break a mailto: link
const EMAIL = /^[^\s@<>()[\]",;:\\]+@[^\s@<>()[\]",;:\\]+\.[a-z]{2,}$/i

// Trimmed text with at most `max` characters; Windows line breaks become \n, more than one empty line becomes one
const clean = (value, max) =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)

// '' for none, the address for a valid one, null for an invalid one
export function validEmail(value) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  return text.length <= JOB_LIMITS.email && EMAIL.test(text) ? text : null
}

// body = { category, visible, sortOrder, texts: { de: { title, text }, … } }
// → { value } ready for the database (sortOrder null = put it at the end of its category), or { error }
export function cleanJob(body) {
  const input = body && typeof body === 'object' ? body : {}
  const category = input.category ?? 'apprenticeship'
  if (!JOB_CATEGORIES.includes(category)) return { error: 'invalidCategory' }

  let sortOrder = null
  if (input.sortOrder !== undefined && input.sortOrder !== null && input.sortOrder !== '') {
    sortOrder = Number(input.sortOrder)
    if (!Number.isInteger(sortOrder) || Math.abs(sortOrder) > JOB_LIMITS.sortOrder) return { error: 'invalidSortOrder' }
  }

  const texts = {}
  const source = input.texts && typeof input.texts === 'object' ? input.texts : {}
  for (const language of JOB_LANGUAGES) {
    const entry = source[language]
    if (!entry || typeof entry !== 'object') continue
    const title = clean(entry.title, JOB_LIMITS.title).replace(/\s*\n\s*/g, ' ')
    const text = clean(entry.text, JOB_LIMITS.text)
    // a language counts only with a title; a description alone would show under an empty line
    if (title) texts[language] = { title, text }
  }
  if (!texts.de) return { error: 'germanTitleMissing' }

  return { value: { category, visible: input.visible !== false, sortOrder, texts } }
}

// body = { email, flyerUrl } → { value } or { error }
export function cleanJobSettings(body) {
  const input = body && typeof body === 'object' ? body : {}
  const email = validEmail(input.email)
  if (email === null) return { error: 'invalidEmail' }
  const flyerUrl = validLink(input.flyerUrl)
  if (flyerUrl === null) return { error: 'invalidLink' }
  return { value: { email, flyerUrl } }
}
