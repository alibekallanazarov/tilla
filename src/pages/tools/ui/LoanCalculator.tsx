import { useMemo } from 'react'

import { ChevronRight } from '@gravity-ui/icons'
import { Card, Description } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { monthlyDebtPayments, useDebtStore } from '~/entities/debt'
import { summarizeMonth, useTransactionStore } from '~/entities/transaction'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { monthKeyOf, todayIso } from '~/shared/lib/date'
import { annuitySchedule, differentiatedSchedule, DSTI_LIMIT, exceedsDstiLimit } from '~/shared/lib/finance'
import { AmountField } from '~/shared/ui/amount-field'
import { CardHeading } from '~/shared/ui/card-heading'
import { MoneyFigure } from '~/shared/ui/money-figure'
import { SliderField } from '~/shared/ui/slider-field'
import { TargetMeter } from '~/shared/ui/target-meter'

import { CALCULATOR_DEFAULTS } from '../model/defaults'
import { useCalculatorStore } from '../model/store'

// Максимальный срок кредита на слайдере, мес.
const MAX_MONTHS = 240
// Диапазон дохода как у суммы кредита: доход из бюджета может быть больше 100 млн.
const INCOME_MAX = 1_000_000_000
const INCOME_MIN = 1_000_000

// Строка-ссылка выступает за отступ карточки на величину своего, чтобы текст стоял вровень с полями;
// высота — область нажатия 44px.
const DEBT_PAYMENTS_LINK_CLASS_NAME = classNames(
  '-mx-2 grid min-h-11 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2',
  'rounded-xl row-link px-2 py-1 text-sm',
)

interface DstiMessageProps {
  // Доля уже записанных долгов, если только она сама выше нормы; иначе null.
  debtsShare: null | number
  // Доля с первым убывающим платежом, если только она выше нормы; иначе null.
  diffShare: null | number
  hasDebts: boolean
  isMaxTerm: boolean
  isOk: boolean
  share: number
}

