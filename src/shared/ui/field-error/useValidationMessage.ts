import { useTranslation } from 'react-i18next'

import type { ValidationKey } from '~/shared/config'

// Сообщение об ошибке из Zod (ключ словаря `validation`) → переведённый текст;
// встроенные сообщения Zod заменяются общим.
export function useValidationMessage(message: string | undefined): string | undefined {
  const { i18n, t } = useTranslation()

  if (!message) {
    return undefined
  }

  const key =
    message.startsWith('validation.') && i18n.exists(message) ? (message as ValidationKey) : 'validation.invalid'

  return t(key)
}
