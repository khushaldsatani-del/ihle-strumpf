// A customer's access to the shop:
//   active       has set a password
//   notActivated no password yet; the login page sends a link (every account after go-live)
//   blocked      blocked by Ihle here in the admin panel
export const accessState = (customer) => (customer.accessBlocked ? 'blocked' : customer.hasLogin ? 'active' : 'notActivated')
export const ACCESS_STATES = ['active', 'notActivated', 'blocked']
