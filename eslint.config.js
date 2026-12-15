import { builtinModules } from 'node:module'
import path from 'node:path'

import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import pluginRouter from '@tanstack/eslint-plugin-router'
import vitest from '@vitest/eslint-plugin'
import eslintConfigPrettier from 'eslint-config-prettier'
import jsonc from 'eslint-plugin-jsonc'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import perfectionist from 'eslint-plugin-perfectionist'
import reactDom from 'eslint-plugin-react-dom'
import reactHooks from 'eslint-plugin-react-hooks'
import { reactRefresh } from 'eslint-plugin-react-refresh'
import reactX from 'eslint-plugin-react-x'
import sonarjs from 'eslint-plugin-sonarjs'
import yml from 'eslint-plugin-yml'
import { defineConfig, globalIgnores, includeIgnoreFile } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Дополнение: глобальные объекты, которые есть только в браузере, а в Node.js отсутствуют (document, window и т. п.).
const browserOnlyGlobals = Object.keys(globals.browser).filter((name) => !(name in globals.node))

// Дополнение: встроенные модули Node.js импортируются с префиксом node: (node:path), как рекомендует документация
// Node.js. Имена берутся из builtinModules; модули, доступные только с префиксом (node:test и т. п.), уже с ним.
const nodeProtocolImports = builtinModules
  .filter((name) => !name.startsWith('node:'))
  .map((name) => ({ message: `Встроенный модуль импортируется с префиксом: 'node:${name}'.`, name }))

// Дополнение: компонент с именем объявляется функцией (function Card() {}), как в документации React,
// а не стрелочной функцией в константе. Именем компонента считается имя с заглавной буквы.
const namedComponentFunction = {
  message: 'Компонент с именем объявляется функцией: function Name() {}.',
  selector: 'VariableDeclarator[id.name=/^[A-Z]/] > :matches(ArrowFunctionExpression, FunctionExpression)',
}

// Дополнение: ключи и значения массивов в JSON и YAML сортируются в естественном порядке без учёта регистра,
// как Perfectionist в JS/TS.
const sortOrder = { caseSensitive: false, natural: true }
// Дополнение: этот порядок для всех путей файла.
const sortEverywhere = { order: sortOrder, pathPattern: '.*' }

// Дополнение: классы подписи, описания и ошибки полей HeroUI как отдельное слово в className.
const heroUiFieldClasses = String.raw`/(^|\s)(description|error-message|field-error|label)(\s|$)/`

