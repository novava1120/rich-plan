export const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
export const ntd = (n: number) => `NT$${fmt(n)}`
export const pct = (part: number, total: number) => (total > 0 ? `${((part / total) * 100).toFixed(1)}%` : '0%')
