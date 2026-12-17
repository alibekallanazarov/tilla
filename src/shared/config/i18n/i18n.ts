import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import { useLanguageStore } from './language'
import { detectLocale, LOCALE_TAGS, toLocale, type Locale } from './locales'
import { ru } from './resources/ru'
import { uz } from './resources/uz'

export const resources = { ru: { translation: ru }, uz: { translation: uz } } as const

// Инициализирует i18next синхронно: словари лежат в бандле, init() подхватывает их сразу, бэкенд не нужен.
// Язык: сохранённый выбор пользователя, иначе `language_code` из Telegram.
// https://react.i18next.com/latest/using-with-hooks
export function initI18n(telegramLanguageCode: string | undefined): typeof i18n {
  const effectiveLocale = (): Locale => useLanguageStore.getState().locale ?? detectLocale(telegramLanguageCode)

  // Язык страницы и её заголовок следуют языку интерфейса: так их читают скринридеры и браузер.
  i18n.on('languageChanged', (lng) => {
    document.documentElement.lang = LOCALE_TAGS[toLocale(lng)]
    document.title = i18n.t('common.documentTitle', { lng })
  })

  void i18n.use(initReactI18next).init({
    fallbackLng: 'uz',
    // React сам экранирует значения при рендере.
    interpolation: { escapeValue: false },
    lng: effectiveLocale(),
    resources,
    supportedLngs: ['ru', 'uz'],
  })

  useLanguageStore.subscribe(() => {
    void i18n.changeLanguage(effectiveLocale())
  })

  return i18n
}
