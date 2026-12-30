import { useEffect, useId, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Hash, MailCheck, Wrench } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthPage, ContactLines, FormError } from '../components/auth/AuthPage.jsx'
import PasswordField from '../components/auth/PasswordField.jsx'
import RollText from '../components/common/RollText.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../utils/api.js'

// Error code of the backend → text
const ERROR_TEXTS = {
  wrongCredentials: 'login.access.wrongPassword',
  tooManyAttempts: 'settings.password.errors.tooManyAttempts',
  offline: 'settings.password.errors.offline',
}

// While the password emails don't work: a maintenance message instead of "email is on its way" or "could not be sent".
// Set to false to get the normal messages back.
const EMAIL_MAINTENANCE = true
const EMAIL_STEPS = ['linkSent', 'alreadySent', 'mailFailed']

// Look of a message: icon, its colour, background
const LOOKS = {
  sent: { Icon: MailCheck, color: 'text-[#3f7a4f]', background: 'bg-[#f1f6ef]' },
  maintenance: { Icon: Wrench, color: 'text-[#16355b]', background: 'bg-ihle-mist' },
  problem: { Icon: CircleAlert, color: 'text-[#b64558]', background: 'bg-[#fdf0ee]' },
}

// Result of the number check that ends here with a message instead of a password
function Notice({ step, email, onBack }) {
  const { t } = useTranslation()
  const heading = useRef(null)
  const sent = step === 'linkSent' || step === 'alreadySent'
  const { Icon, color, background } = LOOKS[sent ? 'sent' : step] || LOOKS.problem

  // The form is gone: move the focus to the message, so screen readers and the keyboard continue there
  useEffect(() => heading.current?.focus(), [])

  return (
    <div className="mt-8">
      <div className={`rounded-2xl p-5 ${background}`}>
        <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2.5 text-lg font-bold text-heading outline-none">
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" className={`shrink-0 ${color}`} />
          {t(`login.access.${step}Title`)}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-heading">{t(`login.access.${step}`, { email })}</p>
        {!sent && <ContactLines />}
      </div>
      {sent && (
        <div className="mt-5 text-sm leading-relaxed text-body">
          {t('login.access.spam')}
          <ContactLines />
        </div>
      )}
      <button type="button" className="auth-btn auth-btn--ghost mt-7" onClick={onBack}>
        <RollText>{t('login.access.otherNumber')}</RollText>
      </button>
    </div>
  )
}

/**
 * Login for registered customers, as agreed with Ihle (22.12.2026): first the customer number. A customer without a
 * password yet gets a link by email to set one (SetPassword.jsx), everyone else goes on to the password.
 */
export default function Login() {
  const { t, i18n } = useTranslation()
  const id = useId()
  const navigate = useNavigate()
  const location = useLocation()
  const { isLoggedIn, user, login, logout } = useAuth()
  const [customerNumber, setCustomerNumber] = useState('')
  const [password, setPassword] = useState('')
  const [result, setResult] = useState({ step: 'number' }) // step: number | password | a message (see Notice)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const { step } = result

  const restart = () => {
    setResult({ step: 'number' })
    setPassword('')
    setError(null)
  }

  // Asks the backend how to go on with this number; forgot: send the link although there is a password
  const check = async (forgot) => {
    setBusy(true)
    setError(null)
    try {
      setResult(await api('/shop/access/start', { method: 'POST', body: { customerNumber: customerNumber.trim(), forgot, language: i18n.resolvedLanguage } }))
    } catch (failure) {
      // 404: a backend from before this step (while an update is being rolled out) – go on to the password
      if (failure.status === 404 && !forgot) setResult({ step: 'password' })
      else setError(failure.code)
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (busy) return
    if (step === 'number') return check(false)
    setBusy(true)
    const failure = await login(customerNumber, password)
    setBusy(false)
    // back to the page the customer came from, otherwise to the products
    if (!failure) navigate(location.state?.from ?? '/products', { replace: true })
    else if (failure === 'blocked') setResult({ step: 'blocked' })
    else setError(failure)
  }

  if (isLoggedIn) {
    return (
      <AuthPage title={t('login.title')}>
        <div className="mt-8">
          <p className="flex items-start gap-3 rounded-2xl bg-[#f1f6ef] p-4 text-sm leading-relaxed text-heading">
            <CircleCheck size={20} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-[#3f7a4f]" />
            <span>
              {t('login.loggedInAs')}{' '}
              <strong>
                {user.company} ({t('login.customerNumber')} {user.customerNumber})
              </strong>
            </span>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/products" className="auth-btn">
              <RollText>{t('login.toProducts')}</RollText>
            </Link>
            <button type="button" className="auth-btn auth-btn--ghost" onClick={logout}>
              <RollText>{t('nav.logout')}</RollText>
            </button>
          </div>
        </div>
      </AuthPage>
    )
  }

  if (step !== 'number' && step !== 'password') {
    const message = EMAIL_MAINTENANCE && EMAIL_STEPS.includes(step) ? 'maintenance' : step
    return (
      <AuthPage title={t('login.title')}>
        <Notice key={message} step={message} email={result.email} onBack={restart} />
      </AuthPage>
    )
  }

  const errorText = error && t(ERROR_TEXTS[error] || 'login.access.generic')
  const button = step === 'number' ? 'login.access.next' : 'nav.login'

  return (
    <AuthPage title={t('login.title')}>
      {step === 'number' && <p className="mt-3 text-base leading-relaxed text-body">{t('login.access.numberIntro')}</p>}

      <form className="mt-8" onSubmit={onSubmit}>
        <label htmlFor={`${id}-number`} className="auth-label">
          {t('login.customerNumber')}
        </label>
        <div className="auth-field">
          <Hash size={18} strokeWidth={1.75} aria-hidden="true" />
          <input
            id={`${id}-number`}
            type="text"
            inputMode="numeric"
            autoComplete="username"
            required
            readOnly={step === 'password'}
            value={customerNumber}
            aria-describedby={step === 'number' && error ? `${id}-error` : undefined}
            onChange={(event) => {
              setCustomerNumber(event.target.value)
              setError(null)
            }}
          />
          {step === 'password' && (
            <button type="button" className="px-3 text-sm font-semibold text-heading underline underline-offset-2" onClick={restart}>
              {t('login.access.change')}
            </button>
          )}
        </div>

        {step === 'password' && (
          <>
            <PasswordField
              id={`${id}-password`}
              label={t('login.password')}
              value={password}
              autoComplete="current-password"
              autoFocus
              invalid={error === 'wrongCredentials'}
              describedBy={error ? `${id}-error` : undefined}
              onChange={(value) => {
                setPassword(value)
                setError(null)
              }}
            />
            <button
              type="button"
              className="mt-3 text-sm font-semibold text-heading underline underline-offset-2"
              disabled={busy}
              onClick={() => check(true)}
            >
              {t('login.access.forgot')}
            </button>
          </>
        )}

        <FormError id={`${id}-error`}>{errorText}</FormError>

        <button type="submit" className="auth-btn mt-7 w-full" disabled={busy}>
          <RollText>{t(busy ? 'login.access.checking' : button)}</RollText>
        </button>
      </form>
    </AuthPage>
  )
}
