import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'

import { useGoalStore } from '~/entities/goal'
import { useProgressStore, XP } from '~/entities/progress'

import { shiftMonth } from '~/shared/lib/date'

import { GoalForm } from './GoalForm'

vi.mock(import('~/shared/lib/date'), { spy: true })

beforeEach(() => {
  useGoalStore.getState().reset()
  useProgressStore.getState().reset()
})

// Двойное касание отправляет форму второй раз, пока она ещё не закрылась.
test('creates the goal once when submitted twice', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<GoalForm icon="travel" onSuccess={onSuccess} />)
  await screen.getByRole('textbox', { name: 'Название' }).fill('Отпуск')
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('1000000')
  const form = screen.getByRole('button', { name: 'Создать цель' }).element().closest('form')

  form?.requestSubmit()
  form?.requestSubmit()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useGoalStore.getState().goals).toHaveLength(1)
  expect(useProgressStore.getState().xp).toBe(XP.goalCreated)
})

// Поле управляет React Hook Form: курсор остаётся у правки и после группировки.
test('keeps the caret in the middle of the amount', async () => {
  const screen = await render(<GoalForm onSuccess={vi.fn()} />)
  const amount = screen.getByRole('textbox', { name: 'Сумма цели, сум' })
  await amount.fill('1500000')
  const input = amount.element() as HTMLInputElement
  input.setSelectionRange(3, 3)

  await userEvent.keyboard('{Backspace}')

  await expect.element(amount).toHaveValue('100 000')
  expect(input.selectionStart).toBe(1)
})

// Перерисовка всей формы на каждом символе собирала бы заново и список из 120 месяцев: ввод на слабом телефоне отставал
// бы. Обновляется только сумма в месяц.
test('does not rebuild the list of months while the target is typed', async () => {
  const screen = await render(<GoalForm icon="travel" onSuccess={vi.fn()} />)
  // После ухода из поля накоплений изменение суммы цели проверяет и их.
  await screen.getByRole('textbox', { name: 'Уже накоплено, сум' }).fill('0')
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).click()
  const callsBefore = vi.mocked(shiftMonth).mock.calls.length

  await userEvent.keyboard('12000000')

  await expect.element(screen.getByRole('status')).toMatchTextContent('1 000 000 сум')
  expect(vi.mocked(shiftMonth).mock.calls).toHaveLength(callsBefore)
})

// Иначе цель создалась бы выполненной, а подсказка просила бы откладывать 0 сум в месяц.
test('does not create a goal that is already saved up', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<GoalForm icon="travel" onSuccess={onSuccess} />)
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('1000000')
  const saved = screen.getByRole('textbox', { name: 'Уже накоплено, сум' })
  await saved.fill('1000000')

  await screen.getByRole('button', { name: 'Создать цель' }).click()

  await expect.element(saved).toHaveAccessibleDescription('Введите сумму меньше суммы цели')
  await expect.element(saved).toHaveFocus()
  expect(onSuccess).not.toHaveBeenCalled()
  expect(useGoalStore.getState().goals).toHaveLength(0)
})

// Ошибка накоплений зависит и от суммы цели: после её увеличения устаревшая ошибка не остаётся.
test('clears the savings error when the target grows above them', async () => {
  const screen = await render(<GoalForm icon="travel" onSuccess={vi.fn()} />)
  const target = screen.getByRole('textbox', { name: 'Сумма цели, сум' })
  await target.fill('1000000')
  const saved = screen.getByRole('textbox', { name: 'Уже накоплено, сум' })
  await saved.fill('1500000')
  await userEvent.tab()
  await expect.element(saved).toHaveAccessibleDescription('Введите сумму меньше суммы цели')

  await target.fill('2000000')

  await expect.element(saved).not.toHaveAttribute('aria-invalid', 'true')
})

// Как и у остальных полей, ошибка появляется после ухода из поля, а не на первых цифрах новой суммы цели.
test('shows the savings error only after leaving the target', async () => {
  const screen = await render(<GoalForm icon="travel" onSuccess={vi.fn()} />)
  const target = screen.getByRole('textbox', { name: 'Сумма цели, сум' })
  await target.fill('5000000')
  const saved = screen.getByRole('textbox', { name: 'Уже накоплено, сум' })
  await saved.fill('1500000')
  await userEvent.tab()

  await target.clear()
  await userEvent.type(target, '2')
  await expect.element(saved).not.toHaveAttribute('aria-invalid', 'true')

  await userEvent.tab()

  await expect.element(saved).toHaveAccessibleDescription('Введите сумму меньше суммы цели')
})

