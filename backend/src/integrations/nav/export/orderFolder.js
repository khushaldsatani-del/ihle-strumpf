import { open, rm } from 'node:fs/promises'
import path from 'node:path'
import { transaction } from '../../../config/db.js'
import { loadOrderXml } from './orderFile.js'

// Hands new orders over to NAV like the old shop did: one file per order (<order number>.xml) in a folder on the server.
// In NAV, "download orders" (Codeunit 75001, downloadShopOrders) fetches every file there by FTP and deletes it, so the
// folder always holds exactly the orders NAV has not collected yet.
//
// Off unless both settings are there:
//   NAV_EXPORT_DIR   the folder
//   NAV_EXPORT_FROM  only orders from this moment on, e.g. 2026-12-31 or 2026-12-31T08:00:00+01:00, so switching it on
//                    never sends older (test) orders to NAV
const RETRY_MS = 60_000

const dir = (process.env.NAV_EXPORT_DIR || '').trim()
const from = new Date((process.env.NAV_EXPORT_FROM || '').trim() || Number.NaN)
const enabled = Boolean(dir) && !Number.isNaN(from.getTime())

// The file is made unreadable for others and only opened up when it is complete, so NAV never gets half an order
export async function writeOrderFile(folder, orderNo, xml) {
  const file = path.join(folder, `${orderNo}.xml`)
  await rm(file, { force: true }) // left over when the server stopped in the middle of the last attempt
  const handle = await open(file, 'wx', 0o600)
  try {
    await handle.writeFile(xml)
    await handle.sync()
    await handle.chmod(0o640)
  } catch (error) {
    await rm(file, { force: true }).catch(() => {})
    throw error
  } finally {
    await handle.close()
  }
}

// Writes the oldest waiting order and marks it as handed over; false when none is waiting. SKIP LOCKED: two processes
// never take the same order. The file comes first: if the database fails afterwards, the order is written again, never
// lost (NAV refuses an order number it already has).
const exportNext = () =>
  transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT order_no FROM orders WHERE status = 'new' AND created_at >= $1
        ORDER BY created_at, order_no LIMIT 1 FOR UPDATE SKIP LOCKED`,
      [from],
    )
    if (!rows[0]) return false
    const orderNo = rows[0].order_no
    await writeOrderFile(dir, orderNo, await loadOrderXml(client, orderNo))
    await client.query("UPDATE orders SET status = 'exported', exported_at = now() WHERE order_no = $1", [orderNo])
    console.log('Order handed over to NAV:', orderNo)
    return true
  })

let running = null
let again = false
let stopping = false
let timer

// Writes all waiting orders in the background. Called after each order and at the start of the server; when it fails
// (folder missing, database away), the orders wait and it is tried again every minute. The customer never notices.
export function exportNewOrders() {
  if (!enabled || stopping) return
  if (running) {
    again = true
    return
  }
  clearTimeout(timer)
  running = (async () => {
    try {
      do {
        again = false
        while (!stopping && (await exportNext()));
      } while (again && !stopping)
    } catch (error) {
      console.error('Orders not handed over to NAV, next try in a minute:', error.code || error.message)
      timer = setTimeout(exportNewOrders, RETRY_MS)
      timer.unref()
    } finally {
      running = null
    }
  })()
}

export function startOrderExport() {
  if (dir && !enabled) console.error('NAV_EXPORT_DIR is set, but NAV_EXPORT_FROM is missing or not a date: orders are not handed over to NAV')
  exportNewOrders()
}

// Before the server stops: the order being written is finished first
export async function stopOrderExport() {
  stopping = true
  clearTimeout(timer)
  await running
}
