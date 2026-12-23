import { Card, Description } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { DEBT_TYPE_ICONS, type Debt } from '~/entities/debt'

import { useFormatters } from '~/shared/config'
import { todayIso } from '~/shared/lib/date'
import { AmountField } from '~/shared/ui/amount-field'
import { CardHeading } from '~/shared/ui/card-heading'
import { IconTile } from '~/shared/ui/icon-tile'

import { advisePayoff } from '../lib/payoff'
import { usePayoffStore } from '../model/store'

const EXTRA_MAX = 1_000_000_000
const EXTRA_MIN = 10_000

// Подсказка, какой долг гасить первым и сколько это сэкономит. Экономия считается только по этому долгу: остальные
// платятся по графику. Если подсказывать нечего (advisePayoff), карточки нет.
export function PayoffCard({ debts }: Readonly<{ debts: readonly Debt[] }>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const extra = usePayoffStore((s) => s.extra)
  const setExtra = usePayoffStore((s) => s.setExtra)
  const advice = advisePayoff(debts, extra, todayIso())

  if (!advice) {
    return null
  }

  const { debt, savings } = advice

  return (
    <Card className="gap-5">
      <Card.Header>
        <CardHeading>{t('debts.payoffTitle')}</CardHeading>
      </Card.Header>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5">
          <IconTile icon={DEBT_TYPE_ICONS[debt.type]} tone="accent" />
          <p className="flex min-w-0 flex-col gap-0.5">
            <strong className="font-semibold wrap-break-word">{debt.lender}</strong>
            <span className="text-sm text-muted">
              {t(`debts.types.${debt.type}`)} · {t('debts.rateValue', { rate: fmt.rate(debt.rate) })}
            </span>
          </p>
        </div>
        <Description>{t('debts.payoffReason')}</Description>
      </div>
      <AmountField
        label={`${t('debts.payoffExtra')}, ${t('common.currency')}`}
        max={EXTRA_MAX}
        min={EXTRA_MIN}
        onChange={setExtra}
        value={extra}
      />
      <div className="flex flex-col gap-2">
        {/* Экономия меняется при вводе суммы: role="status" озвучивает её, не перебивая скринридер
            (AGENTS.md, «Сообщения по событию»). */}
        <p role="status">{t('debts.payoffSavings', { extra: fmt.money(extra), savings: fmt.money(savings) })}</p>
        <Description>{t('debts.payoffHint')}</Description>
      </div>
    </Card>
  )
}
