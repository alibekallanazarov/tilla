// Порядок — порядок вариантов в переключателе языка.
export const LOCALES = ['uz', 'ru'] as const

// Языки интерфейса: узбекский (латиница) и русский.
export type Locale = (typeof LOCALES)[number]

// Теги BCP 47 для <html lang> и I18nProvider из React Aria (правила чисел, дат и множественного числа).
export const LOCALE_TAGS: Record<Locale, string> = { ru: 'ru', uz: 'uz-Latn' }

// Названия языков на самих языках, для переключателя.
export const LOCALE_NAMES: Record<Locale, string> = { ru: 'Русский', uz: 'Oʻzbekcha' }

// Русский для тегов "ru*", иначе узбекский: приложение рассчитано на Узбекистан.
export function detectLocale(languageCode: string | undefined): Locale {
  return languageCode?.toLowerCase().startsWith('ru') ? 'ru' : 'uz'
}

export function toLocale(language: string | undefined): Locale {
  return language === 'ru' ? 'ru' : 'uz'
}