// Накопления введены раньше суммы цели: их сравнение с ней видно после ухода из поля суммы цели.
test('shows the savings error when the target entered after them is smaller', async () => {
  const screen = await render(<GoalForm icon="travel" onSuccess={vi.fn()} />)
  const saved = screen.getByRole('textbox', { name: 'Уже накоплено, сум' })
  await saved.fill('1500000')
  await userEvent.tab()
  const target = screen.getByRole('textbox', { name: 'Сумма цели, сум' })

  await target.fill('1000000')
  await userEvent.tab()

  await expect.element(saved).toHaveAccessibleDescription('Введите сумму меньше суммы цели')
})

test('creates a goal from the keyboard and awards XP for it', async () => {
  vi.setSystemTime(new Date(2026, 11, 7))
  const onSuccess = vi.fn()
  const screen = await render(<GoalForm onSuccess={onSuccess} />)

  // Без выбранной иконки Tab переводит фокус на первую, стрелка выбирает соседнюю.
  await userEvent.tab()
  await userEvent.keyboard('{ArrowRight}')
  await expect.element(screen.getByRole('radio', { name: 'Той и праздники' })).toHaveFocus()

  await userEvent.tab()
  await userEvent.keyboard('Свадьба')
  await userEvent.tab()
  await userEvent.keyboard('12000000')
  await userEvent.tab()
  await userEvent.keyboard('2000000{Enter}')

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  const { goals } = useGoalStore.getState()
  expect(goals).toHaveLength(1)
  expect(goals[0]).toMatchObject({
    deadline: '2027-12',
    icon: 'celebration',
    saved: 2_000_000,
    target: 12_000_000,
    title: 'Свадьба',
  })
  expect(useProgressStore.getState().xp).toBe(XP.goalCreated)
})

test('chooses the deadline month from the keyboard', async () => {
  vi.setSystemTime(new Date(2026, 11, 7))
  const onSuccess = vi.fn()
  const screen = await render(<GoalForm icon="phone" onSuccess={onSuccess} />)

  await screen.getByRole('textbox', { name: 'Название' }).fill('Телефон')
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('6000000')
  // Список открывается на выбранном месяце (через 12 месяцев); на полгода раньше — шесть шагов вверх.
  await screen.getByRole('button', { exact: false, name: 'Срок' }).click()
  await expect.element(screen.getByRole('option', { name: 'Декабрь 2027' })).toHaveFocus()

  await userEvent.keyboard('{ArrowUp}'.repeat(6))
  await userEvent.keyboard('{Enter}')
  await screen.getByRole('button', { name: 'Создать цель' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useGoalStore.getState().goals[0]?.deadline).toBe('2027-06')
})

test('shows what is missing on submit and does not create the goal', async () => {
  const onSuccess = vi.fn()
  const screen = await render(<GoalForm onSuccess={onSuccess} />)

  await screen.getByRole('button', { name: 'Создать цель' }).click()

  // Иконка по умолчанию не выбрана: иначе любая цель считалась бы подушкой безопасности на главной.
  const icons = screen.getByRole('radiogroup', { name: 'Иконка цели' })
  await expect.element(icons).toHaveAccessibleDescription('Выберите иконку')
  await expect.element(icons).toHaveAttribute('aria-invalid', 'true')
  // Иконки — первое поле формы: фокус встаёт на них, как на любое первое поле с ошибкой.
  await expect.element(screen.getByRole('radio', { name: 'Подушка безопасности' })).toHaveFocus()
  // Описание поля — счётчик символов, затем ошибка.
  await expect
    .element(screen.getByRole('textbox', { name: 'Название' }))
    .toHaveAccessibleDescription('0/40 Введите название')
  await expect
    .element(screen.getByRole('textbox', { name: 'Сумма цели, сум' }))
    .toHaveAccessibleDescription('Введите сумму больше нуля')
  expect(onSuccess).not.toHaveBeenCalled()
  expect(useGoalStore.getState().goals).toStrictEqual([])
})

test('saves a new target for an existing goal and keeps its savings', async () => {
  const onSuccess = vi.fn()
  useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'phone', saved: 0, target: 100, title: 'Ноутбук' })
  const [goal] = useGoalStore.getState().goals
  const screen = await render(<GoalForm goal={goal} onSuccess={onSuccess} />)

  await expect.element(screen.getByRole('textbox', { name: 'Уже накоплено, сум' })).not.toBeInTheDocument()

  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('250')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useGoalStore.getState().goals).toStrictEqual([{ ...goal, target: 250 }])
})

