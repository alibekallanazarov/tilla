import { builtinModules } from 'node:module'
import path from 'node:path'

import js from '@eslint/js'
import stylistic from '@stylistic/eslint-plugin'
import pluginRouter from '@tanstack/eslint-plugin-router'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import perfectionist from 'eslint-plugin-perfectionist'
import reactDom from 'eslint-plugin-react-dom'
import reactHooks from 'eslint-plugin-react-hooks'
import { reactRefresh } from 'eslint-plugin-react-refresh'
import reactX from 'eslint-plugin-react-x'
import sonarjs from 'eslint-plugin-sonarjs'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Дополнение: встроенные модули Node.js импортируются с префиксом node: (node:path), как рекомендует документация
// Node.js. Имена берутся из builtinModules; модули, доступные только с префиксом (node:test и т. п.), уже с ним.
// Список нужен и tests.js: там значение no-restricted-imports заменяет общее.
export const nodeProtocolImports = builtinModules
  .filter((name) => !name.startsWith('node:'))
  .map((name) => ({ message: `Встроенный модуль импортируется с префиксом: 'node:${name}'.`, name }))

// Дополнение: компонент с именем объявляется функцией (function Card() {}), как в документации React,
// а не стрелочной функцией в константе. Именем компонента считается имя с заглавной буквы.
const namedComponentFunction = {
  message: 'Компонент с именем объявляется функцией: function Name() {}.',
  selector: 'VariableDeclarator[id.name=/^[A-Z]/] > :matches(ArrowFunctionExpression, FunctionExpression)',
}

// Дополнение: классы подписи, описания и ошибки полей HeroUI как отдельное слово в className.
const heroUiFieldClasses = String.raw`/(^|\s)(description|error-message|field-error|label)(\s|$)/`

// Дополнение: Tailwind убирает маркеры списков, и VoiceOver перестаёт называть их списками. Роль это возвращает
// (tailwindcss.com/docs/preflight, «Lists are unstyled»).
const unstyledList = {
  message: 'Список без маркеров получает role="list": без роли VoiceOver не называет его списком.',
  selector: 'JSXOpeningElement[name.name=/^[ou]l$/]:not(:has(> JSXAttribute[name.name="role"]))',
}

// Дополнение: области нажатия — 44px (AGENTS.md, «Тема»): у кнопки HeroUI это size="lg", у ссылки со стилями
// кнопки — size: 'lg' в buttonVariants.
const buttonSize = [
  {
    message: 'Кнопка получает size="lg": область нажатия 44px.',
    selector: 'JSXOpeningElement[name.name="Button"]:not(:has(> JSXAttribute[name.name="size"][value.value="lg"]))',
  },
  {
    message: "Ссылка со стилями кнопки получает size: 'lg': область нажатия 44px.",
    selector: 'CallExpression[callee.name="buttonVariants"]:not(:has(Property[key.name="size"][value.value="lg"]))',
  },
]

// Дополнение: дата — три списка DatePickerField или два MonthPickerField (AGENTS.md, «UI: HeroUI v3»). Нативное поле
// даты не следует языку приложения, а у Calendar и DatePicker HeroUI нет узбекских строк.
const dateField = [
  {
    message: 'Дата — DatePickerField или MonthPickerField: нативное поле даты не следует языку приложения.',
    selector: 'JSXAttribute[name.name="type"][value.value=/^(date|datetime-local|month|week)$/]',
  },
  {
    message: 'Дата — DatePickerField или MonthPickerField: узбекских строк у Calendar и DatePicker HeroUI нет.',
    selector:
      'ImportDeclaration[source.value="@heroui/react"] > ImportSpecifier[imported.name=/^(Calendar|DatePicker)$/]',
  },
]

// Дополнение: классы подписи, описания и ошибки полей HeroUI в className (AGENTS.md, «UI: HeroUI v3»): класс даёт
// только вид, без связей и ролей, которые ставит компонент.
const fieldClass = {
  message: 'Описание, ошибка и подпись — компоненты Description, FieldError и Label из HeroUI.',
  // Класс ищется и внутри classNames(…), и в шаблонной строке, а не только в прямом значении className.
  selector:
    `JSXAttribute[name.name='className'] :matches(Literal[value=${heroUiFieldClasses}], ` +
    `TemplateElement[value.cooked=${heroUiFieldClasses}])`,
}

