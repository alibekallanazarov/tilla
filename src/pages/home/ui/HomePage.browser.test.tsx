import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import i18n from 'i18next'
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { useDebtStore, type Debt } from '~/entities/debt'
import { useGoalStore } from '~/entities/goal'
import { getLessons } from '~/entities/lesson'
import { useProgressStore } from '~/entities/progress'
import { useTransactionStore, type Transaction } from '~/entities/transaction'

import { HomePage } from './HomePage'

function add(transaction: Omit<Transaction, 'date' | 'id' | 'note'>, date = '2026-12-10'): void {
  useTransactionStore.getState().addTransaction({ ...transaction, date, note: '' })
}

function addDebt(debt: Partial<Debt> & Pick<Debt, 'payment'>): string {
  return useDebtStore
    .getState()
    .addDebt({ endMonth: '2027-11', lender: 'Банк', paymentDay: 20, rate: 24, type: 'credit', ...debt })
}

// Секция баланса целиком: заголовок, главное число (валюта стоит рядом с ним), доход и расходы.
function balanceOf(container: HTMLElement): string {
  return textOf(container.querySelector('section'))
}

// Тексты элементов, которые выступают за правый край страницы.
function beyondRightEdge(elements: Iterable<Element>, container: HTMLElement): string[] {
  const { right } = container.getBoundingClientRect()

  return [...elements]
    .filter((element) => Math.round(element.getBoundingClientRect().right) > Math.round(right))
    .map(textOf)
}

// Заголовки карточек в порядке на экране.
function headingsOf(container: HTMLElement): string[] {
  return [...container.querySelectorAll('h2')].map((heading) => heading.textContent)
}

async function renderHomePage() {
  const rootRoute = createRootRoute()
  const router = createRouter({
    history: createMemoryHistory(),
    routeTree: rootRoute.addChildren([
      createRoute({ component: HomePage, getParentRoute: () => rootRoute, path: '/' }),
    ]),
  })

  return render(<RouterProvider router={router} />)
}

// Суммы и проценты с неразрывными пробелами сверяются с обычными.
function textOf(element: Element | null): string {
  return element?.textContent.replaceAll(/\s/gu, ' ') ?? ''
}

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 11, 15, 10))
  useDebtStore.getState().reset()
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
  useTransactionStore.getState().reset()
})

describe('balance', () => {
  test('shows what is left when nothing is recorded', async () => {
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('heading', { level: 2, name: 'Осталось в этом месяце' })).toBeVisible()
    expect(balanceOf(screen.container)).toContain('Осталось в этом месяце0сумДоходы0 сумРасходы0 сум')
  })

  // Перерасход уже назван словом, поэтому сумма без минуса. Потратить весь доход — ещё не перерасход.
  test.for([
    { expected: 'Осталось в этом месяце600 000сумДоходы1 000 000 сумРасходы400 000 сум', expenses: 400_000 },
    { expected: 'Осталось в этом месяце0сумДоходы1 000 000 сумРасходы1 000 000 сум', expenses: 1_000_000 },
    { expected: 'Перерасход в этом месяце500 000сумДоходы1 000 000 сумРасходы1 500 000 сум', expenses: 1_500_000 },
  ])('compares expenses of $expenses with the income of 1 000 000', async ({ expected, expenses }) => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    add({ amount: expenses, categoryId: 'rent', type: 'expense' })
    const screen = await renderHomePage()

    await expect.poll(() => balanceOf(screen.container)).toContain(expected)
  })

  // Первый расход без записанного дохода не должен открывать приложение в красном.
  test('shows what is spent when there is no income yet', async () => {
    add({ amount: 50_000, categoryId: 'cafe', type: 'expense' })
    const screen = await renderHomePage()

    await expect.poll(() => balanceOf(screen.container)).toContain('Потрачено в этом месяце50 000сум')
  })

  // Записан только доход: пока расходов нет, он остаётся целиком.
  test('counts the whole income as left when nothing is spent yet', async () => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    const screen = await renderHomePage()

    await expect
      .poll(() => balanceOf(screen.container))
      .toContain('Осталось в этом месяце1 000 000сумДоходы1 000 000 сумРасходы0 сум')
  })

  // Доход и расходы по 12 цифр не помещаются рядом на экране 320px (288px — ширина содержимого). На узбекском суммы
  // шире: «soʻm» длиннее, чем «сум».
  test('fits the largest sums on a narrow screen', async () => {
    await i18n.changeLanguage('uz')
    onTestFinished(async () => {
      await i18n.changeLanguage('ru')
    })
    add({ amount: 999_999_999_999, categoryId: 'salary', type: 'income' })
    add({ amount: 111_111_111_111, categoryId: 'rent', type: 'expense' })
    const screen = await renderHomePage()
    screen.container.style.width = '288px'

    await expect.element(screen.getByText('999 999 999 999 soʻm')).toBeVisible()
    const sums = [...screen.container.querySelectorAll('section dl, section dd')]
    expect(sums).toHaveLength(3)
    expect(sums.filter((sum) => sum.scrollWidth > sum.clientWidth)).toStrictEqual([])
  })

  // Две операции по 12 цифр дают итог из 13: он длиннее самой большой суммы одной операции.
  test('fits a balance and an income of 13 digits on a narrow screen', async () => {
    await i18n.changeLanguage('uz')
    onTestFinished(async () => {
      await i18n.changeLanguage('ru')
    })
    add({ amount: 999_999_999_999, categoryId: 'salary', type: 'income' })
    add({ amount: 999_999_999_999, categoryId: 'side', type: 'income' })
    const screen = await renderHomePage()
    screen.container.style.width = '288px'

    // Главное число досчитывает до итога: кегль выбирается по числу на экране.
    await expect.poll(() => balanceOf(screen.container)).toContain('1 999 999 999 998soʻm')
    const sums = [...screen.container.querySelectorAll('section p, section dl, section dd')]
    expect(sums.filter((sum) => sum.scrollWidth > sum.clientWidth).map(textOf)).toStrictEqual([])
    expect(beyondRightEdge(screen.container.querySelectorAll('section *'), screen.container)).toStrictEqual([])
  })
})

