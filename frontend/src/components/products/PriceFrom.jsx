import { useTranslation } from 'react-i18next'
import { Skeleton } from '../common/Loading.jsx'
import { Star } from '../common/ShippingNote.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import usePrices from '../../hooks/usePrices.js'
import formatPrice from '../../utils/formatPrice.js'

/**
 * Price in the product overview (cards and list rows), only for logged-in customers; guests get nothing.
 * No order fields here: colour and size are chosen on the product page (Ihle's wish), so the overview shows the
 * lowest price of the article's SKUs as "ab 4,30 €" (only the price when all SKUs cost the same).
 * color: a colour chosen in the colour filter; then only that colour's SKUs count.
 */
export default function PriceFrom({ product, color }) {
  const { t, i18n } = useTranslation()
  const { isLoggedIn } = useAuth()
  const priceData = usePrices()

  if (!isLoggedIn) return null

  // While the customer's prices load, a small placeholder stands where the price will appear
  if (!priceData) {
    return (
      <div className="order-form">
        <p className="order-price">
          <Skeleton className="inline-block h-[0.9em] w-16 align-middle" />
        </p>
      </div>
    )
  }

  const variants = color ? product.variants.filter((variant) => variant.color === color) : product.variants
  // SKUs without a price (or a price of 0) are not counted
  const prices = variants.map((variant) => priceData.prices[variant.sku]).filter((price) => price > 0)
  if (!prices.length) return null

  const lowest = Math.min(...prices)
  const price = formatPrice(lowest, priceData.currency, i18n.resolvedLanguage)

  return (
    <div className="order-form">
      <p className="order-price">
        {prices.some((other) => other !== lowest) ? t('order.priceFrom', { price }) : price}
        <Star />
      </p>
    </div>
  )
}
