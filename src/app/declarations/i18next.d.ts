import type { Resources } from '~/shared/config'

// Типобезопасные ключи, интерполяция и плюральные формы (https://www.i18next.com/overview/typescript).
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: Resources }
  }
}
