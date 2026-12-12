import { Spinner } from '@heroui/react'
import { useTranslation } from 'react-i18next'

export function RoutePending() {
  const { t } = useTranslation()

  return (
    <div className="grid place-items-center py-16">
      <Spinner aria-label={t('common.loading')} />
    </div>
  )
}
