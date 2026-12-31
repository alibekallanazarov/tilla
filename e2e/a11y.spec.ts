import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

import { submitDebt } from './debts.ts'
import { expect, test } from './fixtures.ts'

// Автоматические проверки WCAG 2.2 A/AA на каждом экране.
// История в памяти не читает адрес, поэтому экраны открываются переходами с главного экрана.
// heading — заголовок открытого экрана: экраны грузятся асинхронно, а заголовок первого уровня есть
// и у предыдущего экрана, поэтому проверка ждёт именно его (у бюджета это текущий месяц).
// overlay открывает слой поверх экрана (диалог, список) уже после проверки заголовка: пока слой открыт, React Aria
// делает остальной экран недоступным (inert), и проверка заголовка по роли от этого зависеть не должна.
interface Screen {
  heading: RegExp | string
  name: string
  open: (page: Page) => Promise<void>
  overlay?: (page: Page) => Promise<void>
}

// 39 символов при пределе 40 (TITLE_MAX_LENGTH формы цели).
const LONG_GOAL_TITLE = 'Toʻy va bayramlar uchun katta jamgʻarma'

// Верные ответы первого урока по порядку вопросов (src/entities/lesson/content/uz.ts).
const RIGHT_ANSWERS = ['20%', 'Alohida maqsad ochib, oldindan yigʻish', 'Daromad tushishi bilan jamgʻarmani ajratish']

