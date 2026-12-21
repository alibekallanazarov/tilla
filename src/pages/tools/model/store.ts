import { create } from 'zustand'

import { CALCULATOR_DEFAULTS, type Calculator } from './defaults'

interface CalculatorState extends CalculatorValues {
  // Открытый калькулятор.
  calculator: Calculator
  open: (calculator: Calculator) => void
  reset: () => void
  update: <C extends Calculator>(calculator: C, values: Partial<CalculatorValues[C]>) => void
}

interface CalculatorValues {
  compound: { initial: number; monthly: number; period: number; rate: number }
  inflation: { amount: number; inflation: number; period: number }
  // income — доход, введённый в калькулятор; null, пока его не вводили: тогда берётся доход месяца из бюджета.
  loan: { amount: number; income: null | number; months: number; rate: number }
}

const INITIAL_STATE: CalculatorValues & { calculator: Calculator } = {
  calculator: 'compound',
  compound: { initial: 5_000_000, monthly: 1_000_000, period: 10, rate: CALCULATOR_DEFAULTS.depositRate },
  inflation: { amount: 10_000_000, inflation: CALCULATOR_DEFAULTS.inflation, period: 10 },
  loan: { amount: 50_000_000, income: null, months: 24, rate: CALCULATOR_DEFAULTS.loanRate },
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
  update: (calculator, values) => {
    set((state) => ({ [calculator]: { ...state[calculator], ...values } }))
  },
}))
