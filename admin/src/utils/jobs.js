// Helpers for the Jobs section. The backend checks everything again (backend/src/modules/content/jobsInput.js).
import { LANGUAGE_NAMES, NEWS_LANGUAGES } from './news.js'

// The shop's languages (same as the news); German is required
export const JOB_LANGUAGES = NEWS_LANGUAGES
export { LANGUAGE_NAMES }
// Order on the shop page: apprenticeships first, then jobs
export const JOB_CATEGORIES = ['apprenticeship', 'job']
export const JOB_LIMITS = { title: 160, text: 2000 }

// Error text for a backend error code (falls back to the general one)
export const jobError = (t, error) => t(`jobs.errors.${error?.code}`, { defaultValue: t('jobs.errors.serverError') })

// What PUT/POST /api/admin/jobs expects
export const jobBody = ({ category, visible, sortOrder, texts }) => ({ category, visible, sortOrder, texts })
