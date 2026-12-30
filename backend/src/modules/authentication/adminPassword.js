import { randomInt } from 'node:crypto'
import { Router } from 'express'
import { query, transaction } from '../../config/db.js'
import { loginSucceeded } from '../../middleware/auth.js'
import { sendMail } from '../../utils/mailer.js'
import { bcryptHash } from '../../utils/passwordThreads.js'
import { adminCodeHash, sameHash } from '../../utils/session.js'
import { adminCodeMail } from './adminCodeMail.js'
import { startAdminSession } from './adminSession.js'
import { mailEnabled } from './mailQueue.js'
import { firstEmail } from './passwordLinks.js'

// "Passwort vergessen?" in the admin panel: a code by email, then the admin chooses a new password (table admin_codes,
// migration 013). Every code goes to the one address in the settings, never to an address from the request.
const RESET_EMAIL = firstEmail(process.env.ADMIN_RESET_EMAIL)
const CODE_MINUTES = 15
const MAX_TRIES = 5 // wrong tries per code
// Brakes on emails, per user name (anyone can type a name there). With MAX_TRIES they also limit guessing: at most
// 50 tries a day against a million codes.
const MIN_GAP = '1 minute'
const MAX_PER_HOUR = 5
const MAX_PER_DAY = 10
const MIN_PASSWORD = 10 // as in scripts/createAdmin.js
const MAX_PASSWORD = 200

const router = Router()
const readUsername = (req) => String(req.body?.username || '').trim().toLowerCase()

// Saves a new code; null for an unknown name or when a brake applies (the last code stays valid then)
const createCode = (username) =>
  transaction(async (client) => {
    // one request per user at a time, so parallel requests can't get around the brakes
    const { rows } = await client.query('SELECT username FROM admin_users WHERE username = $1 FOR UPDATE', [username])
    if (!rows[0]) return null
    const { rows: counts } = await client.query(
      `SELECT count(*) FILTER (WHERE created_at > now() - $2::interval)::int AS recent,
              count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS hour,
              count(*)::int AS day
         FROM admin_codes WHERE username = $1 AND created_at > now() - interval '1 day'`,
      [username, MIN_GAP],
    )
    const { recent, hour, day } = counts[0]
    if (recent || hour >= MAX_PER_HOUR || day >= MAX_PER_DAY) return null
    const code = String(randomInt(1_000_000)).padStart(6, '0')
    await client.query('DELETE FROM admin_codes WHERE username = $1 AND created_at < now() - make_interval(days => 90)', [username])
    await client.query(
      'INSERT INTO admin_codes (username, code_hash, expires_at) VALUES ($1, $2, now() + make_interval(mins => $3))',
      [username, adminCodeHash(username, code), CODE_MINUTES],
    )
    return code
  })

// Same answer for every name, and before the email is sent, so nobody can find out which names exist
router.post('/code', async (req, res) => {
  if (!RESET_EMAIL || !mailEnabled()) return res.status(503).json({ error: 'resetNotSetUp' })
  const username = readUsername(req)
  const code = await createCode(username)
  res.json({ ok: true })
  if (!code) return
  const mail = adminCodeMail({ language: String(req.body?.language || ''), username, code, minutes: CODE_MINUTES })
  // never the code or the address in the log
  sendMail({ to: RESET_EMAIL, ...mail }).catch((error) => console.error('Admin code email not sent:', error.code || error.name, error.responseCode || ''))
})

// Code and new password together. The right code sets the password, ends every older login and logs in here.
router.post('/', async (req, res) => {
  const username = readUsername(req)
  const code = String(req.body?.code || '').replace(/\s/g, '')
  const password = String(req.body?.password || '')
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) return res.status(400).json({ error: 'passwordTooShort' })

  // The try is counted before the code is compared, so many guesses sent at the same moment can't slip through
  const { rows } = await query(
    `UPDATE admin_codes SET attempts = attempts + 1
      WHERE id = (SELECT id FROM admin_codes WHERE username = $1 ORDER BY id DESC LIMIT 1)
        AND used_at IS NULL AND expires_at > now() AND attempts < $2
      RETURNING id, code_hash`,
    [username, MAX_TRIES],
  )
  if (!rows[0] || !sameHash(rows[0].code_hash, adminCodeHash(username, code))) return res.status(400).json({ error: 'codeInvalid' })

  const hash = await bcryptHash(password)
  const user = await transaction(async (client) => {
    const used = await client.query('UPDATE admin_codes SET used_at = now() WHERE id = $1 AND used_at IS NULL', [rows[0].id])
    if (!used.rowCount) return undefined
    const saved = await client.query('UPDATE admin_users SET password_hash = $2 WHERE username = $1 RETURNING *', [username, hash])
    return saved.rows[0]
  })
  if (!user) return res.status(400).json({ error: 'codeInvalid' })
  await loginSucceeded(`admin:${username}`, req)
  console.log('Admin password changed by email code')
  res.json({ user: startAdminSession(res, user) })
})

export default router
