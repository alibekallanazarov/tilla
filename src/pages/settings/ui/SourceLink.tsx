import type { ReactNode } from 'react'

import { linkVariants } from '@heroui/styles'

import { classNames } from '~/shared/lib/class-names'
import { openExternalLink } from '~/shared/lib/telegram'

interface SourceLinkProps {
  // Подпись приходит из Trans, поэтому необязательна.
  children?: ReactNode
  href: string
}

// Ссылка на сайт источника: стили Link HeroUI на обычном <a> (документация Link, «Using with Routing Libraries»),
// а открытие — через openExternalLink, чтобы в Telegram сайт открылся во внешнем браузере.
export function SourceLink({ children, href }: Readonly<SourceLinkProps>) {
  return (
    <a
      // Подчёркнута всегда: в тексте ссылку отличает не только цвет (WCAG 1.4.1). `inline` вместо inline-flex
      // HeroUI: иначе скобки вокруг ссылки отрываются от неё при переносе строки.
      className={classNames(linkVariants().base(), 'inline underline decoration-current')}
      href={href}
      onClick={(event) => {
        event.preventDefault()
        openExternalLink(href)
      }}
      rel="noopener noreferrer"
      target="_blank"
    >
      {children}
    </a>
  )
}
