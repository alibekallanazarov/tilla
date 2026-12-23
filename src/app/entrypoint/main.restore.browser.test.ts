import { expect, test } from 'vitest'

import { useDebtStore, type Debt } from '~/entities/debt'
import { useGoalStore, type Goal } from '~/entities/goal'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore, type Transaction } from '~/entities/transaction'

import { useLanguageStore, useThemeStore } from '~/shared/config'

const DEBT: Debt = {
  endMonth: '2099-12',
  id: 'debt',
  lender: 'Банк',
  payment: 500_000,
  paymentDay: 10,
  rate: 24,
  type: 'credit',
}
const GOAL: Goal = { deadline: '2099-12', icon: 'car', id: 'goal', saved: 0, target: 1_000_000, title: 'Машина' }
const TRANSACTION: Transaction = {
  amount: 50_000,
  categoryId: 'cafe',
  date: '2026-12-01',
  id: 'transaction',
  note: '',
  type: 'expense',
}

function save(name: string, state: object): void {
  localStorage.setItem(name, JSON.stringify({ state, version: 1 }))
}

// Отдельный файл: модуль запуска выполняется один раз. Стор, которого нет в PERSISTED_STORES, молча потерял бы
// данные: он не прочитал бы свою запись и ничего бы не сохранял.
test('restores the data of every store before the first screen', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  save('tilla-debts', { debts: [DEBT] })
  save('tilla-goals', { goals: [GOAL] })
  save('tilla-language', { locale: 'ru' })
  save('tilla-progress', { lessonScores: { budget: 2 }, xp: 60 })
  save('tilla-theme', { theme: 'telegram' })
  save('tilla-transactions', { transactions: [TRANSACTION] })

  await import('./main')

  expect(useDebtStore.getState().debts).toStrictEqual([DEBT])
  expect(useGoalStore.getState().goals).toStrictEqual([GOAL])
  expect(useProgressStore.getState()).toMatchObject({ lessonScores: { budget: 2 }, xp: 60 })
  expect(useThemeStore.getState().theme).toBe('telegram')
  expect(useTransactionStore.getState().transactions).toStrictEqual([TRANSACTION])
  expect(useLanguageStore.getState().locale).toBe('ru')
  // Название приложения на русском: язык применён к первому экрану.
  expect(root.querySelector('h1')?.textContent).toBe('Тилла')
})
