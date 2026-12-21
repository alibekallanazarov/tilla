import { Description } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { DSTI_LIMIT, exceedsDstiLimit } from '~/shared/lib/finance'
import { TargetMeter } from '~/shared/ui/target-meter'

import type { DebtSummary } from '../lib/schedule'

// Сводка долгов на главной: сколько осталось выплатить, сколько уходит в месяц и какая это доля дохода
// по сравнению с нормой, как в кредитном калькуляторе. Без дохода за месяц долю не посчитать: вместо неё просьба
// записать доход.
export function DebtSummaryView({ summary }: Readonly<{ summary: DebtSummary }>) {
  const { t } = useTranslation()
  const fmt = useFormatters()

  return (
    <div className="flex flex-col gap-3">
      {/* Строки во всю ширину, а не две колонки: сумма остатков нескольких долгов бывает длиннее половины
          экрана 320px. */}
      <dl className="divide-y divide-separator text-sm">
        {[
          { label: t('debts.totalBalance'), value: summary.totalBalance },
          { label: t('debts.monthlyPayments'), value: summary.monthlyPayments },
        ].map((row) => (
          <div className="flex flex-wrap justify-between gap-x-3 py-2" key={row.label}>
            <dt className="text-muted">{row.label}</dt>
            <dd className="font-semibold tabular-nums">{fmt.money(row.value)}</dd>
          </div>
        ))}
      </dl>
      {summary.share === null ? <Description>{t('debts.noIncome')}</Description> : <DebtShare share={summary.share} />}
    </div>
  )
}

// Доля платежей в доходе месяца с риской нормы.
function DebtShare({ share }: Readonly<{ share: number }>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const isHigh = exceedsDstiLimit(share)

  return (
    <div className="flex flex-col gap-1">
      <TargetMeter
        color={isHigh ? 'danger' : 'success'}
        label={t('debts.share')}
        output={fmt.percent(share)}
        target={DSTI_LIMIT}
        value={share}
        valueLabel={fmt.percent(share)}
      />
      <Description>{t(isHigh ? 'debts.shareHigh' : 'debts.shareOk')}</Description>
    </div>
  )
}
