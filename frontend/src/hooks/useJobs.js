import { useCallback, useEffect, useState } from 'react'
import { api } from '../utils/api.js'

// Training & jobs written in the admin panel: GET /api/shop/jobs. Shared by the list (/jobs) and the job pages
// (/jobs/:id), so moving between them needs no new request; after 30 s the next page visit loads it again, so
// changes saved in the admin show without reloading the shop. A failed load is tried again on the next visit.
const FRESH_MS = 30_000
let request = null
let loadedAt = 0
const loadJobs = () => {
  if (request && Date.now() - loadedAt > FRESH_MS) request = null
  if (!request) loadedAt = Date.now()
  request ??= api('/shop/jobs').then(
    (data) => ({ jobs: data?.jobs ?? [], settings: data?.settings ?? { email: '', flyerUrl: '' } }),
    (error) => {
      request = null
      throw error
    },
  )
  return request
}

// Order of the boxes: apprenticeships first, then jobs (the backend sends them in this order too)
export const JOB_CATEGORIES = ['apprenticeship', 'job']

// mailto: link; with a subject the e-mail subject is already filled in ("Bewerbung: …")
export const mailtoLink = (email, subject) => `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`

// Title and description in the visitor's language. Each field on its own: when that language has no title or no
// description, English, then German (always there). So a description written only in German still shows on the
// English page instead of an empty one.
export function jobText(item, language) {
  const order = [language, 'en', 'de']
  const pick = (field) => order.map((code) => item.texts[code]?.[field]?.trim()).find(Boolean) || ''
  return { title: pick('title'), text: pick('text') }
}

// → { data: { jobs, settings } | null (loading), error, retry }
export default function useJobs() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadJobs().then(
      (answer) => active && setData(answer),
      (failure) => active && setError(failure),
    )
    return () => {
      active = false
    }
  }, [attempt])

  const retry = useCallback(() => {
    setError(null)
    setAttempt((count) => count + 1)
  }, [])

  return { data, error, retry }
}
