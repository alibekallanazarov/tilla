import { monthKeyOf, shiftMonth } from '~/shared/lib/date'
import { annuityPrincipal, extraPaymentSavings } from '~/shared/lib/finance'

import type { Debt } from '../model/types'
import { remainingPayments } from './schedule'

export interface PayoffAdvice {
  // Долг, который гасят первым.
  debt: Debt
  // Приблизительная экономия на нём, если каждый месяц платить больше, пока он не закроется.
  savings: number
}

// Уменьшает ли досрочное погашение переплату по долгу этого вида. Кредит — Положение ЦБ № 3030, пункты 35 и 37²
// (lex.uz/docs/3804290), и закон ЗРУ-33, статья 16 (lex.uz/docs/1004687); микрозайм — закон ЗРУ-765, статьи 32, 33
// и 35 (lex.uz/docs/5972413). Рассрочку можно погасить досрочно без штрафа, но об уменьшении наценки
// ПП-294 (lex.uz/docs/8407553) не говорит. ЗРУ-33 относит рассрочку товара к потребительскому кредиту (статья 5)
// и при досрочном возврате оставляет проценты только за прошедший срок (статья 16), но наценку процентами не
// называет. Личный долг с процентами возвращают досрочно, только если это допускает договор или согласен тот, кто
// дал в долг (Гражданский кодекс, статья 735, lex.uz/docs/180550).
const SAVES_ON_EARLY_PAYOFF: Readonly<Record<Debt['type'], boolean>> = {
  credit: true,
  installment: false,
  microloan: true,
  personal: false,
}

// Последний платёж ускорить нельзя: экономии на нём нет.
const MIN_PAYMENTS = 2

// Какой долг гасить первым, если платить на `extra` в месяц больше (сегодня — YYYY-MM-DD): с самой высокой ставкой,
// при равных — с меньшим основным долгом. null — подсказывать нечего: платежи впереди меньше чем у двух долгов
// или ни один из них нельзя выгодно ускорить.
export function advisePayoff(debts: readonly Debt[], extra: number, today: string): null | PayoffAdvice {
  const active = debts
    .map((debt) => ({ debt, months: remainingPayments(debt, today) }))
    .filter(({ months }) => months > 0)

  if (active.length < 2) {
    return null
  }

  const nextMonth = shiftMonth(monthKeyOf(today), 1)
  const [first] = active
    .filter(({ debt, months }) => SAVES_ON_EARLY_PAYOFF[debt.type] && debt.rate > 0 && months >= MIN_PAYMENTS)
    // Раньше первого платежа платить больше обычного не от чего.
    .filter(({ debt }) => (debt.startMonth ?? '') <= nextMonth)
    .map(({ debt, months }) => ({ debt, months, principal: annuityPrincipal(debt.payment, debt.rate, months) }))
    .toSorted((a, b) => b.debt.rate - a.debt.rate || a.principal - b.principal)

  if (!first) {
    return null
  }

  const { debt, months } = first

  return { debt, savings: extraPaymentSavings({ annualRate: debt.rate, extra, months, payment: debt.payment }) }
}
