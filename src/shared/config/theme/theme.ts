import { z } from 'zod'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { safePersist } from '~/shared/lib/store'
import { THEMES, type Theme } from '~/shared/lib/telegram'

interface ThemeState {
  setTheme: (theme: Theme) => void
  // Тема внутри Telegram; по умолчанию палитра приложения.
  theme: Theme
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      setTheme: (theme) => {
        set({ theme })
      },
      theme: 'app',
    }),
    safePersist({
      name: 'tilla-theme',
      partialize: ({ theme }) => ({ theme }),
      schema: z.object({ theme: z.enum(THEMES) }),
      version: 1,
    }),
  ),
)
