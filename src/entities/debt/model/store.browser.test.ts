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

  test('returns a removed debt to its place', () => {
    const { addDebt } = useDebtStore.getState()
    const first: Debt = { ...INPUT, id: addDebt(INPUT) }
    addDebt({ ...INPUT, lender: 'Doʻkon' })

    useDebtStore.getState().removeDebt(first.id)
    useDebtStore.getState().restoreDebt(first, 0)

    expect(useDebtStore.getState().debts.map((d) => d.lender)).toStrictEqual(['Bank', 'Doʻkon'])
  })

  test('drops only corrupted records and restores the valid ones', async () => {
    const valid = { ...INPUT, id: 'a' }
    const noSuchDay = { ...valid, id: 'b', paymentDay: 32 }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: { debts: [{ id: 1 }, valid, noSuchDay] }, version: 1 }))

    await useDebtStore.persist.rehydrate()

    expect(useDebtStore.getState().debts).toStrictEqual([valid])
  })
})
