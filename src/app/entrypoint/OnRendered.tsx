import { useEffect } from 'react'

interface OnRenderedProps {
  onRendered: () => void
}

// Сообщает, что React отрисовал дерево: эффекты выполняются после того, как вся отрисовка попала в DOM.
export function OnRendered({ onRendered }: Readonly<OnRenderedProps>) {
  useEffect(onRendered, [onRendered])

  return null
}
