import type { PropsWithChildren } from 'react'

import { Card } from '@heroui/react'

// Card.Title в виде <h2>: карточки — это разделы под <h1> экрана.
export function CardHeading({ children }: Readonly<PropsWithChildren>) {
  return (
    <Card.Title
      className="text-base font-semibold"
      render={({ children: content, ...props }) => <h2 {...props}>{content}</h2>}
    >
      {children}
    </Card.Title>
  )
}
