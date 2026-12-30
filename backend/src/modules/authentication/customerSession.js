import { query } from '../../config/db.js'
import { loginOpen } from './maintenance.js'
import { CUSTOMER_COOKIE, cookieOptions, createToken, passwordMark } from '../../utils/session.js'

export async function loadCustomer(number) {
  const { rows } = await query('SELECT * FROM customers WHERE number = $1', [number])
  return rows[0]
}

// The login cookie carries a mark of the current password: a new password, a removed one or a block ends
// every older session at the next request, not only when the 12-hour cookie runs out
export const startSession = (res, customer) =>
  res.cookie(CUSTOMER_COOKIE, createToken({ role: 'customer', number: customer.number, pw: passwordMark(customer.password_hash) }), cookieOptions())

// The customer behind the login cookie, or undefined when the access has ended meanwhile.
// Cookies from before this check carry no mark; they are gone 12 hours after the first deploy.
export async function sessionCustomer(req) {
  if (!loginOpen(req.customer.number)) return undefined
  const customer = await loadCustomer(req.customer.number)
  if (!customer?.password_hash || customer.access_blocked) return undefined
  if (req.customer.pw !== undefined && req.customer.pw !== passwordMark(customer.password_hash)) return undefined
  return customer
}