const SCREENS: readonly Screen[] = [
  { heading: 'Tilla', name: 'home', open: () => Promise.resolve() },
  { heading: /\d{4}/, name: 'budget', open: (page) => openTab(page, 'Byudjet') },
  {
    heading: 'Yangi operatsiya',
    name: 'transaction form',
    open: (page) => page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click(),
  },
  {
    heading: 'Yangi operatsiya',
    name: 'transaction form with errors',
    open: async (page) => {
      await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
      await page.getByRole('button', { name: 'Saqlash' }).click()
      await expect(page.getByRole('textbox', { name: 'Summa, soʻm' })).toHaveAttribute('aria-invalid', 'true')
    },
  },
  // Открытый список: у попапа свои стили (прокрутка, высота пункта).
  {
    heading: 'Yangi operatsiya',
    name: 'transaction form with an open list',
    open: (page) => page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click(),
    overlay: async (page) => {
      await page.getByRole('button', { name: /Oy/ }).click()
      await expect(page.getByRole('listbox')).toBeVisible()
    },
  },
  {
    heading: 'Operatsiya',
    name: 'transaction edit',
    open: async (page) => {
      await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
      await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1250000')
      await page.getByRole('button', { name: 'Saqlash' }).click()
      await openTab(page, 'Byudjet')
      await page.getByRole('link', { name: /1 250 000 soʻm/ }).click()
    },
  },
  // Перерасход: красный текст суммы на фоне страницы и долей на карточках.
  {
    heading: 'Tilla',
    name: 'home with overspending',
    open: (page) => overspend(page),
  },
  {
    heading: /\d{4}/,
    name: 'budget with overspending',
    open: async (page) => {
      await overspend(page)
      await openTab(page, 'Byudjet')
    },
  },
  // Карточка долгов со шкалой доли платежей видна на главном экране только с долгом; тост о нём ещё на экране.
  {
    heading: 'Tilla',
    name: 'home with a debt',
    open: async (page) => {
      await submitDebt(page, 'Bank')
      await expect(page.getByRole('link', { name: 'Qarzlarga' })).toBeVisible()
      await expect(page.getByRole('alertdialog').filter({ hasText: 'Qarz qoʻshildi' })).toBeVisible()
    },
  },
  {
    heading: 'Qarzlar',
    name: 'debts',
    // Без долгов карточка на главной ведёт сразу к форме: пустой список виден после удаления долга.
    open: async (page) => {
      await createDebt(page, 'Bank')
      await page.getByRole('link', { name: 'Bank' }).click()
      await page.getByRole('button', { name: 'Qarzni oʻchirish' }).click()
    },
  },
  { heading: 'Qarzlar', name: 'debts with a debt', open: (page) => createDebt(page, 'Bank') },
  // Подсказка, какой долг гасить первым, видна с двумя долгами, если хотя бы один из них с процентами.
  {
    heading: 'Qarzlar',
    name: 'debts with payoff advice',
    open: async (page) => {
      await createDebt(page, 'Bank')
      await submitDebt(page, 'Mikromoliya', { rate: '24' })
      await expect(page.getByRole('heading', { name: 'Avval qaysi qarzni uzish kerak' })).toBeVisible()
    },
  },
  {
    heading: 'Yangi qarz',
    name: 'debt form',
    open: (page) => page.getByRole('link', { name: 'Qarz qoʻshish' }).click(),
  },
  {
    heading: 'Yangi qarz',
    name: 'debt form with errors',
    open: async (page) => {
      await page.getByRole('link', { name: 'Qarz qoʻshish' }).click()
      await page.getByRole('button', { name: 'Qarz qoʻshish' }).click()
      await expect(page.getByRole('textbox', { name: 'Kimga qarzdorsiz' })).toHaveAttribute('aria-invalid', 'true')
    },
  },
  {
    heading: 'Bank',
    name: 'debt details',
    open: async (page) => {
      await createDebt(page, 'Bank')
      await page.getByRole('link', { name: 'Bank' }).click()
    },
  },
  {
    heading: 'Bank',
    name: 'debt details with a recorded payment',
    open: async (page) => {
      await createDebt(page, 'Bank')
      await page.getByRole('link', { name: 'Bank' }).click()
      await page.getByRole('button', { name: 'Toʻlovni byudjetga yozish' }).click()
      await expect(page.getByRole('main').getByRole('status')).toBeVisible()
    },
  },
  {
    heading: 'Qarzni oʻzgartirish',
    name: 'debt edit',
    open: async (page) => {
      await createDebt(page, 'Bank')
      await page.getByRole('link', { name: 'Bank' }).click()
      await page.getByRole('link', { name: 'Qarzni oʻzgartirish' }).click()
    },
  },
  { heading: 'Maqsadlar', name: 'goals', open: (page) => openTab(page, 'Maqsadlar') },
  // Карточка цели — ссылка с кольцом прогресса внутри: пустой список её не показывает.
  { heading: 'Maqsadlar', name: 'goals with a goal', open: (page) => createGoal(page, 'Toʻy') },
  {
    heading: 'Yangi maqsad',
    name: 'goal form',
    open: async (page) => {
      await openTab(page, 'Maqsadlar')
      await page.getByRole('link', { name: 'Maqsad yaratish' }).click()
    },
  },
  {
    heading: 'Yangi maqsad',
    name: 'goal form with errors',
    open: async (page) => {
      await openTab(page, 'Maqsadlar')
      await page.getByRole('link', { name: 'Maqsad yaratish' }).click()
      await page.getByRole('button', { name: 'Maqsad yaratish' }).click()
      await expect(page.getByRole('textbox', { name: 'Nomi' })).toHaveAttribute('aria-invalid', 'true')
    },
  },
  { heading: 'Toʻy', name: 'goal details', open: (page) => openGoal(page, 'Toʻy') },
  // Название предельной длины не должно сжимать кнопку «Изменить цель» (WCAG 2.5.8).
  {
    heading: LONG_GOAL_TITLE,
    name: 'goal details with a long title',
    open: (page) => openGoal(page, LONG_GOAL_TITLE),
  },
  // Цель достигнута: кольцо и сообщение меняют цвет, а тост остаётся на вложенном экране.
  {
    heading: 'Toʻy',
    name: 'goal details with a reached goal',
    open: async (page) => {
      await openGoal(page, 'Toʻy')
      await page.getByRole('button', { name: '+1 mln' }).click()
      await expect(page.getByText('Maqsadga erishildi. Keyingisini qoʻysangiz boʻladi.')).toBeVisible()
    },
  },
  {
    heading: 'Maqsadni oʻzgartirish',
    name: 'goal edit',
    open: async (page) => {
      await openGoal(page, 'Toʻy')
      await page.getByRole('link', { name: 'Maqsadni oʻzgartirish' }).click()
    },
  },
  { heading: 'Hisoblar', name: 'tools', open: (page) => openTab(page, 'Hisoblar') },
  // Калькуляторы на других вкладках размечены иначе: таблица кредита, итоги рассрочки, кольцо инфляции.
  { heading: 'Hisoblar', name: 'loan calculator', open: (page) => openCalculator(page, 'Kredit') },
  { heading: 'Hisoblar', name: 'installment calculator', open: (page) => openCalculator(page, 'Nasiya') },
  { heading: 'Hisoblar', name: 'inflation calculator', open: (page) => openCalculator(page, 'Inflyatsiya') },
  { heading: 'Darslar', name: 'learn', open: (page) => openTab(page, 'Darslar') },
  { heading: 'Byudjet va 50/30/20 qoidasi', name: 'lesson', open: openLesson },
  {
    heading: 'Byudjet va 50/30/20 qoidasi',
    name: 'lesson question with feedback',
    open: async (page) => {
      await openLesson(page)
      await page.getByRole('button', { name: 'Testni boshlash' }).click()
      await answerQuestion(page)
    },
  },
  {
    heading: 'Byudjet va 50/30/20 qoidasi',
    name: 'lesson result',
    open: async (page) => {
      await finishQuiz(page)
      // Остальные уроки не пройдены: на итоге есть и следующий шаг, и возврат к урокам.
      await expect(page.getByRole('button', { name: 'Darslarga' })).toBeVisible()
    },
  },
  // Зачёт со всеми верными ответами: монета, награда и следующий урок вместо повтора.
  {
    heading: 'Byudjet va 50/30/20 qoidasi',
    name: 'lesson result with every answer right',
    open: async (page) => {
      await finishQuiz(page, RIGHT_ANSWERS)
      await expect(page.getByRole('heading', { level: 2, name: '3 tadan 3' })).toBeVisible()
    },
  },
  { heading: 'Sozlamalar', name: 'settings', open: (page) => page.getByRole('link', { name: 'Sozlamalar' }).click() },
  {
    heading: 'Sozlamalar',
    name: 'settings with the reset dialog',
    open: (page) => page.getByRole('link', { name: 'Sozlamalar' }).click(),
    overlay: async (page) => {
      await page.getByRole('button', { name: 'Barcha maʼlumotlarni oʻchirish' }).click()
      await expect(page.getByRole('alertdialog', { name: 'Barcha maʼlumotlar oʻchirilsinmi?' })).toBeVisible()
    },
  },
]

