/// <reference types="vitest/config" />
// Дополнение: ссылка на типы Vitest добавляет в defineConfig из vite поле test: Vitest читает настройки тестов
// из этого же файла, поэтому тесты используют те же плагины и алиасы, что и приложение.
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { build } from './tooling/vite/build.ts'
import { contentSecurityPolicy } from './tooling/vite/content-security-policy.ts'
import { test } from './tooling/vite/test.ts'

// https://vite.dev/config/
// Основа — конфигурация шаблона Vite React + TypeScript (plugins: [react()]).
// Пометка «Дополнение:» означает, что этого нет в шаблоне (если добавлен целый блок, пометка над ним относится
// и к вложенным настройкам); остальные комментарии описывают настройки из шаблона.
// Дополнение: крупные блоки (build, test) и плагин Content Security Policy вынесены в tooling/vite/
// и подключаются импортами; Vite собирает конфигурацию вместе с её локальными импортами, поэтому настройки
// по-прежнему действуют из этого файла.
export default defineConfig({
  // Дополнение: production-сборка: встраивание ресурсов, порог размера чанков и деление на чанки
  // (tooling/vite/build.ts).
  build,
  plugins: [
    // Дополнение: дерево маршрутов генерируется, а маршруты делятся на чанки. Плагин должен стоять перед react(),
    // иначе разделение маршрутов на чанки не сработает.
    // Пути маршрутов плагин берёт из tsr.config.json, общего с CLI `tsr generate` (pnpm run routes:generate).
    // JSON не поддерживает комментарии, поэтому они пояснены здесь:
    // - generatedRouteTree: дерево маршрутов генерируется рядом с конфигурацией роутера в src/app/router;
    // - routesDirectory: файловые маршруты лежат в слое app (src/app/routes), а не в src/routes по умолчанию.
    tanstackRouter({
      // Компоненты маршрутов выносятся в отдельные чанки, которые загружаются при переходе или заранее
      // (предзагрузка в src/app/router/router.ts).
      autoCodeSplitting: true,
    }),
    // Компиляция JSX и Fast Refresh для React.
    react(),
    // Дополнение: Tailwind CSS v4 через Vite-плагин.
    tailwindcss(),
    // Дополнение: Content Security Policy в production-сборке (tooling/vite/content-security-policy.ts).
    contentSecurityPolicy(),
  ],
  // Дополнение: порт pnpm run preview совпадает с dev-сервером.
  preview: {
    port: 3000,
  },
  resolve: {
    // Дополнение: алиасы берутся из paths в tsconfig, чтобы не дублировать их здесь.
    tsconfigPaths: true,
  },
  // Дополнение: dev-сервер на порту 3000. Доступен только с этой машины (localhost);
  // для доступа из сети — pnpm run dev --host. По адресу из сети приложение откроется, но операции, цели и долги
  // не создадутся: crypto.randomUUID браузер даёт только на localhost и по HTTPS.
  server: {
    port: 3000,
  },
  // Дополнение: настройки Vitest (tooling/vite/test.ts).
  test,
})
