import { useState } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'

// Password input with the show/hide eye (login, setting a password, account settings)
export default function PasswordField({ id, label, value, onChange, autoComplete, describedBy, invalid, autoFocus }) {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)
  return (
    <>
      <label htmlFor={id} className="auth-label mt-5">
        {label}
      </label>
      <div className="auth-field">
        <Lock size={18} strokeWidth={1.75} aria-hidden="true" />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          required
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="auth-eye"
          aria-label={t(visible ? 'login.hidePassword' : 'login.showPassword')}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" /> : <Eye size={18} strokeWidth={1.75} aria-hidden="true" />}
        </button>
      </div>
    </>
  )
}
