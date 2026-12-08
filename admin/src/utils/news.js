// Helpers for the News section. The backend checks everything again (backend/src/modules/content/newsInput.js).

// The shop's languages, in the order of the shop's language switcher; German is required
export const NEWS_LANGUAGES = ['de', 'en', 'fr', 'it', 'es', 'nl', 'cs', 'ru', 'sv']
export const LANGUAGE_NAMES = {
  de: 'Deutsch',
  en: 'English',
  fr: 'Français',
  it: 'Italiano',
  es: 'Español',
  nl: 'Nederlands',
  cs: 'Čeština',
  ru: 'Русский',
  sv: 'Svenska',
}
export const NEWS_LIMITS = { title: 160, text: 6000, linkLabel: 60 }

// Error text for a backend error code (falls back to the general one)
export const newsError = (t, error) => t(`news.errors.${error?.code}`, { defaultValue: t('news.errors.serverError') })

// What PUT/POST /api/admin/news expects
export const newsBody = ({ publishedOn, visible, linkUrl, texts }) => ({ publishedOn, visible, linkUrl, texts })
