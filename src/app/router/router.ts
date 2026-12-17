import { createMemoryHistory, createRouter } from '@tanstack/react-router'

import { RoutePending } from '~/app/layouts'

import { NotFoundPage } from '~/pages/not-found'

import { routeTree } from './generatedRouteTree'

export const router = createRouter({
  // Страница для адресов, которым не соответствует ни один маршрут.
  defaultNotFoundComponent: NotFoundPage,
  // Показывается, только если чанк экрана загружается медленно (после задержки defaultPendingMs роутера).
  defaultPendingComponent: RoutePending,
  // Чанк экрана загружается по намерению перейти, до нажатия: при наведении на ссылку, фокусе и касании.
  // Иначе до загрузки чанка оставался бы прежний экран. Загрузчиков у маршрутов нет: предзагружаются только компоненты.
  defaultPreload: 'intent',
  // Селекторы (useLoaderData, useSearch и т. п.) возвращают прежние ссылки на неизменившиеся данные,
  // поэтому компонент не перерисовывается, если выбранные данные не изменились.
  defaultStructuralSharing: true,
  // defaultViewTransition из шаблона не включён: появление экрана анимирует RootLayout
  // (motion-safe:animate-screen-in). Вариант motion-safe из HeroUI учитывает и data-reduce-motion
  // слабых Android-устройств, и prefers-reduced-motion, а анимация document.startViewTransition() по умолчанию
  // data-reduce-motion не учитывает.
  // История в памяти: у мини-приложения нет адресной строки, а Telegram передаёт параметры запуска в hash,
  // поэтому роутер не должен управлять адресом. Серверные перенаправления на index.html тоже не нужны.
  history: createMemoryHistory({ initialEntries: ['/'] }),
  // Неизвестный адрес показывает страницу 404 корневого маршрута, а не ближайшего совпавшего родителя
  // (по умолчанию 'fuzzy').
  notFoundMode: 'root',
  routeTree,
  // Позиция прокрутки восстанавливается при переходах назад и вперёд (по умолчанию выключено).
  scrollRestoration: true,
})
