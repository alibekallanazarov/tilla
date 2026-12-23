// Чистая финансовая математика: без UI и побочных эффектов, полностью покрыта юнит-тестами.
// Ставки годовые, в процентах (12 = 12% годовых); капитализация ежемесячная.

import { roundPercent } from '~/shared/lib/format'

const MONTHS_IN_YEAR = 12
const PERCENT = 100
// Шагов деления отрезка пополам в annuityRate: 64 половины сужают отрезок ниже точности double.
const RATE_SEARCH_STEPS = 64

const monthlyRate = (annualPercent: number): number => annualPercent / PERCENT / MONTHS_IN_YEAR

export interface BucketSplit {
  needs: number
  savings: number
  wants: number
}

export type BudgetBucket = 'needs' | 'savings' | 'wants'

export interface CompoundInput {
  annualRate: number
  initial: number
  monthly: number
  years: number
}

export interface ExtraPaymentInput {
  annualRate: number
  // Сколько платят сверх платежа в месяц.
  extra: number
  months: number
  payment: number
}

export interface GrowthPoint {
  balance: number
  contributed: number
  year: number
}

export interface LoanPayment {
  interest: number
  month: number
  payment: number
  principal: number
  remaining: number
}

export interface LoanSchedule {
  overpayment: number
  payments: LoanPayment[]
  totalPaid: number
}

// Фиксированный ежемесячный платёж по аннуитетному кредиту.
export function annuityPayment(amount: number, annualRate: number, months: number): number {
  if (months <= 0) {
    return 0
  }

  const rate = monthlyRate(annualRate)

  if (rate === 0) {
    return amount / months
  }

  return (amount * rate) / (1 - (1 + rate) ** -months)
}

// Основной долг, который закрывают `months` платежей по `payment`: их приведённая стоимость за месяц до первого
// из них. Обратная к annuityPayment.
export function annuityPrincipal(payment: number, annualRate: number, months: number): number {
  const rate = monthlyRate(annualRate)

  if (rate === 0) {
    return payment * months
  }

  return (payment * (1 - (1 + rate) ** -months)) / rate
}

// Годовая ставка, при которой аннуитетный платёж за `amount` на `months` месяцев равен `payment`: обратная
// к annuityPayment. Так считается реальная ставка рассрочки: наценка над ценой за наличные — плата за деньги.
// Если за срок выплачивается не больше `amount`, платы за деньги нет, и ставки тоже: null.
export function annuityRate(amount: number, payment: number, months: number): null | number {
  if (amount <= 0 || months <= 0 || payment * months <= amount) {
    return null
  }

  // Платёж растёт вместе со ставкой, поэтому ставка ищется делением отрезка пополам. Месячная ставка меньше
  // payment / amount: аннуитетный платёж больше процентов за первый месяц.
  let low = 0
  let high = (payment / amount) * MONTHS_IN_YEAR * PERCENT

  for (let step = 0; step < RATE_SEARCH_STEPS; step++) {
    const middle = (low + high) / 2

    if (annuityPayment(amount, middle, months) < payment) {
      low = middle
    } else {
      high = middle
    }
  }

  return (low + high) / 2
}

// Аннуитет: равные платежи; в начале срока доля процентов высокая.
export function annuitySchedule(amount: number, annualRate: number, months: number): LoanSchedule {
  const payment = annuityPayment(amount, annualRate, months)

  return buildSchedule(amount, months, () => payment, annualRate)
}

// Рост баланса при ежемесячной капитализации и пополнениях в конце каждого месяца.
// Возвращает точку на каждый год, включая нулевой.
export function compoundGrowth({ annualRate, initial, monthly, years }: CompoundInput): GrowthPoint[] {
  const rate = monthlyRate(annualRate)
  const points: GrowthPoint[] = [{ balance: initial, contributed: initial, year: 0 }]
  let balance = initial
  let contributed = initial

  for (let month = 1; month <= years * MONTHS_IN_YEAR; month++) {
    balance = balance * (1 + rate) + monthly
    contributed += monthly

    if (month % MONTHS_IN_YEAR === 0) {
      points.push({ balance: roundMoney(balance), contributed: roundMoney(contributed), year: month / MONTHS_IN_YEAR })
    }
  }

  return points
}

