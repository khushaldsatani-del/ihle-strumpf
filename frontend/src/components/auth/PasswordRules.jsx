import { Check, Circle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { MIN_PASSWORD, PASSWORD_RULES } from '../../utils/passwordRules.js'

// The rules for a new password; each one gets a tick as soon as the typed password meets it
export default function PasswordRules({ id, password }) {
  const { t } = useTranslation()
  return (
    <ul id={id} className="mt-3 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
      {PASSWORD_RULES.map(({ key, test }) => {
        const met = test(password)
        const Icon = met ? Check : Circle
        return (
          <li key={key} className={`flex items-start gap-2 ${met ? 'font-semibold text-[#24613a]' : 'text-body'}`}>
            <Icon size={met ? 16 : 10} strokeWidth={met ? 2.5 : 2} aria-hidden="true" className={`shrink-0 ${met ? 'mt-0.5' : 'mx-[3px] mt-[5px]'}`} />
            <span>
              {t(`settings.password.rules.${key}`, { count: MIN_PASSWORD })}
              {met && <span className="sr-only"> ({t('settings.password.rules.met')})</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
