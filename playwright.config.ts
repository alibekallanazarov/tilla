import { defineConfig, devices } from '@playwright/test'

// Порт pnpm run preview для e2e-тестов: отдельный от dev-сервера (3000), чтобы тесты не подключились к нему.
const PORT = 4173
const BASE_URL = `http://localhost:${String(PORT)}`

// https://playwright.dev/docs/test-configuration
export default defineConfig({
  // В CI test.only запрещён: случайно оставленный, он отключил бы остальные тесты.
  forbidOnly: Boolean(process.env.CI),
  // Тесты одного файла тоже выполняются параллельно: каждый начинает с пустого хранилища.
  fullyParallel: true,
  // В CI зависший запуск останавливает сам Playwright, а не раннер: иначе не было бы HTML-отчёта. Час — значение из
  // документации (https://playwright.dev/docs/ci#global-timeout).
  globalTimeout: process.env.CI ? 60 * 60 * 1000 : undefined,
  // Один проект: Chromium с мобильным экраном. WebView Telegram на Android построен на Chromium.
  projects: [
    {
      name: 'mobile-chromium',
      use: {
        // Мини-приложение открывают на телефоне, поэтому проверяется мобильный экран.
        ...devices['Pixel 7'],
        // Локально можно указать браузер, установленный вне кеша Playwright.
        launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
      },
    },
  ],
  // В CI упавшие тесты отмечаются в pull request (github), а HTML-отчёт сохраняется как артефакт.
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // В CI упавший тест повторяется, чтобы отличить нестабильный тест от сломанного.
  retries: process.env.CI ? 2 : 0,
  // E2E-тесты лежат отдельно от src: их не подхватывает Vitest.
  testDir: './e2e',
  use: {
    // page.goto('/') открывает сервер preview.
    baseURL: BASE_URL,
    // Язык браузера пользователя из Узбекистана. На язык приложения он не влияет: вне Telegram без выбора
    // пользователя приложение открывается на узбекском (проверяет e2e/app.spec.ts).
    locale: 'uz-UZ',
    // Анимации завершаются мгновенно (приложение учитывает prefers-reduced-motion): тестам не нужны ожидания.
    reducedMotion: 'reduce',
    // Трассировка записывается только при первом повторе упавшего теста.
    trace: 'on-first-retry',
  },
  // Тесты идут по production-сборке: Playwright сам собирает приложение и запускает pnpm run preview.
  webServer: {
    command: `pnpm run build && pnpm run preview --port ${String(PORT)} --strictPort`,
    // Локально используется уже запущенный сервер, в CI всегда запускается новый.
    reuseExistingServer: !process.env.CI,
    // Сервер ожидается вместе со сборкой (проверка типов и vite build): 60 секунд по умолчанию на медленном
    // раннере CI может не хватить.
    timeout: 120_000,
    // Тесты начинаются, когда этот адрес отвечает.
    url: BASE_URL,
  },
  // В CI один воркер, как рекомендует документация Playwright (https://playwright.dev/docs/ci): стабильность
  // и воспроизводимость важнее скорости, а повторы не маскируют тесты, нестабильные при параллельном запуске.
  workers: process.env.CI ? 1 : undefined,
})
