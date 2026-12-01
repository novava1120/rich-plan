// All dates are Taiwan time (Asia/Taipei) and stored as plain strings.
const TZ = 'Asia/Taipei'
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

export const pad = (n: number) => String(n).padStart(2, '0')

export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

export function nowTime(): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())
}

export const monthOf = (date: string) => date.slice(0, 7)
export const monthNum = (ym: string) => Number(ym.slice(5, 7))

export function weekday(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

/** 12/15 TUE */
export const fmtShort = (date: string) => `${date.slice(5, 7)}/${date.slice(8, 10)} ${weekday(date)}`
/** 2026/12/15 TUE */
export const fmtFull = (date: string) => `${date.slice(0, 4)}/${fmtShort(date)}`
/** 2026/12 */
export const fmtMonth = (ym: string) => ym.replace('-', '/')

export function daysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/** Month index used for arithmetic: year * 12 + (month - 1) */
export function ymIndex(ym: string): number {
  const [y, m] = ym.split('-').map(Number)
  return y * 12 + m - 1
}

export function fromIndex(i: number): string {
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`
}

export const addMonths = (ym: string, n: number) => fromIndex(ymIndex(ym) + n)

export function monthRange(from: string, to: string): string[] {
  const out: string[] = []
  for (let i = ymIndex(from); i <= ymIndex(to); i++) out.push(fromIndex(i))
  return out
}
