import { useMemo } from 'react'

import { monthlyDebtPayments, useDebtStore } from '~/entities/debt'
import { summarizeMonth, useTransactionStore } from '~/entities/transaction'

import { monthKeyOf, todayIso } from '~/shared/lib/date'
import { exceedsDstiLimit } from '~/shared/lib/finance'

import { CALCULATOR_DEFAULTS } from './defaults'
import { useCalculatorStore } from './store'

// Диапазон поля дохода как у суммы кредита: доход из бюджета может быть больше 100 млн.
export const INCOME_MAX = 1_000_000_000
export const INCOME_MIN = 1_000_000

export interface DebtLoadState {
  // Платежи по уже записанным долгам в месяц.
  debtPayments: number
  // Доля дохода на записанные долги без нового платежа.
  debtsShare: number
  // Доход, пока его не вводили: из бюджета или CALCULATOR_DEFAULTS.income.
  defaultIncome: number
  hasDebts: boolean
  // Доход, от которого считается нагрузка.
  income: number
  // Откуда доход: из бюджета, значение по умолчанию или введён в калькулятор.
  incomeSource: 'budget' | 'default' | 'typed'
  // Нагрузка вместе с новым платежом не выше нормы.
  isOk: boolean
  setIncome: (income: number) => void
  // Доля дохода на записанные долги вместе с новым платежом.
  share: number
}

// Долговая нагрузка с новым платежом в месяц: банк считает её по всем платежам вместе с новым.
export function useDebtLoad(payment: number): DebtLoadState {
  // Доход по умолчанию — доход этого месяца из бюджета; без него — средний доход из CALCULATOR_DEFAULTS.
  // Доход из бюджета не поднимается до минимума поля: доля долгов совпадает с долей на главном экране, а поле
  // ниже минимума ошибки не показывает. Выше максимума (1 млрд сумов в месяц) он ограничивается максимумом:
  // иначе поле сразу показало бы ошибку, хотя сумму никто не вводил.
  // Селектор возвращает число: калькулятор перерисовывается, только когда меняется доход, а не любая операция.
  const budgetIncome = useTransactionStore((s) => summarizeMonth(s.transactions, monthKeyOf(todayIso())).income)
  const defaultIncome = budgetIncome > 0 ? Math.min(INCOME_MAX, budgetIncome) : CALCULATOR_DEFAULTS.income
  const typedIncome = useCalculatorStore((s) => s.income)
  const setIncome = useCalculatorStore((s) => s.setIncome)
  const income = typedIncome ?? defaultIncome

  const debts = useDebtStore((s) => s.debts)
  const debtPayments = useMemo(() => monthlyDebtPayments(debts, todayIso()), [debts])

  // Доход больше нуля: введённый AmountField приводит к минимуму поля, а по умолчанию берётся только
  // положительный. Поэтому деления на ноль нет.
  const share = (debtPayments + payment) / income

  return {
    debtPayments,
    debtsShare: debtPayments / income,
    defaultIncome,
    hasDebts: debtPayments > 0,
    income,
    incomeSource: incomeSourceOf(typedIncome, budgetIncome),
    isOk: !exceedsDstiLimit(share),
    setIncome,
    share,
  }
}

function incomeSourceOf(typedIncome: null | number, budgetIncome: number): DebtLoadState['incomeSource'] {
  if (typedIncome !== null) {
    return 'typed'
  }

  return budgetIncome > 0 ? 'budget' : 'default'
}
