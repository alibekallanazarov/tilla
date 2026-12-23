import { describe, expect, test } from 'vitest'

import type { Debt } from '~/entities/debt'
import type { Goal } from '~/entities/goal'
import { getLessons } from '~/entities/lesson'
import type { CategoryId, Transaction } from '~/entities/transaction'

import { pickNextLesson, type NextLessonInput } from './pickNextLesson'

const TODAY = '2026-12-15'

const lessons = getLessons('ru')

// Платёж этого месяца уже прошёл: впереди 12 платежей, с января по декабрь 2027.
function debt(input: Partial<Debt> = {}): Debt {
  return {
    endMonth: '2027-12',
    id: 'debt',
    lender: 'Bank',
    payment: 1_000_000,
    paymentDay: 10,
    rate: 24,
    type: 'credit',
    ...input,
  }
}

function goal(input: Partial<Goal> = {}): Goal {
  return { deadline: '2027-12', icon: 'car', id: 'goal', saved: 0, target: 1000, title: 'Goal', ...input }
}

// Лучший результат теста: все ответы верные.
function passed(...ids: string[]): Record<string, number> {
  return Object.fromEntries(lessons.filter(({ id }) => ids.includes(id)).map(({ id, quiz }) => [id, quiz.length]))
}

// Предложенный урок и причина: ['microloan', 'microloan'].
function pick(input: Partial<NextLessonInput>) {
  const next = pickNextLesson({
    debts: [],
    goals: [],
    lessons,
    lessonScores: {},
    today: TODAY,
    transactions: [],
    ...input,
  })

  return next && [next.lesson.id, next.reason]
}

function transaction(categoryId: CategoryId, amount: number): Transaction {
  const type = categoryId === 'salary' ? 'income' : 'expense'

  return { amount, categoryId, date: TODAY, id: categoryId, note: '', type }
}

// Подушки хватает на 10 месяцев и больше: совета о ней нет.
const fund = goal({ icon: 'reserve', id: 'fund', saved: 10_000, target: 10_000 })

const income = transaction('salary', 1000)

describe('without matching data', () => {
  test('offers the first open lesson in the list order', () => {
    expect(pick({})).toStrictEqual(['budget', null])
    expect(pick({ lessonScores: passed('budget') })).toStrictEqual(['emergency', null])
  })

  test('offers nothing when every lesson is passed', () => {
    const lessonScores = passed(...lessons.map(({ id }) => id))

    expect(pick({ debts: [debt()], goals: [goal()], lessonScores })).toBeNull()
  })
})

describe('by debts', () => {
  test.for(['credit', 'installment', 'microloan', 'personal'] as const)('offers the lesson about %s', (type) => {
    expect(pick({ debts: [debt({ type })] })).toStrictEqual([type, type])
  })

  test('goes by the order of debt types, not of the records', () => {
    const debts = [debt({ type: 'personal' }), debt({ type: 'microloan' }), debt({ type: 'installment' })]

    expect(pick({ debts })).toStrictEqual(['installment', 'installment'])
    expect(pick({ debts, lessonScores: passed('installment') })).toStrictEqual(['microloan', 'microloan'])
  })

  test('skips a debt without payments ahead', () => {
    expect(pick({ debts: [debt({ endMonth: '2026-11', type: 'microloan' })] })).toStrictEqual(['budget', null])
  })

  test('follows the debt when its type changes or it is deleted', () => {
    expect(pick({ debts: [debt({ type: 'microloan' })] })).toStrictEqual(['microloan', 'microloan'])
    expect(pick({ debts: [debt({ type: 'personal' })] })).toStrictEqual(['personal', 'personal'])
    expect(pick({ debts: [] })).toStrictEqual(['budget', null])
  })

  // Один верный ответ из трёх — не зачёт, два — зачёт.
  test('offers a failed lesson again and drops a passed one', () => {
    const debts = [debt({ type: 'microloan' })]

    expect(pick({ debts, lessonScores: { microloan: 1 } })).toStrictEqual(['microloan', 'microloan'])
    expect(pick({ debts, lessonScores: { microloan: 2 } })).toStrictEqual(['budget', null])
  })
})

