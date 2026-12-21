import { create } from 'zustand'

import { CALCULATOR_DEFAULTS, type Calculator } from './defaults'

interface CalculatorState extends CalculatorValues {
  // Открытый калькулятор.
  calculator: Calculator
  // Доход, введённый в калькулятор; null, пока его не вводили: тогда берётся доход месяца из бюджета.
  // Один на калькуляторы кредита и рассрочки: это доход того же человека.
  income: null | number
  open: (calculator: Calculator) => void
  reset: () => void
  setIncome: (income: number) => void
  update: <C extends Calculator>(calculator: C, values: Partial<CalculatorValues[C]>) => void
}

interface CalculatorValues {
  compound: { initial: number; monthly: number; period: number; rate: number }
  inflation: { amount: number; inflation: number; period: number }
  // price — цена за наличные, payment — платёж рассрочки в месяц.
  installment: { months: number; payment: number; price: number }
  loan: { amount: number; months: number; rate: number }
}

const INITIAL_STATE: CalculatorValues & Pick<CalculatorState, 'calculator' | 'income'> = {
  calculator: 'compound',
  compound: { initial: 5_000_000, monthly: 1_000_000, period: 10, rate: CALCULATOR_DEFAULTS.depositRate },
  income: null,
  inflation: { amount: 10_000_000, inflation: CALCULATOR_DEFAULTS.inflation, period: 10 },
  installment: { months: 12, payment: 650_000, price: 6_000_000 },
  loan: { amount: 50_000_000, months: 24, rate: CALCULATOR_DEFAULTS.loanRate },
}

// Открытый калькулятор и введённое в него живут, пока открыто приложение: Tabs отрисовывает только выбранную
// панель, а экран вкладки исчезает при переходе на другую вкладку, поэтому состояние внутри них сбрасывалось бы.
// На устройстве не сохраняется: это черновые расчёты.
export const useCalculatorStore = create<CalculatorState>()((set) => ({
  ...INITIAL_STATE,
  open: (calculator) => {
    set({ calculator })
  },
  reset: () => {
    set(INITIAL_STATE)
  },
  setIncome: (income) => {
    set({ income })
  },
  update: (calculator, values) => {
    set((state) => ({ [calculator]: { ...state[calculator], ...values } }))
  },
}))
