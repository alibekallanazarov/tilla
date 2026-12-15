import { TriangleExclamation } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '~/shared/ui/empty-state'

// Страница ошибки загрузки или рендера маршрута
// (https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#handling-errors).
// Показывается в корне, как NotFoundPage, поэтому и разметка как у неё.
// Текста ошибки на экране нет: пользователю он ничего не скажет и может раскрыть детали. Разработчику его выводит
// в консоль React: ошибку ловит граница ошибок роутера, а onCaughtError в createRoot по умолчанию — console.error.
export function ErrorPage() {
  const { t } = useTranslation()
  const router = useRouter()

  return (
    <EmptyState
      action={
        // invalidate, а не reset из пропсов: перезапускает loader маршрута и сбрасывает границу ошибки.
        <Button
          onPress={() => {
            void router.invalidate()
          }}
          size="lg"
        >
          {t('errors.retry')}
        </Button>
      }
      icon={TriangleExclamation}
      isAlert
      isPageTitle
      text={t('errors.text')}
      title={t('errors.title')}
    />
  )
}
