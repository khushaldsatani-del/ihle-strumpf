// Checks and cleans a news entry sent by the admin panel. No database here, so the unit tests can use it.

// The shop's languages; German is the main one and required
export const NEWS_LANGUAGES = ['de', 'en', 'fr', 'it', 'es', 'nl', 'cs', 'ru', 'sv']
export const NEWS_LIMITS = { title: 160, text: 6000, linkLabel: 60, linkUrl: 500 }

const DATE = /^\d{4}-\d{2}-\d{2}$/

// Trimmed text with at most `max` characters; Windows line breaks become \n, more than one empty line becomes one
const clean = (value, max) =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)

// "2027-03-18" when it is a real calendar day, else null
function validDate(value) {
  if (!DATE.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null
}

// Only web links; "javascript:" and the like are refused. Returns the normalised URL, '' for none, null for invalid.
export function validLink(value) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  if (text.length > NEWS_LIMITS.linkUrl) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

// body = { publishedOn, visible, linkUrl, texts: { de: { title, text, linkLabel }, … } }
// → { value } ready for the database, or { error } with the code the admin panel translates
export function cleanNews(body) {
  const input = body && typeof body === 'object' ? body : {}
  const publishedOn = input.publishedOn ? validDate(String(input.publishedOn)) : new Date().toISOString().slice(0, 10)
  if (!publishedOn) return { error: 'invalidDate' }

  const linkUrl = validLink(input.linkUrl)
  if (linkUrl === null) return { error: 'invalidLink' }

  const texts = {}
  const source = input.texts && typeof input.texts === 'object' ? input.texts : {}
  for (const language of NEWS_LANGUAGES) {
    const entry = source[language]
    if (!entry || typeof entry !== 'object') continue
    const title = clean(entry.title, NEWS_LIMITS.title).replace(/\s*\n\s*/g, ' ')
    const text = clean(entry.text, NEWS_LIMITS.text)
    const linkLabel = clean(entry.linkLabel, NEWS_LIMITS.linkLabel).replace(/\s*\n\s*/g, ' ')
    // a language counts only with a title; a text without a title would show an empty card heading
    if (title) texts[language] = { title, text, linkLabel }
  }
  if (!texts.de) return { error: 'germanTitleMissing' }

  return { value: { publishedOn, visible: input.visible !== false, linkUrl, texts } }
}
