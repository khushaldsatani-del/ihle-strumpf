import { Loader2, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { EmptyState, PageHeader } from '../components/ui.jsx'
import { api } from '../utils/api.js'
import { LANGUAGE_NAMES, NEWS_LANGUAGES, NEWS_LIMITS, newsBody, newsError } from '../utils/news.js'

// Today as YYYY-MM-DD in the admin's own time zone
const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const EMPTY_TEXT = { title: '', text: '', linkLabel: '' }
const filled = (text) => Boolean(text?.title?.trim())

// Write a new entry (/news/new) or change one (/news/:id): texts per language, date, visibility and link
export default function NewsEdit() {
  const { t } = useTranslation()
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()

  const [form, setForm] = useState(isNew ? { publishedOn: today(), visible: true, linkUrl: '', texts: {} } : null)
  const [language, setLanguage] = useState('de')
  const [state, setState] = useState(isNew ? 'ready' : 'loading') // loading | ready | missing | saving
  const [error, setError] = useState(null)
  const [loadError, setLoadError] = useState(null) // the backend's error while loading an existing entry

  // An existing entry: the list holds everything (there are only a few dozen entries)
  useEffect(() => {
    if (isNew) return
    let active = true
    api('/admin/news')
      .then(({ news }) => {
        if (!active) return
        const item = news.find((entry) => String(entry.id) === id)
        if (!item) return setState('missing')
        setForm(newsBody(item))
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
        <PageHeader title={t('news.editTitle')} back={{ to: '/news', label: t('news.back') }} />
        <div className="card">
          <EmptyState
            title={loadError ? newsError(t, loadError) : t('news.notFound')}
            text={loadError ? null : t('news.notFoundText')}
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
      setError(t('news.errors.germanTitleMissing'))
      return
    }
    setState('saving')
    try {
      await api(isNew ? '/admin/news' : `/admin/news/${id}`, { method: isNew ? 'POST' : 'PUT', body: newsBody(form) })
      navigate('/news')
    } catch (saveError) {
      setError(newsError(t, saveError))
      setState('ready')
    }
  }

  const saving = state === 'saving'

  return (
    <form onSubmit={save} noValidate>
      <PageHeader
        title={t(isNew ? 'news.newTitle' : 'news.editTitle')}
        back={{ to: '/news', label: t('news.back') }}
        actions={
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            {t(saving ? 'news.saving' : 'news.save')}
          </button>
        }
      />

      {error && (
        <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="card p-5 sm:p-6" aria-labelledby="news-content">
          <h2 id="news-content" className="text-lg">
            {t('news.content')}
          </h2>
          <p className="mt-1 text-sm text-muted">{t('news.contentHint')}</p>

          <div role="tablist" aria-label={t('news.languages')} className="mt-5 flex flex-wrap gap-1.5">
            {NEWS_LANGUAGES.map((code) => {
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
                  <span className="sr-only">{filled(form.texts[code]) ? '' : `(${t('news.missing')})`}</span>
                </button>
              )
            })}
          </div>

          <div role="tabpanel" className="mt-5 space-y-4" lang={language}>
            <p className="text-sm font-semibold text-heading">{LANGUAGE_NAMES[language]}</p>
            <div>
              <label htmlFor="news-title" className="field-label">
                {t('news.fieldTitle')}
                {language === 'de' && ' *'}
              </label>
              <input
                id="news-title"
                className="field"
                value={text.title}
                maxLength={NEWS_LIMITS.title}
                onChange={(event) => setText('title', event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="news-text" className="field-label">
                {t('news.fieldText')}
              </label>
              <textarea
                id="news-text"
                className="field h-auto min-h-56 py-2.5 leading-relaxed"
                rows={10}
                value={text.text}
                maxLength={NEWS_LIMITS.text}
                onChange={(event) => setText('text', event.target.value)}
                aria-describedby="news-text-hint"
              />
              <p id="news-text-hint" className="mt-1.5 text-xs text-muted">
                {t('news.fieldTextHint')}
              </p>
            </div>
            <div>
              <label htmlFor="news-link-label" className="field-label">
                {t('news.fieldLinkLabel')}
              </label>
              <input
                id="news-link-label"
                className="field"
                value={text.linkLabel}
                maxLength={NEWS_LIMITS.linkLabel}
                onChange={(event) => setText('linkLabel', event.target.value)}
                aria-describedby="news-link-label-hint"
              />
              <p id="news-link-label-hint" className="mt-1.5 text-xs text-muted">
                {t('news.fieldLinkLabelHint')}
              </p>
            </div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="card space-y-4 p-5" aria-labelledby="news-settings">
            <h2 id="news-settings" className="text-lg">
              {t('news.settings')}
            </h2>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-brand"
                checked={form.visible}
                onChange={(event) => set('visible', event.target.checked)}
              />
              <span>
                <span className="block text-sm font-semibold text-heading">{t('news.fieldVisible')}</span>
                <span className="block text-xs text-muted">{t('news.fieldVisibleHint')}</span>
              </span>
            </label>
            <div>
              <label htmlFor="news-date" className="field-label">
                {t('news.fieldDate')}
              </label>
              <input
                id="news-date"
                type="date"
                className="field"
                value={form.publishedOn}
                onChange={(event) => set('publishedOn', event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="news-link" className="field-label">
                {t('news.fieldLink')}
              </label>
              <input
                id="news-link"
                type="url"
                inputMode="url"
                placeholder="https://"
                className="field"
                value={form.linkUrl}
                onChange={(event) => set('linkUrl', event.target.value)}
                aria-describedby="news-link-hint"
              />
              <p id="news-link-hint" className="mt-1.5 text-xs text-muted">
                {t('news.fieldLinkHint')}
              </p>
            </div>
          </section>

        </div>
      </div>
    </form>
  )
}
