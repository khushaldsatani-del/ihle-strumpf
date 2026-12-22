import { CircleAlert, Mail, Phone } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const PHONE = '+49 37369 84690'
const EMAIL = 'info@ihle-strumpf.de'

// Frame of the login and the "set password" page: form on the left, picture on the right (desktop only)
export function AuthPage({ title, children }) {
  const { t } = useTranslation()
  return (
    <div className="mx-auto grid max-w-[96rem] items-stretch gap-8 px-4 pb-20 pt-6 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:px-16 lg:pt-10">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center py-4 lg:py-12">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16355b]">{t('login.eyebrow')}</p>
        <h1 className="type-page-title mt-3">{title}</h1>
        {children}
      </div>
      <div className="relative hidden min-h-[36rem] overflow-hidden rounded-[2rem] bg-ihle-mist lg:block">
        <img src="/images/colors/banner.webp" alt="" className="absolute inset-0 size-full object-cover object-right" />
      </div>
    </div>
  )
}

// Error message under a form (announced to screen readers)
export function FormError({ id, children }) {
  return (
    <div aria-live="polite">
      {children && (
        <p id={id} className="mt-5 flex items-start gap-2.5 rounded-xl bg-[#fdf0ee] p-3.5 text-sm font-medium text-[#b64558]">
          <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-px shrink-0" />
          {children}
        </p>
      )}
    </div>
  )
}

// How to reach Ihle about the shop access
export function ContactLines() {
  const link = 'inline-flex items-center gap-2 font-semibold text-heading underline underline-offset-2'
  return (
    <ul className="mt-3 grid gap-2 text-sm">
      <li>
        <a href={`mailto:${EMAIL}`} className={link}>
          <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
          {EMAIL}
        </a>
      </li>
      <li>
        <a href={`tel:${PHONE.replaceAll(' ', '')}`} className={link}>
          <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
          {PHONE}
        </a>
      </li>
    </ul>
  )
}
