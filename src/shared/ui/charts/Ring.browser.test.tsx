import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'

import { Ring } from './Ring'

// Доля озвучивается так же, как показана на экране: меньше процента — это «1 %», а не «0 %», как у React Aria.
test.for([
  { shown: '0 %', value: 0 },
  { shown: '1 %', value: 0.004 },
  { shown: '51 %', value: 0.508 },
  { shown: '99 %', value: 0.996 },
  { shown: '100 %', value: 1 },
  { shown: '100 %', value: 1.2 },
])('announces the share $value as $shown', async ({ shown, value }) => {
  const screen = await render(<Ring color="accent" label="Накоплено" sizeClassName="size-14" value={value} />)

  const ring = screen.getByRole('progressbar', { name: 'Накоплено' })
  await expect.element(ring).toHaveAttribute('aria-valuetext', shown.replace(' ', '\u00a0'))
})
