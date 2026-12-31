import { AlertDialog, Card, Input, InputGroup, ListBox, Select, Tabs, Typography } from '@heroui/react'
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

// Цвета, общие для обеих тем: тёмная их не повторяет.
const SHARED_COLORS = ['--accent', '--accent-foreground', '--success', '--success-foreground']

// Блок :root этого слоя перекрывает тёмную тему HeroUI: у пропущенной переменной остался бы цвет светлой темы.
test('repeats every light color in the dark palette', () => {
  // Палитра — первый блок с таким селектором.
  const colorsOf = (selector: string) => {
    const [block = ''] = styles.split(`\n  ${selector} {`)[1]?.split('}') ?? []

    return block
      .split('\n')
      .map((line) => line.trim().split(':', 1)[0] ?? '')
      .filter((name) => name.startsWith('--'))
  }
  const dark = colorsOf("[data-theme='dark']")

  expect(dark).not.toHaveLength(0)
  expect(dark).toStrictEqual(colorsOf(':root').filter((name) => !SHARED_COLORS.includes(name)))
})

// У вкладок, полей и пунктов списка HeroUI нет пропса size: высоту для пальца задаёт слой components (WCAG 2.5.5).
test('makes tabs and fields at least 44px high', async () => {
  const screen = await render(
    <>
      <Tabs>
        <Tabs.List aria-label="Вкладки">
          <Tabs.Tab id="tab">Вкладка</Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <Input aria-label="Поле" />
      <InputGroup>
        <InputGroup.Input aria-label="Поле в группе" />
      </InputGroup>
      <Select aria-label="Список" placeholder="Список">
        <Select.Trigger>
          <Select.Value />
        </Select.Trigger>
      </Select>
      <ListBox aria-label="Варианты">
        <ListBox.Item id="option" textValue="Вариант">
          Вариант
        </ListBox.Item>
      </ListBox>
    </>,
  )
  const controls = [
    screen.getByRole('tab'),
    screen.getByRole('textbox', { name: 'Поле' }),
    screen.getByRole('group'),
    screen.getByRole('button'),
    screen.getByRole('option'),
  ]

  for (const control of controls) {
    await expect.element(control).toBeVisible()
    expect(control.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
  }
})

const DISPLAY_TYPEFACE = 'Wix Madefor Display Variable'

// Заголовки экранов и крупные числа набраны отдельной гарнитурой, остальной текст — системным шрифтом (AGENTS.md,
// «Тема»). Шрифт лежит локально: файлы для букв обоих языков и цифр загружаются, иначе браузер молча взял бы
// системный шрифт из того же списка font-family.
test('sets screen headings and large numbers in the display typeface and the rest in the system font', async () => {
  const screen = await render(
    <>
      <Typography.Heading level={1}>Бюджет</Typography.Heading>
      <p className="font-display">1 250 000</p>
      <p>Текст</p>
    </>,
  )
  const typefaceOf = (text: string) => getComputedStyle(screen.getByText(text).element()).fontFamily

  const loaded = await document.fonts.load(`600 1rem "${DISPLAY_TYPEFACE}"`, 'Бюджет Byudjet 1 250 000')

  expect(typefaceOf('Бюджет')).toMatch(new RegExp(`^"${DISPLAY_TYPEFACE}"`))
  expect(typefaceOf('1 250 000')).toMatch(new RegExp(`^"${DISPLAY_TYPEFACE}"`))
  expect(typefaceOf('Текст')).not.toContain(DISPLAY_TYPEFACE)
  expect(new Set(loaded.map(({ status }) => status))).toStrictEqual(new Set(['loaded']))
})

// Секции Telegram плоские (AGENTS.md, «Тема»): у карточки и поля нет тени, иерархию задаёт контраст фона.
// Тень в index.css не `none`, а прозрачная, поэтому видимой считается тень с любым другим цветом.
test('draws cards and fields flat, without a shadow', async () => {
  const screen = await render(
    <Card aria-label="Карточка" role="group">
      <Input aria-label="Поле" />
    </Card>,
  )
  const visibleShadowsOf = (surface: Element) =>
    getComputedStyle(surface)
      .boxShadow.split(/,\s*(?=rgb)/)
      .filter((shadow) => shadow !== 'none' && !shadow.startsWith('rgba(0, 0, 0, 0)'))

  for (const surface of [screen.getByRole('group'), screen.getByRole('textbox')]) {
    await expect.element(surface).toBeVisible()
    expect(visibleShadowsOf(surface.element())).toStrictEqual([])
  }
})
