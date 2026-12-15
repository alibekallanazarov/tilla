import { expect, test, vi } from 'vitest'

import { markAppReady } from '~/shared/lib/telegram'

vi.mock(import('~/shared/lib/telegram'), { spy: true })

// ready() скрывает заглушку загрузки Telegram: к этому моменту экран уже должен быть отрисован,
// иначе между заглушкой и экраном мелькает пустой фон.
test('tells Telegram the app is ready only after the first screen is rendered', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  let headingAtReady: null | string | undefined
  vi.mocked(markAppReady).mockImplementation(() => {
    headingAtReady = root.querySelector('h1')?.textContent
  })

  await import('./main')

  expect(markAppReady).toHaveBeenCalledOnce()
  // Заголовок главного экрана, а не экрана ошибки: вне Telegram имени нет, язык по умолчанию узбекский.
  expect(headingAtReady).toBe('Tilla')
})
