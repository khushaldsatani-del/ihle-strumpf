import { useEffect, useId, useState } from 'react'
import { CircleAlert, Hash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthPage, FormError } from '../components/auth/AuthPage.jsx'
import PasswordField from '../components/auth/PasswordField.jsx'
import PasswordRules from '../components/auth/PasswordRules.jsx'
import { PageLoader } from '../components/common/Loading.jsx'
import RollText from '../components/common/RollText.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../utils/api.js'
import { MIN_PASSWORD, passwordOk } from '../utils/passwordRules.js'

/**
 * Page behind the link in the email (/set-password?token=…): the customer chooses a password and is logged in.
 * The link works once and for a limited time; the backend checks it when the page opens and again when saving.
 */
export default function SetPassword() {
  const { t } = useTranslation()
  const id = useId()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const location = useLocation()
  const urlToken = params.get('token')
  const token = urlToken || location.state?.token || ''
  const { setPasswordWithLink } = useAuth()
  const [link, setLink] = useState({ status: 'checking' }) // checking | ready | invalid | failed
  const [form, setForm] = useState({ next: '', confirm: '' })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  // Take the secret out of the address bar and the browser history; the page state keeps it for a reload
  useEffect(() => {
    if (urlToken) navigate('/set-password', { replace: true, state: { token: urlToken } })
  }, [urlToken, navigate])

  useEffect(() => {
    let active = true
    api('/shop/access/check', { method: 'POST', body: { token } })
      .then((customer) => active && setLink({ status: 'ready', ...customer }))
      .catch((failure) => active && setLink({ status: failure.code === 'linkInvalid' ? 'invalid' : 'failed', code: failure.code }))
    return () => {
      active = false
    }
  }, [token])

  const field = (name) => (value) => {
    setForm((current) => ({ ...current, [name]: value }))
    setError(null)
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (saving) return
    if (!passwordOk(form.next)) return setError('passwordTooWeak')
    if (form.next !== form.confirm) return setError('mismatch')
    setSaving(true)
    const failure = await setPasswordWithLink(token, form.next)
    setSaving(false)
    if (!failure) navigate('/products', { replace: true })
    else if (failure === 'linkInvalid') setLink({ status: 'invalid' })
    else setError(failure)
  }

  if (link.status === 'checking') return <PageLoader />

  const errorText = (code) => {
    if (code === 'maintenance') return t('login.access.maintenance')
    return ['passwordTooShort', 'passwordTooWeak', 'mismatch', 'offline'].includes(code) ? t(`settings.password.errors.${code}`, { count: MIN_PASSWORD }) : t('login.access.generic')
  }

  if (link.status !== 'ready') {
    const invalid = link.status === 'invalid'
    return (
      <AuthPage title={t(invalid ? 'login.access.linkInvalidTitle' : 'login.access.setTitle')}>
        <p role="alert" className="mt-8 flex items-start gap-3 rounded-2xl bg-[#fdf0ee] p-5 text-sm leading-relaxed text-heading">
          <CircleAlert size={20} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-[#b64558]" />
          {invalid ? t('login.access.linkInvalid') : errorText(link.code)}
        </p>
        <Link to="/login" className="auth-btn mt-7">
          <RollText>{t('login.access.newLink')}</RollText>
        </Link>
      </AuthPage>
    )
  }

  return (
    <AuthPage title={t('login.access.setTitle')}>
      <p className="mt-3 text-base leading-relaxed text-body">{t('login.access.setIntro')}</p>
      <form className="mt-8" onSubmit={onSubmit} noValidate>
        <label htmlFor={`${id}-number`} className="auth-label">
          {t('login.customerNumber')}
        </label>
        <div className="auth-field">
          <Hash size={18} strokeWidth={1.75} aria-hidden="true" />
          {/* read-only, but a real field: password managers save it as the user name */}
          <input id={`${id}-number`} type="text" autoComplete="username" readOnly value={link.customerNumber} />
        </div>
        <p className="mt-2 text-sm text-body">{link.company}</p>

        <PasswordField
          id={`${id}-next`}
          label={t('settings.password.new')}
          value={form.next}
          onChange={field('next')}
          autoComplete="new-password"
          autoFocus
          invalid={error === 'passwordTooShort' || error === 'passwordTooWeak'}
          describedBy={`${id}-rules${error ? ` ${id}-error` : ''}`}
        />
        <PasswordRules id={`${id}-rules`} password={form.next} />
        <PasswordField
          id={`${id}-confirm`}
          label={t('settings.password.confirm')}
          value={form.confirm}
          onChange={field('confirm')}
          autoComplete="new-password"
          invalid={error === 'mismatch'}
          describedBy={error ? `${id}-error` : undefined}
        />

        <FormError id={`${id}-error`}>{error && errorText(error)}</FormError>

        <button type="submit" className="auth-btn mt-7 w-full" disabled={saving}>
          <RollText>{t(saving ? 'settings.password.saving' : 'login.access.setSubmit')}</RollText>
        </button>
      </form>
    </AuthPage>
  )
}
