import { Card } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { annuityRate } from '~/shared/lib/finance'
import { AmountField } from '~/shared/ui/amount-field'
import { AnimatedNumber } from '~/shared/ui/animated-number'
import { SliderField } from '~/shared/ui/slider-field'

import { newDebtSearch } from '../model/newDebtSearch'
import { useCalculatorStore } from '../model/store'
import { useDebtLoad } from '../model/useDebtLoad'
import { DebtLoad } from './DebtLoad'

// Максимальный срок рассрочки на слайдере, мес. Предел 12 месяцев из ПП-294 (lex.uz/docs/8407553) здесь не действует:
// он касается сервисов рассрочки с 01.01.2027, а более долгие договоры уже заключены и бывают у продавцов.
const MAX_MONTHS = 36

// Рассрочку продают как «без процентов», но цена в рассрочку выше цены за наличные. Калькулятор показывает
// наценку как годовую ставку, которую можно сравнить со ставкой кредита, и нагрузку с новым платежом.
export function InstallmentCalculator() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const amountLabel = (label: string): string => `${label}, ${t('common.currency')}`
  const monthsShort = (count: number): string => t('common.monthsShort', { count })
  // Скринридер читает срок полностью: сокращение «мес.» он озвучил бы буквами.
  const monthsLong = (count: number): string => t('common.months', { count })
  const { months, payment, price } = useCalculatorStore((s) => s.installment)
  const update = useCalculatorStore((s) => s.update)

  const total = payment * months
  const markup = total - price
  // null: сумма в рассрочку не больше цены за наличные, переплаты нет.
  const rate = annuityRate(price, payment, months)
  const newDebt = newDebtSearch({ months, payment, rate, type: 'installment' })
  const load = useDebtLoad(newDebt)

  return (
    <>
      <Card>
        <Card.Header>
          <Card.Description>{t('tools.installmentRate')}</Card.Description>
        </Card.Header>
        <Card.Content className="gap-4">
          {rate === null ? (
            <p className="font-display text-2xl font-semibold">{t('tools.noOverpayment')}</p>
          ) : (
            <p className="font-display text-figure leading-none font-semibold tracking-tight">
              <AnimatedNumber durationMs={400} format={fmt.rate} value={rate} />
            </p>
          )}
          <dl className="figure-pair">
            <div>
              <dt className="text-muted">{t('tools.installmentTotal')}</dt>
              <dd className="font-semibold tabular-nums">{fmt.money(total)}</dd>
            </div>
            {rate === null ? null : (
              <div>
                <dt className="text-muted">{t('tools.markup')}</dt>
                <dd className="font-semibold tabular-nums">{fmt.money(markup)}</dd>
                {/* До десятых, как ставка: percent показал бы наценку в несколько сумов как «1 %». */}
                <dd className="text-muted tabular-nums">
                  {t('tools.markupShare', { share: fmt.rate((markup / price) * 100) })}
                </dd>
              </div>
            )}
          </dl>
          <Card.Description>{t(rate === null ? 'tools.noOverpaymentText' : 'tools.installmentHint')}</Card.Description>
        </Card.Content>
      </Card>

      <Card className="gap-5">
        <AmountField
          label={amountLabel(t('tools.price'))}
          max={500_000_000}
          min={100_000}
          onChange={(value) => {
            update('installment', { price: value })
          }}
          value={price}
        />
        <AmountField
          label={amountLabel(t('tools.installmentPayment'))}
          max={100_000_000}
          min={10_000}
          onChange={(value) => {
            update('installment', { payment: value })
          }}
          value={payment}
        />
        <SliderField
          format={monthsShort}
          label={t('tools.term')}
          max={MAX_MONTHS}
          min={1}
          onChange={(value) => {
            update('installment', { months: value })
          }}
          step={1}
          value={months}
          valueText={monthsLong}
        />
      </Card>

      <DebtLoad
        load={load}
        messages={{
          debtsHigh: 'tools.installmentDebtsHigh',
          // Платёж вводят, а не считают из цены и срока: нагрузку снижает только меньший платёж.
          high: 'tools.installmentHigh',
          shareAll: 'tools.installmentShareAll',
          shareNew: 'tools.installmentShareNew',
        }}
        newDebt={newDebt}
      />
    </>
  )
}
