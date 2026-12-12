import { Alert, Card } from '@heroui/react'
import { useTranslation } from 'react-i18next'

import type { Lesson } from '~/entities/lesson'

import { CardHeading } from '~/shared/ui/card-heading'

interface LessonReadingProps {
  lesson: Lesson
}

// Первый шаг урока: текст и главный вывод.
export function LessonReading({ lesson }: Readonly<LessonReadingProps>) {
  const { t } = useTranslation()

  return (
    <article className="flex flex-col gap-3">
      {/* Одна поверхность для чтения: урок — цельный текст, его разделы не отдельные объекты. */}
      <Card className="gap-6 py-5">
        {lesson.sections.map((section) => (
          <section className="flex flex-col gap-2" key={section.heading}>
            <CardHeading>{section.heading}</CardHeading>
            <p className="leading-relaxed">{section.text}</p>
          </section>
        ))}
      </Card>
      <Alert status="accent">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{t('learn.keyTakeaway')}</Alert.Title>
          {/* Главный вывод урока не бледнее и не мельче его текста. */}
          <Alert.Description className="text-base text-foreground">{lesson.keyTakeaway}</Alert.Description>
        </Alert.Content>
      </Alert>
    </article>
  )
}
