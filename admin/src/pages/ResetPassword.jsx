import { ArrowLeft, LockKeyhole, Mail } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import LoadingScreen from '../components/LoadingScreen.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { useAuth } from '../context/contexts.js'
import usePageTitle from '../hooks/usePageTitle.js'
import { api } from '../utils/api.js'

const MIN_PASSWORD = 10

// "Forgot password?": step 1 sends a code by email, step 2 takes the code and the new password and logs in
export default function ResetPassword() {
  const { t, i18n } = useTranslation()
  const { user, checking, boot, resetPassword } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: location.state?.username || '', code: '', next: '', confirm: '' })
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  usePageTitle(t('reset.title'))

  if (checking) return <LoadingScreen {...boot} />
  if (user) return <Navigate to="/" replace />

  const set = (name) => (value) => {
    setForm((current) => ({ ...current, [name]: value }))
    setError(null)
  }

  const sendCode = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api('/admin/password/code', { method: 'POST', body: { username: form.username, language: i18n.resolvedLanguage } })
      setSent(true)
    } catch (failure) {
      setError(failure.code || 'serverError')
    }
    setBusy(false)
  }

  const save = async (event) => {
    event.preventDefault()
    if (form.next.length < MIN_PASSWORD) return setError('passwordTooShort')
    if (form.next !== form.confirm) return setError('mismatch')
    setBusy(true)
    const failure = await resetPassword({ username: form.username, code: form.code, password: form.next })
    setBusy(false)
    if (failure) setError(failure)
    else navigate('/', { replace: true })
  }

  const startAgain = () => {
    setSent(false)
    setError(null)
    setForm((current) => ({ ...current, code: '' }))
  }

  return (
    <main className="grid min-h-screen place-items-center bg-surface px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/images/logo-black.png" alt="ihle®" width="298" height="108" className="h-9 w-auto" />
          <h1 className="mt-6 text-2xl tracking-tight">{t('reset.title')}</h1>
          <p className="mt-1.5 text-sm text-muted" role="status">
            {t(sent ? 'reset.sent' : 'reset.subtitle')}
          </p>
        </div>

        <form onSubmit={sent ? save : sendCode} className="card space-y-4 p-6 shadow-[0_20px_50px_-30px_rgb(15_23_42/0.4)]" noValidate>
          <div>
            <label htmlFor="username" className="field-label">
              {t('login.username')}
            </label>
            {/* stays a real field in step 2, so password managers save the new password for this user */}
            <input
              id="username"
              className="field read-only:bg-surface read-only:text-muted"
              autoComplete="username"
              value={form.username}
              onChange={(event) => set('username')(event.target.value)}
              readOnly={sent}
              required
            />
          </div>
          {sent && (
            <>
              <div>
                <label htmlFor="code" className="field-label">
                  {t('reset.code')}
                </label>
                <input
                  id="code"
                  className="field"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={12}
                  value={form.code}
                  onChange={(event) => set('code')(event.target.value)}
                  autoFocus
                  required
                />
              </div>
              <PasswordInput id="next" label={t('reset.next')} value={form.next} onChange={set('next')} autoComplete="new-password" aria-describedby="rules" />
              <p id="rules" className="text-xs text-muted">
                {t('reset.rules', { count: MIN_PASSWORD })}
              </p>
              <PasswordInput id="confirm" label={t('reset.confirm')} value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
            </>
          )}
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger" role="alert">
              {t(`reset.errors.${error}`, { count: MIN_PASSWORD, defaultValue: t('reset.errors.serverError') })}
            </p>
          )}
          <button
            type="submit"
            className="btn btn-primary w-full"
            disabled={busy || !form.username.trim() || (sent && (!form.code.trim() || !form.next || !form.confirm))}
          >
            {sent ? <LockKeyhole size={16} aria-hidden="true" /> : <Mail size={16} aria-hidden="true" />}
            {t(sent ? 'reset.save' : 'reset.send')}
          </button>
          {sent && (
            <button type="button" className="btn btn-secondary w-full" onClick={startAgain}>
              {t('reset.again')}
            </button>
          )}
        </form>
        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
            <ArrowLeft size={15} aria-hidden="true" />
            {t('reset.back')}
          </Link>
        </p>
      </div>
    </main>
  )
}
