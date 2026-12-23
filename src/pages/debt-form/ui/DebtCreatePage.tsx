import { getRouteApi, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useDebtStore } from '~/entities/debt'

import { useGoBack, waitForNavigation } from '~/shared/lib/router'
import { ScreenHeader } from '~/shared/ui/screen-header'
import { showUndoToast } from '~/shared/ui/undo-toast'

import { DebtForm } from './DebtForm'

const route = getRouteApi('/debts/new')

export function DebtCreatePage() {
  const draft = route.useSearch()
  const { t } = useTranslation()
  const router = useRouter()
  const removeDebt = useDebtStore((s) => s.removeDebt)
  // Возвращает на экран, с которого открыли форму: на главный, в калькулятор или в список долгов. Переход вперёд
  // на список оставил бы его в истории дважды.
  const goBack = useGoBack('/debts')

  const handleSuccess = async (debtId: string): Promise<void> => {
    const left = waitForNavigation(router)
    goBack()
    await left

    // В списке новый долг виден строкой. На главном экране и в калькуляторе он виден лишь по изменившимся суммам,
    // поэтому там тост называет результат и даёт отменить создание (как у новой операции).
    if (router.state.matches.at(-1)?.routeId !== '/debts/') {
      showUndoToast(t('debts.added'), t('common.undo'), () => {
        removeDebt(debtId)
      })
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('debts.newDebt')} />
      <DebtForm draft={draft} onSuccess={(debtId) => void handleSuccess(debtId)} />
    </div>
  )
}
