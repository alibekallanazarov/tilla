import { CircleQuestion } from '@gravity-ui/icons'
import { buttonVariants } from '@heroui/react'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useLessons } from '~/entities/lesson'

import { EmptyState } from '~/shared/ui/empty-state'

import { LessonQuiz } from './LessonQuiz'

const route = getRouteApi('/learn/$lessonId')

export function LessonPage() {
  const { lessonId } = route.useParams()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const lesson = useLessons().find((l) => l.id === lessonId)

  if (!lesson) {
    return (
      <EmptyState
        // Вне Telegram у вложенного экрана нет кнопки «Назад»: ссылка на главный экран — выход с него.
        action={
          <Link className={buttonVariants({ size: 'lg' })} to="/">
            {t('errors.goHome')}
          </Link>
        }
        icon={CircleQuestion}
        isPageTitle
        title={t('errors.notFound')}
      />
    )
  }

  return (
    <LessonQuiz
      // Другой урок начинается с чистого состояния: с чтения, без ответов прошлого.
      key={lesson.id}
      lesson={lesson}
      onDone={() => void navigate({ replace: true, to: '/learn' })}
      onOpenLesson={(nextId) => void navigate({ params: { lessonId: nextId }, replace: true, to: '/learn/$lessonId' })}
    />
  )
}
