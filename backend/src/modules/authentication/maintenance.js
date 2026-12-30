// The shop login is open for every customer. For maintenance it can be limited with LOGIN_ONLY_FOR: customer numbers
// separated by commas; every other number then gets the maintenance message. Empty or "all" = open for everyone.
const setting = (process.env.LOGIN_ONLY_FOR || 'all').trim()
const open = new Set(setting.split(/[\s,;]+/))

export const loginOpen = (number) => setting === 'all' || open.has(String(number))
