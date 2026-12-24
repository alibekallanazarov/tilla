import { describe, expect, test } from 'vitest'

import { buildInsights } from './insights'
import type { MonthSummary } from './stats'

const summary = (partial: Partial<MonthSummary>): MonthSummary => ({
  balance: 400,
  buckets: { needs: 300, savings: 200, wants: 100 },
  byCategory: [],
  expenses: 600,
  income: 1000,
  ...partial,
})

describe('buildInsights', () => {
  test('asks for data when there are no transactions', () => {
    expect(buildInsights(summary({}), 0, false)).toEqual([{ kind: 'empty' }])
  })

  test('praises a balanced budget with a sufficient fund', () => {
    expect(buildInsights(summary({}), 4, true)).toEqual([{ kind: 'allGood' }])
  })

  test('flags both budget buckets over their shares', () => {
    const over = summary({ balance: 0, buckets: { needs: 600, savings: 0, wants: 400 }, expenses: 1000 })

    expect(buildInsights(over, 4, true)).toEqual([
      { kind: 'needsOver', share: 0.6 },
      { kind: 'wantsOver', share: 0.4 },
    ])
  })

  test('names overspending once, without the buckets, next to celebrations and a low fund', () => {
    const kinds = buildInsights(
      summary({
        balance: -200,
        buckets: { needs: 600, savings: 0, wants: 400 },
        byCategory: [{ amount: 200, categoryId: 'celebrations' }],
        expenses: 1200,
      }),
      1,
      true,
    ).map((i) => i.kind)

    expect(kinds).toEqual(['overspend', 'celebrations', 'lowFund'])
  })

  test('does not warn exactly at the limits', () => {
    const atLimits = summary({
      balance: 0,
      buckets: { needs: 500, savings: 200, wants: 300 },
      byCategory: [{ amount: 100, categoryId: 'celebrations' }],
      expenses: 1000,
    })

    expect(buildInsights(atLimits, 3, true)).toEqual([{ kind: 'allGood' }])
  })

  // Текст совета называет порог: «больше 10 % дохода».
  test('suggests planning celebrations as soon as they take more than 10% of income', () => {
    const celebrations = summary({ byCategory: [{ amount: 101, categoryId: 'celebrations' }] })

    expect(buildInsights(celebrations, 4, true)).toEqual([{ kind: 'celebrations' }])
  })

  // 50,2% и 30,2% видно как «50%» и «30%»: совет «больше нормы» рядом с ними противоречил бы числу.
  test('does not warn about shares that round to the limits', () => {
    const nearLimits = summary({
      balance: 0,
      buckets: { needs: 5020, savings: 1960, wants: 3020 },
      expenses: 10_000,
      income: 10_000,
    })

    expect(buildInsights(nearLimits, 3, true)).toEqual([{ kind: 'allGood' }])
  })

  // 50,5% и 30,5% видно как «51%» и «31%»: это уже больше нормы.
  test('warns about shares that round above the limits', () => {
    const overLimits = summary({
      balance: 0,
      buckets: { needs: 5050, savings: 1900, wants: 3050 },
      expenses: 10_000,
      income: 10_000,
    })

    expect(buildInsights(overLimits, 3, true)).toEqual([
      { kind: 'needsOver', share: 0.505 },
      { kind: 'wantsOver', share: 0.305 },
    ])
  })

  test('does not count the unspent balance as savings', () => {
    const unsaved = summary({ balance: 600, buckets: { needs: 300, savings: 50, wants: 50 }, expenses: 400 })

    expect(buildInsights(unsaved, 4, true)).toEqual([{ amount: 150, kind: 'savingsLow' }])
  })

  test('asks to save the whole balance when it is just enough', () => {
    const exact = summary({ balance: 200, buckets: { needs: 500, savings: 0, wants: 300 }, expenses: 800 })

    expect(buildInsights(exact, 4, true)).toEqual([{ amount: 200, kind: 'savingsLow' }])
  })

  // 19,6% карточка правила показывает как «20% / 20%»: совет «дойти до 20%» спорил бы с ней.
  test('does not ask to save more when savings are shown at the target', () => {
    const almostSaved = summary({
      balance: 3_040_000,
      buckets: { needs: 3_000_000, savings: 1_960_000, wants: 2_000_000 },
      expenses: 6_960_000,
      income: 10_000_000,
    })

    expect(buildInsights(almostSaved, 4, true)).toEqual([{ kind: 'allGood' }])
  })

  // Нехватку 0,2 сума совет показал бы как «Отложите ещё 0 сум».
  test('does not ask to save less than one sum', () => {
    const tiny = summary({ balance: 1, buckets: { needs: 0, savings: 0, wants: 0 }, expenses: 0, income: 1 })

    expect(buildInsights(tiny, 4, true)).toEqual([])
  })

  // Необходимое и желания в пределах, но на совет отложить 20% не хватает остатка. Карточка правила показывает
  // сбережения «0% / 20%»: «Бюджет укладывается в правило» спорило бы с ней.
  test('does not call a budget balanced while savings are below the target', () => {
    const noSavings = summary({
      balance: 1990,
      buckets: { needs: 5000, savings: 0, wants: 3010 },
      expenses: 8010,
      income: 10_000,
    })

    expect(buildInsights(noSavings, 4, true)).toEqual([])
  })

  test('does not ask to save more than the balance left', () => {
    const tight = summary({ balance: 100, buckets: { needs: 500, savings: 50, wants: 350 }, expenses: 900 })

    expect(buildInsights(tight, 4, true).map((i) => i.kind)).toEqual(['wantsOver'])
  })

  // Без расходов доли 0 % только кажутся уложившимися в правило, а месяцев подушки не посчитать.
  test('does not call a budget balanced while the fund cannot be counted', () => {
    const onlySavings = summary({ balance: 800, buckets: { needs: 0, savings: 200, wants: 0 }, expenses: 200 })

    expect(buildInsights(onlySavings, null, true)).toEqual([])
  })

  test('does not call a budget without income balanced', () => {
    const noIncome = summary({
      buckets: { needs: 600, savings: 0, wants: 400 },
      byCategory: [{ amount: 400, categoryId: 'celebrations' }],
      expenses: 1000,
      income: 0,
    })

    expect(buildInsights(noIncome, 3, true)).toEqual([])
  })
})
