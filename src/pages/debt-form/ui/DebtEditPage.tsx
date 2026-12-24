import { getRouteApi } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useDebtStore } from '~/entities/debt'

import { useGoBack } from '~/shared/lib/router'
import { NotFoundState } from '~/shared/ui/empty-state'
import { ScreenHeader } from '~/shared/ui/screen-header'

import { DebtForm } from './DebtForm'

const route = getRouteApi('/debts/$debtId/edit')

export function DebtEditPage() {
  const { debtId } = route.useParams()
  const { t } = useTranslation()
  const debt = useDebtStore((s) => s.debts.find((d) => d.id === debtId))
  // Возвращает к долгу, с которого открыли форму.
  const goBack = useGoBack('/debts')

  if (!debt) {
    return <NotFoundState text={t('debts.notFoundText')} title={t('debts.notFound')} />
  }

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('debts.editDebt')} />
      <DebtForm debt={debt} onSuccess={goBack} />
    </div>
  )
}
