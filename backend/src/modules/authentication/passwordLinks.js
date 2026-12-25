import { createHash, randomBytes } from 'node:crypto'
import { query, transaction } from '../../config/db.js'
import { mailReady, sendMail, shopUrl } from '../../utils/mailer.js'
import { accessMail } from './accessMail.js'

// Links to set a shop password (table password_links, migration 011). A link works once; the database keeps only its hash.
export const EMAIL_LINK_HOURS = 24
export const COPY_LINK_HOURS = 7 * 24 // passed on by hand by Ihle, which can take a few days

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

// Creates a link and emails it. Throws when the mail server refuses the email; the link is removed again then.
export async function deliverLink({ number, email, source, createdBy, language }) {
  const link = await saveLink({ query }, { number, source, createdBy, hours: EMAIL_LINK_HOURS })
  try {
    await sendMail({ to: email, ...accessMail({ language, number, link: link.url, hours: EMAIL_LINK_HOURS }) })
  } catch (error) {
    await query('DELETE FROM password_links WHERE token_hash = $1', [hashToken(link.token)])
    throw error
  }
}

// Ihle sends the link from the admin panel: at once and not through the waiting list (mailQueue.js), so the person
// there sees whether it worked. Returns { step, address? }: linkSent | noEmail | mailFailed | mailNotSetUp
export async function emailLink(customer, { createdBy, language }) {
  const email = firstEmail(customer.email)
  if (!email) return { step: 'noEmail' }
  if (!mailReady()) return { step: 'mailNotSetUp' }
  try {
    await deliverLink({ number: customer.number, email, source: 'admin', createdBy, language })
  } catch (error) {
    // never the link or the address in the log
    console.error('Password link email not sent:', error.code || error.name, error.responseCode || '')
    return { step: 'mailFailed' }
  }
  return { step: 'linkSent', address: email }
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
