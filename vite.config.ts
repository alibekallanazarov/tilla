/// <reference types="vitest/config" />
// Дополнение: ссылка на типы Vitest добавляет в defineConfig из vite поле test: Vitest читает настройки тестов
// из этого же файла, поэтому тесты используют те же плагины и алиасы, что и приложение.
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig, type Plugin } from 'vite'

// https://vite.dev/config/
// Основа — конфигурация шаблона Vite React + TypeScript (plugins: [react()]).
// Пометка «Дополнение:» означает, что этого нет в шаблоне (если добавлен целый блок, пометка над ним относится
// и к вложенным настройкам); остальные комментарии описывают настройки из шаблона.

// Дополнение: Content Security Policy только для production-сборки (dev-серверу нужны inline-скрипты HMR).
// Сборка публикуется на Vercel готовой (vercel deploy --prebuilt), без своих HTTP-заголовков, поэтому политика
// передаётся через <meta>. frame-ancestors в <meta> не действует и заголовком не задаётся намеренно: Telegram
// не публикует адреса клиентов, которые встраивают мини-приложение (README, «Безопасность»).
// style-src 'unsafe-inline' нужен атрибутам style: через них React Aria позиционирует бегунки слайдеров
// и всплывающие элементы, а Telegram задаёт свои стили.
const CONTENT_SECURITY_POLICY = [
  "base-uri 'none'",
  "connect-src 'self'",
  "default-src 'self'",
  "form-action 'none'",
  "img-src 'self'",
  "object-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
].join('; ')

// Дополнение: плагин добавляет <meta> с политикой первым элементом <head> собранного index.html.
function contentSecurityPolicy(): Plugin {
  return {
    apply: 'build',
    name: 'content-security-policy',
    transformIndexHtml: () => [
      {
        attrs: { content: CONTENT_SECURITY_POLICY, 'http-equiv': 'Content-Security-Policy' },
        injectTo: 'head-prepend',
        tag: 'meta',
      },
    ],
  }
}

