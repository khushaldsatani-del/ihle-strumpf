import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

// Password field with a button to show what was typed; other props go to the input
export default function PasswordInput({ id, label, onChange, ...props }) {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="relative">
        <input id={id} type={visible ? 'text' : 'password'} className="field pr-10" onChange={(event) => onChange(event.target.value)} required {...props} />
        <button
          type="button"
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-heading"
          onClick={() => setVisible((value) => !value)}
          aria-label={t(visible ? 'login.hidePassword' : 'login.showPassword')}
        >
          {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </div>
    </div>
  )
}