describe('debts', () => {
  // Без долгов карточка — вход в них после подсказок, а не перед ними.
  test('offers to add the first debt after the insights', async () => {
    const screen = await renderHomePage()

    await expect
      .element(
        screen.getByText(
          'Запишите кредиты, рассрочки и другие долги. Здесь будет видно, сколько уходит на них каждый месяц.',
        ),
      )
      .toBeVisible()
    await expect.element(screen.getByRole('link', { name: 'Добавить долг' })).toBeVisible()
    expect(headingsOf(screen.container).indexOf('Долги')).toBeGreaterThan(
      headingsOf(screen.container).indexOf('Подсказки'),
    )
  })

  // Остаток — 12 платежей, с декабря по ноябрь; доля 2 млн из 8 млн — 25 %, в пределах нормы.
  test('sums the debts and compares their share of income with the norm', async () => {
    add({ amount: 8_000_000, categoryId: 'salary', type: 'income' })
    add({ amount: 3_000_000, categoryId: 'rent', type: 'expense' })
    addDebt({ payment: 2_000_000 })
    const screen = await renderHomePage()

    const meter = screen.getByRole('meter', { name: 'Платежи от дохода месяца' })
    // Процент отделён неразрывным пробелом.
    await expect.element(meter).toHaveAttribute('aria-valuetext', '25\u00a0%')
    await expect
      .element(screen.getByText('Норма Центрального банка: платежи по долгам не больше 50 % дохода.'))
      .toBeVisible()
    expect(textOf(screen.getByText('Осталось выплатить').element().parentElement)).toBe(
      'Осталось выплатить24 000 000 сум',
    )
    await expect.element(screen.getByRole('link', { name: 'К долгам' })).toBeVisible()
    expect(headingsOf(screen.container).indexOf('Долги')).toBeLessThan(
      headingsOf(screen.container).indexOf('Подсказки'),
    )
  })

  // Доля сравнивается такой, какой её видно: 50,04 % на экране — 50 %, в пределах нормы.
  test.for([
    { expected: 'Норма Центрального банка: платежи по долгам не больше 50 % дохода.', income: 3_998_000 },
    {
      expected: 'Это выше нормы Центрального банка в 50 %. Не берите новых долгов, пока не выплатите эти.',
      income: 3_900_000,
    },
  ])('advises by the share of income $income', async ({ expected, income }) => {
    add({ amount: income, categoryId: 'salary', type: 'income' })
    addDebt({ payment: 2_000_000 })
    const screen = await renderHomePage()

    await expect.element(screen.getByText(expected)).toBeVisible()
  })

  test('asks for this month income to share the payments', async () => {
    addDebt({ payment: 2_000_000 })
    const screen = await renderHomePage()

    await expect
      .element(screen.getByText('Запишите доход за этот месяц, чтобы увидеть, какую долю дохода занимают платежи.'))
      .toBeVisible()
    await expect.element(screen.getByRole('meter')).not.toBeInTheDocument()
  })

  // У долга с прошедшим сроком нет ни платежей, ни остатка: сводка его не считает, и урок по нему не предлагается.
  // Карточка остаётся входом в долги: там такой долг удаляют или меняют месяц последнего платежа.
  test('leaves an ended debt out of the debts summary', async () => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    addDebt({ endMonth: '2026-11', payment: 500_000 })
    const screen = await renderHomePage()

    const meter = screen.getByRole('meter', { name: 'Платежи от дохода месяца' })
    await expect.element(meter).toHaveAttribute('aria-valuetext', '0\u00a0%')
    expect(textOf(screen.getByText('Осталось выплатить').element().parentElement)).toBe('Осталось выплатить0 сум')
    expect(textOf(screen.getByText('Платежи в месяц').element().parentElement)).toBe('Платежи в месяц0 сум')
    await expect.element(screen.getByRole('link', { name: 'К долгам' })).toBeVisible()
    await expect.element(screen.getByText('Вы записали', { exact: false })).not.toBeInTheDocument()
  })
})

