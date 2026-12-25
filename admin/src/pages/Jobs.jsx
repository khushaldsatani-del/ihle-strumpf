import { Check, Eye, EyeOff, Loader2, Pencil, Plus, RotateCw, Save, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, EmptyState, Modal, PageHeader } from '../components/ui.jsx'
import { api } from '../utils/api.js'
import { JOB_CATEGORIES, JOB_LANGUAGES, jobBody, jobError } from '../utils/jobs.js'

// Application e-mail and training flyer link: one setting for the whole shop page
function PageSettings({ settings, onSaved }) {
  const { t } = useTranslation()
  const [form, setForm] = useState(settings)
  const [state, setState] = useState('ready') // ready | saving | saved
  const [error, setError] = useState(null)
  const changed = form.email !== settings.email || form.flyerUrl !== settings.flyerUrl

  const set = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setState('ready')
  }

  const save = async (event) => {
    event.preventDefault()
    setError(null)
    setState('saving')
    try {
      const { settings: saved } = await api('/admin/jobs/settings', { method: 'PUT', body: form })
      setForm(saved)
      onSaved(saved)
      setState('saved')
    } catch (saveError) {
      setError(jobError(t, saveError))
      setState('ready')
    }
  }

  return (
    <form onSubmit={save} noValidate className="card mb-6 p-5 sm:p-6" aria-labelledby="jobs-page-settings">
      <h2 id="jobs-page-settings" className="text-lg">
        {t('jobs.pageSettings')}
      </h2>
      <p className="mt-1 text-sm text-muted">{t('jobs.pageSettingsHint')}</p>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="jobs-email" className="field-label">
            {t('jobs.fieldEmail')}
          </label>
          <input
            id="jobs-email"
            type="email"
            inputMode="email"
            className="field"
            value={form.email}
            onChange={(event) => set('email', event.target.value)}
            aria-describedby="jobs-email-hint"
          />
          <p id="jobs-email-hint" className="mt-1.5 text-xs text-muted">
            {t('jobs.fieldEmailHint')}
          </p>
        </div>
        <div>
          <label htmlFor="jobs-flyer" className="field-label">
            {t('jobs.fieldFlyer')}
          </label>
          <input
            id="jobs-flyer"
            type="url"
            inputMode="url"
            placeholder="https://"
            className="field"
            value={form.flyerUrl}
            onChange={(event) => set('flyerUrl', event.target.value)}
            aria-describedby="jobs-flyer-hint"
          />
          <p id="jobs-flyer-hint" className="mt-1.5 text-xs text-muted">
            {t('jobs.fieldFlyerHint')}
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={state === 'saving' || !changed}>
          {state === 'saving' ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
          {t(state === 'saving' ? 'jobs.saving' : 'jobs.save')}
        </button>
        {state === 'saved' && !changed && (
          <span role="status" className="inline-flex items-center gap-1 text-sm text-ok">
            <Check size={16} aria-hidden="true" />
            {t('jobs.saved')}
          </span>
        )}
      </div>
    </form>
  )
}