// Дополнение: строка русского словаря пишется целиком. У склеенной через + тип string, а не литерал (as const его
// не сохраняет): i18next не проверяет её подстановки и без значения показал бы на экране «{{share}}».
const literalText = {
  message: 'Строка словаря пишется целиком: у склеенной через + тип string, и i18next не проверяет подстановки.',
  selector: 'BinaryExpression[operator="+"]',
}

// Дополнение: сумму вводят в AmountField или TextField с formatAmountInput (AGENTS.md, «UI: HeroUI v3»): группировка
// NumberField зависит от данных локали в WebView.
const numberField = {
  message: 'Сумма — AmountField или TextField с formatAmountInput: группировка NumberField зависит от локали WebView.',
  selector: 'ImportDeclaration[source.value="@heroui/react"] > ImportSpecifier[imported.name="NumberField"]',
}

// Дополнение: из слайса страницы импортируется только её компонент и типы (AGENTS.md, «Маршруты»): значение,
// импортированное файлом маршрута, загрузило бы код страницы при запуске.
const pageImport = {
  message: 'Из слайса страницы импортируются только её компонент (…Page) и типы: значения маршрута — в его файле.',
  selector:
    'ImportDeclaration[source.value=/^~\\/pages\\//][importKind!="type"] > :matches(ImportDefaultSpecifier, ' +
    'ImportNamespaceSpecifier, ImportSpecifier[importKind!="type"]:not([imported.name=/Page$/]))',
}

// Дополнение: getRouteApi объявляется на уровне модуля (AGENTS.md, «Маршруты»), а не в компоненте или хуке.
const routeApi = {
  message: 'getRouteApi вызывается на уровне модуля, а не в компоненте или хуке.',
  selector: ':function CallExpression[callee.name="getRouteApi"]',
}

// Дополнение: второстепенная кнопка — variant="tertiary" (AGENTS.md, «Тема»): у secondary HeroUI текст цвета акцента,
// а жёлтый остаётся у главного действия. У полей вариант secondary свой, их правило не касается.
const secondaryButton = [
  {
    message: 'Второстепенная кнопка — variant="tertiary": у secondary текст цвета акцента.',
    selector: 'JSXOpeningElement[name.name="Button"] > JSXAttribute[name.name="variant"][value.value="secondary"]',
  },
  {
    message: "Второстепенная ссылка-кнопка — variant: 'tertiary': у secondary текст цвета акцента.",
    selector:
      'CallExpression[callee.name="buttonVariants"] > ObjectExpression > ' +
      'Property[key.name="variant"][value.value="secondary"]',
  },
]

// Дополнение: встроенных узбекских строк у React Aria нет (AGENTS.md, «UI: HeroUI v3»): Select без своего
// placeholder показал бы в пустом поле «Select an item».
const selectPlaceholder = {
  message: 'Select получает placeholder: иначе пустое поле покажет английское «Select an item».',
  selector: 'JSXOpeningElement[name.name="Select"]:not(:has(> JSXAttribute[name.name="placeholder"]))',
}

// Дополнение: data-theme на <html> ставит только applyColorScheme из shared/lib/telegram (AGENTS.md, «Тема»): темой
// всего приложения управляет одно место. Запрещены запись и удаление атрибута, чтение разрешено.
const themeAttribute = {
  message: 'Атрибут data-theme ставит и снимает только applyColorScheme (shared/lib/telegram).',
  selector:
    ':matches(AssignmentExpression[left.property.name="theme"][left.object.property.name="dataset"], ' +
    'CallExpression[callee.property.name=/^(removeAttribute|setAttribute|toggleAttribute)$/]' +
    '[arguments.0.value="data-theme"], ' +
    'UnaryExpression[operator="delete"][argument.property.name="theme"][argument.object.property.name="dataset"])',
}