// Основа — ESLint-конфигурация Vite React + TypeScript; ниже добавлены плагины и проверка с учётом типов.
// Пометка «Дополнение:» означает, что этого нет в шаблоне Vite (если добавлен целый блок, пометка над ним относится
// и к вложенным настройкам); остальные комментарии описывают настройки из шаблона.
export default defineConfig([
  // Дополнение: ESLint, в отличие от Prettier, не читает .gitignore сам, поэтому те же файлы исключены здесь
  // (в том числе dist из шаблона Vite, отчёты покрытия Vitest, отчёты и артефакты Playwright).
  includeIgnoreFile(path.join(import.meta.dirname, '.gitignore')),
  // Дополнение: генерируемое дерево маршрутов, каталоги скиллов (скрипты скопированных скиллов HeroUI не правятся;
  // в собственном скилле audit только Markdown, его проверяет Prettier) и lockfile (его формат задаёт pnpm)
  // исключены, как в .prettierignore.
  globalIgnores(['**/generatedRouteTree.ts', '.agents/skills', '.claude/skills', 'pnpm-lock.yaml']),
  // Дополнение: базовые правила ESLint действуют для всех файлов, а не только для TS, чтобы проверялись и JS-конфиги.
  js.configs.recommended,
  {
    // Дополнение: JS-файлы в проекте — конфигурации инструментов, они выполняются в Node.js.
    files: ['**/*.{cjs,js,mjs}'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    // Дополнение: правила ядра ESLint для единого стиля JS и TS, которых нет в recommended-пресетах. С Prettier они
    // не конфликтуют: eslint-config-prettier их не отключает.
    files: ['**/*.{cjs,js,mjs,ts,tsx}'],
    rules: {
      // Дополнение: тело стрелочной функции из одного return пишется выражением: () => value.
      'arrow-body-style': 'error',
      // Дополнение: строгое сравнение (=== и !==): нестрогое неявно приводит типы.
      eqeqeq: 'error',
      // Дополнение: встроенные модули Node.js — только с префиксом node: (см. nodeProtocolImports).
      'no-restricted-imports': ['error', { paths: nodeProtocolImports }],
      // Дополнение: ключ из литерала пишется без квадратных скобок: { a: 1 }, а не { ['a']: 1 }.
      'no-useless-computed-key': 'error',
      // Дополнение: переменные объявляются через const и let, а не var (в TS это включает и typescript-eslint).
      'no-var': 'error',
      // Дополнение: сокращённая запись свойств и методов объекта: { value }, а не { value: value }.
      'object-shorthand': 'error',
      // Дополнение: колбэки — стрелочные функции, а не function-выражения.
      'prefer-arrow-callback': 'error',
      // Дополнение: переменная, которой ничего не присваивается повторно, объявляется через const.
      'prefer-const': 'error',
      // Дополнение: строки с подстановками — шаблонные литералы, а не конкатенация через +.
      'prefer-template': 'error',
    },
  },
  {
    // Дополнение: стиль компонентов и JSX из документации React, как в ui-kit. Правила @stylistic для JSX не связаны
    // с форматированием, eslint-config-prettier их не отключает.
    files: ['**/*.tsx'],
    plugins: { '@stylistic': stylistic },
    rules: {
      // Дополнение: строковые пропсы и текст в JSX — без лишних фигурных скобок: title="Текст", а не title={'Текст'}.
      '@stylistic/jsx-curly-brace-presence': 'error',
      // Дополнение: элемент без дочерних элементов закрывается сам: <Card />, а не <Card></Card>.
      '@stylistic/jsx-self-closing-comp': 'error',
      // Дополнение: логический проп со значением true пишется без значения: <Input disabled />.
      '@stylistic/jsx-shorthand-boolean': 'error',
      // Дополнение: фрагменты — краткой записью <>…</>; Fragment пишется, только когда нужен key.
      '@stylistic/jsx-shorthand-fragment': 'error',
      // Дополнение: см. namedComponentFunction.
      'no-restricted-syntax': ['error', namedComponentFunction],
    },
  },
  // Дополнение: Perfectionist сортирует поддерживаемые конструкции в естественном порядке.
  perfectionist.configs['recommended-natural'],
  {
    rules: {
      // Дополнение: импорты и в JS, и в TS сортирует Prettier, поэтому конфликтующие правила выключены для обоих.
      'perfectionist/sort-imports': 'off',
      // Дополнение: именованные импорты тоже сортирует Prettier.
      'perfectionist/sort-named-imports': 'off',
    },
  },
  {
    // Дополнение: ключи lint-staged выполняются по очереди в порядке объявления (см. lint-staged.config.js),
    // поэтому они не сортируются.
    files: ['lint-staged.config.js'],
    rules: {
      'perfectionist/sort-objects': 'off',
    },
  },
  {
    // Дополнение: в конфигурациях инструментов сортируются и элементы массивов; в recommended это правило выключено.
    files: ['*.config.{js,ts}'],
    // Дополнение: команды lint-staged выполняются по порядку, поэтому этот файл не проверяется.
    ignores: ['lint-staged.config.js'],
    rules: {
      'perfectionist/sort-arrays': [
        'error',
        {
          type: 'natural',
          useConfigurationIf: {
            // Дополнение: проверяются только массивы, все элементы которых — литералы (например, строки).
            // Исключены массивы, где порядок меняет поведение: extends (следующий конфиг переопределяет
            // предыдущий), importOrder (порядок групп импортов), plugins (порядок подключения плагинов;
            // в Prettier prettier-plugin-tailwindcss должен быть последним) и setupFiles (выполняются по порядку).
            matchesAstSelector:
              'ArrayExpression' +
              ':not(:has(> :not(Literal)))' +
              ':not(Property[key.name="extends"] > ArrayExpression)' +
              ':not(Property[key.name="importOrder"] > ArrayExpression)' +
              ':not(Property[key.name="plugins"] > ArrayExpression)' +
              ':not(Property[key.name="setupFiles"] > ArrayExpression)',
          },
        },
      ],
    },
  },
  // Дополнение: доступность JSX-разметки проверяется по рекомендованным правилам jsx-a11y.
  jsxA11y.flatConfigs.recommended,
  // Дополнение: баги, уязвимости и запахи кода ищутся по рекомендованным правилам SonarJS.
  sonarjs.configs.recommended,
  {
    extends: [
      // Дополнение: вместо шаблонного recommended — строгие правила с учётом типов.
      tseslint.configs.strictTypeChecked,
      // Дополнение: читаемость TypeScript проверяется с учётом типов.
      tseslint.configs.stylisticTypeChecked,
      // Проверка хуков React и зависимостей эффектов.
      reactHooks.configs.flat.recommended,
      // Экспорты компонентов ограничены для корректной работы Fast Refresh в Vite.
      // Именованный импорт и вызов configs.vite() — как в README плагина.
      reactRefresh.configs.vite(),
      // Дополнение: React-компоненты проверяются с учётом TypeScript и информации о типах.
      reactX.configs['recommended-type-checked'],
      // Дополнение: проверка работы с DOM в React.
      reactDom.configs.recommended,
      // Дополнение: маршруты и чтение состояния роутера проверяются по рекомендованным правилам TanStack Router
      // для React с учётом типов (prefer-structural-sharing использует информацию о типах).
      pluginRouter.configs['flat/react-recommended-type-checked'],
    ],
    // Эти правила действуют только для файлов TypeScript и TSX.
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      // Глобальные объекты браузера разрешены во всех TS-файлах, включая vite.config.ts:
      // правило no-undef для TypeScript отключено typescript-eslint, необъявленные имена находит tsc.
      globals: globals.browser,
      parserOptions: {
        // Дополнение: для правил с учётом типов каждый файл получает ближайший tsconfig через сервис TypeScript,
        // как в редакторе.
        projectService: true,
        // Дополнение: tsconfig ищется относительно этой конфигурации, независимо от текущего каталога.
        tsconfigRootDir: import.meta.dirname,
      },
    },
    // Дополнение: recommended react-x включает копии правил react-hooks, и одна ошибка выдавалась дважды.
    // Копии выключены в react-x, а не в react-hooks (пресет disable-conflict-eslint-plugin-react-hooks):
    // recommended react-hooks шире (globals, immutability, refs). Исключения — purity и set-state-in-effect:
    // react-x находит больше (crypto.randomUUID() и new Date() в рендере, setState во вложенной функции эффекта).
    rules: {
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-x/error-boundaries': 'off',
      'react-x/exhaustive-deps': 'off',
      'react-x/rules-of-hooks': 'off',
      'react-x/set-state-in-render': 'off',
      'react-x/static-components': 'off',
      'react-x/unsupported-syntax': 'off',
      'react-x/use-memo': 'off',
    },
  },
  {
    // Дополнение: подписи, описания и ошибки — компоненты HeroUI (AGENTS.md, «UI: HeroUI v3»), а не их BEM-классы
    // на своей разметке: класс даёт только вид, без связей и ролей, которые ставит компонент.
    files: ['src/**/*.tsx'],
    rules: {
      // Значение правила заменяет общее, поэтому правило именованных компонентов повторено.
      'no-restricted-syntax': [
        'error',
        namedComponentFunction,
        {
          message: 'Описание, ошибка и подпись — компоненты Description, FieldError и Label из HeroUI.',
          selector: `JSXAttribute[name.name='className'] > Literal[value=${heroUiFieldClasses}]`,
        },
      ],
    },
  },
  {
    // Дополнение: тесты проверяются по рекомендованным правилам Vitest.
    extends: [vitest.configs.recommended],
    // Дополнение: правила для тестов действуют только для файлов тестов.
    files: ['**/*.test.{ts,tsx}'],
    // Дополнение: правила против ошибок, типичных для тестов, написанных ИИ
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
    // Дополнение: моки, шпионы и подмены Vitest сбрасывает сам перед каждым тестом (mockReset, restoreMocks,
    // unstubEnvs и unstubGlobals в vite.config.ts), поэтому ручной сброс в тестах и setup-файлах лишний.
    files: ['**/*.test.{ts,tsx}', 'vitest*.setup.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          message: 'Историю вызовов моков очищает mockReset в vite.config.ts.',
          object: 'vi',
          property: 'clearAllMocks',
        },
        { message: 'Реализации моков сбрасывает mockReset в vite.config.ts.', object: 'vi', property: 'resetAllMocks' },
        { message: 'Шпионы восстанавливает restoreMocks в vite.config.ts.', object: 'vi', property: 'restoreAllMocks' },
        { message: 'Подмены vi.stubEnv снимает unstubEnvs в vite.config.ts.', object: 'vi', property: 'unstubAllEnvs' },
        {
          message: 'Подмены vi.stubGlobal снимает unstubGlobals в vite.config.ts.',
          object: 'vi',
          property: 'unstubAllGlobals',
        },
        // Сброс отдельного мока: тот же сброс перед каждым тестом. Историю до действия заменяет число вызовов,
        // запомненное перед ним.
        { message: 'Историю вызовов моков очищает mockReset в vite.config.ts.', property: 'mockClear' },
        { message: 'Реализации моков сбрасывает mockReset в vite.config.ts.', property: 'mockReset' },
        { message: 'Шпионы восстанавливает restoreMocks в vite.config.ts.', property: 'mockRestore' },
      ],
    },
  },
  {
    // Дополнение: если фикстура принимает второй параметр, Vitest требует, чтобы первый был деструктуризацией,
    // даже пустой: ({}, { onCleanup }) => ….
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
    },
  },
  {
    // Дополнение: в e2e-тестах ошибки страницы ловит автоматическая фикстура из e2e/fixtures.ts; с test из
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
    // Дополнение: unit-тесты выполняются в Node.js без DOM, а tsc проверяет их с типами DOM из tsconfig.app.json,
    // поэтому обращение к браузерным объектам ловится здесь, а не падением теста при запуске.
    files: ['**/*.test.{ts,tsx}'],
    // Дополнение: browser-тесты выполняются в Chromium, браузерные объекты им доступны.
    ignores: ['**/*.browser.test.{ts,tsx}'],
    rules: {
      // Дополнение: браузерные глобальные объекты запрещены; тест с DOM должен называться *.browser.test.{ts,tsx}.
      'no-restricted-globals': [
        'error',
        ...browserOnlyGlobals.map((name) => ({
          message: 'В Node.js этого объекта нет: тест с DOM называется *.browser.test.{ts,tsx}.',
          name,
        })),
      ],
    },
  },
  {
    // Дополнение: JSON проверяется по рекомендованным правилам строгого JSON, в том числе без комментариев:
    // .mcp.json, package.json и tsr.config.json читаются как строгий JSON.
    extends: [jsonc.configs['recommended-with-json']],
    files: ['**/*.json'],
    ignores: ['**/tsconfig*.json', '.vscode/*.json'],
  },
  {
    // Дополнение: tsconfig и настройки VS Code читаются как JSONC: в нём разрешены комментарии и завершающие запятые.
    extends: [jsonc.configs['recommended-with-jsonc']],
    files: ['**/*.jsonc', '**/tsconfig*.json', '.vscode/*.json'],
  },
  {
    // Дополнение: в JSON5 разрешён его синтаксис (комментарии, Infinity, шестнадцатеричные числа и т. п.).
    extends: [jsonc.configs['recommended-with-json5']],
    files: ['**/*.json5'],
  },
  // Дополнение: YAML проверяется по рекомендованным правилам.
  yml.configs.recommended,
  {
    // Дополнение: Perfectionist не проверяет JSON, поэтому порядок ключей и значений массивов в JSON проверяется здесь.
    files: ['**/*.json', '**/*.json5', '**/*.jsonc'],
    rules: {
      'jsonc/sort-array-values': [
        'error',
        {
          order: sortOrder,
          // Дополнение: не сортируются значения compilerOptions.paths (TypeScript перебирает их по порядку)
          // и args серверов в .mcp.json (npx принимает свои флаги только до имени пакета).
          pathPattern: String.raw`^(?!compilerOptions\.paths[.[]|mcpServers\b.*\.args$)`,
        },
      ],
      'jsonc/sort-keys': ['error', sortEverywhere],
    },
  },
  {
    // Дополнение: ключи верхнего уровня package.json — в порядке шаблона Vite (name, private, version, …),
    // вложенные (scripts, dependencies и т. д.) — по алфавиту.
    files: ['package.json'],
    rules: {
      'jsonc/sort-keys': ['error', { order: { type: 'ignore' }, pathPattern: '^$' }, sortEverywhere],
    },
  },
  {
    // Дополнение: compilerOptions разбиты пустыми строками на блоки, как в шаблоне Vite; сортировка — внутри блока.
    files: ['**/tsconfig*.json'],
    rules: {
      'jsonc/sort-keys': [
        'error',
        { allowLineSeparatedGroups: true, order: sortOrder, pathPattern: '^compilerOptions$' },
        sortEverywhere,
      ],
    },
  },
  {
    // Дополнение: Perfectionist не проверяет YAML, поэтому порядок ключей и элементов списков в YAML проверяется здесь.
    files: ['**/*.yaml', '**/*.yml'],
    rules: {
      'yml/sort-keys': ['error', sortEverywhere],
      'yml/sort-sequence-values': ['error', sortEverywhere],
    },
  },
  // Дополнение: правила форматирования, которые могут конфликтовать с Prettier, выключены.
  eslintConfigPrettier,
  // Дополнение: eslint-config-prettier не знает правил jsonc и yml, поэтому их правила форматирования выключают
  // prettier-конфиги самих плагинов.
  jsonc.configs.prettier,
  yml.configs.prettier,
  {
    // Дополнение: правила, которые eslint-config-prettier отключает, хотя с выбранными опциями они с Prettier
    // не конфликтуют; поэтому блок стоит после него.
    files: ['**/*.{cjs,js,mjs,ts,tsx}'],
    plugins: { '@stylistic': stylistic },
    rules: {
      // Дополнение: Prettier не переносит комментарии, строки и регулярные выражения, поэтому их длина проверяется
      // здесь. Длина совпадает с printWidth в Prettier; URL не разбить, поэтому строки с ним не проверяются.
      '@stylistic/max-len': ['error', { code: 120, ignoreUrls: true }],
      // Дополнение: тело условий и циклов всегда в фигурных скобках. Вариант по умолчанию 'all' не конфликтует
      // с Prettier: конфликтуют только 'multi-line' и 'multi-or-nest' (README eslint-config-prettier, раздел curly).
      curly: 'error',
    },
  },
])
