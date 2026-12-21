import { Download, ExternalLink, Loader2, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../utils/api.js'
import { changeRows, createdInfo, downloadChanges, downloadErrors, INLINE_ROWS, recordPath } from '../utils/importDetails.js'

// The rows of one import are loaded only when it is opened; they never change, so each is loaded once per visit
const loaded = new Map()
const loadDetails = (id) => {
  if (!loaded.has(id)) loaded.set(id, api(`/admin/imports/${id}`).catch((error) => (loaded.delete(id), Promise.reject(error))))
  return loaded.get(id)
}

function ErrorHead() {
  const { t } = useTranslation()
  return (
    <tr>
      <th className="num">{t('import.errorList.entry')}</th>
      <th>{t('import.errorList.value')}</th>
      <th>{t('import.errorList.reason')}</th>
    </tr>
  )
}

// Opens the article or customer in the admin panel, in a new tab (the import history stays open here)
function OpenLink({ path }) {
  const { t } = useTranslation()
  return (
    <a
      href={path}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-brand hover:underline"
      title={t('import.details.openTitle')}
    >
      <ExternalLink size={14} aria-hidden="true" />
      {t('import.details.open')}
    </a>
  )
}

function LinkHead() {
  const { t } = useTranslation()
  return <th className="w-24">{t('import.details.csv.link')}</th>
}

function CreatedHead({ linked }) {
  const { t } = useTranslation()
  return (
    <tr>
      <th>{t('import.details.csv.key')}</th>
      <th>{t('import.details.csv.name')}</th>
      {linked && <LinkHead />}
      <th>{t('import.details.table.info')}</th>
    </tr>
  )
}

function ChangeHead({ linked }) {
  const { t } = useTranslation()
  return (
    <tr>
      <th>{t('import.details.csv.key')}</th>
      <th>{t('import.details.csv.name')}</th>
      {linked && <LinkHead />}
      <th>{t('import.details.csv.field')}</th>
      <th>{t('import.details.table.part')}</th>
      <th>{t('import.details.csv.from')}</th>
      <th>{t('import.details.csv.to')}</th>
    </tr>
  )
}

// One changed record: its number and name once, then one row per change
function ChangeRecord({ record, path }) {
  const { t } = useTranslation()
  const rows = changeRows(t, record)
  return rows.map((row, index) => (
    // rows after the first start with the field cell: no first-column indent there
    <tr key={index} className={`${index < rows.length - 1 ? '[&>td]:border-b-0' : ''} ${index > 0 ? '[&>td:first-child]:!pl-3' : ''}`}>
      {index === 0 && (
        <>
          <td rowSpan={rows.length} className="align-top font-mono text-xs whitespace-nowrap text-heading">
            {record.key}
          </td>
          <td rowSpan={rows.length} className="min-w-40 align-top font-medium text-heading">
            {record.name || '–'}
          </td>
          {path && (
            <td rowSpan={rows.length} className="align-top">
              <OpenLink path={path} />
            </td>
          )}
        </>
      )}
      <td className="min-w-28">{row.field}</td>
      <td className="font-mono text-xs whitespace-nowrap text-muted">{row.part || '–'}</td>
      <td className="text-muted">{row.from || '–'}</td>
      <td className="font-medium text-heading">{row.to || '–'}</td>
    </tr>
  ))
}

// What one import did for one of its counts (show: errors, created or updated).
// Up to 10 rows are listed here; with more, a short summary and the full list as a file (Excel opens it).
export default function ImportDetails({ entry, show }) {
  const { t } = useTranslation()
  const [state, setState] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadDetails(entry.id).then(
      (data) => active && setState({ status: 'ready', data }),
      () => active && setState({ status: 'error' }),
    )
    return () => {
      active = false
    }
  }, [entry.id, attempt])

  const count = show === 'errors' ? entry.errors : entry[show]
  // articles and customers have a page in the admin panel; errors and code lists don't
  const linked = show !== 'errors' && Boolean(recordPath(entry.type, 'x'))

  if (state.status === 'loading') {
    return (
      <p className="flex items-center gap-2 py-1 text-sm text-muted">
        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
        {t('common.loading')}
      </p>
    )
  }
  if (state.status === 'error') {
    return (
      <p className="flex flex-wrap items-center gap-3 py-1 text-sm text-danger" role="alert">
        {t('import.details.loadError')}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setState({ status: 'loading' })
            setAttempt((value) => value + 1)
          }}
        >
          <RotateCw size={15} aria-hidden="true" />
          {t('common.retry')}
        </button>
      </p>
    )
  }

  const saved = show === 'errors' ? state.data.errors : state.data.changes
  // Runs from before the rows were saved (only the counts are known)
  if (!saved) {
    return <p className="py-1 text-sm text-body">{t(show === 'errors' ? 'import.errorList.notSaved' : 'import.details.notSaved')}</p>
  }

  const rows = show === 'errors' ? saved : saved.filter((change) => change.change === show)
  const download = () => (show === 'errors' ? downloadErrors(t, entry, rows) : downloadChanges(t, entry, show, rows))
  // Short counts above the download: per kind of change (exact, from the import), or per error reason
  // (from the saved error rows, so at most 500)
  const errorKinds = () => {
    const counts = new Map()
    rows.forEach((row) => counts.set(row.message, (counts.get(row.message) || 0) + 1))
    return [...counts]
  }
  const summary = (show === 'updated' ? Object.entries(entry.summary?.kinds || {}) : show === 'errors' ? errorKinds() : [])
    .sort((a, b) => b[1] - a[1])
    .map(([kind, number]) => [show === 'errors' ? t(`import.errorKinds.${kind}`, { defaultValue: kind }) : t(`import.fields.${kind}`, { defaultValue: kind }), number])

  return (
    <div className="py-1 text-sm whitespace-normal">
      {count <= INLINE_ROWS ? (
        <div className="overflow-x-auto rounded-lg bg-white ring-1 ring-line">
          <table className="table [&_td]:py-2 [&_th]:py-2">
            <thead>{show === 'errors' ? <ErrorHead /> : show === 'created' ? <CreatedHead linked={linked} /> : <ChangeHead linked={linked} />}</thead>
            <tbody>
              {rows.map((row) =>
                show === 'errors' ? (
                  <tr key={`${row.row}-${row.value}`}>
                    <td className="num w-20">{row.row}</td>
                    <td className="font-mono text-xs whitespace-nowrap text-heading">{row.value || '–'}</td>
                    <td className="text-danger">{t(`import.errors.${row.message}`, { defaultValue: row.message })}</td>
                  </tr>
                ) : show === 'created' ? (
                  <tr key={row.key}>
                    <td className="font-mono text-xs whitespace-nowrap text-heading">{row.key}</td>
                    <td className="font-medium text-heading">{row.name || '–'}</td>
                    {linked && (
                      <td>
                        <OpenLink path={recordPath(entry.type, row.key)} />
                      </td>
                    )}
                    <td className="text-muted">{createdInfo(t, row) || '–'}</td>
                  </tr>
                ) : (
                  <ChangeRecord key={row.key} record={row} path={linked ? recordPath(entry.type, row.key) : null} />
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <p className={`max-w-2xl ${show === 'errors' ? 'text-danger' : 'text-heading'}`}>{t('import.details.many', { count })}</p>
          {summary.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t(show === 'errors' ? 'import.details.summaryErrors' : 'import.details.summary')}>
              {summary.map(([kind, number]) => (
                <li key={kind} className="rounded-md bg-white px-2 py-1 text-xs text-heading ring-1 ring-line">
                  {kind}: <span className="font-semibold tabular-nums">{number}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {rows.length < count && <p className="mt-2 text-xs text-muted">{t('import.details.capped', { count: rows.length })}</p>}
      {show === 'errors' && <p className="mt-2 text-xs text-muted">{t('import.errorList.hint')}</p>}
      {count > INLINE_ROWS && (
        <button type="button" className="btn btn-primary btn-sm mt-3" onClick={download}>
          <Download size={15} aria-hidden="true" />
          {t('import.details.download')}
        </button>
      )}
    </div>
  )
}
