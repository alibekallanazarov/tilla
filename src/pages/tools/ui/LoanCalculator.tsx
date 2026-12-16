import { useMemo } from 'react'

import { Card } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { annuitySchedule, differentiatedSchedule } from '~/shared/lib/finance'
import { roundPercent } from '~/shared/lib/format'
import { AmountField } from '~/shared/ui/amount-field'
import { CardHeading } from '~/shared/ui/card-heading'
import { MoneyFigure } from '~/shared/ui/money-figure'
import { SliderField } from '~/shared/ui/slider-field'
import { TargetMeter } from '~/shared/ui/target-meter'

import { CALCULATOR_DEFAULTS } from '../model/defaults'
import { useCalculatorStore } from '../model/store'

// Максимальный срок кредита на слайдере, мес.
const MAX_MONTHS = 240

export function LoanCalculator() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const amountLabel = (label: string): string => `${label}, ${t('common.currency')}`
  const monthsShort = (count: number): string => t('common.monthsShort', { count })
  // Скринридер читает срок полностью: сокращение «мес.» он озвучил бы буквами.
  const monthsLong = (count: number): string => t('common.months', { count })
  const { amount, income, months, rate } = useCalculatorStore((s) => s.loan)
  const update = useCalculatorStore((s) => s.update)

  const annuity = useMemo(() => annuitySchedule(amount, rate, months), [amount, rate, months])
  const diff = useMemo(() => differentiatedSchedule(amount, rate, months), [amount, rate, months])
  const firstAnnuity = annuity.payments[0]?.payment ?? 0
  const interestShare = firstAnnuity > 0 ? (annuity.payments[0]?.interest ?? 0) / firstAnnuity : 0
  const firstDifferentiated = diff.payments[0]?.payment ?? 0
  // Нагрузка по аннуитету, как главный платёж выше. Доля сравнивается такой, какой её видно на экране.
  // Доход не меньше минимума поля (AmountField приводит ввод к min), поэтому деления на ноль нет.
  const dsti = firstAnnuity / income
  const isDstiOk = roundPercent(dsti) <= CALCULATOR_DEFAULTS.dstiLimit
  // Первый убывающий платёж выше аннуитета: при нагрузке в норме по аннуитету он может выйти за неё.
  const diffDsti = firstDifferentiated / income
  const isDiffDstiHigh = isDstiOk && roundPercent(diffDsti) > CALCULATOR_DEFAULTS.dstiLimit
  // На максимальном сроке совет «увеличьте срок» невыполним: совет называет только то, что можно изменить.
  const isMaxTerm = months >= MAX_MONTHS

  const rows = [
    {
      annuity: firstAnnuity,
      differentiated: firstDifferentiated,
      label: t('tools.firstPayment'),
    },
    {
      annuity: annuity.payments.at(-1)?.payment ?? 0,
      differentiated: diff.payments.at(-1)?.payment ?? 0,
      label: t('tools.lastPayment'),
    },
    { annuity: annuity.overpayment, differentiated: diff.overpayment, isSaving: true, label: t('tools.overpayment') },
  ]

  return (
    <>
      <Card>
        <Card.Header>
          <Card.Description>{t('tools.monthlyPayment')}</Card.Description>
        </Card.Header>
        <Card.Content className="gap-4">
          <MoneyFigure durationMs={400} value={firstAnnuity} />
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted">{t('tools.overpayment')}</dt>
              <dd className="font-semibold tabular-nums">{fmt.money(annuity.overpayment)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('tools.totalPaid')}</dt>
              <dd className="font-semibold tabular-nums">{fmt.money(annuity.totalPaid)}</dd>
            </div>
          </dl>
        </Card.Content>
      </Card>

      <Card className="gap-5">
        <AmountField
          label={amountLabel(t('tools.loanAmount'))}
          max={1_000_000_000}
          min={1_000_000}
          onChange={(value) => {
            update('loan', { amount: value })
          }}
          value={amount}
        />
        <SliderField
          format={fmt.rate}
          label={t('tools.loanRate')}
          max={60}
          min={0}
          onChange={(value) => {
            update('loan', { rate: value })
          }}
          step={0.5}
          value={rate}
        />
        <SliderField
          format={monthsShort}
          label={t('tools.term')}
          max={MAX_MONTHS}
          min={3}
          onChange={(value) => {
            update('loan', { months: value })
          }}
          step={3}
          value={months}
          valueText={monthsLong}
        />
      </Card>

      <Card className="gap-5">
        <Card.Header>
          <CardHeading>{t('tools.dstiTitle')}</CardHeading>
        </Card.Header>
        <AmountField
          label={amountLabel(t('tools.income'))}
          max={100_000_000}
          min={1_000_000}
          onChange={(value) => {
            update('loan', { income: value })
          }}
          value={income}
        />
        <div className="flex flex-col gap-2">
          <TargetMeter
            color={isDstiOk ? 'success' : 'danger'}
            label={t('tools.dstiShare')}
            output={fmt.percent(dsti)}
            target={CALCULATOR_DEFAULTS.dstiLimit}
            value={dsti}
            valueLabel={fmt.percent(dsti)}
          />
          {/* Вывод меняется с каждым шагом слайдера: role="status" озвучивает его, не перебивая скринридер,
              как перебивал бы role="alert" (AGENTS.md, «Сообщения по событию»). */}
          <p className={classNames('text-sm', isDstiOk ? 'text-muted' : 'text-danger')} role="status">
            {t(dstiMessageKey(isDstiOk, isMaxTerm), { share: fmt.percent(dsti) })}
            {isDiffDstiHigh ? (
              <span className="text-danger">
                {' '}
                {t(isMaxTerm ? 'tools.dstiDiffHighMaxTerm' : 'tools.dstiDiffHigh', { share: fmt.percent(diffDsti) })}
              </span>
            ) : null}
          </p>
        </div>
      </Card>

      <Card>
        <Card.Header>
          <CardHeading>{t('tools.compareTitle')}</CardHeading>
        </Card.Header>
        {/* Статичное сравнение: обычная таблица (Table из React Aria — для интерактивных гридов). */}
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="border-b border-separator">
              {/* Единица одна на всю таблицу: полные суммы в каждой ячейке не помещаются на экране 320px. */}
              <td className="py-2 pe-1 text-muted">{t('common.currency')}</td>
              <th className="py-2 ps-3 text-end font-semibold" scope="col">
                {t('tools.annuity')}
              </th>
              <th className="py-2 ps-3 text-end font-semibold" scope="col">
                {t('tools.differentiated')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-separator">
            {rows.map((row) => (
              <tr key={row.label}>
                <th className="py-2 pe-1 text-start font-normal text-muted" scope="row">
                  {row.label}
                </th>
                <td className="py-2 ps-3 text-end whitespace-nowrap">{fmt.amount(row.annuity)}</td>
                <td
                  className={classNames(
                    'py-2 ps-3 text-end whitespace-nowrap',
                    row.isSaving && 'text-success-soft-foreground',
                  )}
                >
                  {fmt.amount(row.differentiated)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {/* Без процентов досрочное погашение ничего не экономит: совет о нём неверен. */}
        {interestShare > 0 ? (
          <Card.Description>{t('tools.interestShare', { share: fmt.percent(interestShare) })}</Card.Description>
        ) : null}
      </Card>
    </>
  )
}

function dstiMessageKey(isDstiOk: boolean, isMaxTerm: boolean) {
  if (isDstiOk) {
    return 'tools.dstiOk'
  }

  return isMaxTerm ? 'tools.dstiHighMaxTerm' : 'tools.dstiHigh'
}