describe('by the payoff advice', () => {
  const debts = [debt({ id: 'a' }), debt({ id: 'b', rate: 20 })]

  test('offers the payoff order after the lessons about the debts', () => {
    expect(pick({ debts })).toStrictEqual(['credit', 'credit'])
    expect(pick({ debts, lessonScores: passed('credit') })).toStrictEqual(['payoff', 'payoff'])
  })

  // Досрочное погашение рассрочек не экономит: подсказки на экране долгов нет.
  test('needs the advice, not just several debts', () => {
    const installments = debts.map((item) => ({ ...item, type: 'installment' as const }))

    expect(pick({ debts: installments, lessonScores: passed('installment') })).toStrictEqual(['budget', null])
  })
})

describe('by goals', () => {
  test('offers saving for an unfinished goal', () => {
    expect(pick({ goals: [goal()] })).toStrictEqual(['goal', 'goal'])
  })

  test.for([
    { goals: [goal({ saved: 1000 })], name: 'a reached goal' },
    { goals: [goal({ icon: 'reserve' })], name: 'the emergency fund' },
  ])('skips $name', ({ goals }) => {
    expect(pick({ goals })).toStrictEqual(['budget', null])
  })
})

describe('by home insights', () => {
  test.for([
    {
      expected: ['emergency', 'lowFund'],
      goals: [],
      name: 'a low emergency fund',
      transactions: [transaction('rent', 100)],
    },
    {
      expected: ['budget', 'overspend'],
      goals: [fund],
      name: 'overspending',
      transactions: [income, transaction('rent', 1100)],
    },
    {
      expected: ['budget', 'needsOver'],
      goals: [fund],
      name: 'needs over the limit',
      transactions: [income, transaction('rent', 600)],
    },
    {
      expected: ['budget', 'wantsOver'],
      goals: [fund],
      name: 'wants over the limit',
      transactions: [income, transaction('cafe', 400)],
    },
    {
      expected: ['budget', 'savingsLow'],
      goals: [fund],
      name: 'saving less than the target',
      transactions: [income],
    },
    {
      expected: ['goal', 'celebrations'],
      goals: [fund],
      name: 'spending on celebrations',
      transactions: [income, transaction('celebrations', 200)],
    },
  ])('offers a lesson for $name', ({ expected, goals, transactions }) => {
    expect(pick({ goals, transactions })).toStrictEqual(expected)
  })
})

// Подходит всё сразу: уроки идут от долгов к советам, каждый пройденный уступает место следующему.
test('goes through every match by priority', () => {
  const input = {
    debts: [
      debt({ id: 'a', type: 'personal' }),
      debt({ id: 'b', type: 'microloan' }),
      debt({ id: 'c', type: 'installment' }),
      debt({ id: 'd' }),
    ],
    goals: [goal()],
    transactions: [income, transaction('rent', 900), transaction('celebrations', 200)],
  }
  const order: string[] = []

  for (;;) {
    const next = pick({ ...input, lessonScores: passed(...order) })

    if (!next?.[1]) {
      break
    }

    order.push(String(next[0]))
  }

  expect(order).toStrictEqual([
    'credit',
    'installment',
    'microloan',
    'personal',
    'payoff',
    'goal',
    'emergency',
    'budget',
  ])
})

// Урок о цели уже предложен целью, поэтому праздники проверяются без неё.
test('puts the celebrations tip after the budget tips', () => {
  const input = { transactions: [income, transaction('rent', 900), transaction('celebrations', 200)] }

  expect(pick({ ...input, lessonScores: passed('emergency') })).toStrictEqual(['budget', 'overspend'])
  expect(pick({ ...input, lessonScores: passed('budget', 'emergency') })).toStrictEqual(['goal', 'celebrations'])
})
