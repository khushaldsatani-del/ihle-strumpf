import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext.jsx'

// The "*" after every article price and total (Ihle's wish); it points to the ShippingNote at the end of the page
export function Star() {
  return <span className="price-star">*</span>
}

// End of every page with prices: "*Versandkosten ermitteln sich gemäß aktueller AGB." Only for logged-in customers,
// as guests see no prices.
export default function ShippingNote({ className = '' }) {
  const { t } = useTranslation()
  const { isLoggedIn } = useAuth()
  if (!isLoggedIn) return null
  return <p className={`mt-12 border-t border-slate-200 pt-4 text-xs text-body ${className}`}>{t('order.shippingNote')}</p>
}