describe('insights', () => {
  test('warns when wants take more than 30% of income', async () => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    add({ amount: 400_000, categoryId: 'cafe', type: 'expense' })
    const screen = await renderHomePage()

    const wantsOver = screen.getByText('На желания ушло', { exact: false })
    await expect.element(wantsOver).toBeVisible()
    // Проценты отделены неразрывным пробелом, поэтому сверяется textContent.
    expect(wantsOver.element().textContent.replaceAll(/\s/gu, ' ')).toBe(
      'На желания ушло 40 % дохода. Ориентир: до 30 %.',
    )
  })

  // Отложено 5 % дохода, до ориентира в 20 % — ещё 150 000.
  test('names the sum that brings savings to their target', async () => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    add({ amount: 50_000, categoryId: 'savings', type: 'expense' })
    const screen = await renderHomePage()

    const savingsLow = screen.getByText('Отложите ещё', { exact: false })
    await expect.element(savingsLow).toBeVisible()
    expect(textOf(savingsLow.element())).toBe('Отложите ещё 150 000 сум: так сбережения дойдут до 20 % дохода.')
  })

  // Без дохода сравнивать с правилом нечего: остаётся только совет про подушку безопасности.
  test('gives only the emergency fund tip when there are expenses but no income', async () => {
    add({ amount: 500_000, categoryId: 'cafe', type: 'expense' })
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('heading', { level: 2, name: 'Подсказки' })).toBeVisible()
    await expect
      .element(screen.getByText('Подушки безопасности хватит меньше чем на 3 месяца. Сделайте её первой целью.'))
      .toBeVisible()
    // Иконка подушки безопасности делает новую цель подушкой на этом экране.
    await expect
      .element(screen.getByRole('link', { name: 'Создать цель' }))
      .toHaveAttribute('href', '/goals/new?icon=reserve')
    await expect.element(screen.getByText('На желания ушло', { exact: false })).not.toBeInTheDocument()
    await expect.element(screen.getByText('Бюджет укладывается в правило 50/30/20.')).not.toBeInTheDocument()
  })

  // Вторую подушку создавать не нужно: совет ведёт к той, что есть.
  test('asks to top up the emergency fund that is already a goal', async () => {
    add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' })
    useGoalStore.getState().addGoal({ deadline: '2027-12', icon: 'car', saved: 0, target: 50_000_000, title: 'Машина' })
    useGoalStore
      .getState()
      .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 500_000, target: 6_000_000, title: 'Подушка' })
    const reserveId = useGoalStore.getState().goals[1]?.id ?? ''
    const screen = await renderHomePage()

    await expect
      .element(screen.getByText('Подушки безопасности хватит меньше чем на 3 месяца. Пополняйте её каждый месяц.'))
      .toBeVisible()
    await expect.element(screen.getByRole('link', { name: 'Пополнить' })).toHaveAttribute('href', `/goals/${reserveId}`)
    await expect.element(screen.getByRole('link', { name: 'Создать цель' })).not.toBeInTheDocument()
  })

  // Накопленную подушку пополнять уже не нужно: совет ведёт к первой ненакопленной. Накоплены все — к первой: запаса
  // всё равно меньше трёх месяцев, и пополнение сверх суммы цели его увеличивает.
  test.for([
    { expected: 1, name: 'the first unfinished one', saved: [100_000, 50_000, 0] },
    { expected: 0, name: 'the first one when all are reached', saved: [100_000, 100_000, 100_000] },
  ])('leads to $name of several emergency funds', async ({ expected, saved }) => {
    add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' })
    for (const amount of saved) {
      useGoalStore
        .getState()
        .addGoal({ deadline: '2027-12', icon: 'reserve', saved: amount, target: 100_000, title: 'Подушка' })
    }
    const goalId = useGoalStore.getState().goals[expected]?.id ?? ''
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('link', { name: 'Пополнить' })).toHaveAttribute('href', `/goals/${goalId}`)
  })

  // Доход 1 000 000 и подушка на полгода расходов: совет остаётся один, по расходам месяца. При перерасходе он тоже
  // один, хотя на необходимое ушло больше половины дохода. Доля в тексте та же, что в карточке правила.
  test.for([
    {
      expenses: [
        ['cafe', 300_000],
        ['rent', 500_000],
        ['savings', 200_000],
      ],
      tip: 'Бюджет укладывается в правило 50/30/20.',
    },
    {
      expenses: [['rent', 1_500_000]],
      tip: 'В этом месяце расходы больше доходов. Посмотрите самую крупную категорию в бюджете.',
    },
    {
      expenses: [
        ['rent', 600_000],
        ['savings', 200_000],
      ],
      tip: 'На необходимое ушло 60 % дохода, это больше половины. Проверьте аренду и тарифы связи.',
    },
    {
      expenses: [
        ['celebrations', 150_000],
        ['savings', 200_000],
      ],
      tip: 'На той и праздники ушло больше 10 % дохода. Копите на них заранее отдельной целью.',
    },
  ] as const)('shows the tip "$tip"', async ({ expenses, tip }) => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    for (const [categoryId, amount] of expenses) {
      add({ amount, categoryId, type: 'expense' })
    }
    useGoalStore
      .getState()
      .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 9_000_000, target: 12_000_000, title: 'Подушка' })
    const screen = await renderHomePage()

    await expect.poll(() => screen.getByRole('listitem').elements().map(textOf)).toStrictEqual([tip])
  })
})

