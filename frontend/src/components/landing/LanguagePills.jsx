import { useTranslation } from 'react-i18next'
import { LANGUAGES, setLanguage } from '../../i18n/index.js'
import { Flag } from '../layout/Flag.jsx'

// Short label per language: the language code, except Czech, which Ihle wants as the country code "CZ"
// oxlint-disable-next-line react/only-export-components
export const languageLabel = (code) => (code === 'cs' ? 'cz' : code)

/**
 * All languages side by side as small pills with flag and code, on dark Ihle blue (the top bar and the footer);
 * the active one is white. A press switches the whole site at once, no menu to open.
 * size 'small': the slim top bar (always one line, never wraps); 'normal': the footer (taller and three per row on phones).
 */
export default function LanguagePills({ size = 'normal', className = '' }) {
  const { t, i18n } = useTranslation()
  const small = size === 'small'

  return (
    <div role="group" aria-label={t('nav.language')} className={`flex ${small ? 'shrink-0 flex-nowrap gap-1.5' : 'flex-wrap gap-2'} ${className}`}>
      {LANGUAGES.map(({ code, name }) => {
        const active = code === i18n.resolvedLanguage
        return (
          <button
            key={code}
            type="button"
            lang={code}
            title={name}
            aria-label={name}
            aria-pressed={active}
            className={`inline-flex items-center rounded-full font-medium uppercase transition-colors ${
              small
                ? 'h-6 gap-1.5 pl-1.5 pr-2 text-xs'
                : 'h-8 gap-2 pl-2 pr-3 text-[0.8125rem] max-sm:h-10 max-sm:justify-center max-sm:px-2'
            } ${
              active
                ? 'bg-white text-ihle-blue hover:text-ihle-blue!'
                : 'text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3)] hover:bg-white/10 hover:text-white!'
            }`}
            onClick={() => setLanguage(code)}
          >
            <Flag code={code} className={small ? 'h-3 w-4 rounded-[2px]' : 'h-3.5 w-5 rounded-[3px]'} />
            {languageLabel(code)}
          </button>
        )
      })}
    </div>
  )
}
