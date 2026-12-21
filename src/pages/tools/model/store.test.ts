import { beforeEach, describe, expect, test } from 'vitest'

import { useCalculatorStore } from './store'

describe('calculator store', () => {
  beforeEach(() => {
    useCalculatorStore.getState().reset()
  })

  test('changes only the given values of the given calculator', () => {
    const before = useCalculatorStore.getState()

    useCalculatorStore.getState().update('loan', { amount: 1_000_000 })

    const after = useCalculatorStore.getState()
    expect(after.loan).toEqual({ ...before.loan, amount: 1_000_000 })
    expect(after.compound).toEqual(before.compound)
    expect(after.inflation).toEqual(before.inflation)
    expect(after.installment).toEqual(before.installment)
  })

  test('remembers the opened calculator', () => {
    useCalculatorStore.getState().open('inflation')

    expect(useCalculatorStore.getState().calculator).toBe('inflation')
  })

  test('returns to the initial values on reset', () => {
    const initial = useCalculatorStore.getState()
    useCalculatorStore.getState().open('loan')
    useCalculatorStore.getState().update('compound', { rate: 0 })
    useCalculatorStore.getState().setIncome(9_000_000)

    useCalculatorStore.getState().reset()

    expect(useCalculatorStore.getState()).toMatchObject({
      calculator: initial.calculator,
      compound: initial.compound,
      income: null,
    })
  })
})
