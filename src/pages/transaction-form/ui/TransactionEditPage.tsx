import { useRef } from 'react'

import { CircleQuestion } from '@gravity-ui/icons'
import { Button, buttonVariants } from '@heroui/react'
import { getRouteApi, Link, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useTransactionStore } from '~/entities/transaction'

import { useGoBack, waitForNavigation } from '~/shared/lib/router'
import { haptic } from '~/shared/lib/telegram'
import { EmptyState } from '~/shared/ui/empty-state'
import { ScreenHeader } from '~/shared/ui/screen-header'
import { showUndoToast } from '~/shared/ui/undo-toast'

import { TransactionForm } from './TransactionForm'

const route = getRouteApi('/transactions/$transactionId')

// Сохранённая операция: та же форма, что для новой, плюс удаление.
export function TransactionEditPage() {
  const { transactionId } = route.useParams()
  const { t } = useTranslation()
  const transaction = useTransactionStore((s) => s.transactions.find((tx) => tx.id === transactionId))
  const removeTransaction = useTransactionStore((s) => s.removeTransaction)
  const restoreTransaction = useTransactionStore((s) => s.restoreTransaction)
  const goBack = useGoBack('/budget')
  const router = useRouter()
  // Экран уже закрывается удалением или сохранением. Второе нажатие до ухода (двойное касание, «Удалить»
  // и кнопка Main «Сохранить») вернуло бы назад ещё раз, повторное удаление дало бы две отмены, а удаление
  // после завершённого сохранения — удаление без намерения. Хук стоит до раннего возврата: порядок хуков
  // не зависит от условий.
  const isLeaving = useRef(false)

  if (!transaction) {
    return (
      <EmptyState
        // Вне Telegram у вложенного экрана нет кнопки «Назад»: ссылка на главный экран — выход с него.
        action={
          <Link className={buttonVariants({ size: 'lg' })} to="/">
            {t('errors.goHome')}
          </Link>
        }
        icon={CircleQuestion}
        isPageTitle
        text={t('editTransaction.notFoundText')}
        title={t('editTransaction.notFound')}
      />
    )
  }

  // Удаление обратимо, поэтому без вопроса: тост называет результат и даёт вернуть операцию.
  const handleDelete = async (): Promise<void> => {
    if (isLeaving.current) {
      return
    }

    isLeaving.current = true

    // Операция удаляется после ухода с экрана: удалённая раньше операция успела бы отрисоваться здесь
    // как «Операция не найдена». Если уже идёт другой переход (кнопка «Назад» Telegram), экран закрывает он,
    // и операция остаётся.
    const left = waitForNavigation(router)

    if (!goBack()) {
      return
    }

    haptic.notify('warning')
    await left

    // Операция берётся из стора сейчас, а не из рендера: сохранение, начатое до удаления, завершается
    // и меняет её, и отмена без этого вернула бы операцию без правки.
    const { transactions } = useTransactionStore.getState()
    const index = transactions.findIndex((tx) => tx.id === transaction.id)
    const current = transactions[index]

    if (!current) {
      return
    }

    removeTransaction(current.id)
    showUndoToast(t('editTransaction.deleted'), t('common.undo'), () => {
      restoreTransaction(current, index)
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('editTransaction.title')} />
      <TransactionForm
        onSuccess={() => {
          if (!isLeaving.current) {
            isLeaving.current = true
            goBack()
          }
        }}
        transaction={transaction}
      >
        <Button fullWidth onPress={() => void handleDelete()} size="lg" variant="danger-soft">
          {t('editTransaction.delete')}
        </Button>
      </TransactionForm>
    </div>
  )
}
