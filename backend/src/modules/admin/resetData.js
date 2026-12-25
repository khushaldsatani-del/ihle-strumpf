import { transaction } from '../../config/db.js'

// "Delete data" on the admin's import page: empties the shop before a fresh NAV import (go-live).
// Never touched: admin logins, news, jobs, and the order number counter (NAV may already know the used numbers).
export const RESET_PARTS = ['products', 'customers', 'photos']

// The parts asked for, without doubles; null when there is none or an unknown one
export function resetParts(value) {
  if (!Array.isArray(value) || !value.length || !value.every((part) => RESET_PARTS.includes(part))) return null
  return RESET_PARTS.filter((part) => value.includes(part))
}

const IMPORT_TYPES = { products: ['items', 'categories', 'groups'], customers: ['customers'] }

// Deletes the parts in one transaction: all of it or nothing.
// orders: the number of orders the admin saw in the dialog. When customers go, their orders go too, so an order that
// came in since then stops everything ({ error: 'ordersChanged' }).
export const resetData = (parts, orders) =>
  transaction(async (client) => {
    // Nobody can order or import in between; reading goes on
    await client.query('LOCK TABLE products, customers, orders, import_runs IN EXCLUSIVE MODE')
    const remove = async (sql, params) => (await client.query(sql, params)).rowCount
    const deleted = {}
    if (parts.includes('customers')) {
      const { rows } = await client.query('SELECT count(*)::int AS count FROM orders')
      if (rows[0].count !== orders) return { error: 'ordersChanged' }
      deleted.orders = await remove('DELETE FROM orders') // with their lines
      deleted.customers = await remove('DELETE FROM customers') // with password, password links and waiting emails
    }
    if (parts.includes('products')) {
      deleted.products = await remove('DELETE FROM products') // with their SKUs
      deleted.codes = await remove('DELETE FROM nav_codes')
    }
    if (parts.includes('photos')) deleted.photos = await remove('DELETE FROM photos')
    // The import history of the deleted data (its details also hold customer addresses)
    await remove('DELETE FROM import_runs WHERE type = ANY($1)', [parts.flatMap((part) => IMPORT_TYPES[part] || [])])
    return { deleted }
  })
