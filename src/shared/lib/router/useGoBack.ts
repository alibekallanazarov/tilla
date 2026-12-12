import { useCanGoBack, useRouter, type LinkProps } from '@tanstack/react-router'

// Возвращает назад по истории; на первом экране возвращаться некуда, поэтому он заменяется на `fallback`.
// https://tanstack.com/router/latest/docs/framework/react/api/router/useCanGoBackHook
export function useGoBack(fallback: LinkProps['to']): () => void {
  const router = useRouter()
  const canGoBack = useCanGoBack()

  return () => {
    // Переход уже идёт: запись истории сменилась, а экран ещё прежний. Второй возврат до конца перехода увёл бы
    // на экран дальше (кнопка «Назад» сразу после «Сохранить» или «Удалить», двойное касание). Сравниваются
    // ключи записей: у каждой записи истории он свой.
    if (router.history.location.state.__TSR_key !== router.state.resolvedLocation?.state.__TSR_key) {
      return
    }

    if (canGoBack) {
      router.history.back()
    } else {
      void router.navigate({ replace: true, to: fallback })
    }
  }
}
