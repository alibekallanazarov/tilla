import type { ComponentType, ReactNode, SVGProps } from 'react'

import { EmptyState as HeroEmptyState, Typography } from '@heroui/react'

import { IconTile } from '~/shared/ui/icon-tile'

interface EmptyStateProps {
  action?: ReactNode
  // Компонент иконки из Gravity UI.
  icon: ComponentType<SVGProps<SVGSVGElement>>
  // Сообщение об ошибке: скринридер сразу зачитывает заголовок и текст. Действие остаётся вне alert: эта роль
  // только для текста (https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/alert_role).
  isAlert?: boolean
  // Пустое состояние занимает весь экран (ошибка, «не найдено»): его заголовок становится заголовком страницы.
  isPageTitle?: boolean
  text?: string
  title: string
}

// Пустой экран или список: говорит, чего нет, и, если можно, предлагает следующий шаг.
export function EmptyState({
  action,
  icon,
  isAlert = false,
  isPageTitle = false,
  text,
  title,
}: Readonly<EmptyStateProps>) {
  return (
    <HeroEmptyState className="flex flex-col items-center gap-2 px-6 py-10">
      <IconTile icon={icon} size="xl" />
      <div className="flex flex-col items-center gap-2" role={isAlert ? 'alert' : undefined}>
        {/* tabIndex заголовка страницы: при смене экрана RootLayout переводит фокус на него. */}
        <Typography.Heading
          align="center"
          className="mt-2 text-xl outline-none"
          level={isPageTitle ? 1 : 2}
          tabIndex={isPageTitle ? -1 : undefined}
        >
          {title}
        </Typography.Heading>
        {text ? (
          <Typography align="center" color="muted">
            {text}
          </Typography>
        ) : null}
      </div>
      {action}
    </HeroEmptyState>
  )
}
