import { useEffect, useRef } from 'react'

import { Alert, Button, Description, toast } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { nextPaymentDate, type Debt } from '~/entities/debt'
import { useTransactionStore } from '~/entities/transaction'

import { useFormatters } from '~/shared/config'
import { monthKeyOf, todayIso } from '~/shared/lib/date'
import { haptic } from '~/shared/lib/telegram'
import { focusScreenHeading } from '~/shared/ui/screen-header'
import { showUndoToast } from '~/shared/ui/undo-toast'

import { hasPaymentThisMonth, isPaymentRecorded } from '../lib/payment'

interface DebtPaymentProps {
  debt: Debt
  // Дата экрана устарела: он перерисовывается с сегодняшней.
  onDateChange: () => void
  // Дата, по которой отрисован экран (YYYY-MM-DD).
  today: string
}

// Платёж этого месяца: кнопка записывает его в расходы бюджета, а после записи её заменяет сообщение.
export function DebtPayment({ debt, onDateChange, today }: Readonly<DebtPaymentProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const isRecorded = useTransactionStore((s) => isPaymentRecorded(s.transactions, debt.id, today))

  // «Отменить» относится к этому экрану: при уходе с него тост закрывается. Сам он остался бы висеть
  // в списке долгов (keepsToasts).
  const undoToastId = useRef<null | string>(null)
  useEffect(
    () => () => {
      if (undoToastId.current) {
        toast.close(undoToastId.current)
      }
    },
    [],
  )

  // Кнопка исчезает вместе с фокусом, и он упал бы на <body> (WCAG 2.4.3): фокус переходит на сообщение,
  // и скринридер его читает. Без тоста платёж записали раньше, до открытия экрана: фокус не трогается.
  const recordedRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isRecorded && undoToastId.current) {
      recordedRef.current?.focus()
    }
  }, [isRecorded])

  const recordPayment = (): void => {
    const { addTransaction, removeTransaction, transactions } = useTransactionStore.getState()
    const date = todayIso()

    // Экран мог остаться открытым до другого дня: платёж записывается сегодняшним числом, и экран показывает
    // этот день. Иначе сообщение о платеже нового месяца не сменило бы кнопку.
    if (date !== today) {
      onDateChange()
    }

    // В новом месяце платежа по графику может не быть: записывать нечего. Кнопка исчезает вместе с фокусом,
    // он переходит на заголовок экрана.
    if (!hasPaymentThisMonth(debt, date)) {
      focusScreenHeading()

      return
    }

    // Второе нажатие до отрисовки сообщения (двойное касание) записало бы платёж ещё раз.
    if (isPaymentRecorded(transactions, debt.id, date)) {
      return
    }

    const transactionId = addTransaction({
      amount: debt.payment,
      categoryId: 'loan',
      date,
      debtId: debt.id,
      note: debt.lender,
      type: 'expense',
    })
    haptic.notify('success')

    undoToastId.current = showUndoToast(t('debts.paymentRecorded'), t('common.undo'), () => {
      removeTransaction(transactionId)
    })
  }

  if (!hasPaymentThisMonth(debt, today)) {
    return null
  }

  if (!isRecorded) {
    return (
      <div className="flex flex-col gap-2">
        <Button fullWidth onPress={recordPayment} size="lg">
          {t('debts.recordPayment')}
        </Button>
        <Description className="px-1">{t('debts.recordPaymentHint', { amount: fmt.money(debt.payment) })}</Description>
      </div>
    )
  }

  // Платёж записан раньше своего дня: «Ближайший платёж» и остаток до этого дня прежние (они считаются
  // по графику), поэтому сообщение говорит, что платить второй раз не нужно. Говорит с условием: в этом месяце
  // могли записать и опоздавший платёж за прошлый, а тогда ближайший ещё предстоит.
  const nextPayment = nextPaymentDate(debt, today)
  const isStillAhead = nextPayment !== null && monthKeyOf(nextPayment) === monthKeyOf(today)

  return (
    <Alert className="outline-none" ref={recordedRef} role="status" status="success" tabIndex={-1}>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Description>
          {t('debts.paymentRecordedText')}
          {isStillAhead ? ` ${t('debts.paymentRecordedEarly', { date: fmt.day(nextPayment) })}` : null}
        </Alert.Description>
      </Alert.Content>
    </Alert>
  )
}
