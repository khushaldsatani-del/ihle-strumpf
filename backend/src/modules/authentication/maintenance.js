// Login maintenance (since 30.12.2026): only these customer numbers can use the login, every other number gets the
// maintenance message. LOGIN_ONLY_FOR: numbers separated by commas, or "all" to open the login for everyone.
const setting = (process.env.LOGIN_ONLY_FOR || '69997').trim()
const open = new Set(setting.split(/[\s,;]+/))

export const loginOpen = (number) => setting === 'all' || open.has(String(number))
