import { Button } from '@heroui/react'

interface PrimaryActionProps {
  // true, если действие уже выполняет нативная главная кнопка Telegram.
  isNative: boolean
  onPress?: () => void
  text: string
  // Кнопка отправки формы, в которой она стоит, или кнопка с обработчиком нажатия.
  type?: 'button' | 'submit'
}

// Замена главной кнопки Telegram вне Telegram: одно основное действие на экран.
// Завершает содержимое экрана и прокручивается вместе с ним. Не закреплена: панель, зафиксированная
// над прокручиваемой формой, закрывает поле под собой (WCAG 2.4.11, 2.5.8).
export function PrimaryAction({ isNative, onPress, text, type = 'button' }: Readonly<PrimaryActionProps>) {
  if (isNative) {
    return null
  }

  return (
    <Button fullWidth onPress={onPress} size="lg" type={type}>
      {text}
    </Button>
  )
}
