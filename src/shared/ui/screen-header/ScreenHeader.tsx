import type { ReactNode } from 'react'

import { ChevronLeft } from '@gravity-ui/icons'
import { Button, Typography } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { useGoBack } from '~/shared/lib/router'
import { isBackButtonAvailable } from '~/shared/lib/telegram'

interface ScreenHeaderProps {
  // Содержимое справа от заголовка, например быстрые действия.
  actions?: ReactNode
  // Вложенные экраны возвращают назад; корневым экранам вкладок возвращаться некуда.
  hasBack?: boolean
  // Декоративный знак перед заголовком (иконка цели); скрыт от вспомогательных технологий.
  leading?: ReactNode
  subtitle?: string
  title: string
}

// Заголовок экрана. Внутри Telegram работает нативная кнопка «Назад», в браузере шапка рисует свою.
export function ScreenHeader({ actions, hasBack = true, leading, subtitle, title }: Readonly<ScreenHeaderProps>) {
  const { t } = useTranslation()
  const handleBack = useGoBack('/')

  return (
    <header className="flex flex-col gap-1 px-1 pb-2">
      {hasBack && !isBackButtonAvailable() ? (
        // ghost, а не tertiary: кнопка заменяет нативную «Назад» Telegram и не относится к действиям экрана.
        <Button className="-ms-3 self-start" onPress={handleBack} size="lg" variant="ghost">
          <ChevronLeft aria-hidden />
          {t('common.back')}
        </Button>
      ) : null}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {leading ? <span aria-hidden>{leading}</span> : null}
          {/* tabIndex: при смене экрана RootLayout переводит фокус на заголовок. */}
          <Typography.Heading
            className="min-w-0 text-3xl wrap-break-word hyphens-auto outline-none"
            level={1}
            tabIndex={-1}
          >
            {title}
          </Typography.Heading>
        </div>
        {/* Не сжимается: длинный заголовок не должен уменьшать область нажатия действия. */}
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      {subtitle ? <Typography color="muted">{subtitle}</Typography> : null}
    </header>
  )
}