// Проверка «накоплено меньше суммы» только для новой цели: сохранённую можно уменьшить до накопленного и ниже,
// и она станет выполненной, как после пополнения сверх суммы цели.
test.for([300, 200])('lets the target of an existing goal drop to %i with 300 saved', async (target) => {
  const onSuccess = vi.fn()
  useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'phone', saved: 300, target: 500, title: 'Ноутбук' })
  const [goal] = useGoalStore.getState().goals
  const screen = await render(<GoalForm goal={goal} onSuccess={onSuccess} />)

  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill(String(target))
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useGoalStore.getState().goals).toStrictEqual([{ ...goal, target }])
})

// Иконка подушки безопасности делает цель подушкой на главной, другая иконка — снова обычной целью. Меняется
// только иконка: накопления и название остаются. Иконки соседние: Tab встаёт на выбранную, стрелка выбирает другую.
test.for([
  { from: 'celebration', key: '{ArrowLeft}', name: 'Подушка безопасности', to: 'reserve' },
  { from: 'reserve', key: '{ArrowRight}', name: 'Той и праздники', to: 'celebration' },
] as const)(
  'changes the icon of a saved goal from $from to $to and keeps its savings',
  async ({ from, key, name, to }) => {
    const onSuccess = vi.fn()
    useGoalStore.getState().addGoal({ deadline: '2099-01', icon: from, saved: 300, target: 500, title: 'Запас' })
    const [goal] = useGoalStore.getState().goals
    const screen = await render(<GoalForm goal={goal} onSuccess={onSuccess} />)

    await userEvent.tab()
    await userEvent.keyboard(key)
    await expect.element(screen.getByRole('radio', { name })).toBeChecked()
    await screen.getByRole('button', { name: 'Сохранить' }).click()

    await vi.waitFor(() => {
      expect(onSuccess).toHaveBeenCalledOnce()
    })
    expect(useGoalStore.getState().goals).toStrictEqual([{ ...goal, icon: to }])
  },
)

// Копить больше нечего: «Нужно откладывать 0 сум в месяц» спорило бы с экраном цели.
test('says that an existing goal is reached when its target drops to the savings', async () => {
  useGoalStore.getState().addGoal({ deadline: '2099-01', icon: 'phone', saved: 300, target: 500, title: 'Ноутбук' })
  const [goal] = useGoalStore.getState().goals
  const screen = await render(<GoalForm goal={goal} onSuccess={vi.fn()} />)
  await expect.element(screen.getByText('Нужно откладывать', { exact: false })).toBeVisible()

  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('300')

  await expect.element(screen.getByText('Цель достигнута')).toBeVisible()
  await expect.element(screen.getByText('Нужно откладывать', { exact: false })).not.toBeInTheDocument()
})

// Наступивший срок не мешает сменить название: выбирать новый не нужно ни у достигнутой цели, ни у недостигнутой.
test.for([
  { deadline: '2027-01', preview: 'Срок подошёл. Осталось накопить 60 сум', saved: 40 },
  { deadline: '2027-03', preview: 'Цель достигнута', saved: 100 },
])('renames a goal with the deadline $deadline that has come ($saved saved)', async ({ deadline, preview, saved }) => {
  vi.setSystemTime(new Date(2027, 2, 10))
  const onSuccess = vi.fn()
  useGoalStore.getState().addGoal({ deadline, icon: 'phone', saved, target: 100, title: 'Ноутбук' })
  const [goal] = useGoalStore.getState().goals
  const screen = await render(<GoalForm goal={goal} onSuccess={onSuccess} />)
  await expect.poll(() => screen.getByRole('status').element().textContent.replaceAll(/\s/gu, ' ')).toBe(preview)

  await screen.getByRole('textbox', { name: 'Название' }).fill('Планшет')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useGoalStore.getState().goals).toStrictEqual([{ ...goal, title: 'Планшет' }])
})

// Наступивший срок стоит в списке первым, за ним — месяцы со следующего.
test('offers a new deadline after the saved one that has passed', async () => {
  vi.setSystemTime(new Date(2027, 2, 10))
  useGoalStore.getState().addGoal({ deadline: '2027-01', icon: 'phone', saved: 0, target: 100, title: 'Ноутбук' })
  const [goal] = useGoalStore.getState().goals
  const onSuccess = vi.fn()
  const screen = await render(<GoalForm goal={goal} onSuccess={onSuccess} />)

  await screen.getByRole('button', { exact: false, name: 'Срок' }).click()
  await expect.element(screen.getByRole('option', { selected: true })).toHaveTextContent('Январь 2027')
  await userEvent.keyboard('{ArrowDown}{Enter}')
  await screen.getByRole('button', { name: 'Сохранить' }).click()

  await vi.waitFor(() => {
    expect(onSuccess).toHaveBeenCalledOnce()
  })
  expect(useGoalStore.getState().goals).toStrictEqual([{ ...goal, deadline: '2027-04' }])
})