test('names the month the budget rule is counted for', async () => {
  add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
  const screen = await renderHomePage()

  const heading = screen.getByRole('heading', { level: 2, name: 'Правило 50/30/20' })
  await expect.element(heading).toBeVisible()
  expect(heading.element().parentElement?.textContent).toBe('Правило 50/30/20Декабрь 2026')
})

// Начался новый месяц, а операции есть только в прошлых: суммы месяца идут с нуля, доход просит карточка правила
// (совета «бюджет укладывается» без дохода нет), а подушка по-прежнему считается по расходам полных месяцев.
test('starts a new month from zero and counts the emergency fund by the past months', async () => {
  add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' }, '2026-10-10')
  add({ amount: 5_000_000, categoryId: 'salary', type: 'income' }, '2026-11-01')
  add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' }, '2026-11-10')
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 3_000_000, target: 6_000_000, title: 'Подушка' })
  const screen = await renderHomePage()

  await expect
    .element(screen.getByText('Добавьте доход за этот месяц, чтобы сравнить расходы с правилом 50/30/20.'))
    .toBeVisible()
  expect(balanceOf(screen.container)).toContain('Осталось в этом месяце0сумДоходы0 сумРасходы0 сум')
  await expect
    .element(screen.getByRole('meter', { name: 'Подушка безопасности' }))
    .toHaveAttribute('aria-valuetext', 'Месяцев: 3. Ориентир от 3 до 6 месяцев')
  await expect.element(screen.getByRole('heading', { name: 'Подсказки' })).not.toBeInTheDocument()
})

