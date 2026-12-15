import { useEffect, useState } from 'react'

// Ihle's AGB and imprint in every shop language. German (de.js) is Ihle's original text; the others are
// translations. Each language is its own small file that loads only when the page is opened in it.
const LOADERS = {
  de: () => import('./de.js'),
  en: () => import('./en.js'),
  fr: () => import('./fr.js'),
  es: () => import('./es.js'),
  it: () => import('./it.js'),
  nl: () => import('./nl.js'),
  cs: () => import('./cs.js'),
  ru: () => import('./ru.js'),
  sv: () => import('./sv.js'),
}

// The AGB are valid from 2 January 2025 (written out in the visitor's language on the page)
export const VALID_FROM = new Date(2025, 0, 2)

// The texts for a language ({ terms, imprint }), or null while they load; unknown languages get English
export function useLegalTexts(lang) {
  const code = LOADERS[lang] ? lang : 'en'
  const [loaded, setLoaded] = useState({ code: null, texts: null })

  useEffect(() => {
    let active = true
    LOADERS[code]().then((module) => active && setLoaded({ code, texts: module.default }))
    return () => {
      active = false
    }
  }, [code])

  return loaded.code === code ? loaded.texts : null
}
