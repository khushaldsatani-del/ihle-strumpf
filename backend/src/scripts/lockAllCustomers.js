import { stdin as input, stdout as output } from 'node:process'
import { createInterface } from 'node:readline/promises'
import { pool, transaction } from '../config/db.js'

// Go-live (Mike, 22.12.2026): locks every customer account, so each customer sets their own password through the
// link in the email:   npm run customer:lock-all
// Removes all shop passwords and open links; running logins end at once. Customers blocked by Ihle stay blocked,
// orders and customer data stay as they are. Passwords can't be brought back afterwards.
let rl

try {
  const { rows } = await pool.query('SELECT count(*)::int AS customers, count(password_hash)::int AS active FROM customers')
  const { host } = new URL(process.env.DATABASE_URL)
  console.log(`Database: ${host}`)
  console.log(`${rows[0].customers} customers, ${rows[0].active} with a shop password.`)
  rl = createInterface({ input, output })
  const answer = await rl.question(`Remove all ${rows[0].active} passwords? Type LOCK to go on: `)
  if (answer.trim() !== 'LOCK') console.log('Nothing changed.')
  else {
    // both or neither: no open link may survive the lock
    const rowCount = await transaction(async (client) => {
      const locked = await client.query('UPDATE customers SET password_hash = NULL WHERE password_hash IS NOT NULL')
      await client.query('DELETE FROM password_links WHERE used_at IS NULL')
      return locked.rowCount
    })
    console.log(`${rowCount} passwords removed. All customer accounts are locked now.`)
  }
} catch (error) {
  console.error('Not finished:', error.message)
  process.exitCode = 1
} finally {
  rl?.close()
  await pool.end()
}
