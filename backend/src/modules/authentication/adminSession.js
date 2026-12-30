import { ADMIN_COOKIE, cookieOptions, createToken, passwordMark } from '../../utils/session.js'

// Logs an admin in. The cookie carries a mark of the current password, so a new password ends every older login at
// the next request (checked in requireAdmin). row: a row of admin_users
export function startAdminSession(res, row) {
  const user = { role: 'admin', username: row.username, name: row.name }
  res.cookie(ADMIN_COOKIE, createToken({ ...user, pw: passwordMark(row.password_hash) }), cookieOptions())
  return user
}
