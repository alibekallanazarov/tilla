import jsonc from 'eslint-plugin-jsonc'
import yml from 'eslint-plugin-yml'
import { defineConfig } from 'eslint/config'

// Дополнение: ключи и значения массивов в JSON и YAML сортируются в естественном порядке без учёта регистра,
// как Perfectionist в JS/TS.
const sortOrder = { caseSensitive: false, natural: true }
// Дополнение: этот порядок для всех путей файла.
const sortEverywhere = { order: sortOrder, pathPattern: '.*' }

// Дополнение: правила для JSON и YAML.
export const jsonYaml = defineConfig([
  {
    // JSON проверяется по рекомендованным правилам строгого JSON, в том числе без комментариев:
    // .mcp.json, package.json и tsr.config.json читаются как строгий JSON.
    extends: [jsonc.configs['recommended-with-json']],
    files: ['**/*.json'],
    ignores: ['**/tsconfig*.json', '.vscode/*.json'],
  },
  {
    // tsconfig и настройки VS Code читаются как JSONC: в нём разрешены комментарии и завершающие запятые.
    extends: [jsonc.configs['recommended-with-jsonc']],
    files: ['**/*.jsonc', '**/tsconfig*.json', '.vscode/*.json'],
  },
  {
    // В JSON5 разрешён его синтаксис (комментарии, Infinity, шестнадцатеричные числа и т. п.).
    extends: [jsonc.configs['recommended-with-json5']],
    files: ['**/*.json5'],
  },
  // YAML проверяется по рекомендованным правилам.
  yml.configs.recommended,
  {
    // Perfectionist не проверяет JSON, поэтому порядок ключей и значений массивов в JSON проверяется здесь.
    files: ['**/*.json', '**/*.json5', '**/*.jsonc'],
    rules: {
      'jsonc/sort-array-values': [
        'error',
        {
          order: sortOrder,
          // Не сортируются значения compilerOptions.paths (TypeScript перебирает их по порядку)
          // и args серверов в .mcp.json (npx принимает свои флаги только до имени пакета).
          pathPattern: String.raw`^(?!compilerOptions\.paths[.[]|mcpServers\b.*\.args$)`,
        },
      ],
      'jsonc/sort-keys': ['error', sortEverywhere],
    },
  },
  {
    // Ключи верхнего уровня package.json — в порядке шаблона Vite (name, private, version, …),
    // вложенные (scripts, dependencies и т. д.) — по алфавиту.
    files: ['package.json'],
    rules: {
      'jsonc/sort-keys': ['error', { order: { type: 'ignore' }, pathPattern: '^$' }, sortEverywhere],
    },
  },
  {
    // compilerOptions разбиты пустыми строками на блоки, как в шаблоне Vite; сортировка — внутри блока.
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
    // Perfectionist не проверяет YAML, поэтому порядок ключей и элементов списков в YAML проверяется здесь.
    files: ['**/*.yaml', '**/*.yml'],
    rules: {
      'yml/sort-keys': ['error', sortEverywhere],
      'yml/sort-sequence-values': ['error', sortEverywhere],
    },
  },
])
