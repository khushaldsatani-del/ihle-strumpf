import { AlertTriangle, CheckCircle2, Loader2, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth, useData } from '../context/contexts.js'
import { api } from '../utils/api.js'
import { Modal } from './ui.jsx'

const PARTS = ['products', 'customers', 'photos']
const COUNTDOWN_SECONDS = 10
const DONE_ORDER = ['products', 'codes', 'customers', 'orders', 'photos']

// Empties the shop before a fresh NAV import. The dialog shows what will go and asks for a typed word and the
// admin's password, then counts down from 10; until 0 nothing is sent, so a cancel is always in time. Photos are not from NAV, so they stay unless chosen.
export default function ResetData() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [deleted, setDeleted] = useState(null) // counts of the last deletion
  const close = useCallback(() => setOpen(false), [])

  return (
    <section className="card mt-4 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-base">{t('import.reset.title')}</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">{t('import.reset.text')}</p>
        {deleted && (
          <p className="mt-3 flex items-start gap-2 text-sm text-ok" role="status">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            {t('import.reset.done', {
              list: DONE_ORDER.filter((key) => key in deleted)
                .map((key) => t(`import.reset.doneParts.${key}`, { count: deleted[key] }))
                .join(', '),
            })}
          </p>
        )}
      </div>
      <button type="button" className="btn btn-danger shrink-0" onClick={() => setOpen(true)}>
        <Trash2 size={16} aria-hidden="true" />
        {t('import.reset.open')}
      </button>
      {open && <ResetDialog onClose={close} onDone={setDeleted} />}
    </section>
  )
}

function ResetDialog({ onClose, onDone }) {
  const { t } = useTranslation()
  const { expire } = useAuth()
  const { products, customers, orders, photoStats, navNames, reload } = useData()
  const [parts, setParts] = useState(['products', 'customers'])
  const [word, setWord] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [seconds, setSeconds] = useState(null) // null = no countdown running
  const [cancelled, setCancelled] = useState(false)
  const timer = useRef(null)

  // Leaving the dialog or the page in any way stops the countdown
  useEffect(() => () => clearInterval(timer.current), [])

  const counts = {
    products: products.length,
    skus: products.reduce((sum, product) => sum + product.variants.length, 0),
    codes: Object.keys(navNames?.categories || {}).length + Object.keys(navNames?.groups || {}).length,
    customers: customers.length,
    orders: orders.length,
    photos: photoStats.total,
  }
  const logins = customers.filter((customer) => customer.hasLogin).length
  const newOrders = orders.filter((order) => order.status !== 'exported').length // not collected by NAV yet
  const ready = parts.length > 0 && word.trim().toUpperCase() === t('import.reset.word') && password

  const close = () => !busy && onClose()
  const toggle = (part) => setParts((current) => (current.includes(part) ? current.filter((entry) => entry !== part) : [...current, part]))

  const startCountdown = (event) => {
    event.preventDefault()
    if (!ready || seconds !== null) return
    setError(null)
    setCancelled(false)
    let left = COUNTDOWN_SECONDS
    setSeconds(left)
    timer.current = setInterval(() => {
      left -= 1
      setSeconds(left)
      if (left > 0) return
      clearInterval(timer.current)
      send()
    }, 1000)
  }

  // Back to the form; the word has to be typed again
  const cancelCountdown = () => {
    clearInterval(timer.current)
    setSeconds(null)
    setWord('')
    setCancelled(true)
  }

  const send = async () => {
    setBusy(true)
    try {
      const { deleted } = await api('/admin/reset', { method: 'POST', body: { parts, orders: counts.orders, password } })
      onDone(deleted)
      onClose()
      await reload()
    } catch (failure) {
      if (failure.status === 401) return expire()
      // an answer that isn't from our server (e.g. a timeout on the way) says nothing about whether it was deleted
      setError(t(`import.reset.errors.${failure.code || 'offline'}`, { defaultValue: t('import.reset.errors.offline') }))
      setPassword('')
      setSeconds(null)
      setBusy(false)
      if (failure.code === 'ordersChanged') {
        setWord('')
        await reload()
      }
    }
  }

  if (seconds !== null) {
    return (
      <Modal
        title={t('import.reset.title')}
        onClose={close}
        footer={
          <>
            <button key="stop" type="button" className="btn btn-primary" onClick={cancelCountdown} disabled={busy} autoFocus>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn btn-danger tabular-nums" disabled>
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <AlertTriangle size={16} aria-hidden="true" />}
              {busy ? t('import.reset.deleting') : t('import.reset.countdownButton', { seconds })}
            </button>
          </>
        }
      >
        <div className="rounded-xl bg-red-50 px-4 py-6 text-center text-danger" role="alert">
          <p className="font-heading text-lg font-bold">{t('import.reset.countdownTitle')}</p>
          <p className="my-3 font-heading text-6xl font-bold tabular-nums" aria-hidden="true">
            {seconds}
          </p>
          <p className="text-sm">{parts.map((part) => t(`import.reset.parts.${part}`)).join(' · ')}</p>
          <p className="mt-2 text-sm">{t(busy ? 'import.reset.deleting' : 'import.reset.countdownText')}</p>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      title={t('import.reset.title')}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={close}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="reset-form" className="btn btn-danger" disabled={!ready}>
            <Trash2 size={16} aria-hidden="true" />
            {t('import.reset.confirm')}
          </button>
        </>
      }
    >
      <form id="reset-form" onSubmit={startCountdown} className="-mx-1 max-h-[65vh] space-y-4 overflow-y-auto px-1 text-sm">
        <fieldset>
          <legend className="font-semibold text-heading">{t('import.reset.choose')}</legend>
          {PARTS.map((part) => (
            <label key={part} className="mt-3 flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 size-4 shrink-0 accent-brand" checked={parts.includes(part)} onChange={() => toggle(part)} />
              <span>
                <span className="block font-medium text-heading">{t(`import.reset.parts.${part}`)}</span>
                <span className="text-muted">{t(`import.reset.counts.${part}`, counts)}</span>
                {part === 'customers' && parts.includes(part) && logins > 0 && (
                  <span className="block text-muted">{t('import.reset.logins', { count: logins })}</span>
                )}
                {part === 'customers' && parts.includes(part) && newOrders > 0 && (
                  <span className="block font-semibold text-danger">{t('import.reset.newOrders', { count: newOrders })}</span>
                )}
              </span>
            </label>
          ))}
        </fieldset>

        <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-danger">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t('import.reset.warning')}
        </p>

        <label className="block">
          <span className="mb-1 block font-medium text-heading">{t('import.reset.typeWord', { word: t('import.reset.word') })}</span>
          <input type="text" className="field" value={word} onChange={(event) => setWord(event.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium text-heading">{t('import.reset.password')}</span>
          <input
            type="password"
            className="field"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
        </label>
        {cancelled && (
          <p className="text-ok" role="status">
            {t('import.reset.cancelled')}
          </p>
        )}
        {error && (
          <p className="text-danger" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  )
}
