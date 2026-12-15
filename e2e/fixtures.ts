import { test as base, expect } from '@playwright/test'

// Тест, в котором ошибки страницы ожидаемы (например, сбой загрузки чанка), помечается этой аннотацией.
export const EXPECTS_PAGE_ERRORS = { description: 'Ошибки страницы ожидаемы', type: 'expects-page-errors' }

// test с автоматической фикстурой (https://playwright.dev/docs/test-fixtures#automatic-fixtures): каждый тест падает,
// если на странице было необработанное исключение или console.error. Экран без ошибок в консоли — часть сценария.
export const test = base.extend<{ failOnPageErrors: undefined }>({
  failOnPageErrors: [
    async ({ page }, use, testInfo) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') {
          errors.push(message.text())
        }
      })

      await use(undefined)

      if (!testInfo.annotations.some(({ type }) => type === EXPECTS_PAGE_ERRORS.type)) {
        expect(errors).toStrictEqual([])
      }
    },
    { auto: true },
  ],
})

export { expect }
