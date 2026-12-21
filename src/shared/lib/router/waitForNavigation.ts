import type { AnyRouter } from '@tanstack/react-router'

// Ждёт конца следующего перехода. Вызывается до перехода: действие после ухода с экрана (удаление, тост)
// выполняется, когда уже открыт следующий экран.
export function waitForNavigation(router: AnyRouter): Promise<void> {
  return new Promise((resolve) => {
    const unsubscribe = router.subscribe('onResolved', () => {
      unsubscribe()
      resolve()
    })
  })
}