// На первый уровень ушло 100 XP, на второй нужно 200.
test('shows the level and the XP collected within it', async () => {
  useProgressStore.getState().addXp(250)
  const screen = await renderHomePage()

  await expect.element(screen.getByRole('heading', { level: 2, name: 'Уровень 2: Учёт под контролем' })).toBeVisible()
  await expect.element(screen.getByText('150/200 XP')).toBeVisible()
  await expect
    .element(screen.getByRole('progressbar', { name: 'Прогресс уровня' }))
    .toHaveAttribute('aria-valuenow', '75')
})

// На девять уровней ушло 4500 XP, на десятый нужно 1000: разряды сгруппированы, как у сумм.
test('groups the digits of the XP a level needs', async () => {
  useProgressStore.getState().addXp(5450)
  const screen = await renderHomePage()

  await expect.element(screen.getByRole('heading', { level: 2, name: /^Уровень 10:/ })).toBeVisible()
  expect(screen.container.textContent).toContain('950/1\u00a0000 XP')
})

// Пополнение цели — расход «Сбережения»: по нему месяцев подушки не посчитать.
test('asks for expenses when there are savings and no other expenses', async () => {
  add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
  add({ amount: 200_000, categoryId: 'savings', type: 'expense' })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 500_000, target: 3_000_000, title: 'Подушка' })
  const screen = await renderHomePage()

  const fund = screen.getByRole('meter', { name: 'Подушка безопасности' })
  await expect.element(fund).toHaveAttribute('aria-valuetext', 'Пока не посчитать. Ориентир от 3 до 6 месяцев')
  await expect.element(fund).toHaveAttribute('aria-valuenow', '0')
  await expect.element(fund).toMatchTextContent('— / 3–6 мес.')
  await expect
    .element(screen.getByText('Запишите расходы, и здесь появится, на сколько месяцев хватит подушки безопасности'))
    .toBeVisible()
  await expect.element(screen.getByText('Подушки безопасности хватит', { exact: false })).not.toBeInTheDocument()
  await expect.element(screen.getByText('Бюджет укладывается в правило 50/30/20.')).not.toBeInTheDocument()
})

// 2,96 месяца видно как «3»: совет «меньше 3 месяцев» рядом с этим числом противоречил бы ему.
test('compares the emergency fund with its minimum as shown', async () => {
  add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 2_960_000, target: 6_000_000, title: 'Подушка' })
  const screen = await renderHomePage()

  const fund = screen.getByRole('meter', { name: 'Подушка безопасности' })
  await expect.element(fund).toHaveAttribute('aria-valuetext', 'Месяцев: 3. Ориентир от 3 до 6 месяцев')
  // Шкала — 6 месяцев: заполнена половина.
  await expect.element(fund).toHaveAttribute('aria-valuenow', '50')
  await expect.element(screen.getByText('Подушки безопасности хватит', { exact: false })).not.toBeInTheDocument()
})

// Первые дни записей: подушка в 12 цифр при расходе в 1 сум — столько же месяцев. Число не короче самой суммы,
// и на экране 320px (288px — ширина содержимого) оно переносится под подпись, а не выходит из карточки.
test.for(['ru', 'uz'])('keeps the largest emergency fund within its card on a narrow screen (%s)', async (language) => {
  await i18n.changeLanguage(language)
  onTestFinished(async () => {
    await i18n.changeLanguage('ru')
  })
  add({ amount: 1, categoryId: 'rent', type: 'expense' })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'reserve', saved: 999_999_999_999, target: 999_999_999_999, title: 'Запас' })
  const screen = await renderHomePage()
  screen.container.style.width = '288px'

  // Долгов нет: шкала на экране одна.
  const fund = screen.getByRole('meter')
  await expect.element(fund).toBeVisible()
  expect(textOf(fund.element())).toContain('999 999 999 999 /')
  expect(fund.element().scrollWidth).toBeLessThanOrEqual(fund.element().clientWidth)
  expect(beyondRightEdge(fund.element().querySelectorAll('*'), screen.container)).toStrictEqual([])
})

