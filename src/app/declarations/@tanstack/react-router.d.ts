import type { router } from '~/app/router'

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }

  interface StaticDataRouteOption {
    // Корневой экран вкладки: показывает панель вкладок и скрывает кнопку «Назад» Telegram.
    isTab?: boolean
    // Вложенный экран списка, на который возвращаются после удаления: тост с отменой на нём остаётся
    // (у вкладки это и так), потому что внизу нет действия, которое он перекрыл бы.
    keepsToasts?: boolean
  }
}
