import type { ComponentType, SVGProps } from 'react'

export type Lesson = LessonContent & LessonMeta

export interface LessonContent {
  keyTakeaway: string
  quiz: readonly QuizQuestion[]
  sections: readonly { heading: string; text: string }[]
  title: string
}

// Данные урока, которые не зависят от языка.
export interface LessonMeta {
  // Компонент иконки из Gravity UI.
  icon: ComponentType<SVGProps<SVGSVGElement>>
  id: string
  minutes: number
}

export interface QuizQuestion {
  correctIndex: number
  explanation: string
  options: readonly string[]
  question: string
}
