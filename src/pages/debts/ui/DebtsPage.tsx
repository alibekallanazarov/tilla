import { ChevronRight, CreditCard, Plus } from '@gravity-ui/icons'
import { buttonVariants, Card } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { DEBT_TYPE_ICONS, sortByNextPayment, useDebtStore } from '~/entities/debt'

import { useFormatters } from '~/shared/config'
import { todayIso } from '~/shared/lib/date'
import { EmptyState } from '~/shared/ui/empty-state'
import { IconTile } from '~/shared/ui/icon-tile'
import { ScreenHeader } from '~/shared/ui/screen-header'

import { PayoffCard } from './PayoffCard'

// Долги собраны в одну секцию, как цели: каждая строка — ссылка на долг.
const DEBT_ROW_CLASS_NAME = 'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 px-4 py-3 row-link'

// Список долгов. Сводки здесь нет: её показывает главный экран, с которого сюда переходят (как у целей).
export function DebtsPage() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const debts = useDebtStore((s) => s.debts)
  const today = todayIso()

  return (
    <div className="flex flex-col gap-3">
      <ScreenHeader title={t('debts.title')} />
      <Link className={buttonVariants({ fullWidth: true, size: 'lg' })} to="/debts/new">
        <Plus aria-hidden />
        {t('debts.add')}
      </Link>

      {debts.length === 0 ? (
        <EmptyState icon={CreditCard} text={t('debts.emptyText')} title={t('debts.emptyTitle')} />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-separator" role="list">
            {sortByNextPayment(debts, today).map(({ debt, nextPayment }) => (
              <li key={debt.id}>
                <Link className={DEBT_ROW_CLASS_NAME} params={{ debtId: debt.id }} to="/debts/$debtId">
                  <IconTile icon={DEBT_TYPE_ICONS[debt.type]} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <strong className="line-clamp-2 font-semibold wrap-break-word">{debt.lender}</strong>
                    {/* Платёж в месяц — пока платежи впереди: у закончившегося долга его больше нет. */}
                    {nextPayment === null ? null : (
                      <span className="tabular-nums">{t('debts.perMonth', { amount: fmt.money(debt.payment) })}</span>
                    )}
                    {/* Вид долга назван словом: иконка рядом декоративная и скринридером не читается. */}
                    <span className="text-sm text-muted">
                      {t(`debts.types.${debt.type}`)} ·{' '}
                      {nextPayment === null
                        ? t('debts.ended')
                        : t('debts.nextPaymentOn', { date: fmt.day(nextPayment, today) })}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <PayoffCard debts={debts} />
    </div>
  )
}