export function LoanCalculator() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const amountLabel = (label: string): string => `${label}, ${t('common.currency')}`
  const monthsShort = (count: number): string => t('common.monthsShort', { count })
  // Скринридер читает срок полностью: сокращение «мес.» он озвучил бы буквами.
  const monthsLong = (count: number): string => t('common.months', { count })
  const { amount, income: typedIncome, months, rate } = useCalculatorStore((s) => s.loan)
  const update = useCalculatorStore((s) => s.update)

  // Доход по умолчанию — доход этого месяца из бюджета; без него — средний доход из CALCULATOR_DEFAULTS.
  // Доход из бюджета не поднимается до минимума поля: доля долгов совпадает с долей на главном экране, а поле
  // ниже минимума ошибки не показывает. Выше максимума (1 млрд сумов в месяц) он ограничивается максимумом:
  // иначе поле сразу показало бы ошибку, хотя сумму никто не вводил.
  // Селектор возвращает число: калькулятор перерисовывается, только когда меняется доход, а не любая операция.
  const budgetIncome = useTransactionStore((s) => summarizeMonth(s.transactions, monthKeyOf(todayIso())).income)
  const defaultIncome = budgetIncome > 0 ? Math.min(INCOME_MAX, budgetIncome) : CALCULATOR_DEFAULTS.income
  const income = typedIncome ?? defaultIncome

  // Платежи по уже записанным долгам: банк считает нагрузку по всем платежам вместе с новым.
  const debts = useDebtStore((s) => s.debts)
  const debtPayments = useMemo(() => monthlyDebtPayments(debts, todayIso()), [debts])
  const hasDebts = debtPayments > 0

  const annuity = useMemo(() => annuitySchedule(amount, rate, months), [amount, months, rate])
  const diff = useMemo(() => differentiatedSchedule(amount, rate, months), [amount, months, rate])
  const firstAnnuity = annuity.payments[0]?.payment ?? 0
  const interestShare = firstAnnuity > 0 ? (annuity.payments[0]?.interest ?? 0) / firstAnnuity : 0
  const firstDifferentiated = diff.payments[0]?.payment ?? 0
  // Нагрузка по аннуитету, как главный платёж выше.
  // Доход больше нуля: введённый AmountField приводит к минимуму поля, а по умолчанию берётся только
  // положительный. Поэтому деления на ноль нет.
  const dsti = (debtPayments + firstAnnuity) / income
  const isDstiOk = !exceedsDstiLimit(dsti)
  // Записанные долги сами выше нормы: никакая сумма и никакой срок нового кредита нагрузку в неё не вернут.
  const debtsDsti = debtPayments / income
  const isDebtsDstiHigh = exceedsDstiLimit(debtsDsti)
  // Первый убывающий платёж выше аннуитета: при нагрузке в норме по аннуитету он может выйти за неё.
  const diffDsti = (debtPayments + firstDifferentiated) / income
  const isDiffDstiHigh = isDstiOk && exceedsDstiLimit(diffDsti)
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
        <div className="flex flex-col gap-2">
          <AmountField
            // Поле берёт текст из value при монтировании: новый доход из бюджета пересоздаёт его, иначе поле
            // показывало бы прежнюю сумму, а нагрузка считалась бы по новой.
            key={defaultIncome}
            label={amountLabel(t('tools.income'))}
            max={INCOME_MAX}
            min={INCOME_MIN}
            onChange={(value) => {
              update('loan', { income: value })
            }}
            value={income}
          />
          {/* Откуда взят доход, пока его не вводили: из бюджета или значение по умолчанию. */}
          {typedIncome === null ? (
            <Description>{t(budgetIncome > 0 ? 'tools.incomeFromBudget' : 'tools.incomeMissing')}</Description>
          ) : null}
        </div>
        {/* Строка ведёт к долгам: из них сложилась сумма, там их меняют. */}
        {hasDebts ? (
          <Link className={DEBT_PAYMENTS_LINK_CLASS_NAME} to="/debts">
            <span className="text-muted">{t('tools.debtPayments')}</span>
            <span className="text-end font-semibold tabular-nums">{fmt.money(debtPayments)}</span>
            <ChevronRight aria-hidden className="size-5 text-muted" />
          </Link>
        ) : null}
        <div className="flex flex-col gap-2">
          <TargetMeter
            color={isDstiOk ? 'success' : 'danger'}
            label={t('tools.dstiShare')}
            output={fmt.percent(dsti)}
            target={DSTI_LIMIT}
            value={dsti}
            valueLabel={fmt.percent(dsti)}
          />
          <DstiMessage
            debtsShare={isDebtsDstiHigh ? debtsDsti : null}
            diffShare={isDiffDstiHigh ? diffDsti : null}
            hasDebts={hasDebts}
            isMaxTerm={isMaxTerm}
            isOk={isDstiOk}
            share={dsti}
          />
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

// Вывод о долговой нагрузке: доля дохода и совет.
function DstiMessage({ debtsShare, diffShare, hasDebts, isMaxTerm, isOk, share }: Readonly<DstiMessageProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()

  return (
    // Вывод меняется с каждым шагом слайдера: role="status" озвучивает его, не перебивая скринридер,
    // как перебивал бы role="alert" (AGENTS.md, «Сообщения по событию»).
    <p className={classNames('text-sm', isOk ? 'text-muted' : 'text-danger')} role="status">
      {/* Доля названа вместе с долгами, если они есть: иначе 60 % выглядели бы долей одного нового платежа. */}
      {t(hasDebts ? 'tools.dstiShareAll' : 'tools.dstiShareNew', { share: fmt.percent(share) })}{' '}
      {/* Совет называет только то, что можно изменить: при долгах выше нормы сумма и срок не помогут. */}
      {debtsShare === null
        ? t(dstiMessageKey(isOk, isMaxTerm))
        : t('tools.dstiDebtsHigh', { share: fmt.percent(debtsShare) })}
      {diffShare === null ? null : (
        <span className="text-danger">
          {' '}
          {t(hasDebts ? 'tools.dstiDiffShareAll' : 'tools.dstiDiffShareNew', { share: fmt.percent(diffShare) })}{' '}
          {t(isMaxTerm ? 'tools.dstiDiffAdviceMaxTerm' : 'tools.dstiDiffAdvice')}
        </span>
      )}
    </p>
  )
}

function dstiMessageKey(isDstiOk: boolean, isMaxTerm: boolean) {
  if (isDstiOk) {
    return 'tools.dstiOk'
  }

  return isMaxTerm ? 'tools.dstiHighMaxTerm' : 'tools.dstiHigh'
}
