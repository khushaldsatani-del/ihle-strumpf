import { createHash } from 'node:crypto'
import { query } from '../config/db.js'
import { ADMIN_COOKIE, CUSTOMER_COOKIE, passwordMark, readToken } from '../utils/session.js'

// The login ends when the password has changed since then or the admin no longer exists (see startAdminSession)
export async function requireAdmin(req, res, next) {
  const session = readToken(req.cookies?.[ADMIN_COOKIE])
  if (session?.role !== 'admin') return res.status(401).json({ error: 'notLoggedIn' })
  const { rows } = await query('SELECT password_hash FROM admin_users WHERE username = $1', [session.username])
  if (!rows[0] || session.pw !== passwordMark(rows[0].password_hash)) return res.status(401).json({ error: 'notLoggedIn' })
  req.admin = session
  next()
}

// For shop routes that also work for guests: sets req.customer when a customer is logged in
export function optionalCustomer(req, res, next) {
  const session = readToken(req.cookies?.[CUSTOMER_COOKIE])
  if (session?.role === 'customer') req.customer = session
  next()
}

export function requireCustomer(req, res, next) {
  optionalCustomer(req, res, () => {
    if (!req.customer) return res.status(401).json({ error: 'notLoggedIn' })
    next()
  })
}

// Brake on password guessing: a few failed logins per key (account + visitor, see loginKeys), then a pause.
// Counted in the database (login_failures, migration 006), so all server instances and processes behind the load
// balancer share one count; on a database without that table yet, each process counts in memory as before.
const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES = 8
const WINDOW = `${WINDOW_MS / 1000} seconds`

// Fixed-length key, also for a megabyte-long "customer number", and nothing readable stored
const hashKey = (key) => createHash('sha256').update(key).digest('hex')

// ---- in memory (fallback until migration 006 has run) ----
const failures = new Map()

// Every failed login with a new customer number adds an entry; without a limit, a flood of made-up numbers
// would fill the memory. Entries are kept oldest first (a renewed one moves to the end), so removing from the
// front drops expired entries and, above the limit, the oldest ones, without scanning the whole map.
const MAX_ENTRIES = 10_000
function prune() {
  const now = Date.now()
  for (const [key, entry] of failures) {
    if (failures.size <= MAX_ENTRIES && now - entry.first <= WINDOW_MS) break
    failures.delete(key)
  }
}

const memoryLimiter = {
  blocked(key, max) {
    const entry = failures.get(key)
    if (!entry || Date.now() - entry.first > WINDOW_MS) return false
    return entry.count >= max
  },
  fail(key) {
    const entry = failures.get(key)
    if (!entry || Date.now() - entry.first > WINDOW_MS) {
      failures.delete(key)
      failures.set(key, { first: Date.now(), count: 1 })
      prune()
      return 1
    }
    return ++entry.count
  },
  reset(key) {
    failures.delete(key)
  },
}

// ---- in the database ----
const databaseLimiter = {
  async blocked(key, max) {
    const { rows } = await query(`SELECT count FROM login_failures WHERE key = $1 AND first_at > now() - $2::interval`, [key, WINDOW])
    return (rows[0]?.count ?? 0) >= max
  },
  async fail(key) {
    // a key whose window has passed starts again at 1
    const { rows } = await query(
      `INSERT INTO login_failures (key, first_at, count) VALUES ($1, now(), 1)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN login_failures.first_at <= now() - $2::interval THEN 1 ELSE login_failures.count + 1 END,
         first_at = CASE WHEN login_failures.first_at <= now() - $2::interval THEN now() ELSE login_failures.first_at END
       RETURNING count`,
      [key, WINDOW],
    )
    // now and then, drop expired keys so made-up numbers don't pile up
    if (Math.random() < 0.02) await query(`DELETE FROM login_failures WHERE first_at <= now() - $1::interval`, [WINDOW])
    return rows[0].count
  },
  async reset(key) {
    await query('DELETE FROM login_failures WHERE key = $1', [key])
  },
}

// Uses the database table, and memory while it doesn't exist (42P01) – checked again on every call,
// so the shared count takes over as soon as the migration has run
async function limit(method, key, ...args) {
  try {
    return await databaseLimiter[method](hashKey(key), ...args)
  } catch (error) {
    if (error.code !== '42P01') throw error
    return memoryLimiter[method](key, ...args)
  }
}

export const loginLimiter = {
  blocked: (key, max = MAX_FAILURES) => limit('blocked', key, max),
  fail: (key) => limit('fail', key), // resolves to the new count
  reset: (key) => limit('reset', key),
}

// The visitor's own address. Behind Vercel req.ip is Vercel's address (shared by many customers), so it is the first
// address of the forwarded chain. Someone calling this server directly can forge that one, but not req.ip:
// every limit per visitor therefore needs a second, wider one per req.ip.
export const visitor = (req) => String(req.headers['x-forwarded-for'] || req.ip).split(',')[0].trim()

// Login limits of one account: few tries per visitor, so nobody can lock out a customer whose number they know,
// and a wider limit per req.ip that also holds for forged visitor addresses
const MAX_FAILURES_IP = 40
const loginKeys = (account, req) => [
  [`${account}:${visitor(req)}`, MAX_FAILURES],
  [`${account}:ip:${req.ip}`, MAX_FAILURES_IP],
]

// Before a password is checked: false when there were too many wrong ones. The try is counted here, before the slow
// check, so many guesses sent at the same moment can't slip through; the right password clears it (loginSucceeded).
// account: 'customer:1234' or 'admin:name'
export async function loginAllowed(account, req) {
  const keys = loginKeys(account, req)
  for (const [key, max] of keys) if (await loginLimiter.blocked(key, max)) return false
  for (const [key, max] of keys) if ((await loginLimiter.fail(key)) > max) return false
  return true
}

export async function loginSucceeded(account, req) {
  for (const [key] of loginKeys(account, req)) await loginLimiter.reset(key)
}
