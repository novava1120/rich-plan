// 付款方式. Stored on each record as its display text, e.g. "R卡", "轉帳-中", or the text typed for 其他.
export const TRANSFER = '轉帳'
export const OTHER = '其他'
export const TRANSFER_BANKS = ['中', 'R', 'mo', '玉']
export const PAY_MAIN = ['LINE Pay-中', 'LINE Pay-R', 'R卡', '中卡', 'mo卡', '玉山錢包', TRANSFER, '現金', OTHER]

/** Which main chip a saved value belongs to, plus the extra part (bank or typed text). */
export function splitPayment(v: string | null | undefined): { main: string; detail: string } {
  if (!v) return { main: '', detail: '' }
  if (v.startsWith(`${TRANSFER}-`)) return { main: TRANSFER, detail: v.slice(TRANSFER.length + 1) }
  if (PAY_MAIN.includes(v)) return { main: v, detail: '' }
  return { main: OTHER, detail: v }
}

