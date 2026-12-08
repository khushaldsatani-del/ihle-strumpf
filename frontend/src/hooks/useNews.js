import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../utils/api.js'

// News ("Aktuelles") written in the admin panel: GET /api/shop/news, loaded once per visit and shared by the
// list (/news) and the article pages (/news/:id). A failed load is tried again on the next visit of the page.
let request = null
const loadNews = () => {
  request ??= api('/shop/news').then(
    (data) => data?.news ?? [],
    (error) => {
      request = null
      throw error
    },
  )
  return request
}

// The entry's text in the visitor's language; without one, English, then German (always there)
export const newsText = (item, language) => item.texts[language] || item.texts.en || item.texts.de

// "18. März 2027" / "18 March 2027" in the visitor's language
export function useNewsDate() {
  const { i18n } = useTranslation()
  const format = new Intl.DateTimeFormat(i18n.resolvedLanguage, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return (day) => format.format(new Date(`${day}T00:00:00Z`))
}

// → { news: [...] | null (loading), error, retry }
export default function useNews() {
  const [news, setNews] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadNews().then(
      (list) => active && setNews(list),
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

  return { news, error, retry }
}
