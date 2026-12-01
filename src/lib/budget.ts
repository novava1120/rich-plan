import type { Bill, Category, Data, Group } from './types'
import { daysInMonth, monthNum, monthOf } from './dates'
import { billDate, chargeMonths, cycleWindow, type CycleWindow } from './bills'

export type Level = 'ok' | 'warn' | 'over'

export function levelOf(actual: number, budget: number): Level {
  if (budget <= 0) return actual > 0 ? 'over' : 'ok'
  const r = actual / budget
  return r > 1 ? 'over' : r >= 0.8 ? 'warn' : 'ok'
}

export function catMonthBudget(c: Category, ym: string): number {
  if (c.budgetAmount == null) return 0
  return c.budgetMode === 'per_day' ? c.budgetAmount * daysInMonth(ym) : c.budgetAmount
}

/** Sum of a transaction kind between two months (inclusive). */
export function sumKind(data: Data, kind: 'expense' | 'deposit' | 'withdraw', from: string, to: string, categoryId?: string): number {
  let s = 0
  for (const t of data.transactions) {
    if (t.kind !== kind) continue
    if (categoryId && t.categoryId !== categoryId) continue
    const ym = monthOf(t.date)
    if (ym >= from && ym <= to) s += t.amount
  }
  return s
}

export const groupsOf = (data: Data, kind: Group['kind']) => data.groups.filter((g) => g.kind === kind).sort((a, b) => a.sort - b.sort)

export const catsOf = (data: Data, groupId: string, includeArchived = false) =>
  data.categories.filter((c) => c.groupId === groupId && (includeArchived || !c.archived)).sort((a, b) => a.sort - b.sort)

export function expenseCats(data: Data): Category[] {
  return groupsOf(data, 'expense').flatMap((g) => catsOf(data, g.id))
}

export function savingCats(data: Data): Category[] {
  return groupsOf(data, 'saving').flatMap((g) => catsOf(data, g.id))
}

export interface BudgetRow {
  cat: Category
  budget: number
  actual: number
  window: CycleWindow | null
  level: Level
}

/** Budget vs actual for one category; bills that charge every few months compare over their own cycle. */
export function budgetRow(data: Data, cat: Category, ym: string): BudgetRow {
  const bill = data.bills.find((b) => b.active && b.categoryId === cat.id)
  const window = bill ? cycleWindow(bill, ym) : null
  const budget = window ? (cat.budgetAmount ?? 0) * window.span : catMonthBudget(cat, ym)
  const actual = window ? sumKind(data, 'expense', window.start, window.end, cat.id) : sumKind(data, 'expense', ym, ym, cat.id)
  return { cat, budget, actual, window, level: levelOf(actual, budget) }
}

export interface PlanRow {
  cat: Category
  bill: Bill | null
  date: string | null // charge date, only when the bill has a known day
  planned: number
  actual: number
  entered: boolean // the user has entered at least one real record this month
  held: number // amount still reserved (圈存) on top of the actual records
  level: Level
  next: string | null // for bills not charged this month: when they charge next
}

/**
 * Month plan with reserved amounts (圈存):
 * - Fixed bills reserve their charge amount until the user enters the real amount; then only the real amount counts.
 * - Estimated spending (meals, outings…) reserves its budget; only spending beyond the budget reduces it further.
 */
export function monthPlan(data: Data, ym: string) {
  const m = monthNum(ym)
  const fixed: PlanRow[] = []
  const later: PlanRow[] = []
  const estimate: PlanRow[] = []

  for (const cat of expenseCats(data)) {
    const actual = sumKind(data, 'expense', ym, ym, cat.id)
    const entered = data.transactions.some((t) => t.kind === 'expense' && t.categoryId === cat.id && monthOf(t.date) === ym)
    const bill = data.bills.find((b) => b.active && b.categoryId === cat.id) ?? null

    if (bill) {
      const months = chargeMonths(bill)
      const charges = months.includes(m)
      const planned = charges ? bill.amount ?? 0 : 0
      const held = entered ? 0 : planned
      const row: PlanRow = {
        cat, bill, actual, entered, held, planned,
        date: charges && bill.day != null ? billDate(bill, ym) : null,
        level: entered && actual > planned ? 'over' : 'ok',
        next: charges ? null : months.length ? `${months.find((x) => x > m) ?? months[0]}月` : '月份待填',
      }
      ;(charges || entered ? fixed : later).push(row)
    } else {
      const planned = catMonthBudget(cat, ym)
      estimate.push({ cat, bill: null, date: null, planned, actual, entered, held: Math.max(0, planned - actual), level: levelOf(actual, planned), next: null })
    }
  }

  // Known charge days first in date order, unknown days after
  fixed.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.cat.sort - b.cat.sort)
  return { fixed, later, estimate }
}

export function monthSummary(data: Data, ym: string) {
  const base = data.settings.monthlyBudget
  const plan = monthPlan(data, ym)
  const spent = sumKind(data, 'expense', ym, ym)
  const held = [...plan.fixed, ...plan.estimate].reduce((s, r) => s + r.held, 0)
  const plannedExpense = expenseCats(data).reduce((s, c) => s + catMonthBudget(c, ym), 0)
  const plannedSaving = savingCats(data).reduce((s, c) => s + catMonthBudget(c, ym), 0)
  const deposited = sumKind(data, 'deposit', ym, ym)
  const remaining = base - spent - held
  return { base, spent, held, remaining, plan, plannedExpense, plannedSaving, deposited, afterSaving: remaining - plannedSaving }
}

export function goalBalance(data: Data, categoryId: string): number {
  const goal = data.goals.find((g) => g.categoryId === categoryId)
  let s = goal?.initialAmount ?? 0
  for (const t of data.transactions) {
    if (t.categoryId !== categoryId) continue
    if (t.kind === 'deposit') s += t.amount
    if (t.kind === 'withdraw') s -= t.amount
  }
  return s
}

export const catName = (data: Data, id: string) => data.categories.find((c) => c.id === id)?.name ?? '（已刪除類別）'
export const groupOfCat = (data: Data, id: string) => data.groups.find((g) => g.id === data.categories.find((c) => c.id === id)?.groupId)
