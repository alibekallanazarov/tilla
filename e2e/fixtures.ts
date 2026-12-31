import { test as base, expect } from '@playwright/test'

// Тест, в котором ошибки страницы ожидаемы (например, сбой загрузки чанка), помечается этой аннотацией. Нарушение
// Content Security Policy валит и его.
export const EXPECTS_PAGE_ERRORS = { description: 'Ошибки страницы ожидаемы', type: 'expects-page-errors' }

// Начало сообщения о нарушении политики, которое пишет в консоль скрипт фикстуры.
const CSP_PREFIX = 'CSP: '

// test с автоматической фикстурой (https://playwright.dev/docs/test-fixtures#automatic-fixtures): каждый тест падает,
// если на странице было необработанное исключение, console.error или нарушение Content Security Policy. Экран без
// ошибок в консоли — часть сценария.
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

      // E2E идут на production-сборке с CSP (tooling/vite/content-security-policy.ts): нарушение значит, что код
      // делает то, что политика запрещает. Например, Zod без настройки jitless (src/app/entrypoint/zodConfig.ts)
      // пробует new Function. Chromium сам пишет в консоль не каждое нарушение, поэтому это делает скрипт; он задан
      // строкой: в типах e2e нет DOM.
      await page.addInitScript({
        content: `
          document.addEventListener('securitypolicyviolation', (event) => {
            console.error('${CSP_PREFIX}' + event.violatedDirective)
          })
        `,
      })

      await use(undefined)

      const expectsErrors = testInfo.annotations.some(({ type }) => type === EXPECTS_PAGE_ERRORS.type)
      expect(expectsErrors ? errors.filter((error) => error.startsWith(CSP_PREFIX)) : errors).toStrictEqual([])
    },
    { auto: true },
  ],
})

export { expect }
