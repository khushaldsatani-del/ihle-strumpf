import { open, readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { query, transaction } from '../../../config/db.js'
import { loadOrderXml } from './orderFile.js'

// Hands new orders over to NAV like the old shop did: one file per order (<order number>.xml) in a folder on the server.
// In NAV, "download orders" (Codeunit 75001, downloadShopOrders) fetches every file there by FTP and deletes it, so the
// folder always holds exactly the orders NAV has not collected yet. The status of an order follows its file:
//   new       no file yet
//   provided  the file waits in the folder ("XML bereitgestellt")
//   exported  NAV has collected the file ("An NAV übergeben"); whether NAV's own import worked is not known here
//
// Off unless both settings are there:
//   NAV_EXPORT_DIR   the folder
//   NAV_EXPORT_FROM  only orders from this moment on, e.g. 2026-12-31 or 2026-12-31T08:00:00+01:00, so switching it on
//                    never sends older (test) orders to NAV
const RETRY_MS = 60_000
const PICKUP_CHECK_MS = 30_000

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

// Writes the oldest new order and marks it as provided; returns its number, or null when there is none. SKIP LOCKED: two
// processes never take the same order. The file comes first: if the database fails afterwards, the order is written
// again, never lost (NAV refuses an order number it already has).
const exportNext = () =>
  transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT order_no FROM orders WHERE status = 'new' AND created_at >= $1
        ORDER BY created_at, order_no LIMIT 1 FOR UPDATE SKIP LOCKED`,
      [from],
    )
    if (!rows[0]) return null
    const orderNo = rows[0].order_no
    await writeOrderFile(dir, orderNo, await loadOrderXml(client, orderNo))
    await client.query("UPDATE orders SET status = 'provided' WHERE order_no = $1", [orderNo])
    return orderNo
  })

// The orders whose files this process knows to be in the folder
const provided = new Set()

// The order numbers of the files in the folder. A missing or unreadable folder is an error, never "all collected".
export async function orderFiles(folder) {
  const names = await readdir(folder)
  return new Set(names.filter((name) => name.endsWith('.xml')).map((name) => name.slice(0, -4)))
}

// Looks which files NAV has taken since the last time and marks those orders as handed over. The database is only asked
// when a file is gone, so it can rest while nothing happens. Several processes may do this: the second one changes nothing.
async function checkPickups() {
  const known = [...provided] // before reading the folder: these files were complete by then
  const files = await orderFiles(dir)
  for (const orderNo of files) provided.add(orderNo)
  const collected = known.filter((orderNo) => !files.has(orderNo))
  if (!collected.length) return
  const { rows } = await query(
    "UPDATE orders SET status = 'exported', exported_at = now() WHERE status = 'provided' AND order_no = ANY($1) RETURNING order_no",
    [collected],
  )
  for (const orderNo of collected) provided.delete(orderNo)
  for (const row of rows) console.log('Order collected by NAV:', row.order_no)
}

// At the start of the server: orders whose files were collected while it was off, and orders that an earlier version
// marked as handed over although their file is still waiting
async function readProvidedOrders() {
  const { rows } = await query("SELECT order_no FROM orders WHERE status = 'provided'")
  for (const row of rows) provided.add(row.order_no)
  const files = await orderFiles(dir)
  for (const orderNo of files) provided.add(orderNo)
  await query("UPDATE orders SET status = 'provided', exported_at = NULL WHERE status = 'exported' AND created_at >= $1 AND order_no = ANY($2)", [
    from,
    [...files],
  ])
}

let pickupTimer
let pickups = null // the check running right now
let started = false

function watchPickups() {
  if (stopping) return
  pickups = (async () => {
    try {
      if (!started) await readProvidedOrders()
      started = true
      await checkPickups()
    } catch (error) {
      console.error('Pickup by NAV not checked, next try in a moment:', error.code || error.message)
    }
  })()
  pickups.then(() => {
    if (stopping) return
    pickupTimer = setTimeout(watchPickups, PICKUP_CHECK_MS)
    pickupTimer.unref()
  })
}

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
        let orderNo
        while (!stopping && (orderNo = await exportNext())) {
          provided.add(orderNo) // only now: the file is complete and the status saved
          console.log('Order file ready for NAV:', orderNo)
        }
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
  if (enabled) watchPickups()
}

// Before the server stops: the order being written and the running check are finished first
export async function stopOrderExport() {
  stopping = true
  clearTimeout(timer)
  clearTimeout(pickupTimer)
  await Promise.all([running, pickups])
}
