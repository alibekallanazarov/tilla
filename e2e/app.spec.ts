import type { Locator, Page } from '@playwright/test'

import { uz } from '../src/shared/config/i18n/resources/uz.ts'
import { submitDebt } from './debts.ts'
import { expect, EXPECTS_PAGE_ERRORS, test } from './fixtures.ts'

// Ключ i18n на экране означает отсутствующий или пустой перевод. Разделы берутся из самого словаря.
const SECTIONS = Object.keys(uz).filter((key) => typeof uz[key as keyof typeof uz] === 'object')
const RAW_I18N_KEY = new RegExp(`\\b(${SECTIONS.join('|')})\\.[a-z][a-zA-Z]+`)

// Считает в калькуляторе рассрочку: цена 3 000 000 сум, платёж 300 000 сум в месяц на срок по умолчанию.
async function calculateInstallment(page: Page) {
  await page.getByRole('navigation').getByRole('link', { name: 'Hisoblar' }).click()
  await page.getByRole('tab', { name: 'Nasiya' }).click()
  await page.getByRole('textbox', { name: 'Naqd narx, soʻm' }).fill('3000000')
  await page.getByRole('textbox', { name: 'Oylik toʻlov, soʻm' }).fill('300000')
}

// Добавляет долг с карточки «Долги» на главной: форма возвращает на главный экран.
async function createDebt(page: Page, lender: string) {
  await submitDebt(page, lender)
  await expect(page.getByRole('heading', { level: 1, name: 'Tilla' })).toBeVisible()
}

async function createGoal(page: Page, title: string, target: string, saved = '') {
  await page.getByRole('navigation').getByRole('link', { name: 'Maqsadlar' }).click()
  await page.getByRole('link', { name: 'Maqsad yaratish' }).click()
  // Иконка новой цели не выбрана заранее.
  await page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: 'Toʻy va bayramlar' }) })
    .click()
  await page.getByRole('textbox', { name: 'Nomi' }).fill(title)
  await page.getByRole('textbox', { name: 'Maqsad summasi, soʻm' }).fill(target)
  if (saved) {
    await page.getByRole('textbox', { name: 'Yigʻilgan, soʻm' }).fill(saved)
  }

  await page.getByRole('button', { name: 'Maqsad yaratish' }).click()
}

// Удаляет все данные в настройках, куда ведёт ссылка главного экрана: после подтверждения открывается главный экран.
async function deleteAllData(page: Page) {
  await page.getByRole('link', { name: 'Sozlamalar' }).click()
  await page.getByRole('button', { name: 'Barcha maʼlumotlarni oʻchirish' }).click()
  await page
    .getByRole('alertdialog', { name: 'Barcha maʼlumotlar oʻchirilsinmi?' })
    .getByRole('button', { name: 'Barcha maʼlumotlarni oʻchirish' })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tilla' })).toBeVisible()
}

