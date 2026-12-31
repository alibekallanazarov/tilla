import { useMemo } from 'react'

import { Card } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { annuitySchedule, differentiatedSchedule } from '~/shared/lib/finance'
import { AmountField } from '~/shared/ui/amount-field'
import { CardHeading } from '~/shared/ui/card-heading'
import { MoneyFigure } from '~/shared/ui/money-figure'
import { SliderField } from '~/shared/ui/slider-field'

import { newDebtSearch, type CalculatedDebt } from '../model/newDebtSearch'
import { useCalculatorStore } from '../model/store'
import { useDebtLoad } from '../model/useDebtLoad'
import { DebtLoad } from './DebtLoad'

// Максимальный срок кредита на слайдере, мес.
const MAX_MONTHS = 240

// Самый длинный срок, на который банк делит платежи при расчёте нагрузки, мес.: не для ипотеки (180) и микрозайма (36).
// Положение № 3618, пункт 8 (lex.uz/docs/7491592). Вид кредита калькулятор не знает, поэтому на более длинном сроке
// он не пересчитывает нагрузку, а поясняет разницу.
const BANK_MAX_MONTHS = 60

// Обработчики полей объявлены вне компонента: ссылка на них не меняется, и поле с прежним значением не
// перерисовывается на каждом шаге соседнего слайдера (memo в AmountField и SliderField).
const { update } = useCalculatorStore.getState()
const setAmount = (amount: number): void => {
  update('loan', { amount })
}
const setMonths = (months: number): void => {
  update('loan', { months })
}
const setRate = (rate: number): void => {
  update('loan', { rate })
}

export function LoanCalculator() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const amountLabel = (label: string): string => `${label}, ${t('common.currency')}`
  const { amount, months, rate } = useCalculatorStore((s) => s.loan)

  const annuity = useMemo(() => annuitySchedule(amount, rate, months), [amount, months, rate])
  const diff = useMemo(() => differentiatedSchedule(amount, rate, months), [amount, months, rate])
  const firstAnnuity = annuity.payments[0]?.payment ?? 0
  // Поля не пропускают сумму и срок меньше своих минимумов: платёж больше нуля, и деления на ноль нет.
  const interestShare = (annuity.payments[0]?.interest ?? 0) / firstAnnuity
  // Новый долг и нагрузка — по аннуитету, как главный платёж выше. Убывающие платежи нагрузку не увеличивают, хотя
  // первый из них больше: банк делит все платежи поровну на срок (тот же пункт 8 Положения № 3618), а в сумме они
  // не больше аннуитетных.
  const calculatedDebt: CalculatedDebt = { months, payment: firstAnnuity, rate, type: 'credit' }
  const load = useDebtLoad(newDebtSearch(calculatedDebt))
  // Совет «увеличьте срок» верен, только пока банк учтёт больший срок: дальше он помог бы лишь ипотеке.
  const canExtendTerm = months < BANK_MAX_MONTHS

  const rows = [
    {
      annuity: firstAnnuity,
      differentiated: diff.payments[0]?.payment ?? 0,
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
          <dl className="figure-pair">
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
          onChange={setAmount}
          value={amount}
        />
        <SliderField
          format={fmt.rate}
          label={t('tools.loanRate')}
          max={60}
          min={0}
          onChange={setRate}
          step={0.5}
          value={rate}
        />
        <SliderField
          format={fmt.monthsShort}
          label={t('tools.term')}
          max={MAX_MONTHS}
          min={3}
          onChange={setMonths}
          step={3}
          value={months}
          // Скринридер читает срок полностью: сокращение «мес.» он озвучил бы буквами.
          valueText={fmt.months}
        />
      </Card>

      <DebtLoad
        calculatedDebt={calculatedDebt}
        load={load}
        messages={{
          debtsHigh: 'tools.dstiDebtsHigh',
          high: canExtendTerm ? 'tools.dstiHigh' : 'tools.dstiHighLongTerm',
          note: months > BANK_MAX_MONTHS ? 'tools.dstiLongTerm' : undefined,
          shareAll: 'tools.dstiShareAll',
          shareNew: 'tools.dstiShareNew',
        }}
      />

      <Card>
        <Card.Header>
          <CardHeading>{amountLabel(t('tools.compareTitle'))}</CardHeading>
        </Card.Header>
        {/* Статичное сравнение: обычная таблица (Table из React Aria — для интерактивных гридов). Подпись стоит над
            суммами: рядом с ней две суммы больше миллиарда не помещаются на экране 320px. */}
        <table className="w-full table-fixed text-sm tabular-nums">
          <thead>
            <tr>
              <th className="pb-2 text-start font-semibold" scope="col">
                {t('tools.annuity')}
              </th>
              <th className="ps-3 pb-2 text-start font-semibold" scope="col">
                {t('tools.differentiated')}
              </th>
            </tr>
          </thead>
          {rows.map((row) => (
            <tbody className="border-t border-separator" key={row.label}>
              <tr>
                <th className="pt-2 text-start font-normal text-muted" colSpan={2} scope="rowgroup">
                  {row.label}
                </th>
              </tr>
              <tr>
                <td className="pb-2">{fmt.amount(row.annuity)}</td>
                <td className={classNames('ps-3 pb-2', row.isSaving && 'text-success-soft-foreground')}>
                  {fmt.amount(row.differentiated)}
                </td>
              </tr>
            </tbody>
          ))}
        </table>
        {/* Без процентов досрочное погашение ничего не экономит: совет о нём неверен. */}
        {interestShare > 0 ? (
          <Card.Description>{t('tools.interestShare', { share: fmt.percent(interestShare) })}</Card.Description>
        ) : null}
      </Card>
    </>
  )
}
