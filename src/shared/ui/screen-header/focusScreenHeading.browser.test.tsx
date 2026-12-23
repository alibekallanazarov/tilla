import { useEffect } from 'react'

import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { focusScreenHeading } from './focusScreenHeading'

// Кнопка, которая забирает с собой фокус, как «Отменить» в тосте.
function ClosingButton() {
  useEffect(() => focusScreenHeading, [])

  return <button type="button">Отменить</button>
}

function Screen({ hasButton, title }: Readonly<{ hasButton: boolean; title: string }>) {
  return (
    <main>
      <h1 tabIndex={-1}>{title}</h1>
      {hasButton ? <ClosingButton /> : null}
    </main>
  )
}

test('moves focus to the heading when the focused control is gone', async () => {
  const screen = await render(<Screen hasButton title="Долги" />)
  screen.getByRole('button').element().focus()

  await screen.rerender(<Screen hasButton={false} title="Долги" />)

  await expect.element(screen.getByRole('heading', { name: 'Долги' })).toHaveFocus()
})

test('keeps the focus that is still on the screen', async () => {
  const screen = await render(
    <>
      <Screen hasButton title="Долги" />
      <input />
    </>,
  )
  const field = screen.getByRole('textbox')
  field.element().focus()

  await screen.rerender(
    <>
      <Screen hasButton={false} title="Долги" />
      <input />
    </>,
  )
  await nextFrame()

  await expect.element(field).toHaveFocus()
})

// Кнопка ушла вместе со своим экраном: фокусом нового экрана управляет RootLayout, а отложенный до кадра перевод
// перебил бы его.
test('leaves the focus of the next screen alone', async () => {
  const screen = await render(<Screen hasButton title="Долги" />)
  screen.getByRole('button').element().focus()

  await screen.unmount()
  await render(<Screen hasButton={false} title="Главная" />)
  await nextFrame()

  expect(document.activeElement).toBe(document.body)
})

// Ждёт кадра после того, на который focusScreenHeading откладывает проверку фокуса.
async function nextFrame(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve)
    })
  })
}
