import { Router } from 'express'
import { transaction } from '../../config/db.js'
import { loginLimiter, loginSucceeded, visitor } from '../../middleware/auth.js'
import { passwordProblem } from '../../utils/passwordRules.js'
import { bcryptHash } from '../../utils/passwordThreads.js'
import { toUser } from '../shop/shopRoutes.js'
import { loadCustomer, startSession } from './customerSession.js'
import { requestLink } from './mailQueue.js'
import { loginOpen } from './maintenance.js'
import { copyLink, emailLink, linkCustomer, usePasswordLink } from './passwordLinks.js'

// Customer access as agreed with Ihle (Mike, 22.12.2026): the customer types their number; without a password yet they
// get a link by email to set one ("Passwort vergessen" sends the same link), otherwise they go on to the password.

// ---------- shop: /api/shop/access ----------
export const shopAccess = Router()

// Brakes per 15 minutes, per visitor and wider per req.ip (why both: see visitor() in middleware/auth.js). The wider ones
// are high enough for all real customers coming through Vercel.
const MAX_UNKNOWN = 60 // numbers that don't exist, per visitor: a whole office with typing mistakes
const MAX_UNKNOWN_IP = 300 // the same per req.ip
const MAX_LINKS = 40 // links asked for per visitor
const MAX_LINKS_IP = 600 // the same per req.ip: 500 customers at once must fit, even if all come through one address of Vercel

// Counts one more for every key and says whether one is over its limit (in one step, so parallel requests can't slip through)
async function overLimit(limits) {
  let over = false
  for (const [key, max] of limits) if ((await loginLimiter.fail(key)) > max) over = true
  return over
}

// Body: { customerNumber, forgot, language } → { step }:
//   password | linkSent, alreadySent (with the masked email) | noEmail | mailFailed | blocked | unknown | maintenance
shopAccess.post('/start', async (req, res) => {
  const number = String(req.body?.customerNumber ?? '').trim()
  if (!loginOpen(number)) return res.json({ step: 'maintenance' })
  const lookups = [
    [`lookup:${visitor(req)}`, MAX_UNKNOWN],
    [`lookup-ip:${req.ip}`, MAX_UNKNOWN_IP],
  ]
  const tooMany = () => res.status(429).json({ error: 'tooManyAttempts' })
  for (const [key, max] of lookups) if (await loginLimiter.blocked(key, max)) return tooMany()

  const customer = number && number.length <= 40 ? await loadCustomer(number) : undefined
  if (!customer) return (await overLimit(lookups)) ? tooMany() : res.json({ step: 'unknown' })
  if (customer.access_blocked) return res.json({ step: 'blocked' })
  if (customer.password_hash && req.body?.forgot !== true) return res.json({ step: 'password' })

  const links = [
    [`links:${visitor(req)}`, MAX_LINKS],
    [`links-ip:${req.ip}`, MAX_LINKS_IP],
  ]
  if (await overLimit(links)) return tooMany()
  res.json(await requestLink(customer, String(req.body?.language || 'de')))
})

// Whether a link still works, and for which customer (the page shows it before the password is typed).
// Only looks: programs that open links in emails to check them don't use the link up.
shopAccess.post('/check', async (req, res) => {
  const customer = await linkCustomer(req.body?.token)
  if (!customer) return res.status(410).json({ error: 'linkInvalid' })
  if (!loginOpen(customer.number)) return res.status(503).json({ error: 'maintenance' })
  const { customerNumber, company } = toUser(customer)
  res.json({ customerNumber, company })
})

// Sets the password with a link and logs the customer in
shopAccess.post('/password', async (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : ''
  const problem = passwordProblem(password)
  if (problem) return res.status(400).json({ error: problem })
  // the slow password hash only for links that work
  const owner = await linkCustomer(req.body?.token)
  if (!owner) return res.status(410).json({ error: 'linkInvalid' })
  if (!loginOpen(owner.number)) return res.status(503).json({ error: 'maintenance' })
  const customer = await usePasswordLink(req.body.token, await bcryptHash(password))
  if (!customer) return res.status(410).json({ error: 'linkInvalid' })
  await loginSucceeded(`customer:${customer.number}`, req)
  startSession(res, customer)
  res.json({ user: toUser(customer) })
})

// ---------- admin panel: /api/admin/access (only with an admin session, see app.js) ----------
export const adminAccess = Router()

const findCustomer = async (req, res, next) => {
  req.shopCustomer = await loadCustomer(req.params.number)
  if (!req.shopCustomer) return res.status(404).json({ error: 'notFound' })
  next()
}

// Emails the link (e.g. for a customer on the phone). Like the shop, but the admin sees the full address and the reason.
adminAccess.post('/:number/send', findCustomer, async (req, res) => {
  if (req.shopCustomer.access_blocked) return res.status(409).json({ error: 'blocked' })
  const { step, address } = await emailLink(req.shopCustomer, { createdBy: req.admin.username, language: 'de' })
  if (step === 'linkSent') return res.json({ email: address })
  res.status(step === 'noEmail' ? 409 : 502).json({ error: step })
})

// A link to pass on by hand
adminAccess.post('/:number/copy', findCustomer, async (req, res) => {
  if (req.shopCustomer.access_blocked) return res.status(409).json({ error: 'blocked' })
  const link = await copyLink(req.shopCustomer, req.admin.username)
  if (!link) return res.status(502).json({ error: 'shopUrlMissing' })
  res.json(link)
})

// Blocks a customer (no login, no link, running sessions end) or lets them in again. The password is kept.
adminAccess.post('/:number/blocked', findCustomer, async (req, res) => {
  if (typeof req.body?.blocked !== 'boolean') return res.status(400).json({ error: 'badRequest' })
  await transaction(async (client) => {
    await client.query('UPDATE customers SET access_blocked = $2 WHERE number = $1', [req.shopCustomer.number, req.body.blocked])
    if (req.body.blocked) await client.query('DELETE FROM password_links WHERE customer_number = $1 AND used_at IS NULL', [req.shopCustomer.number])
  })
  res.json({ ok: true })
})
