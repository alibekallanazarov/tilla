import { createFileRoute } from '@tanstack/react-router'

import { LessonPage } from '~/pages/lesson'

export const Route = createFileRoute('/learn/$lessonId')({
  component: LessonPage,
})
