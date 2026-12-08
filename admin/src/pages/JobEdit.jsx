import { Loader2, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { EmptyState, PageHeader } from '../components/ui.jsx'
import { api } from '../utils/api.js'
import { JOB_CATEGORIES, JOB_LANGUAGES, JOB_LIMITS, LANGUAGE_NAMES, jobBody, jobError } from '../utils/jobs.js'

const EMPTY_TEXT = { title: '', text: '' }
const filled = (text) => Boolean(text?.title?.trim())

// Write a new entry (/jobs/new) or change one (/jobs/:id): title and description per language, category,
// visibility and position
export default function JobEdit() {
  const { t } = useTranslation()
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()

  // sortOrder '' = the backend puts a new entry at the end of its category
  const [form, setForm] = useState(isNew ? { category: 'apprenticeship', visible: true, sortOrder: '', texts: {} } : null)
  const [language, setLanguage] = useState('de')
  const [state, setState] = useState(isNew ? 'ready' : 'loading') // loading | ready | missing | saving
  const [error, setError] = useState(null)
  const [loadError, setLoadError] = useState(null) // the backend's error while loading an existing entry

  // An existing entry: the list holds everything (only a handful of entries)
  useEffect(() => {
    if (isNew) return
    let active = true
    api('/admin/jobs')
      .then(({ jobs }) => {
        if (!active) return
        const item = jobs.find((entry) => String(entry.id) === id)
        if (!item) return setState('missing')
        setForm(jobBody(item))
        setState('ready')
      })
      .catch((failure) => {
        if (!active) return
        setLoadError(failure)
        setState('missing')
      })
    return () => {
      active = false
    }
  }, [id, isNew])

  if (state === 'loading') {
    return (
      <div className="card grid place-items-center py-16 text-muted">
        <Loader2 size={22} className="animate-spin" aria-label={t('common.loading')} />
      </div>
    )
  }
  if (state === 'missing') {
    return (
      <>
        <PageHeader title={t('jobs.editTitle')} back={{ to: '/jobs', label: t('jobs.back') }} />
        <div className="card">
          <EmptyState
            title={loadError ? jobError(t, loadError) : t('jobs.notFound')}
            text={loadError ? null : t('jobs.notFoundText')}
          />
        </div>
      </>
    )
  }

  const text = form.texts[language] || EMPTY_TEXT
  const setText = (field, value) =>
    setForm((current) => ({ ...current, texts: { ...current.texts, [language]: { ...EMPTY_TEXT, ...current.texts[language], [field]: value } } }))
  const set = (field, value) => setForm((current) => ({ ...current, [field]: value }))

  const save = async (event) => {
    event.preventDefault()
    setError(null)
    if (!filled(form.texts.de)) {
      setLanguage('de')
      setError(t('jobs.errors.germanTitleMissing'))
      return
    }
    setState('saving')
    try {
      await api(isNew ? '/admin/jobs' : `/admin/jobs/${id}`, { method: isNew ? 'POST' : 'PUT', body: jobBody(form) })
      navigate('/jobs')
    } catch (saveError) {
      setError(jobError(t, saveError))
      setState('ready')
    }
  }

  const saving = state === 'saving'

  return (
    <form onSubmit={save} noValidate>
      <PageHeader
        title={t(isNew ? 'jobs.newTitle' : 'jobs.editTitle')}
        back={{ to: '/jobs', label: t('jobs.back') }}
        actions={
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            {t(saving ? 'jobs.saving' : 'jobs.save')}
          </button>
        }
      />

      {error && (
        <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="card p-5 sm:p-6" aria-labelledby="job-content">
          <h2 id="job-content" className="text-lg">
            {t('jobs.content')}
          </h2>
          <p className="mt-1 text-sm text-muted">{t('jobs.contentHint')}</p>

          <div role="tablist" aria-label={t('jobs.languages')} className="mt-5 flex flex-wrap gap-1.5">
            {JOB_LANGUAGES.map((code) => {
              const active = code === language
              return (
                <button
                  key={code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={LANGUAGE_NAMES[code]}
                  onClick={() => setLanguage(code)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold uppercase transition-colors ${
                    active ? 'bg-brand text-white' : 'border border-line-strong text-body hover:bg-hover'
                  }`}
                >
                  {code}
                  {code === 'de' && <span aria-hidden="true">*</span>}
                  <span
                    className={`size-1.5 rounded-full ${filled(form.texts[code]) ? (active ? 'bg-white' : 'bg-ok') : active ? 'bg-white/40' : 'bg-slate-300'}`}
                    aria-hidden="true"
                  />
                  <span className="sr-only">{filled(form.texts[code]) ? '' : `(${t('jobs.missing')})`}</span>
                </button>
              )
            })}
          </div>

          <div role="tabpanel" className="mt-5 space-y-4" lang={language}>
            <p className="text-sm font-semibold text-heading">{LANGUAGE_NAMES[language]}</p>
            <div>
              <label htmlFor="job-title" className="field-label">
                {t('jobs.fieldTitle')}
                {language === 'de' && ' *'}
              </label>
              <input
                id="job-title"
                className="field"
                value={text.title}
                maxLength={JOB_LIMITS.title}
                onChange={(event) => setText('title', event.target.value)}
                aria-describedby="job-title-hint"
              />
              <p id="job-title-hint" className="mt-1.5 text-xs text-muted">
                {t('jobs.fieldTitleHint')}
              </p>
            </div>
            <div>
              <label htmlFor="job-text" className="field-label">
                {t('jobs.fieldText')}
              </label>
              <textarea
                id="job-text"
                className="field h-auto min-h-32 py-2.5 leading-relaxed"
                rows={5}
                value={text.text}
                maxLength={JOB_LIMITS.text}
                onChange={(event) => setText('text', event.target.value)}
                aria-describedby="job-text-hint"
              />
              <p id="job-text-hint" className="mt-1.5 text-xs text-muted">
                {t('jobs.fieldTextHint')}
              </p>
            </div>
          </div>
        </section>

        <section className="card space-y-4 p-5" aria-labelledby="job-settings">
          <h2 id="job-settings" className="text-lg">
            {t('jobs.settings')}
          </h2>
          <div>
            <label htmlFor="job-category" className="field-label">
              {t('jobs.fieldCategory')}
            </label>
            <select id="job-category" className="field" value={form.category} onChange={(event) => set('category', event.target.value)}>
              {JOB_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(`jobs.categories.${category}`)}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-brand"
              checked={form.visible}
              onChange={(event) => set('visible', event.target.checked)}
            />
            <span>
              <span className="block text-sm font-semibold text-heading">{t('jobs.fieldVisible')}</span>
              <span className="block text-xs text-muted">{t('jobs.fieldVisibleHint')}</span>
            </span>
          </label>
          <div>
            <label htmlFor="job-sort" className="field-label">
              {t('jobs.fieldSort')}
            </label>
            <input
              id="job-sort"
              type="number"
              step="1"
              inputMode="numeric"
              className="field"
              value={form.sortOrder}
              placeholder={isNew ? t('jobs.fieldSortAuto') : undefined}
              onChange={(event) => set('sortOrder', event.target.value)}
              aria-describedby="job-sort-hint"
            />
            <p id="job-sort-hint" className="mt-1.5 text-xs text-muted">
              {t('jobs.fieldSortHint')}
            </p>
          </div>
        </section>
      </div>
    </form>
  )
}
