import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { safePersist } from '~/shared/lib/store'

import { LOCALES, type Locale } from './locales'

interface LanguageState {
  // Явный выбор пользователя; при null язык берётся из Telegram.
  locale: Locale | null
  setLocale: (locale: Locale) => void
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      locale: null,
      setLocale: (locale) => {
        set({ locale })
      },
    }),
    safePersist({
      name: 'tilla-language',
      partialize: ({ locale }) => ({ locale }),
      schema: z.object({ locale: z.enum(LOCALES).nullable() }),
      version: 1,
    }),
  ),
)
