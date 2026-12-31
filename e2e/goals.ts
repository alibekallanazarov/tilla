import type { Page } from '@playwright/test'

import { expect } from './fixtures.ts'

// Создаёт цель с вкладки «Цели» и ждёт её в списке, куда возвращает форма. Начальную сумму задаёт saved.
export async function createGoal(page: Page, title: string, target: string, saved = ''): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: 'Maqsadlar' }).click()
  await page.getByRole('link', { name: 'Maqsad yaratish' }).click()
  // Иконка новой цели не выбрана заранее.
  await page
    .locator('label')
    .filter({ has: page.getByRole('radio', { name: 'Toʻy va bayramlar' }) })
    .click()
  await page.getByRole('textbox', { name: 'Nomi' }).fill(title)
  await page.getByRole('textbox', { name: 'Maqsad summasi, soʻm' }).fill(target)
  if (saved) {
    await page.getByRole('textbox', { name: 'Yigʻilgan, soʻm' }).fill(saved)
  }

  await page.getByRole('button', { name: 'Maqsad yaratish' }).click()
  await expect(page.getByRole('link', { name: title })).toBeVisible()
}
