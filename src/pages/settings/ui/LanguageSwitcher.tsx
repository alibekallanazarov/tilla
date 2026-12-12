import { useTranslation } from 'react-i18next'

import { LOCALE_NAMES, LOCALE_TAGS, LOCALES, toLocale, useLanguageStore, type Locale } from '~/shared/config'
import { Segmented } from '~/shared/ui/segmented'

// Название языка написано на нём самом: lang подсказывает скринридеру, как его произнести.
const OPTIONS = LOCALES.map((value) => ({ label: LOCALE_NAMES[value], lang: LOCALE_TAGS[value], value }))

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation()
  const setLocale = useLanguageStore((s) => s.setLocale)

  return (
    <Segmented<Locale>
      label={t('settings.language')}
      onChange={setLocale}
      options={OPTIONS}
      value={toLocale(i18n.resolvedLanguage)}
    />
  )
}
