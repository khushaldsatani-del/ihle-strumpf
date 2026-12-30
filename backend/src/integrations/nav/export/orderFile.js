import { buildOrderXml } from './orderXml.js'

// One order from the database as NAV's XML file, or null when there is no such order.
// Used by the download in the admin panel and by the order folder (orderFolder.js); db: the pool or one connection.
export async function loadOrderXml(db, orderNo) {
  const { rows } = await db.query(
    `SELECT o.*, c.email, c.vat_id,
            json_agg(json_build_object('sku', i.sku, 'amount', i.amount, 'unitPrice', i.unit_price, 'commission', i.commission)
                     ORDER BY i.line_no) AS items
       FROM orders o JOIN customers c ON c.number = o.customer_number JOIN order_items i ON i.order_no = o.order_no
      WHERE o.order_no = $1 GROUP BY o.order_no, c.number`,
    [orderNo],
  )
  const row = rows[0]
  if (!row) return null
  return buildOrderXml(
    {
      orderNo: row.order_no,
      createdAt: row.created_at,
      orderedBy: row.ordered_by || '',
      receiptNo: row.receipt_no,
      deliveryNote: row.delivery_note || '',
      billing: row.billing,
      shippingAddress: row.shipping_address,
      paymentCode: row.payment_code,
      shippingCost: Number(row.shipping_cost),
      items: row.items.map((item) => ({ ...item, unitPrice: Number(item.unitPrice) })),
    },
    { number: row.customer_number, email: row.email, vatId: row.vat_id },
  )
}