// Накопления на другие цели уже на что-то отложены: подушкой они не считаются.
test('counts only emergency fund goals as the emergency fund', async () => {
  add({ amount: 1_000_000, categoryId: 'rent', type: 'expense' })
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'car', saved: 10_000_000, target: 50_000_000, title: 'Машина' })
  const screen = await renderHomePage()

  const fund = screen.getByRole('meter', { name: 'Подушка безопасности' })
  await expect.element(fund).toHaveAttribute('aria-valuetext', 'Месяцев: 0. Ориентир от 3 до 6 месяцев')
  await expect
    .element(screen.getByText('Подушки безопасности хватит меньше чем на 3 месяца. Сделайте её первой целью.'))
    .toBeVisible()
})

test.for([
  [5, 'Доброй ночи'],
  [6, 'Доброе утро'],
  [11, 'Доброе утро'],
  [12, 'Добрый день'],
  [17, 'Добрый день'],
  [18, 'Добрый вечер'],
] as const)('greets at %i o’clock with "%s"', async ([hour, greeting]) => {
  vi.setSystemTime(new Date(2026, 11, 15, hour))
  const screen = await renderHomePage()

  await expect.element(screen.getByText(greeting)).toBeVisible()
})

describe('next lesson', () => {
  const lessons = getLessons('ru')

  test('suggests the first lesson without a passing result', async () => {
    const [first, second] = lessons
    // Один верный ответ из трёх — не зачёт: первый урок остаётся следующим.
    useProgressStore.setState({ lessonScores: { [first?.id ?? '']: 1 } })
    const screen = await renderHomePage()

    await expect.element(screen.getByRole('link', { exact: false, name: first?.title })).toBeVisible()

    useProgressStore.setState({ lessonScores: { [first?.id ?? '']: 2 } })

    await expect.element(screen.getByRole('link', { exact: false, name: second?.title })).toBeVisible()
  })

  // Без записанных данных причины нет: урок просто первый по порядку.
  test('offers a lesson by the recorded debt and tells why', async () => {
    const screen = await renderHomePage()

    await expect
      .element(screen.getByRole('link', { exact: false, name: 'Следующий урок' }))
      .toHaveTextContent('Следующий урок, 3 минБюджет и правило 50/30/20')

    const id = addDebt({ payment: 500_000, type: 'microloan' })

    const lesson = screen.getByRole('link', { exact: false, name: 'Микрозайм: цена и условия' })
    await expect.element(lesson).toMatchTextContent('Вы записали микрозайм')
    await expect.element(lesson).toHaveAttribute('href', '/learn/microloan')

    const [debt] = useDebtStore.getState().debts
    useDebtStore.setState({ debts: debt ? [{ ...debt, type: 'personal' }] : [] })

    await expect.element(screen.getByText('Вы записали личный долг')).toBeVisible()
    await expect.element(lesson).not.toBeInTheDocument()

    useDebtStore.getState().removeDebt(id)

    await expect.element(screen.getByText('Вы записали', { exact: false })).not.toBeInTheDocument()
    await expect.element(screen.getByRole('link', { exact: false, name: 'Бюджет и правило 50/30/20' })).toBeVisible()
  })

  // Доли в причинах — ориентиры разных частей правила 50/30/20.
  test.for([
    { categoryId: 'savings', reason: 'Отложено меньше 20 % дохода' },
    { categoryId: 'cafe', reason: 'На желания ушло больше 30 % дохода' },
  ] as const)('names the target in the reason "$reason"', async ({ categoryId, reason }) => {
    add({ amount: 1_000_000, categoryId: 'salary', type: 'income' })
    add({ amount: categoryId === 'savings' ? 100_000 : 400_000, categoryId, type: 'expense' })
    useProgressStore.setState({ lessonScores: { emergency: 3 } })
    const screen = await renderHomePage()

    await expect.element(screen.getByText(reason)).toBeVisible()
  })

  test('tells that all lessons are passed', async () => {
    useProgressStore.setState({
      lessonScores: Object.fromEntries(lessons.map((lesson) => [lesson.id, lesson.quiz.length])),
    })
    const screen = await renderHomePage()

    await expect.element(screen.getByText('Все уроки пройдены. Их можно перечитать в любой момент.')).toBeVisible()
  })
})