// Прокручивает список, открывает его запись и возвращается кнопкой «Назад»: список остаётся на том же месте.
// Кнопка «Назад» есть только на вложенном экране, поэтому её нажатие ждёт, пока запись откроется.
async function expectSamePlaceAfterBack(page: Page, record: Locator, top: number) {
  const heading = await page.getByRole('heading', { level: 1 }).textContent()
  await page.evaluate(`scrollTo(0, ${String(top)})`)
  expect(await page.evaluate('scrollY')).toBe(top)

  // Клик из DOM: клик Playwright прокрутил бы список к ссылке.
  await record.dispatchEvent('click')
  await page.getByRole('button', { name: 'Orqaga' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading ?? '')
  await expect.poll(() => page.evaluate('scrollY')).toBe(top)
}

// Строки сбережений в списке бюджета: пополнение цели записывается туда как расход на сбережения.
async function savingsRows(page: Page) {
  await page.getByRole('button', { name: 'Orqaga' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()

  return page.getByRole('link', { name: /Jamgʻarma/ })
}

// Нажимает «Отменить» в тосте с этим текстом: на экране может быть несколько тостов с отменой.
async function undoIn(page: Page, toastText: string) {
  await page
    .getByRole('alertdialog')
    .filter({ hasText: toastText })
    .getByRole('button', { name: 'Bekor qilish' })
    .click()
}

test.describe('core flows (browser mode, Uzbek by default)', () => {
  test('shows no untranslated keys on any tab', async ({ page }) => {
    await page.goto('/')
    // Заголовок экрана вкладки: отрицательная проверка проходит сразу, поэтому сначала нужен экран этой вкладки,
    // иначе проверился бы предыдущий. Заголовок бюджета — текущий месяц.
    const tabs = [
      { heading: 'Tilla', name: 'Asosiy' },
      { heading: /\d{4}/, name: 'Byudjet' },
      { heading: 'Maqsadlar', name: 'Maqsadlar' },
      { heading: 'Hisoblar', name: 'Hisoblar' },
      { heading: 'Darslar', name: 'Darslar' },
    ]

    for (const tab of tabs) {
      const link = page.getByRole('navigation').getByRole('link', { name: tab.name })
      await link.click()
      await expect(page.getByRole('heading', { level: 1, name: tab.heading })).toBeVisible()
      // Панель вкладок остаётся на каждом из этих экранов: маршрут без isTab её скрыл бы.
      await expect(link).toHaveAttribute('aria-current', 'page')
      await expect(page.locator('main')).not.toContainText(RAW_I18N_KEY)
    }
  })

  // Чанк первого экрана грузится при запуске вместе с данными: его сбой показывает экран ошибки с повтором, а не
  // текст ошибки запуска, после которого помогает только перезапуск приложения. Сбой загрузки браузер и роутер пишут
  // в консоль: здесь эти ошибки ожидаемы.
  test(
    'shows the error screen with retry when the first screen fails to load',
    { annotation: EXPECTS_PAGE_ERRORS },
    async ({ page }) => {
      let isOffline = true
      await page.route(/\/assets\/routes-[\w-]+\.js$/, (route) => (isOffline ? route.abort() : route.continue()))

      await page.goto('/')
      const retry = page.getByRole('button', { name: 'Qayta urinish' })
      await expect(retry).toBeVisible()

      isOffline = false
      await retry.click()
      await expect(page.getByRole('heading', { level: 1, name: 'Tilla' })).toBeVisible()
    },
  )

  // Чанк экрана не загрузился, потому что сети нет: роутер перезагрузил бы страницу, и вместо приложения осталась бы
  // страница ошибки браузера (обработчик vite:preloadError — в src/app/entrypoint/main.tsx).
  test(
    'shows the error screen offline and opens the screen on retry',
    { annotation: EXPECTS_PAGE_ERRORS },
    async ({ context, page }) => {
      await page.goto('/')
      const settings = page.getByRole('link', { name: 'Sozlamalar' })
      await expect(settings).toBeVisible()

      await context.setOffline(true)
      await settings.click()
      const retry = page.getByRole('button', { name: 'Qayta urinish' })
      await expect(retry).toBeVisible()
      // Ссылка с фокусом исчезла вместе с экраном: фокус переходит на заголовок экрана ошибки, а не на <body>.
      // Проверка здесь, а не в browser-тесте: в StrictMode эффект страницы ошибки выполняется дважды и переносит
      // фокус сам, а в production-сборке — один раз.
      await expect(page.getByRole('heading', { level: 1, name: 'Ekran ochilmadi' })).toBeFocused()

      await context.setOffline(false)
      await retry.click()
      await expect(page.getByRole('heading', { level: 1, name: 'Sozlamalar' })).toBeVisible()
    },
  )

  test('shows the loading indicator while a screen loads slowly', async ({ page }) => {
    let finishLoading: () => void = () => undefined
    const loaded = new Promise<void>((resolve) => {
      finishLoading = resolve
    })
    await page.route(/\/assets\/settings-[\w-]+\.js$/, async (route) => {
      await loaded
      await route.continue()
    })
    await page.goto('/')

    await page.getByRole('link', { name: 'Sozlamalar' }).click()
    await expect(page.getByRole('status', { name: 'Yuklanmoqda' })).toBeVisible()

    finishLoading()
    await expect(page.getByRole('heading', { level: 1, name: 'Sozlamalar' })).toBeVisible()
  })

  test('returns to the same place of the list with the Back button', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation').getByRole('link', { name: 'Darslar' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Darslar' })).toBeVisible()

    await expectSamePlaceAfterBack(page, page.getByRole('main').getByRole('link').last(), 400)
  })

  // Позицию восстанавливает роутер, но только если список сразу рисуется той же высоты: операции и цели берутся
  // из хранилища. Экран ниже обычного, чтобы список из нескольких записей прокручивался.
  test('returns to the same place of the operations list with the Back button', async ({ page }) => {
    await page.setViewportSize({ height: 480, width: 412 })
    await page.goto('/')
    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
    await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1250000')
    await page.getByRole('button', { name: 'Saqlash' }).click()
    await expect(page.getByText('1 250 000 soʻm', { exact: true })).toBeVisible()
    // Тост о сохранении оставляет под экраном место, которое пропадает вместе с ним. После перезагрузки тоста
    // нет, и высота списка до перехода и после возврата одна.
    await page.reload()
    await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()
    const operation = page.getByRole('link', { name: /1 250 000 soʻm/ })
    await expect(operation).toBeVisible()

    await expectSamePlaceAfterBack(page, operation, 100)
  })

  test('returns to the same place of the goals list with the Back button', async ({ page }) => {
    await page.setViewportSize({ height: 320, width: 412 })
    await page.goto('/')
    for (const title of ['Safar', 'Telefon', 'Toʻy']) {
      await createGoal(page, title, '1000000')
    }
    await expect(page.getByRole('heading', { level: 1, name: 'Maqsadlar' })).toBeVisible()

    await expectSamePlaceAfterBack(page, page.getByRole('link', { name: /Telefon/ }), 100)
  })

  // WCAG 2.4.11: элемент в фокусе не прячется под панелью вкладок, страница прокручивается с учётом её высоты.
  test('keeps the focused field above the tab bar', async ({ page }) => {
    await page.setViewportSize({ height: 640, width: 412 })
    await page.goto('/')
    await page.getByRole('navigation').getByRole('link', { name: 'Hisoblar' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Hisoblar' })).toBeVisible()

    // Скрипт строкой: в типах e2e нет DOM. Сколько пикселей элемента в фокусе закрывает панель вкладок.
    const hiddenUnderTabBar = `(() => {
      const tabBarElement = document.querySelector('[data-tab-bar]')
      if (tabBarElement.contains(document.activeElement)) return 0
      const focused = document.activeElement.getBoundingClientRect()
      return Math.max(0, focused.bottom - tabBarElement.getBoundingClientRect().top)
    })()`

    await page.getByRole('textbox').first().focus()
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press('Tab')
      // Прокрутка к элементу в фокусе может закончиться не сразу: значение проверяется с повтором.
      await expect.poll(() => page.evaluate(hiddenUnderTabBar)).toBe(0)
    }
  })

  test('navigates between tabs', async ({ page }) => {
    await page.goto('/')
    const tabs = page.getByRole('navigation', { name: 'Boʻlimlar' })

    await expect(page.getByRole('heading', { level: 1, name: 'Tilla' })).toBeVisible()

    await tabs.getByRole('link', { name: 'Byudjet' }).click()
    await expect(tabs.getByRole('link', { name: 'Byudjet' })).toHaveAttribute('aria-current', 'page')

    await tabs.getByRole('link', { name: 'Hisoblar' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Hisoblar' })).toBeVisible()

    await page.getByRole('tab', { name: 'Kredit' }).click()

    await expect(page.getByText('Qarz yuki')).toBeVisible()
    // Выбор калькулятора не меняет активную вкладку.
    await expect(tabs.getByRole('link', { name: 'Hisoblar' })).toHaveAttribute('aria-current', 'page')
  })

  // Чанк экрана загружается с касания ссылки, а не после нажатия: на телефоне нажатие длится дольше касания,
  // и к его концу экран уже загружен или загружается.
  test('loads a screen as soon as its link is touched', async ({ page }) => {
    await page.goto('/')
    const chunk = page.waitForResponse(/\/assets\/transaction-form-[\w-]+\.js$/)

    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).dispatchEvent('touchstart')

    expect((await chunk).ok()).toBe(true)
  })

  test('adds an expense, shows it on the dashboard and keeps it after reload', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()

    await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1250000')
    await page.getByRole('radiogroup', { name: 'Toifa' }).getByText('Kafe').click()
    await page.getByRole('button', { name: 'Saqlash' }).click()

    await expect(page.getByText('1 250 000 soʻm', { exact: true })).toBeVisible()

    await page.reload()
    await expect(page.getByText('1 250 000 soʻm', { exact: true })).toBeVisible()
  })

  test('closes the saved toast when the next form opens', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
    await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1250000')
    await page.getByRole('button', { name: 'Saqlash' }).click()
    await expect(page.getByRole('alertdialog')).toBeVisible()

    // На вложенном экране тост 10 секунд перекрывал бы кнопку сохранения.
    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Yangi operatsiya' })).toBeVisible()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
  })

  test('does not offer future dates for an operation', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
    // Дата — три списка (день, месяц, год); открывается список годов.
    await page.getByRole('button', { name: /Yil/ }).click()

    const year = new Date().getFullYear()
    // Самая поздняя дата — сегодня, поэтому список годов заканчивается текущим.
    await expect(page.getByRole('option', { name: String(year) })).toBeVisible()
    await expect(page.getByRole('option', { name: String(year + 1) })).toHaveCount(0)
  })

  // Дни не помещаются в список целиком: он открывается на выбранном, а не там, где его не видно. Проверяется в e2e,
  // потому что StrictMode (разработка и Vitest) отменяет прокрутку React Aria. page.clock тоже меняет порядок кадров,
  // поэтому день выбирается в форме долга, а не берётся из даты операции.
  test('opens the day list at the selected day', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Qarz qoʻshish' }).click()
    const paymentDay = page.getByRole('button', { name: /Toʻlov kuni/ })
    await paymentDay.click()
    await page.getByRole('option', { exact: true, name: '25' }).click()
    await expect(page.getByRole('listbox')).toHaveCount(0)

    await paymentDay.click()

    const selected = page.getByRole('option', { selected: true })
    await expect(selected).toHaveText('25')
    await expect(selected).toBeInViewport({ ratio: 1 })
  })

  test('edits an operation from the budget list, deletes it and undoes the deletion', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
    await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1250000')
    await page.getByRole('button', { name: 'Saqlash' }).click()
    await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()

    await page.getByRole('link', { name: /1 250 000 soʻm/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Operatsiya' })).toBeVisible()

    await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('900000')
    await page.getByRole('button', { name: 'Saqlash' }).click()
    await expect(page.getByRole('link', { name: /900 000 soʻm/ })).toBeVisible()

    await page.getByRole('link', { name: /900 000 soʻm/ }).click()
    await page.getByRole('button', { name: 'Operatsiyani oʻchirish' }).click()
    await expect(page.getByText('Hozircha operatsiyalar yoʻq')).toBeVisible()

    // Тост о сохранении операции тоже предлагает отмену, поэтому нужна кнопка из тоста об удалении.
    await undoIn(page, 'Operatsiya oʻchirildi')
    await expect(page.getByRole('link', { name: /900 000 soʻm/ })).toBeVisible()
  })

  test('creates a goal and tops it up', async ({ page }) => {
    await page.goto('/')
    await createGoal(page, 'Toʻy', '1000000')
    await page.getByRole('link', { name: /Toʻy/ }).click()

    await page.getByRole('button', { name: '+1 mln' }).click()
    await expect(page.getByText('Maqsadga erishildi. Keyingisini qoʻysangiz boʻladi.')).toBeVisible()

    // Пополнение — расход на сбережения этого месяца в бюджете.
    await page.getByRole('button', { name: 'Orqaga' }).click()
    await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()
    await expect(page.getByRole('link', { name: /Toʻy.*Jamgʻarma.*1 000 000 soʻm/ })).toBeVisible()
  })

  test('changes the target of a goal', async ({ page }) => {
    await page.goto('/')
    await createGoal(page, 'Toʻy', '1000000')
    await page.getByRole('link', { name: /Toʻy/ }).click()

    await page.getByRole('link', { name: 'Maqsadni oʻzgartirish' }).click()
    await page.getByRole('textbox', { name: 'Maqsad summasi, soʻm' }).fill('2000000')
    await page.getByRole('button', { name: 'Saqlash' }).click()

    await expect(page.getByText('/ 2 000 000 soʻm')).toBeVisible()

    // Форма вернулась по истории: «Назад» с экрана цели ведёт к целям, а не снова в форму.
    await page.getByRole('button', { name: 'Orqaga' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Maqsadlar' })).toBeVisible()
  })

  // Список долгов — вложенный экран: тост с отменой остаётся на нём, а «Назад» ведёт на главный экран.
  test('deletes a debt with undo and goes back home from the list', async ({ page }) => {
    await page.goto('/')
    await createDebt(page, 'Bank')
    await page.getByRole('link', { name: 'Qarzlarga' }).click()
    await page.getByRole('link', { name: /Bank/ }).click()

    await page.getByRole('button', { name: 'Qarzni oʻchirish' }).click()
    await expect(page.getByText('Qarz oʻchirildi')).toBeVisible()
    await page.getByRole('button', { name: 'Bekor qilish' }).click()
    await expect(page.getByRole('link', { name: /Bank/ })).toBeVisible()

    await page.getByRole('button', { name: 'Orqaga' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Tilla' })).toBeVisible()
  })

  test('adds a debt and counts it on the home screen and in the loan calculator', async ({ page }) => {
    await page.goto('/')
    await createDebt(page, 'Bank')
    // На главном экране новый долг виден лишь по суммам: тост называет результат.
    await expect(page.getByText('Qarz qoʻshildi')).toBeVisible()
    await expect(page.getByText('26 000 000 soʻm', { exact: true })).toBeVisible()
    await expect(page.getByText('2 000 000 soʻm', { exact: true })).toBeVisible()

    // Долг сохраняется на устройстве: после перезапуска он на месте.
    await page.reload()
    await expect(page.getByText('26 000 000 soʻm', { exact: true })).toBeVisible()

    // Дохода в бюджете нет: калькулятор берёт доход по умолчанию, 8 млн. Аннуитет 2 643 555 и долг 2 млн — 58%.
    await page.getByRole('navigation').getByRole('link', { name: 'Hisoblar' }).click()
    await page.getByRole('tab', { name: 'Kredit' }).click()
    await expect(page.getByText('Joriy qarzlar boʻyicha toʻlovlar')).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: 'qarzlar daromadning 58% qismini oladi' })).toBeVisible()
  })

  // День платежа — последний день месяца: остаток после записи прежний, а расход виден в бюджете и на главной.
  test('records a debt payment in the budget once and remembers it after reload', async ({ page }) => {
    await page.goto('/')
    await createDebt(page, 'Bank')
    await page.getByRole('link', { name: 'Qarzlarga' }).click()
    await page.getByRole('link', { name: /Bank/ }).click()
    const record = page.getByRole('button', { name: 'Toʻlovni byudjetga yozish' })

    await record.click()
    await expect(page.getByRole('main').getByRole('status')).toContainText('Shu oy toʻlovi byudjetga yozildi.')
    await expect(record).toBeHidden()

    await page.reload()
    // Расход месяца на главной; второе такое же число — платежи в месяц в сводке долгов.
    await expect(page.getByText('2 000 000 soʻm', { exact: true })).toHaveCount(2)
    await page.getByRole('link', { name: 'Qarzlarga' }).click()
    await page.getByRole('link', { name: /Bank/ }).click()
    await expect(page.getByRole('main').getByRole('status')).toContainText('Shu oy toʻlovi byudjetga yozildi.')
    await expect(page.getByText('26 000 000', { exact: true })).toBeVisible()
    await expect(record).toBeHidden()

    await page.getByRole('button', { name: 'Orqaga' }).click()
    await page.getByRole('button', { name: 'Orqaga' }).click()
    await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()
    await expect(page.getByRole('link', { name: /Bank.*Qarzlar.*2 000 000 soʻm/ })).toHaveCount(1)
  })

  // 13 платежей по 2 млн под 24%: сверху 500 тыс. экономят 701 236, сверху 1 млн — 1 139 171.
  test('advises which of two debts to pay off first and keeps the extra amount', async ({ page }) => {
    await page.goto('/')
    await createDebt(page, 'Bank')
    await page.getByRole('link', { name: 'Qarzlarga' }).click()
    const advice = page.getByRole('heading', { name: 'Avval qaysi qarzni uzish kerak' })
    await expect(page.getByRole('link', { name: /Bank/ })).toBeVisible()
    await expect(advice).toBeHidden()

    await submitDebt(page, 'Mikromoliya', { rate: '24' })
    await expect(advice).toBeVisible()
    await expect(page.getByRole('paragraph').filter({ hasText: 'yillik 24%' })).toContainText('Mikromoliya')
    await expect(page.getByRole('status')).toContainText('taxminan 701 236 soʻm tejaysiz')

    const extra = page.getByRole('textbox', { name: 'Oylik toʻlovlarga qoʻshimcha, soʻm' })
    await extra.fill('1000000')
    await expect(page.getByRole('status')).toContainText('taxminan 1 139 171 soʻm tejaysiz')

    await page.getByRole('link', { name: /Bank/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Bank' })).toBeVisible()
    await page.getByRole('button', { name: 'Orqaga' }).click()
    await expect(extra).toHaveValue('1 000 000')
  })

  // 3 млн за наличные или 12 платежей по 300 тыс.: наценка 600 тыс., 35,1% годовых. Дохода в бюджете нет:
  // нагрузка от дохода по умолчанию, 300 тыс. из 8 млн — 4%.
  test('shows the yearly rate and the debt load of an installment', async ({ page }) => {
    await page.goto('/')
    await calculateInstallment(page)

    await expect(page.getByText('35,1%', { exact: true })).toBeVisible()
    await expect(page.getByText('600 000 soʻm', { exact: true })).toBeVisible()
    const status = page.getByRole('status').filter({ hasText: 'Nasiya toʻlovi daromadning 4% qismini oladi' })
    await expect(status).toBeVisible()
  })

  // Условия рассрочки переходят из расчёта в форму долга: вручную остаются только кредитор и день платежа.
  test('adds a calculated installment to the debts and returns to its calculator', async ({ page }) => {
    await page.goto('/')
    await calculateInstallment(page)

    await page.getByRole('link', { name: 'Qarzlarga qoʻshish' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Yangi qarz' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Nasiya' })).toBeChecked()
    await expect(page.getByRole('textbox', { name: 'Oylik toʻlov, soʻm' })).toHaveValue('300 000')
    await expect(page.getByRole('textbox', { name: 'Stavka, yillik %' })).toHaveValue('35,1')

    await page.getByRole('textbox', { name: 'Kimga qarzdorsiz' }).fill('Doʻkon')
    await page.getByRole('button', { name: /Toʻlov kuni/ }).click()
    await page.getByRole('option', { exact: true, name: '31' }).click()
    await page.getByRole('button', { name: 'Qarz qoʻshish' }).click()

    await expect(page.getByRole('tab', { name: 'Nasiya' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText('Qarz qoʻshildi')).toBeVisible()
    const debts = page.getByRole('link', { name: /Joriy qarzlar boʻyicha toʻlovlar.*300 000 soʻm/ })
    await expect(debts).toBeVisible()
    // Добавленная рассрочка уже среди долгов: 300 тыс. из 8 млн — 4%, а не 8% с тем же платежом ещё раз.
    await expect(
      page.getByRole('status').filter({ hasText: 'Nasiya toʻlovi daromadning 4% qismini oladi' }),
    ).toBeVisible()

    // Платежей столько же, сколько в расчёте: первый — в следующем месяце, хотя день платежа этого ещё впереди.
    await debts.click()
    await page.getByRole('link', { name: /Doʻkon/ }).click()
    await expect(page.getByText('300 000 soʻmdan 12 ta toʻlov')).toBeVisible()
  })

  // «Назад» из формы, открытой из калькулятора, возвращает в него: расчёт на месте, а долг не добавлен.
  test('leaves the form of a calculated debt with Back without adding it', async ({ page }) => {
    await page.goto('/')
    await calculateInstallment(page)
    await page.getByRole('link', { name: 'Qarzlarga qoʻshish' }).click()
    await page.getByRole('textbox', { name: 'Kimga qarzdorsiz' }).fill('Doʻkon')

    await page.getByRole('button', { name: 'Orqaga' }).click()

    await expect(page.getByRole('tab', { name: 'Nasiya' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('textbox', { name: 'Naqd narx, soʻm' })).toHaveValue('3 000 000')
    await expect(page.getByRole('link', { name: /Joriy qarzlar boʻyicha toʻlovlar/ })).toHaveCount(0)
    // Без долгов карточка главного экрана ведёт сразу к форме, а не к списку.
    await page.getByRole('navigation').getByRole('link', { name: 'Asosiy' }).click()
    await expect(page.getByRole('link', { name: 'Qarz qoʻshish' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Qarzlarga' })).toHaveCount(0)
  })

  // Вне Telegram язык не берётся из браузера: без выбора пользователя приложение открывается на узбекском.
  test.describe('with a Russian browser', () => {
    test.use({ locale: 'ru-RU' })

    test('opens in Uzbek', async ({ page }) => {
      await page.goto('/')

      await expect(page.getByRole('heading', { level: 1, name: 'Tilla' })).toBeVisible()
      await expect(page.getByRole('navigation', { name: 'Boʻlimlar' })).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('lang', 'uz-Latn')
    })
  })

  test('switches the language to Russian', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Sozlamalar' }).click()
    await page.getByRole('radiogroup', { name: 'Til' }).getByText('Русский').click()

    await expect(page.getByRole('heading', { name: 'Настройки' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  })

  test('records goal money in the budget by the rule: only top-ups, and undo removes them', async ({ page }) => {
    await page.goto('/')
    // Начальная сумма новой цели операцию не добавляет.
    await createGoal(page, 'Mashina', '5000000', '500000')
    await page.getByRole('link', { name: /Mashina/ }).click()

    await page.getByRole('button', { name: '+100 ming' }).click()
    await page.getByRole('button', { name: 'Bekor qilish' }).click()
    await expect(page.getByText('500 000', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: '+1 mln' }).click()
    await expect(page.getByText('1 500 000', { exact: true })).toBeVisible()

    // Снятие тоже не добавляет операцию.
    await page.getByRole('textbox', { name: 'Boshqa summa' }).fill('200000')
    await page.getByRole('button', { name: 'Summani yechish' }).click()
    await expect(page.getByText('1 300 000', { exact: true })).toBeVisible()

    const rows = await savingsRows(page)
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText('1 000 000 soʻm')
  })

  test('deletes a goal and keeps its top-ups in the budget', async ({ page }) => {
    await page.goto('/')
    await createGoal(page, 'Toʻy', '1000000')
    await page.getByRole('link', { name: /Toʻy/ }).click()

    await page.getByRole('button', { name: '+100 ming' }).click()
    await expect(page.getByText('100 000', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Maqsadni oʻchirish' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Maqsadlar' })).toBeVisible()
    await expect(page.getByText('Hozircha maqsadlar yoʻq')).toBeVisible()

    // Пополнения — уже учтённые расходы месяца, поэтому остаются в бюджете.
    await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()
    await expect(page.getByRole('link', { name: /Toʻy.*Jamgʻarma.*100 000 soʻm/ })).toBeVisible()
  })

  test('returns a deleted goal when deletion is undone', async ({ page }) => {
    await page.goto('/')
    await createGoal(page, 'Toʻy', '1000000')
    await page.getByRole('link', { name: /Toʻy/ }).click()

    await page.getByRole('button', { name: 'Maqsadni oʻchirish' }).click()
    await expect(page.getByText('Hozircha maqsadlar yoʻq')).toBeVisible()

    await undoIn(page, 'Maqsad oʻchirildi')
    await expect(page.getByRole('link', { name: /Toʻy/ })).toBeVisible()
  })

  test('switches budget months but never into the future', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()
    const title = page.getByRole('heading', { level: 1 })
    const next = page.getByRole('button', { name: 'Keyingi oy' })
    // textContent() не ждёт: сначала нужен экран бюджета, иначе прочитается заголовок главного экрана.
    await expect(next).toBeDisabled()
    const currentMonth = await title.textContent()

    await page.getByRole('button', { name: 'Oldingi oy' }).click()
    await expect(title).not.toHaveText(currentMonth ?? '')

    await next.click()

    await expect(title).toHaveText(currentMonth ?? '')
    await expect(next).toBeDisabled()
  })

  test('adds an operation to a past month and returns to that month', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation').getByRole('link', { name: 'Byudjet' }).click()
    const title = page.getByRole('heading', { level: 1 })
    // textContent() не ждёт: сначала нужен экран бюджета.
    await expect(page.getByRole('button', { name: 'Keyingi oy' })).toBeDisabled()
    const currentMonth = await title.textContent()
    await page.getByRole('button', { name: 'Oldingi oy' }).click()
    await expect(title).not.toHaveText(currentMonth ?? '')
    const pastMonth = await title.textContent()

    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
    await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('150000')
    await page.getByRole('button', { name: 'Saqlash' }).click()

    await expect(title).toHaveText(pastMonth ?? '')
    await expect(page.getByRole('link', { name: /150 000 soʻm/ })).toBeVisible()
  })

  test('completes a lesson and shows its score on the lessons list', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation').getByRole('link', { name: 'Darslar' }).click()
    // Сначала нужен экран уроков: иначе первой ссылкой в main оказалась бы ссылка главного экрана.
    await expect(page.getByRole('heading', { level: 1, name: 'Darslar' })).toBeVisible()

    await page.getByRole('main').getByRole('link').first().click()
    await page.getByRole('button', { name: 'Testni boshlash' }).click()

    for (let i = 0; i < 3; i++) {
      await page.getByRole('main').getByRole('button').filter({ hasNotText: 'Orqaga' }).first().click()
      await page.getByRole('button', { name: i === 2 ? 'Natijani koʻrish' : 'Keyingi savol' }).click()
    }

    await expect(page.getByRole('heading', { level: 2, name: /3 tadan \d/ })).toBeVisible()

    await page.getByRole('button', { name: 'Darslarga' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Darslar' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link').first()).toContainText(/3 tadan \d/)
  })

  // Урок выбран по записанному долгу; после зачёта данные больше ничего не подсказывают, и следующий — первый в списке.
  test('offers a lesson about the added debt and then the next one', async ({ page }) => {
    await page.goto('/')
    await submitDebt(page, 'Mikromoliya', { type: 'Mikroqarz' })
    await page.getByRole('link', { name: /Mikroqarz: narxi va shartlari.*Mikroqarz yozdingiz/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Mikroqarz: narxi va shartlari' })).toBeVisible()

    await page.getByRole('button', { name: 'Testni boshlash' }).click()
    await page.getByRole('button', { name: '2,5 mln soʻm' }).click()
    await page.getByRole('button', { name: 'Keyingi savol' }).click()
    await page.getByRole('button', { name: 'Faqat oʻtgan yarim yil uchun' }).click()
    await page.getByRole('button', { name: 'Keyingi savol' }).click()
    await page.getByRole('button', { name: 'Yoʻq, bu taqiqlangan' }).click()
    await page.getByRole('button', { name: 'Natijani koʻrish' }).click()
    await expect(page.getByRole('heading', { level: 2, name: '3 tadan 3' })).toBeVisible()

    // Итог не принимает нажатие сразу после показа (STEP_PAUSE_MS в LessonQuiz), поэтому оно повторяется.
    await expect(async () => {
      await page.getByRole('button', { name: 'Keyingi dars' }).click({ timeout: 1000 })
      await expect(page.getByRole('heading', { level: 1, name: 'Byudjet va 50/30/20 qoidasi' })).toBeVisible({
        timeout: 1000,
      })
    }).toPass()

    await page.getByRole('button', { name: 'Orqaga' }).click()
    await expect(page.getByRole('link', { name: /Byudjet va 50\/30\/20 qoidasi/ })).toBeVisible()
    await expect(page.getByText('Mikroqarz yozdingiz')).toBeHidden()
  })

  test('resets user data from the settings', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Operatsiya qoʻshish' }).click()
    await page.getByRole('textbox', { name: 'Summa, soʻm' }).fill('1250000')
    await page.getByRole('button', { name: 'Saqlash' }).click()

    await deleteAllData(page)

    await expect(page.getByText('1 250 000 soʻm', { exact: true })).toBeHidden()

    await page.reload()
    // Приложение отрисовывается после чтения хранилища: без ожидания заголовка проверка прошла бы до отрисовки.
    await expect(page.getByRole('heading', { level: 1, name: 'Tilla' })).toBeVisible()
    await expect(page.getByText('1 250 000 soʻm', { exact: true })).toBeHidden()
  })

  // Черновые расчёты живут, пока открыто приложение, и на устройстве не сохраняются: удаление всех данных их
  // не очищает (AGENTS.md, «Данные»).
  test('keeps calculator drafts after all data is deleted', async ({ page }) => {
    await page.goto('/')
    await calculateInstallment(page)
    await page.getByRole('navigation').getByRole('link', { name: 'Asosiy' }).click()

    await deleteAllData(page)

    await page.getByRole('navigation').getByRole('link', { name: 'Hisoblar' }).click()
    await expect(page.getByRole('tab', { name: 'Nasiya' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('textbox', { name: 'Naqd narx, soʻm' })).toHaveValue('3 000 000')
    await expect(page.getByRole('textbox', { name: 'Oylik toʻlov, soʻm' })).toHaveValue('300 000')
  })

  // То же с суммой сверх платежей в подсказке, какой долг гасить первым: она видна снова, когда долгов опять два.
  test('keeps the extra amount of the payoff advice after all data is deleted', async ({ page }) => {
    const extra = page.getByRole('textbox', { name: 'Oylik toʻlovlarga qoʻshimcha, soʻm' })
    const addTwoDebts = async () => {
      await createDebt(page, 'Bank')
      await page.getByRole('link', { name: 'Qarzlarga' }).click()
      await submitDebt(page, 'Mikromoliya', { rate: '24' })
    }
    await page.goto('/')
    await addTwoDebts()
    await extra.fill('1000000')
    await page.getByRole('button', { name: 'Orqaga' }).click()

    await deleteAllData(page)

    await expect(page.getByRole('link', { name: 'Qarzlarga' })).toHaveCount(0)
    await addTwoDebts()
    await expect(extra).toHaveValue('1 000 000')
  })
})
