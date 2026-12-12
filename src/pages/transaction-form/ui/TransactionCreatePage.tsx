import { getRouteApi } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useGoBack } from '~/shared/lib/router'
import { ScreenHeader } from '~/shared/ui/screen-header'

import { TransactionForm } from './TransactionForm'

const route = getRouteApi('/transactions/new')

export function TransactionCreatePage() {
  const { date } = route.useSearch()
  const { t } = useTranslation()
  // Возвращает на экран, с которого открыли форму (главная или бюджет).
  const handleSuccess = useGoBack('/budget')

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('addTransaction.title')} />
      <TransactionForm date={date} onSuccess={handleSuccess} />
    </div>
  )
}
