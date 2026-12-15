import { expect, test, vi } from 'vitest'

import { markAppReady } from '~/shared/lib/telegram'

vi.mock(import('~/shared/lib/telegram'), { spy: true })
// Сбой отрисовки, который не ловит граница ошибок роутера: без подмены его не вызвать.
vi.mock(import('~/app/composition'), () => ({
  Providers: () => {
    throw new Error('render failed')
  },
}))

// Без ready() Telegram скрыл бы заглушку загрузки только после полной загрузки страницы.
test('shows the startup error and tells Telegram it is ready when the app fails to render', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  // Необработанную ошибку React по умолчанию сообщает через reportError: так и остаётся.
  vi.stubGlobal('reportError', vi.fn())
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)

  await import('./main')

  await expect
    .element(root)
    .toHaveTextContent(
      'Ilovani ochib boʻlmadi. Qayta urinib koʻring. / Не удалось открыть приложение. Попробуйте ещё раз.',
    )
  expect(reportError).toHaveBeenCalledWith(new Error('render failed'))
  expect(markAppReady).toHaveBeenCalledOnce()
})
