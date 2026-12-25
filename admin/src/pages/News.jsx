import { Eye, EyeOff, Loader2, Pencil, Plus, RotateCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, EmptyState, Modal, PageHeader, SearchField } from '../components/ui.jsx'
import { api } from '../utils/api.js'
import { formatDate } from '../utils/format.js'
import { NEWS_LANGUAGES, newsBody, newsError } from '../utils/news.js'
import { matchesSearch } from '../utils/search.js'

// List of all news (drafts included) with show/hide, edit and delete. The shop shows the visible ones on /news.
export default function News() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [news, setNews] = useState(null) // null while loading
  const [loadError, setLoadError] = useState(null)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(null) // id of the entry being changed
  const [actionError, setActionError] = useState(null)
  const [deleting, setDeleting] = useState(null) // the entry asked about in the delete dialog

  const fetchNews = useCallback(
    () =>
      api('/admin/news').then(
        (data) => setNews(data.news),
        (error) => setLoadError(error),
      ),
    [],
  )

  useEffect(() => {
    fetchNews()
  }, [fetchNews])

  const retry = () => {
    setLoadError(null)
    fetchNews()
  }

  const filtered = useMemo(
    () =>
      (news || []).filter((item) =>
        matchesSearch(Object.values(item.texts).flatMap((text) => [text.title, text.text]), query),
      ),
    [news, query],
  )

  const replace = (item) => setNews((current) => current.map((entry) => (entry.id === item.id ? item : entry)))

  const toggleVisible = async (item) => {
    setBusy(item.id)
    setActionError(null)
    try {
      const { item: saved } = await api(`/admin/news/${item.id}`, { method: 'PUT', body: newsBody({ ...item, visible: !item.visible }) })
      replace(saved)
    } catch (error) {
      setActionError(newsError(t, error))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    const item = deleting
    setBusy(item.id)
    setActionError(null)
    try {
      await api(`/admin/news/${item.id}`, { method: 'DELETE' })
      setNews((current) => current.filter((entry) => entry.id !== item.id))
      setDeleting(null)
    } catch (error) {
      // already gone: drop it from the list as well
      if (error.code === 'notFound') {
        setNews((current) => current.filter((entry) => entry.id !== item.id))
        setDeleting(null)
      } else setActionError(newsError(t, error))
    } finally {
      setBusy(null)
    }
  }

  const addButton = (
    <Link to="/news/new" className="btn btn-primary">
      <Plus size={16} aria-hidden="true" />
      {t('news.add')}
    </Link>
  )

  return (
    <>
      <PageHeader title={t('news.title')} description={t('news.subtitle')} actions={addButton} />

      {loadError ? (
        <div className="card mx-auto max-w-md p-6 text-center" role="alert">
          <p className="font-heading font-bold text-heading">{newsError(t, loadError)}</p>
          <button type="button" className="btn btn-primary mt-4" onClick={retry}>
            <RotateCw size={16} aria-hidden="true" />
            {t('common.retry')}
          </button>
        </div>
      ) : !news ? (
        <div className="card grid place-items-center py-16 text-muted">
          <Loader2 size={22} className="animate-spin" aria-label={t('common.loading')} />
        </div>
      ) : (
        <div className="card overflow-hidden">
          {news.length > 0 && (
            <div className="border-b border-line p-4">
              <SearchField value={query} onChange={setQuery} placeholder={t('news.search')} />
            </div>
          )}

          {actionError && (
            <p role="alert" className="border-b border-line bg-red-50 px-4 py-2.5 text-sm text-danger">
              {actionError}
            </p>
          )}

          {filtered.length ? (
            <ul className="divide-y divide-line">
              {filtered.map((item) => {
                const de = item.texts.de || { title: '', text: '' }
                return (
                  <li key={item.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => navigate(`/news/${item.id}`)}
                      className="flex min-w-0 flex-1 items-center gap-4 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span>{formatDate(item.publishedOn)}</span>
                          <Badge tone={item.visible ? 'ok' : 'neutral'}>{t(item.visible ? 'news.visible' : 'news.hidden')}</Badge>
                        </span>
                        <span className="mt-1 block truncate font-heading font-bold text-heading">{de.title}</span>
                        <span className="mt-0.5 line-clamp-1 text-sm text-muted">{de.text}</span>
                        <span className="mt-2 flex flex-wrap gap-1" aria-label={t('news.languages')}>
                          {NEWS_LANGUAGES.filter((code) => item.texts[code]).map((code) => (
                            <span key={code} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-slate-600 uppercase">
                              {code}
                            </span>
                          ))}
                        </span>
                      </span>
                    </button>

                    <div className="flex shrink-0 gap-2 sm:ml-auto">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy === item.id}
                        onClick={() => toggleVisible(item)}
                        title={t(item.visible ? 'news.hide' : 'news.show')}
                      >
                        {item.visible ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                        <span className="sr-only">{t(item.visible ? 'news.hide' : 'news.show')}</span>
                      </button>
                      <Link to={`/news/${item.id}`} className="btn btn-secondary btn-sm">
                        <Pencil size={15} aria-hidden="true" />
                        {t('news.edit')}
                      </Link>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busy === item.id}
                        onClick={() => setDeleting(item)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        <span className="sr-only">{t('news.delete')}</span>
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : news.length ? (
            <EmptyState title={t('common.noResults')} text={t('common.noResultsText')} />
          ) : (
            <EmptyState title={t('news.empty')} text={t('news.emptyText')} action={addButton} />
          )}
        </div>
      )}

      {deleting && (
        <Modal
          title={t('news.deleteTitle')}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleting(null)}>
                {t('common.cancel')}
              </button>
              <button type="button" className="btn btn-danger" disabled={busy === deleting.id} onClick={remove}>
                <Trash2 size={16} aria-hidden="true" />
                {t('news.delete')}
              </button>
            </>
          }
        >
          <p className="text-sm text-body">{t('news.deleteText', { title: deleting.texts.de?.title })}</p>
          {actionError && <p role="alert" className="mt-3 text-sm text-danger">{actionError}</p>}
        </Modal>
      )}
    </>
  )
}
