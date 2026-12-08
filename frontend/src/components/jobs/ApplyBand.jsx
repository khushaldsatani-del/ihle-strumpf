import { Download, Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { mailtoLink } from '../../hooks/useJobs.js'
import Reveal from '../landing/Reveal.jsx'

// "Bewerbung": a rounded Ihle-blue box below the positions with the application e-mail and the training flyer
// (admin: Jobs → page settings). Rounded and inside the page, so it never runs into the blue footer.
// Nothing when both settings are empty.
export default function ApplyBand({ settings }) {
  const { t } = useTranslation()
  if (!settings.email && !settings.flyerUrl) return null
  return (
    <Reveal
      as="section"
      aria-labelledby="jobs-apply"
      className="grid gap-8 rounded-[1.5rem] bg-ihle-blue p-8 text-white sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-12 lg:p-12"
    >
      <div className="min-w-0">
        <h2 id="jobs-apply" className="type-section-title text-white">
          {t('jobs.applyTitle')}
        </h2>
        {settings.email && (
          <>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-white/80">{t('jobs.applyText')}</p>
            <a
              href={mailtoLink(settings.email)}
              className="mt-2 inline-flex min-h-11 max-w-full items-center gap-2.5 break-words text-lg font-medium text-white underline [hyphens:none] decoration-white/40 underline-offset-4 hover:decoration-white"
            >
              <Mail size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              {settings.email}
            </a>
          </>
        )}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
        {settings.email && (
          <a href={mailtoLink(settings.email, t('jobs.applyTitle'))} className="btn-primary">
            <Mail size={18} strokeWidth={2} aria-hidden="true" />
            {t('jobs.applyNow')}
          </a>
        )}
        {settings.flyerUrl && (
          <a href={settings.flyerUrl} target="_blank" rel="noopener noreferrer" className="lp-btn btn-light">
            <Download size={18} strokeWidth={2} aria-hidden="true" />
            {t('jobs.flyer')}
          </a>
        )}
      </div>
    </Reveal>
  )
}
