import { FieldError as HeroFieldError } from '@heroui/react'

import { useValidationMessage } from './useValidationMessage'

interface FieldErrorProps {
  // Сообщение об ошибке из Zod, пришедшее через React Hook Form.
  message: string | undefined
}

// Сообщение валидации внутри поля HeroUI (TextField с `isInvalid`): React Aria связывает его с полем ввода
// через aria-describedby и ставит полю aria-invalid (WCAG 3.3.1).
export function FieldError({ message }: Readonly<FieldErrorProps>) {
  const text = useValidationMessage(message)

  return <HeroFieldError>{text}</HeroFieldError>
}
