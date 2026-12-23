import { trimPathRight, useCanGoBack, useRouter, type LinkProps } from '@tanstack/react-router'

// Возвращает назад по истории; на первом экране возвращаться некуда, поэтому он заменяется на `fallback`.
// Возвращает false, если возврат не начат: действие после него (удаление) тогда не выполняется.
// https://tanstack.com/router/latest/docs/framework/react/api/router/useCanGoBackHook
export function useGoBack(fallback: LinkProps['to']): () => boolean {
  const router = useRouter()
  const canGoBack = useCanGoBack()

  return () => {
    // Переход уже идёт: запись истории сменилась, а экран ещё прежний. Второй возврат до конца перехода увёл бы
    // на экран дальше (кнопка «Назад» сразу после «Сохранить» или «Удалить», двойное касание). Сравниваются
    // ключи записей: у каждой записи истории он свой. Индикатор загрузки (pendingComponent) — уже новый экран, хотя
    // переход не закончен: с него уйти можно, поэтому у него сравнивается путь (у index.tsx он со слэшем на конце).
    const { location } = router.history
    const { matches, resolvedLocation } = router.state
    const shown = matches.at(-1)
    const isShown =
      shown?.status === 'pending'
        ? trimPathRight(shown.pathname) === location.pathname
        : location.state.__TSR_key === resolvedLocation?.state.__TSR_key

    if (!isShown) {
      return false
    }

    if (canGoBack) {
      router.history.back()
    } else {
      void router.navigate({ replace: true, to: fallback })
    }

    return true
  }
}
