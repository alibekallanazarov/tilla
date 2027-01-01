import { ChevronRight } from '@gravity-ui/icons'
import { buttonVariants, Card, Description } from '@heroui/react'
import { Link } from '@tanstack/react-router'
import type { ParseKeysWithoutVariables } from 'i18next'
import { useTranslation } from 'react-i18next'

import { useFormatters } from '~/shared/config'
import { classNames } from '~/shared/lib/class-names'
import { DSTI_LIMIT, exceedsDstiLimit } from '~/shared/lib/finance'
import { AmountField } from '~/shared/ui/amount-field'
import { CardHeading } from '~/shared/ui/card-heading'
import { TargetMeter } from '~/shared/ui/target-meter'

import { newDebtSearch, type CalculatedDebt } from '../model/newDebtSearch'
import { INCOME_MAX, INCOME_MIN, type DebtLoadState } from '../model/useDebtLoad'

// Строка-ссылка выступает за отступ карточки на величину своего, чтобы текст стоял вровень с полями;
// высота — область нажатия 44px.
const DEBT_PAYMENTS_LINK_CLASS_NAME = classNames(
  '-mx-2 grid min-h-11 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2',
  'rounded-xl row-link px-2 py-1 text-sm',
)

const ADD_TO_DEBTS_CLASS_NAME = classNames(buttonVariants({ size: 'lg', variant: 'tertiary' }), 'self-start')

interface DebtLoadMessages {
  // Остальные долги сами выше нормы ({{share}} — их доля): никакой новый платёж нагрузку в неё не вернёт.
  debtsHigh: 'tools.dstiDebtsHigh' | 'tools.installmentDebtsHigh'
  // Совет, когда нагрузку выше нормы делает новый платёж.
  high: ParseKeysWithoutVariables
  // Чем расчёт банка отличается от показанного.
  note?: ParseKeysWithoutVariables
  // Доля дохода ({{share}}) на новый платёж вместе с остальными долгами и без них.
  shareAll: 'tools.dstiShareAll' | 'tools.installmentShareAll'
  shareNew: 'tools.dstiShareNew' | 'tools.installmentShareNew'
}

interface DebtLoadProps {
  // Посчитанный кредит или рассрочка для формы нового долга.
  calculatedDebt: CalculatedDebt
  load: DebtLoadState
  // Ключи i18n вывода от калькулятора: они называют его платёж и то, что в нём можно изменить.
  messages: DebtLoadMessages
}

// Долговая нагрузка в калькуляторах кредита и рассрочки: доход, платежи по долгам, доля дохода и вывод.
export function DebtLoad({ calculatedDebt, load, messages }: Readonly<DebtLoadProps>) {
  const { t } = useTranslation()
  const fmt = useFormatters()

  return (
    <Card className="gap-5">
      <Card.Header>
        <CardHeading>{t('tools.dstiTitle')}</CardHeading>
      </Card.Header>
      <div className="flex flex-col gap-2">
        <AmountField
          // Поле берёт текст из value при монтировании: новый доход из бюджета пересоздаёт его, иначе поле
          // показывало бы прежнюю сумму, а нагрузка считалась бы по новой.
          key={load.defaultIncome}
          label={t('tools.income')}
          max={INCOME_MAX}
          min={INCOME_MIN}
          onChange={load.setIncome}
          value={load.income}
        />
        {/* Откуда взят доход, пока его не вводили: из бюджета или значение по умолчанию. */}
        {load.incomeSource === 'typed' ? null : (
          <Description>
            {t(load.incomeSource === 'budget' ? 'tools.incomeFromBudget' : 'tools.incomeMissing')}
          </Description>
        )}
      </div>
      {/* Строка ведёт к долгам: из них сложилась сумма, там их меняют. */}
      {load.debtPayments > 0 ? (
        <Link className={DEBT_PAYMENTS_LINK_CLASS_NAME} to="/debts">
          <span className="text-muted">{t('tools.debtPayments')}</span>
          <span className="text-end font-semibold tabular-nums">{fmt.money(load.debtPayments)}</span>
          <ChevronRight aria-hidden className="size-5 text-muted" />
        </Link>
      ) : null}
      <div className="flex flex-col gap-2">
        <TargetMeter
          color={load.isOk ? 'success' : 'danger'}
          label={t('tools.dstiShare')}
          output={fmt.percent(load.share)}
          target={DSTI_LIMIT}
          value={load.share}
          valueLabel={fmt.percent(load.share)}
        />
        {/* Вывод меняется с каждым шагом слайдера: role="status" озвучивает его, не перебивая скринридер,
            как перебивал бы role="alert" (AGENTS.md, «Сообщения по событию»). */}
        <p className={classNames('text-sm', load.isOk ? 'text-muted' : 'text-danger')} role="status">
          {/* Доля названа вместе с остальными долгами, если они есть: иначе 60 % выглядели бы долей одного нового
              платежа. */}
          {t(load.otherPayments > 0 ? messages.shareAll : messages.shareNew, { share: fmt.percent(load.share) })}{' '}
          {exceedsDstiLimit(load.otherShare)
            ? t(messages.debtsHigh, { share: fmt.percent(load.otherShare) })
            : t(adviceKey(load.isOk, messages))}
          {messages.note ? ` ${t(messages.note)}` : null}
        </p>
      </div>
      {/* Месяцы платежей считаются при нажатии, а не при отрисовке: калькулятор мог остаться открытым до следующего
          месяца, и первый платёж оказался бы в уже идущем. */}
      <Link className={ADD_TO_DEBTS_CLASS_NAME} search={() => newDebtSearch(calculatedDebt)} to="/debts/new">
        {t('tools.addToDebts')}
      </Link>
    </Card>
  )
}

// Совет называет только то, что можно изменить: при долгах выше нормы новый платёж не поможет, поэтому
// при них вместо совета — вывод о долгах.
function adviceKey(isOk: boolean, messages: DebtLoadMessages): ParseKeysWithoutVariables {
  return isOk ? 'tools.dstiOk' : messages.high
}
