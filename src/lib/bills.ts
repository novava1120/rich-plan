import type { Bill } from './types'
import { addMonths, daysInMonth, fromIndex, monthNum, pad, ymIndex } from './dates'
import { EVEN, ODD } from './seed'

export const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

export function chargeMonths(b: Bill): number[] {
  return b.cycle === 'monthly' ? ALL_MONTHS : [...b.months].sort((x, y) => x - y)
}

export function billDate(b: Bill, ym: string): string {
  const day = Math.min(b.day ?? 1, daysInMonth(ym))
  return `${ym}-${pad(day)}`
}

/** True when the bill is missing information the user still has to fill in. */
export function billMissing(b: Bill): string[] {
  const out: string[] = []
  if (b.amount == null) out.push('金額')
  if (b.cycle !== 'monthly' && b.months.length === 0) out.push('月份')
  if (b.day == null) out.push('扣款日')
  return out
}

export function cycleText(b: Bill): string {
  const ms = chargeMonths(b)
  switch (b.cycle) {
    case 'monthly':
      return '每月'
    case 'bimonthly':
      if (sameList(ms, ODD)) return '雙月 · 基數月'
      if (sameList(ms, EVEN)) return '雙月 · 偶數月'
      return ms.length ? `雙月 · ${ms.join('/')} 月` : '雙月 · 月份待填'
    case 'quarterly':
      return ms.length ? `每三個月 · ${ms.join('/')} 月` : '每三個月 · 月份待填'
    case 'yearly':
      return ms.length ? `每年 ${ms.join('/')} 月` : '每年 · 月份待填'
  }
}

const sameList = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])

export interface CycleWindow {
  start: string
  end: string
  span: number
  label: string
}

/** The billing cycle that contains `ym`, e.g. gas (even months) in Dec → Nov–Dec. Null for monthly bills. */
export function cycleWindow(b: Bill, ym: string): CycleWindow | null {
  const ms = chargeMonths(b)
  if (b.cycle === 'monthly' || ms.length === 0 || ms.length === 12) return null
  const year = Number(ym.slice(0, 4))
  const m = monthNum(ym)
  const nextM = ms.find((x) => x >= m)
  const end = nextM != null ? `${year}-${pad(nextM)}` : `${year + 1}-${pad(ms[0])}`
  const endM = monthNum(end)
  const idx = ms.indexOf(endM)
  const prev = idx > 0 ? `${end.slice(0, 4)}-${pad(ms[idx - 1])}` : `${Number(end.slice(0, 4)) - 1}-${pad(ms[ms.length - 1])}`
  const start = addMonths(prev, 1)
  const span = ymIndex(end) - ymIndex(prev)
  const label = span >= 12 ? `${fromIndex(ymIndex(start)).replace('-', '/')}–${end.replace('-', '/')}` : `${monthNum(start)}–${endM}月`
  return { start, end, span, label }
}
