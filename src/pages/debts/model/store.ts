import { create } from 'zustand'

interface PayoffState {
  // Сколько человек может платить сверх обычных платежей в месяц.
  extra: number
  reset: () => void
  setExtra: (extra: number) => void
}

const INITIAL_EXTRA = 500_000

// Введённая сумма живёт, пока открыто приложение: экран списка исчезает при переходе в долг, и состояние внутри него
// сбрасывалось бы. На устройстве не сохраняется, как черновые расчёты калькуляторов.
export const usePayoffStore = create<PayoffState>()((set) => ({
  extra: INITIAL_EXTRA,
  reset: () => {
    set({ extra: INITIAL_EXTRA })
  },
  setExtra: (extra) => {
    set({ extra })
  },
}))