export default defineConfig({
  // Дополнение: production-сборка: встраивание ресурсов, порог размера чанков и деление на чанки.
  build: {
    // Дополнение: ресурсы не встраиваются как data: URI: политика выше разрешает шрифты только с 'self',
    // а небольшие подмножества шрифта иначе попали бы в CSS и были бы заблокированы.
    assetsInlineLimit: 0,
    // Дополнение: порог предупреждения о размере чанка, кБ (по умолчанию 500). Общий vendor-чанк (около 520 кБ,
    // 165 кБ gzip) собирает то, что нужно при запуске: React Aria для HeroUI, SDK Telegram и Zod, которым
    // сторы проверяют сохранённые данные до первого рендера. Деление на части не уменьшит загрузку при запуске.
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // React и React DOM отделены от остальных зависимостей, чтобы общий vendor не забирал эти модули.
            {
              name: 'react-vendor',
              // Более высокий приоритет назначает совпавшим модулям группу React раньше общей vendor-группы.
              priority: 20,
              // Совпадение ограничено пакетами react и react-dom, без пакетов с похожим префиксом. Их зависимости
              // (scheduler) попадают в группу вместе с ними: includeDependenciesRecursively по умолчанию true.
              test: /node_modules[\\/]react(?:-dom)?(?:[\\/]|$)/,
            },
            // Общий vendor-чанк — зависимости из node_modules, нужные при первой загрузке страницы.
            {
              name: 'vendor',
              // Приоритет ниже специализированных групп оставляет их совпадениям преимущество.
              priority: 10,
              // Только модули, которые статически импортирует точка входа приложения или её зависимости:
              // зависимости, нужные лишь ленивым маршрутам (поля, списки и слайдеры HeroUI),
              // остаются в их чанках и не грузятся на каждой странице.
              tags: ['$initial'],
              // Настройка Zod — тоже сюда: модуль входного чанка выполняется после общих чанков, которые вход
              // импортирует (документация Rolldown, strictExecutionOrder), а схемы создаются в них при загрузке.
              // В vendor-чанке настройка выполняется сразу после Zod, до любой схемы.
              test: /node_modules|(?:zodConfig\.ts$)/,
            },
            // Общей группы для модулей нескольких ленивых маршрутов (common) нет намеренно: она собрала бы поля,
            // списки и слайдеры HeroUI в один чанк, который точка входа загружала бы при запуске.
            // Без неё Rolldown сам делит общий код маршрутов на небольшие чанки, и они грузятся при переходе.
          ],
        },
      },
    },
  },
  plugins: [
    // Дополнение: дерево маршрутов генерируется, а маршруты делятся на чанки. Плагин должен стоять перед react(),
    // иначе разделение маршрутов на чанки не сработает.
    // Пути маршрутов плагин берёт из tsr.config.json, общего с CLI `tsr generate` (pnpm run routes:generate).
    // JSON не поддерживает комментарии, поэтому они пояснены здесь:
    // - generatedRouteTree: дерево маршрутов генерируется рядом с конфигурацией роутера в src/app/router;
    // - routesDirectory: файловые маршруты лежат в слое app (src/app/routes), а не в src/routes по умолчанию.
    tanstackRouter({
      // Компоненты маршрутов выносятся в отдельные чанки, которые загружаются при переходе.
      autoCodeSplitting: true,
    }),
    // Компиляция JSX и Fast Refresh для React.
    react(),
    // Дополнение: Tailwind CSS v4 через Vite-плагин.
    tailwindcss(),
    // Дополнение: Content Security Policy в production-сборке.
    contentSecurityPolicy(),
  ],
  // Дополнение: порт pnpm run preview совпадает с dev-сервером.
  preview: {
    port: 3000,
  },
  resolve: {
    // Дополнение: алиасы берутся из paths в tsconfig, чтобы не дублировать их здесь.
    tsconfigPaths: true,
  },
  // Дополнение: dev-сервер на порту 3000. Доступен только с этой машины (localhost);
  // для доступа из сети — pnpm run dev --host.
  server: {
    port: 3000,
  },
  // Дополнение: настройки Vitest.
  test: {
    coverage: {
      // Объявления типов и сгенерированное дерево маршрутов в покрытии не учитываются;
      // файлы тестов Vitest исключает сам.
      exclude: [
        'src/**/*.d.ts',
        'src/app/router/generatedRouteTree.ts',
        // Плагин TanStack преобразует объявления файловых маршрутов;
        // ветки V8 в сгенерированной обёртке не сопоставлены с исходниками.
        'src/app/routes/**/*.tsx',
      ],
      // Покрытие считается по всем исходникам, а не только по импортированным в тестах, чтобы видеть непокрытые
      // файлы.
      include: ['src/**/*.{ts,tsx}'],
    },
    // Перед каждым тестом моки сбрасываются до реализации, переданной в vi.fn(impl), чтобы mockReturnValue
    // из одного теста не влиял на следующие: restoreMocks касается только vi.spyOn,
    // а clearMocks — только истории вызовов. Сбрасываются и mockImplementation/mockReturnValue,
    // заданные в фабрике vi.mock: там реализация передаётся в vi.fn(() => …).
    mockReset: true,
    // Два набора тестов; оба наследуют плагины, алиасы и общие настройки test из этого файла.
    projects: [
      {
        // Зависимости для браузера собираются заранее. Иначе, если кеш Vite уже есть, а новый тест импортирует
        // зависимость впервые, Vite пересобирает её и перезагружает страницу: первый запуск теста падает
        // с «Vite unexpectedly reloaded a test». Такие зависимости добавляются сюда.
        // vitest-browser-react указан явно: setup-файл импортирует только vitest-browser-react/pure,
        // а render из основного входа нужен почти каждому тесту.
        optimizeDeps: {
          include: [
            '@heroui/react',
            '@tanstack/react-router',
            '@tanstack/react-router-devtools',
            'clsx',
            'react-dom/client',
            'tailwind-merge',
            'vitest-browser-react',
          ],
        },
        test: {
          // Компоненты рендерятся в настоящем Chromium через Playwright, а не в эмуляции DOM.
          browser: {
            enabled: true,
            // Без окна браузера: по умолчанию headless включён только в CI,
            // а локально, в pre-commit и у ИИ-агента окно мешает.
            headless: true,
            instances: [{ browser: 'chromium' }],
            provider: playwright(),
            // Скриншоты page.screenshot() сохраняются в игнорируемый git каталог,
            // а не в __screenshots__ рядом с тестом: там лежат эталоны toMatchScreenshot,
            // которые хранятся в репозитории. Скриншоты упавших тестов
            // Vitest сам кладёт в attachmentsDir (.vitest/attachments), эта опция на них не влияет.
            screenshotDirectory: '.vitest/screenshots',
          },
          // Сюда попадают только тесты с суффиксом .browser.test.
          include: ['src/**/*.browser.test.{ts,tsx}'],
          name: 'browser',
          // Стили приложения, StrictMode для render из vitest-browser-react, язык интерфейса и очистка localStorage.
          setupFiles: ['./vitest.browser.setup.ts'],
        },
      },
      {
        test: {
          // Тесты браузерного набора сюда не попадают.
          exclude: ['src/**/*.browser.test.{ts,tsx}'],
          // Логика без DOM (функции, сторы, мапперы) быстро выполняется в Node.js.
          include: ['src/**/*.test.{ts,tsx}'],
          name: 'unit',
        },
      },
    ],
    // Перед каждым тестом шпионы vi.spyOn снимаются, чтобы они не влияли на следующие тесты.
    restoreMocks: true,
    // Общий setup обоих наборов: setupFiles наборов выполняются после него. Сбрасывает фальшивые таймеры.
    setupFiles: ['./vitest.setup.ts'],
    // Перед каждым тестом сбрасываются подмены vi.stubEnv.
    unstubEnvs: true,
    // Перед каждым тестом сбрасываются подмены vi.stubGlobal.
    unstubGlobals: true,
  },
})
