// What a new password needs. The backend checks the same (backend/src/utils/passwordRules.js).
export const MIN_PASSWORD = 8

// Letters of every alphabet count (Ä, é, Я); a space is not a special character
export const PASSWORD_RULES = [
  { key: 'length', test: (password) => password.length >= MIN_PASSWORD },
  { key: 'upper', test: (password) => /\p{Lu}/u.test(password) },
  { key: 'lower', test: (password) => /\p{Ll}/u.test(password) },
  { key: 'digit', test: (password) => /[0-9]/.test(password) },
  { key: 'special', test: (password) => /[^\p{L}\p{M}\p{N}\s]/u.test(password) },
]

export const passwordOk = (password) => PASSWORD_RULES.every((rule) => rule.test(password))
