import type { PropsWithChildren } from 'react'

import { Typography } from '@heroui/react'

// Заголовок карточки — <h2>: карточки — это разделы под <h1> экрана. Не Card.Title: он всегда <h3>, а render
// по документации HeroUI должен отдавать тот же элемент (docs/guides/composition.md, «Custom DOM Element»).
// Размер — как у заголовка карточки, без уменьшенного межбуквенного интервала крупных заголовков.
export function CardHeading({ children }: Readonly<PropsWithChildren>) {
  return (
    <Typography.Heading className="text-base tracking-normal" level={2}>
      {children}
    </Typography.Heading>
  )
}