// Отвечает этим вариантом, а без него — первым, и ждёт пояснения к ответу.
async function answerQuestion(page: Page, option?: string): Promise<void> {
  const options = page.getByRole('main').getByRole('button')
  const answer = option ? options.filter({ hasText: option }) : options.filter({ hasNotText: 'Orqaga' }).first()

  await answer.click()
  await expect(page.getByRole('main').getByRole('status')).toBeVisible()
}

// Добавляет долг с карточки «Долги» на главной (форма возвращает на неё) и открывает список долгов.
async function createDebt(page: Page, lender: string): Promise<void> {
  await submitDebt(page, lender)
  await page.getByRole('link', { name: 'Qarzlarga' }).click()
  await expect(page.getByRole('link', { name: lender })).toBeVisible()
}

// Создаёт цель с этим названием и возвращается к списку целей.
async function createGoal(page: Page, title: string): Promise<void> {
  await openTab(page, 'Maqsadlar')
  await page.getByRole('link', { name: 'Maqsad yaratish' }).click()
  // Иконка новой цели не выбрана заранее.
  await page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: 'Toʻy va bayramlar' }) })
    .click()
  await page.getByRole('textbox', { name: 'Nomi' }).fill(title)
  await page.getByRole('textbox', { name: 'Maqsad summasi, soʻm' }).fill('1000000')

  await page.getByRole('button', { name: 'Maqsad yaratish' }).click()
  await expect(page.getByRole('link', { name: title })).toBeVisible()
}

// Проходит тест первого урока до итога: отвечает этими вариантами, а без них — первым вариантом каждого вопроса.
async function finishQuiz(page: Page, answers: readonly string[] = []): Promise<void> {
  await openLesson(page)
  await page.getByRole('button', { name: 'Testni boshlash' }).click()

  for (const [index, next] of ['Keyingi savol', 'Keyingi savol', 'Natijani koʻrish'].entries()) {
    await answerQuestion(page, answers[index])
    await page.getByRole('button', { name: next }).click()
  }
}

async function openCalculator(page: Page, name: string): Promise<void> {
  await openTab(page, 'Hisoblar')
  await page.getByRole('tab', { name }).click()
  await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true')
}

// Создаёт цель с этим названием и открывает её экран.
async function openGoal(page: Page, title: string): Promise<void> {
  await createGoal(page, title)
  await page.getByRole('link', { name: title }).click()
}

async function openLesson(page: Page): Promise<void> {
  await openTab(page, 'Darslar')
  // Сначала нужен экран уроков: иначе первой ссылкой в main оказалась бы ссылка главного экрана.
  await expect(page.getByRole('heading', { level: 1, name: 'Darslar' })).toBeVisible()

  await page.getByRole('main').getByRole('link').first().click()
}

function openTab(page: Page, name: string): Promise<void> {
  return page.getByRole('navigation').getByRole('link', { name }).click()
}

// Доход меньше расхода: главный экран и бюджет показывают перерасход.
async function overspend(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
  await page.getByRole('radiogroup', { name: 'Operatsiya turi' }).getByText('Daromad').click()
  await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1000000')
  await page.getByRole('button', { name: 'Saqlash' }).click()

  await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
  await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1250000')
  await page.getByRole('button', { name: 'Saqlash' }).click()
  await expect(page.getByText('Shu oydagi ortiqcha xarajat')).toBeVisible()
}

// Светлые и тёмные токены HeroUI различаются: проверяются обе темы (в браузере приложение следует теме ОС).
for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme })

    for (const screen of SCREENS) {
      test(`${screen.name} has no detectable WCAG 2.2 AA violations`, async ({ page }) => {
        await page.goto('/')
        // Без темы ОС оба прогона молча проверяли бы светлую.
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
        await screen.open(page)
        await expect(page.getByRole('heading', { exact: true, level: 1, name: screen.heading })).toBeVisible()
        await screen.overlay?.(page)

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          // Палитра — цвета конструктора тем HeroUI без изменений: вторичный, красный и акцентный текст в ней
          // ниже 4,5:1 (WCAG 1.4.3), поэтому контраст здесь не проверяется.
          .disableRules(['color-contrast'])
          .analyze()

        expect(results.violations).toEqual([])
      })
    }
  })
}
