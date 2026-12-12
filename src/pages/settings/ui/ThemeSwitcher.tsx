import { useTranslation } from 'react-i18next'

import { useThemeStore } from '~/shared/config'
import type { Theme } from '~/shared/lib/telegram'
import { Segmented } from '~/shared/ui/segmented'

// Тема внутри Telegram: палитра приложения или цвета клиента. Название Telegram не переводится.
export function ThemeSwitcher() {
  const { t } = useTranslation()
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)

  return (
    <Segmented<Theme>
      label={t('settings.theme')}
      onChange={setTheme}
      options={[
        { label: t('appName'), value: 'app' },
        { label: 'Telegram', value: 'telegram' },
      ]}
      value={theme}
    />
  )
}
