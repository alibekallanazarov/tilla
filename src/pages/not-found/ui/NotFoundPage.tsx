import { CircleQuestion } from '@gravity-ui/icons'
import { buttonVariants } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '~/shared/ui/empty-state'

export function NotFoundPage() {
  const { t } = useTranslation()

  return (
    <EmptyState
      // Страница показывается в корне без панели вкладок, а вне Telegram и без кнопки «Назад»:
      // ссылка на главный экран — единственный выход с неё.
      action={
        <Link className={buttonVariants({ size: 'lg' })} to="/">
          {t('errors.goHome')}
        </Link>
      }
      icon={CircleQuestion}
      isPageTitle
      title={t('errors.notFound')}
    />
  )
}
