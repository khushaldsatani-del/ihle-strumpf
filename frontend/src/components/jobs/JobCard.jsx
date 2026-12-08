import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { jobText } from '../../hooks/useJobs.js'

// One position as a white title card: the title only (the description is on the job's own page) and a round arrow
// at the bottom right (on phones next to the title) that turns red on hover. The whole card is one link to
// /jobs/:id; cards in a grid row take the height of the tallest one. showCategory: the category above the title,
// where both categories are mixed (job page).
export default function JobCard({ item, showCategory = false }) {
  const { t, i18n } = useTranslation()
  const { title } = jobText(item, i18n.resolvedLanguage)
  return (
    <Link
      to={`/jobs/${item.id}`}
      className="group flex h-full items-center gap-4 rounded-[1.5rem] bg-white p-6 sm:min-h-[11rem] sm:flex-col sm:items-stretch sm:gap-0 sm:p-7 shadow-[0_20px_50px_-36px_rgb(22_53_91/0.45)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_28px_60px_-34px_rgb(22_53_91/0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ihle-accent"
    >
      <span className="min-w-0 flex-1 sm:flex-none">
        {showCategory && <span className="lp-caption mb-2 block">{t(`jobs.categories.${item.category}`)}</span>}
        <span className="block text-lg font-medium leading-snug text-ihle-blue sm:text-xl">{title}</span>
      </span>
      {/* phones: arrow next to the title; from 640 px: at the bottom right of the card */}
      <span className="flex shrink-0 justify-end sm:mt-auto sm:pt-6" aria-hidden="true">
        <span className="lp-round size-11 bg-ihle-mist transition-colors group-hover:bg-ihle-accent group-hover:text-white">
          <ArrowRight size={18} strokeWidth={1.75} className="transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </span>
    </Link>
  )
}
