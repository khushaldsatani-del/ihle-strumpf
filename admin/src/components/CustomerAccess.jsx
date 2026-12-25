import { useState } from 'react'
import { Ban, Copy, LockOpen, Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useData } from '../context/contexts.js'
import { accessState } from '../utils/access.js'
import { api } from '../utils/api.js'
import { formatDateTime } from '../utils/format.js'
import { AccessBadge } from './StatusBadges.jsx'

const ERRORS = ['blocked', 'noEmail', 'mailNotSetUp', 'mailFailed', 'shopUrlMissing', 'offline', 'notLoggedIn']

// Shop access of one customer: status, the link to set a password (by email or to copy), block and unblock
export default function CustomerAccess({ customer }) {
  const { t } = useTranslation()
  const { reload } = useData()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { tone: 'ok' | 'danger', text }
  const [link, setLink] = useState(null) // { url, expiresAt }
  const [asking, setAsking] = useState(false) // "really block?"
  const state = accessState(customer)

  // Runs one action, then loads the admin data again so status and last link are current
  const run = async (path, body, onDone) => {
    setBusy(true)
    setMessage(null)
    setLink(null)
    setAsking(false)
    try {
      await onDone(await api(`/admin/access/${encodeURIComponent(customer.number)}/${path}`, { method: 'POST', body }))
      await reload()
    } catch (error) {
      setMessage({ tone: 'danger', text: t(`customers.access.errors.${ERRORS.includes(error.code) ? error.code : 'generic'}`) })
    } finally {
      setBusy(false)
    }
  }

  const send = () => run('send', {}, ({ email }) => setMessage({ tone: 'ok', text: t('customers.access.sent', { email }) }))
  const copy = () =>
    run('copy', {}, async (created) => {
      setLink(created)
      try {
        await navigator.clipboard.writeText(created.url)
        setMessage({ tone: 'ok', text: t('customers.access.copied', { date: formatDateTime(created.expiresAt) }) })
      } catch {
        // the browser refused the clipboard: the link is shown to copy by hand
        setMessage({ tone: 'ok', text: t('customers.access.copyByHand', { date: formatDateTime(created.expiresAt) }) })
      }
    })
  const setBlocked = (blocked) =>
    run('blocked', { blocked }, () => setMessage({ tone: 'ok', text: t(blocked ? 'customers.access.blockedDone' : 'customers.access.unblockedDone') }))

  return (
    <section className="card mt-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base">{t('customers.access.title')}</h2>
        <AccessBadge customer={customer} />
      </div>
      <p className="mt-2 text-sm text-muted">{t(`customers.access.explain.${state}`)}</p>
      {customer.lastLink && (
        <p className="mt-1 text-sm text-muted">
          {t(`customers.access.lastLink.${customer.lastLink.source}`, { date: formatDateTime(customer.lastLink.at) })}
        </p>
      )}
      {customer.openMail && (
        <p className={`mt-1 text-sm ${customer.openMail.status === 'failed' ? 'font-medium text-danger' : 'text-muted'}`}>
          {t(`customers.access.openMail.${customer.openMail.status}`, { date: formatDateTime(customer.openMail.at) })}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {state === 'blocked' ? (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setBlocked(false)}>
            <LockOpen size={16} aria-hidden="true" />
            {t('customers.access.unblock')}
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={send}>
              <Mail size={16} aria-hidden="true" />
              {t('customers.access.send')}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={copy}>
              <Copy size={16} aria-hidden="true" />
              {t('customers.access.copy')}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy || asking} onClick={() => setAsking(true)}>
              <Ban size={16} aria-hidden="true" />
              {t('customers.access.block')}
            </button>
          </>
        )}
      </div>

      {asking && (
        <div className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-heading">
          <p>{t('customers.access.blockQuestion')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setBlocked(true)}>
              {t('customers.access.blockYes')}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAsking(false)}>
              {t('customers.access.cancel')}
            </button>
          </div>
        </div>
      )}

      <div aria-live="polite">
        {message && <p className={`mt-4 text-sm font-medium ${message.tone === 'ok' ? 'text-ok' : 'text-danger'}`}>{message.text}</p>}
      </div>
      {link && (
        <input
          className="field mt-2 w-full"
          readOnly
          value={link.url}
          aria-label={t('customers.access.linkLabel')}
          onFocus={(event) => event.target.select()}
        />
      )}
    </section>
  )
}