// Дифференцированный: равные доли основного долга; платежи со временем уменьшаются, переплата ниже.
export function differentiatedSchedule(amount: number, annualRate: number, months: number): LoanSchedule {
  const principalPart = months > 0 ? amount / months : 0

  return buildSchedule(amount, months, (_remaining, interest) => principalPart + interest, annualRate)
}

// Экономия, если к каждому из `months` платежей добавлять `extra`, пока долг не закроется: сумма платежей
// по графику минус сумма увеличенных. Суммы внутри не округляются. Последний платёж ускорить нельзя: экономии нет.
export function extraPaymentSavings({ annualRate, extra, months, payment }: ExtraPaymentInput): number {
  const rate = monthlyRate(annualRate)
  let remaining = annuityPrincipal(payment, annualRate, months)
  let paid = 0

  for (let month = 1; month <= months; month++) {
    const due = remaining * (1 + rate)
    const paidNow = Math.min(payment + extra, due)
    paid += paidNow
    remaining = due - paidNow
  }

  // Погрешность вычислений не должна дать отрицательную экономию там, где её нет.
  return Math.max(0, payment * months - paid)
}

// Ежемесячное пополнение, чтобы дойти от `saved` до `target` за `months` месяцев, без процентов на накопления:
// ставку цели пользователь не вводит. Если месяцев не осталось — вся недостающая сумма сразу.
export function requiredMonthlySaving(target: number, saved: number, months: number): number {
  const gap = Math.max(0, target - saved)

  return months <= 0 ? gap : gap / months
}

// Округляет до сотых (тийин), чтобы в суммах на экране не было шума плавающей точки.
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

function buildSchedule(
  amount: number,
  months: number,
  nextPayment: (remaining: number, interest: number) => number,
  annualRate: number,
): LoanSchedule {
  const rate = monthlyRate(annualRate)
  const payments: LoanPayment[] = []
  let remaining = amount

  for (let month = 1; month <= months; month++) {
    const interest = remaining * rate
    // Последний платёж закрывает кредит точно и забирает накопленную погрешность округления.
    const principal = month === months ? remaining : nextPayment(remaining, interest) - interest
    remaining = Math.max(0, remaining - principal)
    payments.push({
      interest: roundMoney(interest),
      month,
      payment: roundMoney(principal + interest),
      principal: roundMoney(principal),
      remaining: roundMoney(remaining),
    })
  }

  const totalPaid = roundMoney(payments.reduce((sum, p) => sum + p.payment, 0))

  // Переплата не бывает отрицательной. Без неё вышло бы −0,01 при ставке 0 (платежи округлены до тийинов)
  // и минус вся сумма без срока, когда платежей нет.
  return { overpayment: Math.max(0, roundMoney(totalPaid - amount)), payments, totalPaid }
}

// Норматив долговой нагрузки Центрального банка (DSTI): платежи по кредитам физлица — не больше 50% дохода.
export const DSTI_LIMIT = 0.5

// Доля дохода выше нормы DSTI. Доля сравнивается такой, какой её видно на экране: 50,4 % показываются
// как 50 % и в норме, иначе вывод противоречил бы числу рядом.
export function exceedsDstiLimit(share: number): boolean {
  return roundPercent(share) > DSTI_LIMIT
}

// Правило 50/30/20: целевая доля дохода для каждой корзины.
export const RULE_50_30_20: Readonly<BucketSplit> = { needs: 0.5, savings: 0.2, wants: 0.3 }

// Минимум подушки безопасности в месяцах расходов: ниже него совет пополнить её; отметка на шкале главной.
export const MIN_FUND_MONTHS = 3

// На сколько месяцев средних расходов хватит накоплений. Рекомендуется 3–6. Накопления без расходов
// сравнить не с чем: null, а не Infinity, иначе подушка выглядела бы достаточной.
export function emergencyFundMonths(savings: number, monthlyExpenses: number): null | number {
  if (monthlyExpenses <= 0) {
    return savings > 0 ? null : 0
  }

  return savings / monthlyExpenses
}

// Покупательная способность суммы `amount` через `years` лет инфляции.
export function realValue(amount: number, inflationPercent: number, years: number): number {
  return amount / (1 + inflationPercent / PERCENT) ** years
}

// За сколько лет деньги удвоятся при данной годовой ставке: приближение по «правилу 72».
export function ruleOf72(annualRate: number): number {
  return annualRate > 0 ? 72 / annualRate : Infinity
}
