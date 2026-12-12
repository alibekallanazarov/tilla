import { createRootRoute } from '@tanstack/react-router'

import { RootErrorLayout, RootLayout } from '~/app/layouts'

export const Route = createRootRoute({
  component: RootLayout,
  // Страница ошибки в корне, как страница 404 (notFoundMode: 'root' в src/app/router): у остальных маршрутов
  // нет своего errorComponent, поэтому ошибка любого из них поднимается сюда и заменяет всю страницу.
  errorComponent: RootErrorLayout,
})