// Дополнение: одиночный выбор — RadioGroup, образец — Segmented (AGENTS.md, «UI: HeroUI v3»): ToggleButtonGroup
// управляет фокусом как панель инструментов, а не по шаблону радиогруппы WAI-ARIA APG. Выбор нескольких вариантов
// (selectionMode="multiple") правило не затрагивает.
const toggleButtonGroup = {
  message: 'Одиночный выбор — RadioGroup (Segmented): ToggleButtonGroup управляет фокусом как панель инструментов.',
  selector:
    'JSXOpeningElement[name.name="ToggleButtonGroup"]' +
    ':not(:has(> JSXAttribute[name.name="selectionMode"][value.value="multiple"]))',
}

// Дополнение: запреты для кода в src, по алфавиту имён. В файлах без JSX (хуки страниц, файлы маршрутов) действуют
// они же: правила разметки там ничего не находят, а импорт, вызов buttonVariants и getRouteApi возможны и в них.
const sourceSyntax = [
  ...buttonSize,
  ...dateField,
  fieldClass,
  numberField,
  pageImport,
  routeApi,
  ...secondaryButton,
  selectPlaceholder,
  toggleButtonGroup,
  unstyledList,
]

// Дополнение: запреты для компонентов в src. Значение no-restricted-syntax заменяет общее, заданное для TSX, поэтому
// правило именованных компонентов повторено.
const componentSyntax = [namedComponentFunction, ...sourceSyntax]

// Правила для кода: JS, TS и TSX.
export const code = defineConfig([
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
    // Дополнение: в конфигурациях инструментов (и в их блоках из tooling/) сортируются и элементы массивов;
    // в recommended это правило выключено.
    files: ['*.config.{js,ts}', 'tooling/**/*.{js,ts}'],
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
  {
    rules: {
      // Дополнение: role="list" у списка не лишняя (см. unstyledList).
      'jsx-a11y/no-redundant-roles': ['error', { ol: ['list'], ul: ['list'] }],
    },
  },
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
      // Глобальные объекты браузера разрешены во всех TS-файлах, включая tooling/vite и vite.config.ts:
      // правило no-undef для TypeScript отключено typescript-eslint, необъявленные имена находит tsc.
      globals: globals.browser,
      parserOptions: {
        // Дополнение: для правил с учётом типов каждый файл получает ближайший tsconfig через сервис TypeScript,
        // как в редакторе.
        projectService: true,
        // Дополнение: tsconfig ищется относительно корня проекта (на два уровня выше этого файла), независимо
        // от текущего каталога.
        tsconfigRootDir: path.resolve(import.meta.dirname, '../..'),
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
    // Дополнение: правила из AGENTS.md («Маршруты», «UI: HeroUI v3», «Тема»), которые видны в синтаксисе: см.
    // componentSyntax.
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...componentSyntax],
    },
  },
  {
    // Дополнение: те же правила в файлах без JSX: см. sourceSyntax.
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...sourceSyntax],
    },
  },
  {
    // Дополнение: см. themeAttribute. Каталог applyColorScheme исключён: она сама и подготовка её тестов ставят
    // data-theme. Значение правила заменяет заданное выше, поэтому запреты для кода повторены.
    files: ['src/**/*.ts'],
    ignores: ['src/shared/lib/telegram/**'],
    rules: {
      'no-restricted-syntax': ['error', ...sourceSyntax, themeAttribute],
    },
  },
  {
    // Дополнение: то же для TSX. Значение правила заменяет заданное выше, поэтому запреты компонентов повторены.
    files: ['src/**/*.tsx'],
    ignores: ['src/shared/lib/telegram/**'],
    rules: {
      'no-restricted-syntax': ['error', ...componentSyntax, themeAttribute],
    },
  },
  {
    // Дополнение: см. literalText. Значение правила заменяет заданное выше: кода, к которому относятся остальные
    // запреты, в словаре нет.
    files: ['src/shared/config/i18n/resources/ru.ts'],
    rules: {
      'no-restricted-syntax': ['error', literalText],
    },
  },
])
