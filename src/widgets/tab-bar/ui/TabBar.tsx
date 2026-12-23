import { BookOpen, Calculator, House, Target, Wallet } from '@gravity-ui/icons'
import { Link, type LinkProps } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { classNames } from '~/shared/lib/class-names'
import { haptic } from '~/shared/lib/telegram'

const TABS = [
  { icon: House, key: 'home', to: '/' },
  { icon: Wallet, key: 'budget', to: '/budget' },
  { icon: Target, key: 'goals', to: '/goals' },
  { icon: Calculator, key: 'tools', to: '/tools' },
  { icon: BookOpen, key: 'learn', to: '/learn' },
] as const satisfies readonly { icon: typeof House; key: string; to: LinkProps['to'] }[]

// Нижняя навигация. Link из TanStack Router сам ставит aria-current="page" на активную вкладку.
// Активная вкладка отличается не только цветом (WCAG 1.4.1): подложка под иконкой и более жирная подпись.
export function TabBar() {
  const { t } = useTranslation()

  return (
    <nav
      aria-label={t('tabs.aria')}
      className={classNames(
        'fixed inset-x-0 bottom-0 z-10 border-t border-separator bg-surface px-2 pt-1.5',
        'pb-[calc(var(--safe-bottom)+0.375rem)]',
      )}
      // По атрибуту тосты встают над панелью (app/styles/index.css).
      data-tab-bar
    >
      {/* Панель тянется на всё окно, а вкладки держат ширину контейнера экрана (app/layouts/RootLayout.tsx). */}
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ icon: Icon, key, to }) => (
          <Link
            // Параметры поиска (например, выбранный месяц бюджета) не влияют на то, какая вкладка активна.
            activeOptions={{ exact: true, includeSearch: false }}
            className={classNames(
              'group flex flex-col items-center gap-0.5 rounded-xl py-1 text-xs font-medium text-muted',
              'transition-colors focus-visible:outline-2 focus-visible:outline-focus',
              'aria-[current=page]:font-semibold aria-[current=page]:text-foreground',
            )}
            key={to}
            // Отклик — только при смене вкладки: нажатие на открытую ничего не меняет.
            onClick={(event) => {
              if (event.currentTarget.getAttribute('aria-current') !== 'page') {
                haptic.selection()
              }
            }}
            // Панель видна на каждом экране вкладки, и приложение открывается с вкладки, поэтому экраны вкладок
            // загружаются при отрисовке панели, а не по намерению (defaultPreload в src/app/router): первое
            // переключение вкладки не ждёт загрузки чанка.
            preload="render"
            to={to}
          >
            <span className="rounded-full px-4 py-1 transition-colors group-aria-[current=page]:bg-accent-soft">
              <Icon aria-hidden className="size-6" />
            </span>
            <span>{t(`tabs.${key}`)}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}
