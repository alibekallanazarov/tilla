import { beforeEach, describe, expect, test } from 'vitest'

import { useTransactionStore } from './store'
import type { Transaction } from './types'

const STORAGE_KEY = 'tilla-transactions'

const LUNCH: Omit<Transaction, 'id'> = {
  amount: 45_000,
  categoryId: 'cafe',
  date: '2026-12-01',
  note: 'Tushlik',
  type: 'expense',
}

describe('transaction store', () => {
  beforeEach(() => {
    useTransactionStore.getState().reset()
  })

  test('puts a new transaction first and returns its id', () => {
    useTransactionStore.getState().addTransaction(LUNCH)

    const id = useTransactionStore.getState().addTransaction({ ...LUNCH, amount: 10_000 })

    expect(useTransactionStore.getState().transactions.map((t) => [t.id, t.amount])[0]).toStrictEqual([id, 10_000])
  })

  test('updates and removes only the chosen transaction', () => {
    const id = useTransactionStore.getState().addTransaction(LUNCH)
    const otherId = useTransactionStore.getState().addTransaction({ ...LUNCH, note: 'Kofe' })

    useTransactionStore.getState().updateTransaction(id, { ...LUNCH, amount: 50_000 })

    expect(useTransactionStore.getState().transactions).toStrictEqual([
      { ...LUNCH, id: otherId, note: 'Kofe' },
      { ...LUNCH, amount: 50_000, id },
    ])

    useTransactionStore.getState().removeTransaction(id)

    expect(useTransactionStore.getState().transactions.map((t) => t.id)).toStrictEqual([otherId])
  })

  // Форма операции не знает про debtId: без него экран долга предложил бы записать тот же платёж ещё раз.
  test('keeps the link to the debt when the transaction is edited', () => {
    const id = useTransactionStore.getState().addTransaction({ ...LUNCH, categoryId: 'loan', debtId: 'debt' })

    useTransactionStore.getState().updateTransaction(id, { ...LUNCH, amount: 50_000, categoryId: 'loan' })

    expect(useTransactionStore.getState().transactions).toStrictEqual([
      { ...LUNCH, amount: 50_000, categoryId: 'loan', debtId: 'debt', id },
    ])
  })

  test('reads transactions saved before the link to a debt and with it', async () => {
    const saved = [
      { ...LUNCH, id: 'a' },
      { ...LUNCH, categoryId: 'loan', debtId: 'debt', id: 'b' },
    ]
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { transactions: saved }, version: 1 }))

    await useTransactionStore.persist.rehydrate()

    expect(useTransactionStore.getState().transactions).toStrictEqual(saved)
  })

  test('drops only corrupted records and restores the valid ones', async () => {
    const valid = { ...LUNCH, id: 'a' }
    const corrupted = [
      { id: 1 },
      { ...LUNCH, amount: -5, id: 'b' },
      { ...LUNCH, categoryId: 'unknown', id: 'c' },
      // Категория дохода у расхода.
      { ...LUNCH, categoryId: 'salary', id: 'd' },
      // Такого дня нет.
      { ...LUNCH, date: '2026-02-30', id: 'e' },
      { ...LUNCH, amount: 0.5, id: 'f' },
    ]
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { transactions: [...corrupted, valid] }, version: 1 }))

    await useTransactionStore.persist.rehydrate()

    expect(useTransactionStore.getState().transactions).toStrictEqual([valid])
  })
})
