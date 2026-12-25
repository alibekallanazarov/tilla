import vitest from '@vitest/eslint-plugin'
import { defineConfig } from 'eslint/config'
import globals from 'globals'

import { nodeProtocolImports } from './code.js'

// Дополнение: глобальные объекты, которые есть только в браузере, а в Node.js отсутствуют (document, window и т. п.).
// localStorage и sessionStorage в globals.node есть, но это не хранилище браузера: первое без флага
// --localstorage-file равно undefined, второе живёт в памяти процесса.
const browserOnlyGlobals = [
  ...Object.keys(globals.browser).filter((name) => !(name in globals.node)),
  'localStorage',
  'sessionStorage',
]

// Дополнение: правила для тестов Vitest, их setup-файлов и e2e-тестов Playwright.
export const tests = defineConfig([
  {
    // Тесты проверяются по рекомендованным правилам Vitest.
    extends: [vitest.configs.recommended],
    // Правила для тестов действуют только для файлов тестов.
    files: ['**/*.test.{ts,tsx}'],
    // Правила против ошибок, типичных для тестов, написанных ИИ
    // (https://vitest.dev/guide/learn/writing-tests-with-ai).
    rules: {
      // toBeDefined проходит почти для любого результата и даёт ложную уверенность; проверяется конкретное значение.
      'vitest/no-restricted-matchers': [
        'error',
        { toBeDefined: 'Нужна проверка конкретного значения (toBe, toBeTypeOf, toMatchObject, toStrictEqual).' },
      ],
      // vi.mock(import('./module')) вместо строкового пути: проверяются путь и типы,
      // переименование файла обновляет мок.
      'vitest/prefer-import-in-mock': 'error',
    },
  },
  {
    // Моки, шпионы и подмены Vitest сбрасывает сам перед каждым тестом (mockReset, restoreMocks, unstubEnvs
    // и unstubGlobals в tooling/vite/test.ts), поэтому ручной сброс в тестах и setup-файлах лишний.
    files: ['**/*.test.{ts,tsx}', 'vitest*.setup.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          message: 'Историю вызовов моков очищает mockReset в tooling/vite/test.ts.',
          object: 'vi',
          property: 'clearAllMocks',
        },
        {
          message: 'Реализации моков сбрасывает mockReset в tooling/vite/test.ts.',
          object: 'vi',
          property: 'resetAllMocks',
        },
        {
          message: 'Шпионы восстанавливает restoreMocks в tooling/vite/test.ts.',
          object: 'vi',
          property: 'restoreAllMocks',
        },
        {
          message: 'Подмены vi.stubEnv снимает unstubEnvs в tooling/vite/test.ts.',
          object: 'vi',
          property: 'unstubAllEnvs',
        },
        {
          message: 'Подмены vi.stubGlobal снимает unstubGlobals в tooling/vite/test.ts.',
          object: 'vi',
          property: 'unstubAllGlobals',
        },
        // Сброс отдельного мока: тот же сброс перед каждым тестом. Историю до действия заменяет число вызовов,
        // запомненное перед ним.
        { message: 'Историю вызовов моков очищает mockReset в tooling/vite/test.ts.', property: 'mockClear' },
        { message: 'Реализации моков сбрасывает mockReset в tooling/vite/test.ts.', property: 'mockReset' },
        { message: 'Шпионы восстанавливает restoreMocks в tooling/vite/test.ts.', property: 'mockRestore' },
      ],
    },
  },
  {
    // Если фикстура принимает второй параметр, Vitest требует, чтобы первый был деструктуризацией,
    // даже пустой: ({}, { onCleanup }) => ….
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
    },
  },
  {
    // В e2e-тестах ошибки страницы ловит автоматическая фикстура из e2e/fixtures.ts; с test из
    // @playwright/test тест прошёл бы при ошибках в консоли.
    files: ['e2e/**/*.spec.ts'],
    rules: {
      // Значение правила заменяет общее, поэтому запрет импортов без node: повторён.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            ...nodeProtocolImports,
            {
              importNames: ['expect', 'test'],
              message: "В e2e-тестах expect и test импортируются из './fixtures.ts': фикстура ловит ошибки страницы.",
              name: '@playwright/test',
            },
          ],
        },
      ],
    },
  },
  {
    // Unit-тесты выполняются в Node.js без DOM, а tsc проверяет их с типами DOM из tsconfig.app.json,
    // поэтому обращение к браузерным объектам ловится здесь, а не падением теста при запуске.
    files: ['**/*.test.{ts,tsx}'],
    // Browser-тесты выполняются в Chromium, браузерные объекты им доступны.
    ignores: ['**/*.browser.test.{ts,tsx}'],
    rules: {
      // Браузерные глобальные объекты запрещены; тест с DOM должен называться *.browser.test.{ts,tsx}.
      'no-restricted-globals': [
        'error',
        {
          // И через globalThis: globalThis.localStorage в Node.js тоже равен undefined.
          checkGlobalObject: true,
          globals: browserOnlyGlobals.map((name) => ({
            message: 'В Node.js этого объекта нет: тест с DOM называется *.browser.test.{ts,tsx}.',
            name,
          })),
        },
      ],
    },
  },
])
