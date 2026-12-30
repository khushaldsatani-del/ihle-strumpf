import { isLocalDatabase, query, transaction } from '../../config/db.js'
import { mailReady } from '../../utils/mailer.js'
import { loadCustomer } from './customerSession.js'
import { loginOpen } from './maintenance.js'
import { deliverLink, firstEmail, maskEmail } from './passwordLinks.js'

// The waiting list for emails with a password link (table mail_queue, migration 012). The login page only adds a row;
// this file sends the emails in the background, a few at a time. Several server processes can share the list.
// It only asks the database while something is waiting, so an idle shop lets the database sleep.

// Brakes on emails a customer number can trigger in the shop (anyone can type any number there)
const MIN_GAP = '2 minutes'
const MAX_PER_HOUR = 3
const MAX_PER_DAY = 8
// Emails sent per hour, all customers together. More than that wait for their turn; nobody is refused.
const MAX_ALL_PER_HOUR = Number(process.env.MAIL_MAX_PER_HOUR) || 600
const MAX_WAITING = 2000 // a longer list can only be abuse

const LANES = 2 // emails sent at the same time per process (the mail server connections in mailer.js)
const TAKEOVER = '5 minutes' // a row whose process crashed while sending is taken over after this time
const RETRY_MINUTES = [1, 5, 15, 60] // wait after the 1st, 2nd … failed attempt of one email; then it has failed
const MAX_AGE_MS = 24 * 3600_000 // after a day the customer has long asked again or called
const MINUTE = 60_000

// The mail server can't be reached or refuses the login: a problem of all emails, not of this one. Everything waits a
// little (1 to 5 minutes) and nothing counts as a failed attempt. Asking again and again could lock the mailbox.
const SERVER_ERRORS = ['EAUTH', 'ENOAUTH', 'EOAUTH2', 'ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS', 'ETLS', 'EPROXY', '421', '454']
export const errorCode = (error) => (['421', '454'].includes(String(error.responseCode)) ? String(error.responseCode) : String(error.code || error.name || 'error'))

// What happens after a failed attempt (attempts: this one included)
export function afterFailure({ code, attempts, ageMs }) {
  if (ageMs > MAX_AGE_MS) return { status: 'failed' }
  if (SERVER_ERRORS.includes(code)) return { status: 'waiting', serverProblem: true }
  const minutes = RETRY_MINUTES[attempts - 1]
  return minutes ? { status: 'waiting', minutes } : { status: 'failed' }
}

// A computer that is connected to the real database for development must not send the shop's emails
export const mailEnabled = () => mailReady() && (process.env.NODE_ENV === 'production' || isLocalDatabase)

// ---------- adding ----------

// The customer asks for a link in the shop. Returns { step, email? }:
//   linkSent (on the list) | alreadySent (asked again too soon, or still waiting) | noEmail | mailFailed
export async function requestLink(customer, language) {
  const email = firstEmail(customer.email)
  if (!email) return { step: 'noEmail' }
  if (!mailEnabled()) return { step: 'mailFailed' }

  const step = await transaction(async (client) => {
    // one request per customer at a time, so parallel requests can't get around the brakes
    await client.query('SELECT 1 FROM customers WHERE number = $1 FOR UPDATE', [customer.number])
    const { rows } = await client.query(
      `SELECT l.recent, l.hour, l.day, q.waiting, q.mine,
              -- the mail server has been failing for a while and nothing got through
              q.stuck AND NOT EXISTS (SELECT 1 FROM mail_queue WHERE sent_at > now() - interval '10 minutes') AS stuck
         FROM (SELECT count(*) FILTER (WHERE created_at > now() - $2::interval)::int AS recent,
                      count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS hour,
                      count(*)::int AS day
                 FROM password_links
                WHERE customer_number = $1 AND source = 'shop' AND created_at > now() - interval '1 day') l,
              (SELECT count(*)::int AS waiting,
                      coalesce(bool_or(customer_number = $1), false) AS mine,
                      coalesce(bool_or(last_error = ANY($3) AND created_at < now() - interval '10 minutes'), false) AS stuck
                 FROM mail_queue WHERE status = 'waiting') q`,
      [customer.number, MIN_GAP, SERVER_ERRORS],
    )
    const { recent, hour, day, waiting, mine, stuck } = rows[0]
    // the customer sees the contact details instead of waiting for an email; it still goes out once the server works again
    const answer = (normal) => (stuck ? 'mailFailed' : normal)
    if (mine) return answer('alreadySent')
    if (recent || hour >= MAX_PER_HOUR || day >= MAX_PER_DAY) return 'alreadySent'
    if (waiting >= MAX_WAITING) {
      console.error(`Mail queue: ${waiting} emails are waiting, no more are accepted`)
      return 'mailFailed'
    }
    await client.query('INSERT INTO mail_queue (customer_number, language) VALUES ($1, $2)', [customer.number, language.slice(0, 10)])
    return answer('linkSent')
  })
  wake()
  return step === 'mailFailed' ? { step } : { step, email: maskEmail(email) }
}

// ---------- sending ----------
let running = null // the current round, a promise
let again = false // something was added during this round
let stopping = false
let timer
let pauseMs = 0
let pausedUntil = 0

