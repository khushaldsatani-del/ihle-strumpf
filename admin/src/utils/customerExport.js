// The customer export for checking the shop's customers against NAV (asked by Mike Scholz, 22.12.2026).
// Values are the ones the import stored, not translated (payment "purchaseorder", country "DE"), so they compare 1:1.
// Two sheets: one row per customer, and one row per delivery address (a customer can have many).
// VAT ID and salesperson are left out: the NAV import doesn't fill them, so they would look like differences.

import { accessState } from './access.js'

const ADDRESS_FIELDS = ['firstName', 'lastName', 'street', 'postcode', 'city', 'country', 'phone']

export function customerSheets(t, customers, formatDate) {
  const label = (key) => t(`customers.export.${key}`)
  // NAV puts the name into Firstname/Lastname; the separate Company field only gets a column when it is used
  const fieldsFor = (addresses) => (addresses.some((address) => address.company) ? ['company', ...ADDRESS_FIELDS] : ADDRESS_FIELDS)
  const sorted = [...customers].sort((a, b) => a.number.localeCompare(b.number))
  const billingFields = fieldsFor(sorted.map((customer) => customer.billing))
  const shippingFields = fieldsFor(sorted.flatMap((customer) => customer.shippingAddresses))

  return [
    {
      name: label('sheetCustomers'),
      header: [
        ...['number', ...billingFields, 'email', 'priceGroup', 'customerGroup', 'paymentCode', 'paymentMethod', 'shippingAgent', 'shippingCount', 'hasLogin', 'updated'].map(label),
      ],
      rows: sorted.map((customer) => [
        customer.number,
        ...billingFields.map((field) => customer.billing[field]),
        customer.email,
        customer.priceGroup,
        customer.group,
        customer.paymentCode,
        customer.paymentMethod,
        customer.shippingAgent,
        customer.shippingAddresses.length,
        t(`customers.access.state.${accessState(customer)}`),
        formatDate(customer.updatedAt),
      ]),
    },
    {
      name: label('sheetShipping'),
      header: ['number', 'shippingNo', ...shippingFields].map(label),
      rows: sorted.flatMap((customer) => customer.shippingAddresses.map((address, i) => [customer.number, i + 1, ...shippingFields.map((field) => address[field])])),
    },
  ]
}