// Jobs section: page settings, then all entries (hidden ones included) by category, with show/hide, edit and
// delete. The shop shows the visible ones on /jobs.
export default function Jobs() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [data, setData] = useState(null) // { jobs, settings }; null while loading
  const [loadError, setLoadError] = useState(null)
  const [busy, setBusy] = useState(null) // id of the entry being changed
  const [actionError, setActionError] = useState(null)
  const [deleting, setDeleting] = useState(null) // the entry asked about in the delete dialog

  const fetchJobs = useCallback(
    () =>
      api('/admin/jobs').then(
        (answer) => setData(answer),
        (error) => setLoadError(error),
      ),
    [],
  )

  useEffect(() => {
    fetchJobs()
  }, [fetchJobs])

  const retry = () => {
    setLoadError(null)
    fetchJobs()
  }

  const setJobs = (change) => setData((current) => ({ ...current, jobs: change(current.jobs) }))
  const drop = (id) => setJobs((jobs) => jobs.filter((entry) => entry.id !== id))

  const toggleVisible = async (item) => {
    setBusy(item.id)
    setActionError(null)
    try {
      const { item: saved } = await api(`/admin/jobs/${item.id}`, { method: 'PUT', body: jobBody({ ...item, visible: !item.visible }) })
      setJobs((jobs) => jobs.map((entry) => (entry.id === saved.id ? saved : entry)))
    } catch (error) {
      setActionError(jobError(t, error))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    const item = deleting
    setBusy(item.id)
    setActionError(null)
    try {
      await api(`/admin/jobs/${item.id}`, { method: 'DELETE' })
      drop(item.id)
      setDeleting(null)
    } catch (error) {
      // already gone: drop it from the list as well
      if (error.code === 'notFound') {
        drop(item.id)
        setDeleting(null)
      } else setActionError(jobError(t, error))
    } finally {
      setBusy(null)
    }
  }

  const addButton = (
    <Link to="/jobs/new" className="btn btn-primary">
      <Plus size={16} aria-hidden="true" />
      {t('jobs.add')}
    </Link>
  )

  if (loadError) {
    return (
      <>
        <PageHeader title={t('jobs.title')} description={t('jobs.subtitle')} />
        <div className="card mx-auto max-w-md p-6 text-center" role="alert">
          <p className="font-heading font-bold text-heading">{jobError(t, loadError)}</p>
          <button type="button" className="btn btn-primary mt-4" onClick={retry}>
            <RotateCw size={16} aria-hidden="true" />
            {t('common.retry')}
          </button>
        </div>
      </>
    )
  }

  if (!data) {
    return (
      <>
        <PageHeader title={t('jobs.title')} description={t('jobs.subtitle')} />
        <div className="card grid place-items-center py-16 text-muted">
          <Loader2 size={22} className="animate-spin" aria-label={t('common.loading')} />
        </div>
      </>
    )
  }

  const { jobs } = data

  return (
    <>
      <PageHeader title={t('jobs.title')} description={t('jobs.subtitle')} actions={addButton} />

      <PageSettings settings={data.settings} onSaved={(settings) => setData((current) => ({ ...current, settings }))} />

      {actionError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          {actionError}
        </p>
      )}

      {!jobs.length ? (
        <div className="card">
          <EmptyState title={t('jobs.empty')} text={t('jobs.emptyText')} action={addButton} />
        </div>
      ) : (
        <div className="space-y-6">
          {JOB_CATEGORIES.map((category) => {
            const entries = jobs.filter((item) => item.category === category)
            if (!entries.length) return null
            return (
              <section key={category} className="card overflow-hidden" aria-labelledby={`jobs-${category}`}>
                <h2 id={`jobs-${category}`} className="border-b border-line px-4 py-3 text-base">
                  {t(`jobs.categories.${category}`)} <span className="font-normal text-muted">({entries.length})</span>
                </h2>
                <ul className="divide-y divide-line">
                  {entries.map((item) => {
                    const de = item.texts.de || { title: '', text: '' }
                    return (
                      <li key={item.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                        <button
                          type="button"
                          onClick={() => navigate(`/jobs/${item.id}`)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span>
                              {t('jobs.position')} {item.sortOrder}
                            </span>
                            <Badge tone={item.visible ? 'ok' : 'neutral'}>{t(item.visible ? 'jobs.visible' : 'jobs.hidden')}</Badge>
                          </span>
                          <span className="mt-1 block truncate font-heading font-bold text-heading">{de.title}</span>
                          {de.text && <span className="mt-0.5 line-clamp-1 text-sm text-muted">{de.text}</span>}
                          <span className="mt-2 flex flex-wrap gap-1" aria-label={t('jobs.languages')}>
                            {JOB_LANGUAGES.filter((code) => item.texts[code]).map((code) => (
                              <span key={code} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-slate-600 uppercase">
                                {code}
                              </span>
                            ))}
                          </span>
                        </button>

                        <div className="flex shrink-0 gap-2 sm:ml-auto">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={busy === item.id}
                            onClick={() => toggleVisible(item)}
                            title={t(item.visible ? 'jobs.hide' : 'jobs.show')}
                          >
                            {item.visible ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                            <span className="sr-only">{t(item.visible ? 'jobs.hide' : 'jobs.show')}</span>
                          </button>
                          <Link to={`/jobs/${item.id}`} className="btn btn-secondary btn-sm">
                            <Pencil size={15} aria-hidden="true" />
                            {t('jobs.edit')}
                          </Link>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busy === item.id}
                            onClick={() => setDeleting(item)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                            <span className="sr-only">{t('jobs.delete')}</span>
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}

      {deleting && (
        <Modal
          title={t('jobs.deleteTitle')}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleting(null)}>
                {t('common.cancel')}
              </button>
              <button type="button" className="btn btn-danger" disabled={busy === deleting.id} onClick={remove}>
                <Trash2 size={16} aria-hidden="true" />
                {t('jobs.delete')}
              </button>
            </>
          }
        >
          <p className="text-sm text-body">{t('jobs.deleteText', { title: deleting.texts.de?.title })}</p>
          {actionError && <p role="alert" className="mt-3 text-sm text-danger">{actionError}</p>}
        </Modal>
      )}
    </>
  )
}