// Следующий месяц наступил, пока форма новой цели открыта: он пропадает из вариантов, и форма просит другой.
test('asks for another deadline when the chosen month comes while the form is open', async () => {
  vi.setSystemTime(new Date(2026, 11, 31))
  const onSuccess = vi.fn()
  const screen = await render(<GoalForm icon="phone" onSuccess={onSuccess} />)
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('100')
  const deadline = screen.getByRole('button', { exact: false, name: 'Срок' })
  await deadline.click()
  await userEvent.keyboard('{Home}{Enter}')
  await expect.element(deadline).toHaveTextContent('Январь 2027')

  vi.setSystemTime(new Date(2027, 0, 1))
  await screen.getByRole('button', { name: 'Создать цель' }).click()

  await expect.element(deadline).toHaveAccessibleDescription('Выберите месяц позже текущего')
  // Пустое поле подписано строкой приложения, а не встроенной строкой React Aria: узбекской у него нет.
  await expect.element(deadline).toHaveTextContent('Месяц')
  expect(onSuccess).not.toHaveBeenCalled()
})

test('starts with the given icon and its name as the title', async () => {
  const screen = await render(<GoalForm icon="reserve" onSuccess={vi.fn()} />)

  await expect.element(screen.getByRole('radio', { name: 'Подушка безопасности' })).toBeChecked()
  await expect.element(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('Подушка безопасности')
})

// Строка пополнения стоит на месте с самого начала: появляясь или вырастая при вводе, она сдвигала бы кнопку под
// пальцем. Пока суммы нет, строка говорит об этом словами: прочерк скринридер прочитал бы как «тире».
test('keeps the monthly amount line in place before and after the form is filled', async () => {
  vi.setSystemTime(new Date(2026, 11, 7))
  const screen = await render(<GoalForm icon="travel" onSuccess={vi.fn()} />)

  const empty = screen.getByText('Заполните поля, чтобы узнать сумму в месяц')
  await expect.element(empty).toBeVisible()
  const emptyHeight = empty.element().getBoundingClientRect().height

  await screen.getByRole('textbox', { name: 'Название' }).fill('Отпуск')
  // Крупная цель на год: пополнение 8 340 000 сум в месяц.
  await screen.getByRole('textbox', { name: 'Сумма цели, сум' }).fill('100000000')
  const filled = screen.getByText('Нужно откладывать', { exact: false })
  await expect.element(filled).toBeVisible()

  expect(filled.element().getBoundingClientRect().height).toBe(emptyHeight)
})

test('counts the savings of an existing goal in the monthly amount', async () => {
  vi.setSystemTime(new Date(2026, 11, 7))
  useGoalStore
    .getState()
    .addGoal({ deadline: '2027-12', icon: 'phone', saved: 100_000, target: 1_300_000, title: 'Ноутбук' })
  const [goal] = useGoalStore.getState().goals
  const screen = await render(<GoalForm goal={goal} onSuccess={vi.fn()} />)

  // Сумма меняется при вводе, поэтому озвучивается (role="status"); она отформатирована с неразрывными пробелами.
  await expect
    .poll(() => screen.getByRole('status').element().textContent.replaceAll(/\s/gu, ' '))
    .toBe('Нужно откладывать 100 000 сум в месяц')
})

test('stops the title at its limit and shows the count', async () => {
  const screen = await render(<GoalForm onSuccess={vi.fn()} />)
  const title = screen.getByRole('textbox', { name: 'Название' })

  await title.fill('а'.repeat(39))
  await userEvent.type(title, 'бв')

  await expect.element(title).toHaveValue(`${'а'.repeat(39)}б`)
  await expect.element(title).toHaveAccessibleDescription('40/40')
})

// Срок в текущем месяце копить не даёт, поэтому первый вариант — следующий месяц.
test('offers deadlines from the next month to ten years ahead', async () => {
  vi.setSystemTime(new Date(2026, 11, 7))
  const screen = await render(<GoalForm onSuccess={vi.fn()} />)

  await screen.getByRole('button', { exact: false, name: 'Срок' }).click()

  const options = screen.getByRole('option')
  await expect.element(options.first()).toHaveTextContent('Январь 2027')
  await expect.element(options.last()).toHaveTextContent('Декабрь 2036')
  expect(options.elements()).toHaveLength(120)
})
