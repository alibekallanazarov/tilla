import { CircleQuestion } from '@gravity-ui/icons'
import { buttonVariants } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { EmptyState } from './EmptyState'

interface NotFoundStateProps {
  text?: string
  title: string
}

// Экран вместо страницы, урока или записи, которых нет. Вне Telegram на нём нет кнопки «Назад», а на странице 404 —
// и панели вкладок: ссылка на главный экран — выход с него.
export function NotFoundState({ text, title }: Readonly<NotFoundStateProps>) {
  const { t } = useTranslation()

  return (
    <EmptyState
      action={
        <Link className={buttonVariants({ size: 'lg' })} to="/">
          {t('errors.goHome')}
        </Link>
      }
      icon={CircleQuestion}
      isPageTitle
      text={text}
      title={title}
    />
  )
}
