import type { router } from '~/app/router'

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }

  interface StaticDataRouteOption {
    // Корневой экран вкладки: показывает панель вкладок и скрывает кнопку «Назад» Telegram.
    isTab?: boolean
  }
}
