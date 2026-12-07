// Shopping helpers shared by 記一筆 and 需求.
import type { Data } from './types'

export const STORE_PRESETS = ['7-11', '全家', '全聯', '家樂福', '蝦皮', 'momo']
export const UNITS = ['個', '組', '件', '盒', '包', '瓶', '雙', '份']

/** Presets first, then stores typed before (most used first). */
export function storeOptions(data: Data): string[] {
  const count = new Map<string, number>()
  for (const t of data.transactions) if (t.store) count.set(t.store, (count.get(t.store) ?? 0) + 1)
  const used = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s)
  return [...new Set([...STORE_PRESETS, ...used])]
}

// Pieces received from a deal note: 買二送一 / 買2送1 / 2+1 → 3 (0 when not recognised)
const CN: Record<string, number> = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
const toNum = (t: string) => (/^\d+$/.test(t) ? Number(t) : (CN[t] ?? 0))
export function dealPieces(note = ''): number {
  const m = note.match(/買\s*(\d+|[一二兩三四五六七八九十])\s*送\s*(\d+|[一二兩三四五六七八九十])/) || note.match(/(\d+)\s*\+\s*(\d+)/)
  return m ? toNum(m[1]) + toNum(m[2]) : 0
}

/** Per-piece price with one decimal, e.g. NT$66.7 */
export const unitMoney = (n: number) => 'NT$' + (Math.round(n * 10) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 })
