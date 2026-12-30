// Rules for every newly chosen password; passwords from before keep working. The shop shows the same rules while
// typing (frontend/src/utils/passwordRules.js; tests/unit/passwordRules.test.mjs compares the two).
export const MIN_CUSTOMER_PASSWORD = 8
export const MIN_ADMIN_PASSWORD = 10
const MAX_PASSWORD = 200

// Letters of every alphabet count (Ä, é, Я); a space is not a special character
const KINDS = [/\p{Lu}/u, /\p{Ll}/u, /[0-9]/, /[^\p{L}\p{M}\p{N}\s]/u]

// null when the password is fine, otherwise the error code for the answer
export function passwordProblem(password, min = MIN_CUSTOMER_PASSWORD) {
  if (password.length < min || password.length > MAX_PASSWORD) return 'passwordTooShort'
  return KINDS.every((kind) => kind.test(password)) ? null : 'passwordTooWeak'
}
