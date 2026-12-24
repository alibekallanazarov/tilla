import { CircleQuestion, Pencil } from '@gravity-ui/icons'
import { Alert, Button, buttonVariants, Card, Description } from '@heroui/react'
import { getRouteApi, Link, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { DEBT_TYPE_ICONS, nextPaymentDate, remainingPayments, useDebtStore } from '~/entities/debt'

import { useFormatters } from '~/shared/config'
import { todayIso } from '~/shared/lib/date'
import { useGoBack, waitForNavigation } from '~/shared/lib/router'
import { haptic } from '~/shared/lib/telegram'
import { EmptyState } from '~/shared/ui/empty-state'
import { IconTile } from '~/shared/ui/icon-tile'
import { MoneyFigure } from '~/shared/ui/money-figure'
import { ScreenHeader } from '~/shared/ui/screen-header'
import { showUndoToast } from '~/shared/ui/undo-toast'

import { DebtPayment } from './DebtPayment'

const route = getRouteApi('/debts/$debtId/')

export function DebtDetailsPage() {
  const { debtId } = route.useParams()
  const { t } = useTranslation()
  const fmt = useFormatters()
  const debt = useDebtStore((s) => s.debts.find((d) => d.id === debtId))
  const removeDebt = useDebtStore((s) => s.removeDebt)
  const restoreDebt = useDebtStore((s) => s.restoreDebt)
  const router = useRouter()
  // Экран долга открывают только из списка: возврат по истории, а не переход вперёд, иначе список остался бы
  // в истории дважды и «Назад» открыл бы его снова.
  const goBack = useGoBack('/debts')

  if (!debt) {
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
        text={t('debts.notFoundText')}
        title={t('debts.notFound')}
      />
    )
  }

  const today = todayIso()
  const nextPayment = nextPaymentDate(debt, today)
  const paymentsLeft = remainingPayments(debt, today)
  const rows = [
    { label: t('debts.paymentShort'), value: fmt.money(debt.payment) },
    {
      label: t('debts.nextPayment'),
      value: nextPayment === null ? t('debts.noPayments') : fmt.day(nextPayment, today),
    },
    { label: t('debts.lastPayment'), value: fmt.month(debt.endMonth) },
    // Пустая ставка сохраняется как 0: «0 % годовых» или «Без процентов» читалось бы как условие договора.
    {
      label: t('debts.rateLabel'),
      value: debt.rate === 0 ? t('debts.noRate') : t('debts.rateValue', { rate: fmt.rate(debt.rate) }),
    },
  ]

  // Удаление обратимо, поэтому без вопроса: тост называет результат и даёт вернуть долг (как у цели).
  const handleDelete = async (): Promise<void> => {
    // Сначала экран закрывается: удалённый раньше долг успел бы отрисоваться здесь как «Долг не найден».
    // Уже идёт другой переход (ссылка, кнопка «Назад» Telegram): экран закрывает он, и долг остаётся.
    const left = waitForNavigation(router)

    if (!goBack()) {
      return
    }

    await left

    // Повторное нажатие до ухода (двойное касание) долг уже не найдёт.
    const { debts } = useDebtStore.getState()
    const index = debts.findIndex((d) => d.id === debt.id)
    const current = debts[index]

    if (!current) {
      return
    }

    removeDebt(current.id)
    haptic.notify('warning')
    showUndoToast(t('debts.deleted'), t('common.undo'), () => {
      restoreDebt(current, index)
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader
        actions={
          <Link
            aria-label={t('debts.editDebt')}
            className={buttonVariants({ isIconOnly: true, size: 'lg', variant: 'tertiary' })}
            params={{ debtId: debt.id }}
            to="/debts/$debtId/edit"
          >
            <Pencil aria-hidden />
          </Link>
        }
        leading={<IconTile icon={DEBT_TYPE_ICONS[debt.type]} tone="accent" />}
        subtitle={t(`debts.types.${debt.type}`)}
        title={debt.lender}
      />
      {/* Остаток стоит прямо на странице, как баланс на главной: в карточке не поместилась бы сумма из 12 цифр.
          Под ним — из чего он сложился: остаток не вводят, а считают по оставшимся платежам. */}
      <div className="flex flex-col gap-1.5 px-1 pt-3 pb-2">
        <p className="text-sm text-muted">{t('debts.totalBalance')}</p>
        <MoneyFigure value={paymentsLeft * debt.payment} />
        {paymentsLeft > 0 ? (
          <Description className="tabular-nums">
            {t('debts.paymentsLeft', { amount: fmt.money(debt.payment), count: paymentsLeft })}
          </Description>
        ) : null}
      </div>
      <DebtPayment debt={debt} />
      {/* Постоянная подсказка, а не сообщение о событии: роль alert не нужна (AGENTS.md, «Сообщения по событию»). */}
      {nextPayment === null ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>{t('debts.endedText')}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
      <Card>
        <dl className="divide-y divide-separator text-sm">
          {rows.map((row) => (
            <div className="flex justify-between gap-3 py-2" key={row.label}>
              <dt className="text-muted">{row.label}</dt>
              <dd className="text-end font-semibold tabular-nums">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Button fullWidth onPress={() => void handleDelete()} size="lg" variant="danger-soft">
        {t('debts.deleteDebt')}
      </Button>
    </div>
  )
}
