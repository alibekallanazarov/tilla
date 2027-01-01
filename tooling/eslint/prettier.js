import stylistic from '@stylistic/eslint-plugin'
import eslintConfigPrettier from 'eslint-config-prettier'
import jsonc from 'eslint-plugin-jsonc'
import yml from 'eslint-plugin-yml'
import { defineConfig } from 'eslint/config'

// Дополнение: совместимость с Prettier. Блок подключается последним, чтобы выключить правила форматирования
// из всех конфигов перед ним.
export const prettier = defineConfig([
  // Правила форматирования, которые могут конфликтовать с Prettier, выключены.
  eslintConfigPrettier,
  // eslint-config-prettier не знает правил jsonc и yml, поэтому их правила форматирования выключают
  // prettier-конфиги самих плагинов.
  jsonc.configs.prettier,
  yml.configs.prettier,
  {
    // Правила, которые eslint-config-prettier отключает, хотя с выбранными опциями они с Prettier
    // не конфликтуют; поэтому блок стоит после него.
    files: ['**/*.{cjs,js,mjs,ts,tsx}'],
    plugins: { '@stylistic': stylistic },
    rules: {
      // Prettier не переносит комментарии, строки и регулярные выражения, поэтому их длина проверяется
      // здесь. Длина совпадает с printWidth в Prettier; URL не разбить, поэтому строки с ним не проверяются.
      '@stylistic/max-len': ['error', { code: 120, ignoreUrls: true }],
      // Тело условий и циклов всегда в фигурных скобках. Вариант по умолчанию 'all' не конфликтует
      // с Prettier: конфликтуют только 'multi-line' и 'multi-or-nest' (README eslint-config-prettier, раздел curly).
      curly: 'error',
    },
  },
  {
    // Строки русского словаря на части не разбиваются (см. literalText в code.js), поэтому их длина не проверяется.
    files: ['src/shared/config/i18n/resources/ru.ts'],
    rules: {
      '@stylistic/max-len': ['error', { code: 120, ignoreStrings: true, ignoreUrls: true }],
    },
  },
])
