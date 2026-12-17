import path from 'node:path'

import { defineConfig, globalIgnores, includeIgnoreFile } from 'eslint/config'

import { code } from './tooling/eslint/code.js'
import { jsonYaml } from './tooling/eslint/json-yaml.js'
import { prettier } from './tooling/eslint/prettier.js'
import { tests } from './tooling/eslint/tests.js'

// Основа — ESLint-конфигурация Vite React + TypeScript; ниже добавлены плагины и проверка с учётом типов.
// Пометка «Дополнение:» означает, что этого нет в шаблоне Vite (если добавлен целый блок, пометка над ним относится
// и к вложенным настройкам); остальные комментарии описывают настройки из шаблона.
// Дополнение: группы правил вынесены в tooling/eslint/ и собираются здесь: defineConfig разворачивает вложенные
// массивы. Порядок групп важен: для файла действует последнее подходящее значение правила.
export default defineConfig([
  // Дополнение: ESLint, в отличие от Prettier, не читает .gitignore сам, поэтому те же файлы исключены здесь
  // (в том числе dist из шаблона Vite, отчёты покрытия Vitest, отчёты и артефакты Playwright).
  includeIgnoreFile(path.join(import.meta.dirname, '.gitignore')),
  // Дополнение: генерируемое дерево маршрутов, каталоги скиллов (скрипты скопированных скиллов HeroUI не правятся;
  // в собственном скилле checklist только Markdown, его проверяет Prettier) и lockfile (его формат задаёт pnpm)
  // исключены, как в .prettierignore.
  globalIgnores(['**/generatedRouteTree.ts', '.agents/skills', '.claude/skills', 'pnpm-lock.yaml']),
  // JS, TS и TSX (tooling/eslint/code.js).
  code,
  // Дополнение: тесты Vitest, их setup-файлы и e2e-тесты Playwright (tooling/eslint/tests.js).
  tests,
  // Дополнение: JSON и YAML (tooling/eslint/json-yaml.js).
  jsonYaml,
  // Дополнение: правила форматирования выключены в пользу Prettier; группа последняя, чтобы перекрыть все
  // предыдущие (tooling/eslint/prettier.js).
  prettier,
])
