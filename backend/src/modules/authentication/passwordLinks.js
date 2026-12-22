import { createHash, randomBytes } from 'node:crypto'
import { query, transaction } from '../../config/db.js'
import { mailReady, sendMail, shopUrl } from '../../utils/mailer.js'
import { accessMail } from './accessMail.js'

// Links to set a shop password (table password_links, migration 011). A link works once; the database keeps only its hash.
export const EMAIL_LINK_HOURS = 24
export const COPY_LINK_HOURS = 7 * 24 // passed on by hand by Ihle, which can take a few days

// Brakes on emails a customer number can trigger in the shop (anyone can type any number there)
const MIN_GAP = '2 minutes'
const MAX_PER_HOUR = 3
const MAX_PER_DAY = 8
// and on all of them together, so nobody can use up the mailbox by typing number after number
const MAX_ALL_PER_HOUR = Number(process.env.MAIL_MAX_PER_HOUR) || 200

const hashToken = (token) => createHash('sha256').update(token).digest('hex')

// NAV may hold several addresses in one field ("a@x.de; b@x.de"): the first valid one counts
export function firstEmail(value) {
  const parts = String(value ?? '').split(/[;,\s<>]+/)
  return parts.find((part) => part.length <= 254 && /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>".]{2,}$/.test(part)) || null
}

// "kontakt@muster-shop.de" → "k•••@m•••.de": the customer recognises it, a stranger learns neither address nor company
export function maskEmail(email) {
  const at = email.lastIndexOf('@')
  const domain = email.slice(at + 1)
  return `${email[0]}•••@${domain[0]}•••${domain.slice(domain.lastIndexOf('.'))}`
}

async function saveLink(client, { number, source, createdBy = '', hours }) {
  const token = randomBytes(32).toString('base64url')
  const { rows } = await client.query(
    `INSERT INTO password_links (token_hash, customer_number, source, created_by, expires_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(hours => $5)) RETURNING expires_at`,
    [hashToken(token), number, source, createdBy, hours],
  )
  // expired links are of no use to anyone after a while
  if (Math.random() < 0.02) await client.query("DELETE FROM password_links WHERE expires_at < now() - interval '90 days'")
  return { token, url: shopUrl(`/set-password?token=${token}`), expiresAt: rows[0].expires_at }
}

// Sends the link to the customer's address from NAV. Returns { step, email? }:
//   linkSent | alreadySent (asked again too soon) | noEmail | mailFailed (not set up, limit reached or the mail server refused)
// source 'shop' has the brakes above, 'admin' (a person at Ihle) has none.
export async function emailLink(customer, { source, createdBy, language }) {
  const email = firstEmail(customer.email)
  if (!email) return { step: 'noEmail' }
  if (!mailReady()) return { step: 'mailFailed', reason: 'notSetUp' }

  const link = await transaction(async (client) => {
    // one request per customer at a time, so parallel requests can't get around the brakes
    await client.query('SELECT 1 FROM customers WHERE number = $1 FOR UPDATE', [customer.number])
    if (source === 'shop') {
      const { rows } = await client.query(
        `SELECT count(*) FILTER (WHERE customer_number = $1 AND created_at > now() - $2::interval)::int AS recent,
                count(*) FILTER (WHERE customer_number = $1 AND created_at > now() - interval '1 hour')::int AS hour,
                count(*) FILTER (WHERE customer_number = $1)::int AS day,
                count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS everyone
           FROM password_links WHERE source = 'shop' AND created_at > now() - interval '1 day'`,
        [customer.number, MIN_GAP],
      )
      const { recent, hour, day, everyone } = rows[0]
      if (recent || hour >= MAX_PER_HOUR || day >= MAX_PER_DAY) return { step: 'alreadySent' }
      if (everyone >= MAX_ALL_PER_HOUR) {
        console.error(`Password links: limit of ${MAX_ALL_PER_HOUR} emails per hour reached (MAIL_MAX_PER_HOUR)`)
        return { step: 'mailFailed', reason: 'limit' }
      }
    }
    return saveLink(client, { number: customer.number, source, createdBy, hours: EMAIL_LINK_HOURS })
  })
  if (link.step) return link.step === 'alreadySent' ? { ...link, email: maskEmail(email) } : link

  try {
    await sendMail({ to: email, ...accessMail({ language, number: customer.number, link: link.url, hours: EMAIL_LINK_HOURS }) })
  } catch (error) {
    // never the link or the address in the log
    console.error('Password link email not sent:', error.code || error.name, error.responseCode || '')
    await query('DELETE FROM password_links WHERE token_hash = $1', [hashToken(link.token)])
    return { step: 'mailFailed', reason: 'server' }
  }
  return { step: 'linkSent', email: maskEmail(email), address: email }
}

// A link Ihle passes on by hand (customers without an email address, or while the shop can't send emails)
export async function copyLink(customer, createdBy) {
  if (!shopUrl('')) return null
  const { url, expiresAt } = await saveLink({ query }, { number: customer.number, source: 'copy', createdBy, hours: COPY_LINK_HOURS })
  return { url, expiresAt }
}

// The customer of a link that still works, or undefined. With a client: locks the link until the transaction ends.
export async function linkCustomer(token, client) {
  if (typeof token !== 'string' || !token || token.length > 200) return undefined
  const { rows } = await (client || { query }).query(
    `SELECT c.* FROM password_links l JOIN customers c ON c.number = l.customer_number
      WHERE l.token_hash = $1 AND l.used_at IS NULL AND l.expires_at > now() AND NOT c.access_blocked
      ${client ? 'FOR UPDATE' : ''}`,
    [hashToken(token)],
  )
  return rows[0]
}

// Saves the new password and ends every open link of this customer. Returns the customer, or undefined when the link
// no longer works.
export const usePasswordLink = (token, passwordHash) =>
  transaction(async (client) => {
    const customer = await linkCustomer(token, client)
    if (!customer) return undefined
    const { rows } = await client.query('UPDATE customers SET password_hash = $2 WHERE number = $1 RETURNING *', [customer.number, passwordHash])
    await client.query('UPDATE password_links SET used_at = now() WHERE customer_number = $1 AND used_at IS NULL', [customer.number])
    return rows[0]
  })

// Customer number → the newest link, for the admin panel. Empty until migration 011 has run (42P01: no such table).
export async function lastLinks() {
  try {
    const { rows } = await query('SELECT DISTINCT ON (customer_number) customer_number, created_at, source FROM password_links ORDER BY customer_number, created_at DESC')
    return new Map(rows.map((row) => [row.customer_number, { at: row.created_at, source: row.source }]))
  } catch (error) {
    if (error.code !== '42P01') throw error
    return new Map()
  }
}
