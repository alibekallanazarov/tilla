import { beforeEach, describe, expect, test } from 'vitest'

import { useDebtStore } from './store'
import type { Debt } from './types'

const STORAGE_KEY = 'tilla-debts'

const INPUT: Omit<Debt, 'id'> = {
  endMonth: '2027-12',
  lender: 'Bank',
  payment: 1_000_000,
  paymentDay: 20,
  rate: 24,
  type: 'credit',
}

describe('debt store', () => {
  beforeEach(() => {
    useDebtStore.getState().reset()
  })

  test('changes and removes only the selected debt', () => {
    const { addDebt } = useDebtStore.getState()
    const firstId = addDebt(INPUT)
    addDebt({ ...INPUT, lender: 'Doʻkon', type: 'installment' })
    const [first, second] = useDebtStore.getState().debts

    expect(first?.id).toBe(firstId)

    useDebtStore.getState().updateDebt(firstId, { ...INPUT, payment: 900_000 })

    expect(useDebtStore.getState().debts[0]).toMatchObject({ id: firstId, payment: 900_000 })
    expect(useDebtStore.getState().debts[1]).toStrictEqual(second)

    useDebtStore.getState().removeDebt(firstId)

    expect(useDebtStore.getState().debts).toStrictEqual([second])
  })

  // Новые условия заменяют прежние целиком: месяц первого платежа без них не остаётся.
  test('forgets the first month when the new terms have none', () => {
    const id = useDebtStore.getState().addDebt({ ...INPUT, startMonth: '2027-01' })

    useDebtStore.getState().updateDebt(id, INPUT)

    expect(useDebtStore.getState().debts).toStrictEqual([{ ...INPUT, id }])
  })

  test('returns a removed debt to its place in the middle of the list', () => {
    const { addDebt } = useDebtStore.getState()
    addDebt(INPUT)
    const middle: Debt = { ...INPUT, id: addDebt({ ...INPUT, lender: 'Doʻkon' }), lender: 'Doʻkon' }
    addDebt({ ...INPUT, lender: 'Aziz' })

    useDebtStore.getState().removeDebt(middle.id)
    useDebtStore.getState().restoreDebt(middle, 1)

    expect(useDebtStore.getState().debts.map((d) => d.lender)).toStrictEqual(['Bank', 'Doʻkon', 'Aziz'])
  })

  test('drops only corrupted records and restores the valid ones', async () => {
    const valid = { ...INPUT, id: 'a' }
    const corrupted = [
      { id: 1 },
      { ...valid, id: 'b', paymentDay: 32 },
      // Таких месяцев нет.
      { ...valid, endMonth: '2027-13', id: 'c' },
      { ...valid, id: 'd', startMonth: '2027-00' },
      { ...valid, id: 'e', lender: '' },
      { ...valid, id: 'f', payment: 0 },
      { ...valid, id: 'g', rate: 101 },
    ]
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { debts: [...corrupted, valid] }, version: 1 }))

    await useDebtStore.persist.rehydrate()

    expect(useDebtStore.getState().debts).toStrictEqual([valid])
  })
})
