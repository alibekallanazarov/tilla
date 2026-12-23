import type { Page } from '@playwright/test'

// Добавляет долг с открытого экрана (главный или список долгов): форма возвращает на него. День платежа 31 —
// последний день месяца, он ещё не прошёл в любой день; последний платёж — в этом же месяце следующего года (выбран
// только год). Поэтому платежей при любой дате запуска 13, и осталось выплатить 26 млн. Вид долга без type — кредит.
export async function submitDebt(page: Page, lender: string, { rate = '', type = '' } = {}): Promise<void> {
  await page.getByRole('link', { name: 'Qarz qoʻshish' }).click()
  if (type) {
    await page.getByRole('radiogroup', { name: 'Qarz turi' }).getByText(type).click()
  }

  await page.getByRole('textbox', { name: 'Kimga qarzdorsiz' }).fill(lender)
  await page.getByRole('textbox', { name: 'Oylik toʻlov, soʻm' }).fill('2000000')
  await page.getByRole('button', { name: /Toʻlov kuni/ }).click()
  await page.getByRole('option', { exact: true, name: '31' }).click()
  await page.getByRole('button', { name: /Yil/ }).click()
  await page.getByRole('option').nth(1).click()
  if (rate) {
    await page.getByRole('textbox', { name: 'Stavka, yillik %' }).fill(rate)
  }

  await page.getByRole('button', { name: 'Qarz qoʻshish' }).click()
}