// Starts a round of sending, now or after a while
function wake(delay = 0) {
  if (stopping || !mailEnabled()) return
  clearTimeout(timer)
  if (delay > 0) {
    timer = setTimeout(wake, delay)
    timer.unref()
  } else if (running) again = true
  else running = round()
}

async function round() {
  let next
  try {
    await Promise.all(Array.from({ length: LANES }, lane))
    next = await nextDelay()
  } catch (error) {
    // the database, not the mail server; rows in work are taken over later
    console.error('Mail queue:', error.code || error.name)
    // 42P01: migration 012 has not run yet
    next = MINUTE
  }
  running = null
  if (again) {
    again = false
    // while the mail server is paused, new emails wait too
    wake(Math.max(0, pausedUntil - Date.now()))
  } else if (next) wake(next)
}

async function lane() {
  while (!stopping && Date.now() >= pausedUntil) {
    const job = await takeJob()
    if (!job) return
    await send(job)
  }
}

// Takes the next email off the list. SKIP LOCKED: two lanes or processes never take the same one.
async function takeJob() {
  const { rows } = await query(
    `UPDATE mail_queue SET attempts = attempts + 1, next_try_at = now() + $2::interval
      WHERE id = (SELECT id FROM mail_queue
                   WHERE status = 'waiting' AND next_try_at <= now()
                     AND (SELECT count(*) FROM password_links WHERE source = 'shop' AND created_at > now() - interval '1 hour') < $1
                   ORDER BY next_try_at, id LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id, customer_number, language, attempts, created_at`,
    [MAX_ALL_PER_HOUR, TAKEOVER],
  )
  return rows[0]
}

async function send(job) {
  // asked for before the login maintenance: the link would only lead to the maintenance message
  if (!loginOpen(job.customer_number)) return giveUp(job, 'maintenance')
  // the customer as they are now: blocked or changed meanwhile
  const customer = await loadCustomer(job.customer_number)
  const email = firstEmail(customer?.email)
  if (!email || customer.access_blocked) return giveUp(job, email ? 'blocked' : 'noEmail')
  try {
    await deliverLink({ number: customer.number, email, source: 'shop', language: job.language })
  } catch (error) {
    const code = errorCode(error)
    const { status, serverProblem, minutes } = afterFailure({ code, attempts: job.attempts, ageMs: Date.now() - job.created_at })
    // never the link or the address in the log
    console.error(`Password link email not sent (${status === 'failed' ? 'given up' : 'will be tried again'}):`, code, error.responseCode || '')
    if (status === 'failed') return giveUp(job, code)
    if (serverProblem && Date.now() >= pausedUntil) {
      pauseMs = Math.min(pauseMs ? pauseMs * 2 : MINUTE, 5 * MINUTE)
      pausedUntil = Date.now() + pauseMs
    }
    await query(
      `UPDATE mail_queue SET last_error = $2, attempts = attempts - $3, next_try_at = now() + $4 * interval '1 millisecond' WHERE id = $1`,
      [job.id, code, serverProblem ? 1 : 0, serverProblem ? pausedUntil - Date.now() : minutes * MINUTE],
    )
    return
  }
  pauseMs = 0
  await query("UPDATE mail_queue SET status = 'sent', sent_at = now(), last_error = '' WHERE id = $1", [job.id])
  // now and then, drop old rows
  if (Math.random() < 0.02) await query("DELETE FROM mail_queue WHERE status <> 'waiting' AND created_at < now() - interval '90 days'")
}

const giveUp = (job, code) => query("UPDATE mail_queue SET status = 'failed', last_error = $2 WHERE id = $1", [job.id, code])

// Milliseconds until the next waiting email is due (at least a second, at most 5 minutes), or undefined when none waits
async function nextDelay() {
  const { rows } = await query("SELECT extract(epoch FROM min(next_try_at) - now())::float8 * 1000 AS ms FROM mail_queue WHERE status = 'waiting'")
  const { ms } = rows[0]
  if (ms === null) return undefined
  // due but not taken: the hourly limit is reached (or the mail server is paused), so look again in a minute
  return ms <= 0 ? Math.max(MINUTE, pausedUntil - Date.now()) : Math.min(Math.max(ms, 1000), 5 * MINUTE)
}

// At the start of the server: emails left over from before a restart
export const startMailQueue = () => wake()

// Before the server stops: finish the emails being sent, take no new ones (they stay on the list)
export async function stopMailQueue() {
  stopping = true
  clearTimeout(timer)
  await running
}

// ---------- admin panel ----------

// Customer number → their newest email when it has not gone out: { status: 'waiting' | 'failed', at }. Empty until
// migration 012 has run (42P01: no such table).
export async function openMails() {
  try {
    const { rows } = await query(
      `SELECT * FROM (SELECT DISTINCT ON (customer_number) customer_number, status, created_at FROM mail_queue ORDER BY customer_number, id DESC) q
        WHERE status <> 'sent'`,
    )
    return new Map(rows.map((row) => [row.customer_number, { status: row.status, at: row.created_at }]))
  } catch (error) {
    if (error.code !== '42P01') throw error
    return new Map()
  }
}
