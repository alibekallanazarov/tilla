import { AlertDialog } from '@heroui/react'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import styles from './index.css?raw'

// «Потяните, чтобы обновить» перезагрузило бы страницу и стёрло введённое в форме. На прокрутку страницы свойство
// действует с <html>: с <body> его переносит только Chrome до версии 140
// (https://groups.google.com/a/chromium.org/g/blink-dev/c/an611rpPxLQ).
test('turns off pull-to-refresh for the page', () => {
  expect(getComputedStyle(document.documentElement).overscrollBehaviorY).toBe('none')
  expect(getComputedStyle(document.body).overscrollBehaviorY).toBe('none')
})

// Общие компоненты в порядке блока «Shared Components» из @heroui/styles/dist/components/index.css.
const SHARED_COMPONENTS = ['close-button', 'description', 'error-message', 'field-error', 'label']

// Общие компоненты HeroUI (close-button, description, error-message, field-error, label) подключаются раньше
// остальных (@heroui/styles/dist/components/index.css): иначе их стили с той же специфичностью перекрыли бы
// стили составных компонентов. Пример — кнопка закрытия AlertDialog: alert-dialog.css ставит её в угол
// (absolute), а close-button.css задаёт relative.
test('lets a component style override the shared component it is built from', async () => {
  const screen = await render(
    <AlertDialog.Backdrop isOpen>
      <AlertDialog.Container>
        <AlertDialog.Dialog aria-label="Диалог">
          <AlertDialog.CloseTrigger aria-label="Закрыть" />
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>,
  )

  const closeButton = screen.getByRole('button', { name: 'Закрыть' })
  await expect.element(closeButton).toHaveStyle({ position: 'absolute' })
})

// Пример выше ловит только close-button; остальные общие компоненты проверяются по порядку импортов.
test('imports the shared HeroUI components before the rest', () => {
  const components = [...styles.matchAll(/@heroui\/styles\/components\/([\w-]+)\.css/g)].map(([, name]) => name)

  expect(components.slice(0, SHARED_COMPONENTS.length)).toStrictEqual(SHARED_COMPONENTS)
})
