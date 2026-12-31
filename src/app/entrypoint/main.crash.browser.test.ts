import { expect, test, vi } from 'vitest'

// Отдельный файл: модуль запуска выполняется один раз. Экран отрисовывается, а падает при следующем обновлении.
const crash = vi.hoisted<{ trigger?: () => void }>(() => ({}))
vi.mock(import('~/app/composition'), async () => {
  const { createElement, useLayoutEffect, useState } = await import('react')

  return {
    Providers: () => {
      const [error, setError] = useState<Error>()
      // Не useEffect: он выполняется после отрисовки, и тест мог бы увидеть экран раньше, чем появится trigger.
      useLayoutEffect(() => {
        crash.trigger = () => {
          setError(new Error('crashed'))
        }
      }, [])

      if (error) {
        throw error
      }

      return createElement('h1', null, 'Экран')
    },
  }
})

// Ошибку вне границы ошибок роутера React убирает вместе со всем экраном: без текста остался бы пустой экран.
test('shows the error text when the app crashes after startup', async () => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  vi.stubGlobal('reportError', vi.fn())
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)

  await import('./main')
  await expect.element(root).toHaveTextContent('Экран')

  crash.trigger?.()

  await expect
    .element(root)
    .toHaveTextContent(
      'Ilovani ochib boʻlmadi. Qayta urinib koʻring. / Не удалось открыть приложение. Попробуйте ещё раз.',
    )
  // Экран сменился текстом ошибки: скринридер его озвучивает (WCAG 4.1.3).
  await expect.element(root).toHaveAttribute('role', 'alert')
  expect(reportError).toHaveBeenCalledWith(new Error('crashed'))
  // В разработке, как обработчик React по умолчанию, предупреждение называет компонент, в котором упал экран.
  expect(console.warn).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('at Providers'))
})
