import { useEffect } from 'react'

import { TriangleExclamation } from '@gravity-ui/icons'
import { Button } from '@heroui/react'
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '~/shared/ui/empty-state'

// Страница ошибки загрузки или рендера маршрута
// (https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#handling-errors).
// Показывается в корне, как NotFoundPage, поэтому и разметка как у неё.
export function ErrorPage({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation()

  // Текст ошибки нужен разработчику; пользователю он ничего не скажет и может раскрыть детали,
  // поэтому на экране его нет.
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.error(error)
    }
  }, [error])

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
