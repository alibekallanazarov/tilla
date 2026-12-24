import type { Plugin } from 'vite'

// Дополнение: Content Security Policy только для production-сборки (dev-серверу нужны inline-скрипты HMR).
// Политика передаётся через <meta>, а не HTTP-заголовком: так она часть сборки и действует и в pnpm run preview, где
// её проверяют e2e-тесты. frame-ancestors в <meta> не действует и заголовком не задаётся намеренно: Telegram
// не публикует адреса клиентов, которые встраивают мини-приложение (README, «Безопасность»).
// style-src 'unsafe-inline' нужен элементам <style>, которые вставляют React Aria (нажатия, запрет прокрутки)
// и SDK Telegram (стили клиента). Стили из пропа style React задаёт через CSSOM, политика их не касается.
const CONTENT_SECURITY_POLICY = [
  "base-uri 'none'",
  "connect-src 'self'",
  "default-src 'self'",
  "form-action 'none'",
  "img-src 'self'",
  "object-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
].join('; ')

// Дополнение: плагин добавляет <meta> с политикой первым элементом <head> собранного index.html.
export function contentSecurityPolicy(): Plugin {
  return {
    apply: 'build',
    name: 'content-security-policy',
    transformIndexHtml: () => [
      {
        attrs: { content: CONTENT_SECURITY_POLICY, 'http-equiv': 'Content-Security-Policy' },
        injectTo: 'head-prepend',
        tag: 'meta',
      },
    ],
  }
}
