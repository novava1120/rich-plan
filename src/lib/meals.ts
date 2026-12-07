// 每日餐食 split into 早餐 / 午餐 / 晚餐 / 點心 (one category and one budget; the meal is a tag on each record).
import type { Data, Meal, Txn } from './types'

export const MEAL_CAT = 'c-meal'

export const MEALS: [Meal, string][] = [
  ['breakfast', '早餐'],
  ['lunch', '午餐'],
  ['dinner', '晚餐'],
  ['snack', '點心'],
]

export const mealLabel = (m: Meal | null | undefined) => MEALS.find(([v]) => v === m)?.[1] ?? '未分餐'

/** Best guess from the time of day ("HH:MM", Taiwan time); can be changed in the form. */
export function mealByTime(hhmm: string): Meal {
  const t = hhmm.slice(0, 5)
  if (t < '10:30') return 'breakfast'
  if (t < '14:30') return 'lunch'
  if (t < '17:00') return 'snack'
  if (t < '21:00') return 'dinner'
  return 'snack' // late-night snack
}

export const isMealTxn = (t: Txn) => t.kind === 'expense' && t.categoryId === MEAL_CAT

export interface MealSum {
  key: Meal | 'none'
  label: string
  total: number
  count: number
}

/** Totals per meal for months in [start, end] (YYYY-MM). Records saved before meals existed count as 未分餐. */
export function mealTotals(data: Data, start: string, end: string): MealSum[] {
  const rows: MealSum[] = [...MEALS.map(([key, label]) => ({ key, label, total: 0, count: 0 })), { key: 'none', label: '未分餐', total: 0, count: 0 }]
  for (const t of data.transactions) {
    const ym = t.date.slice(0, 7)
    if (!isMealTxn(t) || ym < start || ym > end) continue
    const row = rows.find((r) => r.key === (t.meal ?? 'none')) ?? rows[rows.length - 1]
    row.total += t.amount
    row.count += 1
  }
  return rows
}
