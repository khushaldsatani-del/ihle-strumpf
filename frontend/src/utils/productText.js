import { useTranslation } from 'react-i18next'

// Article texts come from NAV. German (from <Name>) is the standard. NAV's <Translations> fill
// product.translations, e.g. { en: { name: 'Diabetic Sock classic', description: 'loop cuff, no elastic, linked toe' } }.
//
// Order per field: active language, then English, then German. Ihle asked for this (Dec 2026) until their missing
// translations arrive in January: French, Italian, Czech … show the English text where they have none.
// German always shows German; English shows English, then German.
const FALLBACK_LANGUAGE = 'en'

// The text of one field in the active language, else in English (never for German); '' when neither has it
const translated = (product, language, key) =>
  product.translations?.[language]?.[key] ||
  (language === 'de' ? '' : product.translations?.[FALLBACK_LANGUAGE]?.[key]) ||
  ''

export const productName = (product, language) => translated(product, language, 'name') || product.name

// The description in the active language, else English, else German
export const productDescription = (product, language) => translated(product, language, 'description') || product.description

// A product detail from NAV (material, application, circumference, remark): active language, else English, else
// German. Material finally falls back to the German short text (<ItemShortText>) as before.
export const productDetail = (product, language, key) =>
  translated(product, language, key) ||
  product.translations?.de?.[key] ||
  (key === 'material' ? product.material : '') ||
  ''

// Name and description of an article in the shop's active language
export function useProductText() {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage
  return {
    name: (product) => productName(product, language),
    description: (product) => productDescription(product, language),
    detail: (product, key) => productDetail(product, language, key),
  }
}

// Every text an article can be found by: German and translated names and descriptions, material, numbers
export const searchTextOf = (product) =>
  [
    product.name,
    product.description,
    product.material,
    product.articleNo,
    ...Object.values(product.translations || {}).flatMap((text) => [text.name, text.description]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('de')
