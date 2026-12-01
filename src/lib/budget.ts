import type { Category, Data, Group } from './types'
import { daysInMonth, monthOf } from './dates'
import { cycleWindow, type CycleWindow } from './bills'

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

export function monthSummary(data: Data, ym: string) {
  const base = data.settings.monthlyBudget
  const spent = sumKind(data, 'expense', ym, ym)
  const plannedExpense = expenseCats(data).reduce((s, c) => s + catMonthBudget(c, ym), 0)
  const plannedSaving = savingCats(data).reduce((s, c) => s + catMonthBudget(c, ym), 0)
  const deposited = sumKind(data, 'deposit', ym, ym)
  const remaining = base - spent
  return { base, spent, remaining, plannedExpense, plannedSaving, deposited, afterSaving: remaining - plannedSaving }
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
