import { useEffect, useState, type ReactNode } from 'react'
import type { Level } from '../lib/budget'
import { addMonths, fmtMonth } from '../lib/dates'

const PATHS: Record<string, ReactNode> = {
  home: <><path d="M4 10.5 12 4l8 6.5V20H4z" /><path d="M10 20v-5h4v5" /></>,
  list: <><path d="M8 6h12M8 12h12M8 18h12" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
  cart: <><path d="M3 4h2.5l2 11h11l2-8H6.6" /><circle cx="9" cy="19" r="1.2" /><circle cx="17" cy="19" r="1.2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  chart: <><path d="M4 20V4M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>,
  plan: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /></>,
  bill: <><rect x="5" y="4" width="14" height="16" /><path d="M9 9h6M9 13h6M9 17h3" /></>,
  piggy: <><path d="M5 11a7 6 0 0 1 13-2h1v4h-1.5l-1 3H15v2h-3v-1.5h-2V18H7v-2.5A6 6 0 0 1 5 11z" /><path d="M14 9h.01" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></>,
  left: <path d="M15 6l-6 6 6 6" />,
  right: <path d="M9 6l6 6-6 6" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  del: <><path d="M9 6h11v12H9l-5-6z" /><path d="M12 10l4 4M16 10l-4 4" /></>,
}

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {PATHS[name]}
    </svg>
  )
}

const LEVEL_BG: Record<Level, string> = { ok: 'bg-accent', warn: 'bg-warn', over: 'bg-over' }

export function Bar({ value, max, level = 'ok', plum = false }: { value: number; max: number; level?: Level; plum?: boolean }) {
  const w = max > 0 ? Math.min(100, (value / max) * 100) : value > 0 ? 100 : 0
  return (
    <div className="h-1 bg-wash relative overflow-hidden">
      <div className={`absolute inset-y-0 left-0 ${plum ? 'bg-plum' : LEVEL_BG[level]}`} style={{ width: `${w}%` }} />
    </div>
  )
}

export const levelText = (l: Level) => (l === 'over' ? 'text-over' : l === 'warn' ? 'text-warn' : '')

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-40 flex justify-center desk:items-center bg-black/35" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="bg-paper w-full h-full desk:h-auto desk:max-h-[90dvh] desk:max-w-md desk:border desk:border-ink flex flex-col overflow-y-auto"
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex justify-between items-center px-4 py-3 border-b border-hair sticky top-0 bg-paper z-10">
          <h2 className="text-ink font-medium">{title}</h2>
          <button type="button" onClick={onClose} aria-label="關閉" className="p-1 text-ink">
            <Icon name="x" />
          </button>
        </div>
        <div className="p-4 flex-1 flex flex-col gap-4">{children}</div>
      </div>
    </div>
  )
}

/** In-page two-step delete (no browser confirm()). */
export function ConfirmDelete({ onConfirm, label = '刪除', hint = '確定要刪除嗎？刪除後無法復原。' }: { onConfirm: () => void; label?: string; hint?: string }) {
  const [ask, setAsk] = useState(false)
  if (!ask)
    return (
      <button type="button" className="text-over text-sm self-start py-1" onClick={() => setAsk(true)}>
        {label}
      </button>
    )
  return (
    <div className="border border-over p-3 flex flex-col gap-2">
      <span className="text-over text-sm">{hint}</span>
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" style={{ background: 'var(--over)', color: 'var(--paper)' }} onClick={onConfirm}>
          確定刪除
        </button>
        <button type="button" className="btn-line flex-1" onClick={() => setAsk(false)}>
          取消
        </button>
      </div>
    </div>
  )
}

export function MonthNav({ ym, onChange }: { ym: string; onChange: (ym: string) => void }) {
  return (
    <div className="flex items-center gap-1 text-ink">
      <button type="button" aria-label="上個月" className="p-1" onClick={() => onChange(addMonths(ym, -1))}>
        <Icon name="left" />
      </button>
      <span className="num text-[15px] min-w-[4.5em] text-center">{fmtMonth(ym)}</span>
      <button type="button" aria-label="下個月" className="p-1" onClick={() => onChange(addMonths(ym, 1))}>
        <Icon name="right" />
      </button>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="lbl">{label}</span>
      {children}
    </label>
  )
}

/** Integer-only number input; empty string means "not set". */
export function NumInput({ id, value, onChange, placeholder }: { id: string; value: number | null; onChange: (v: number | null) => void; placeholder?: string }) {
  return (
    <input
      id={id}
      className="input num"
      inputMode="numeric"
      placeholder={placeholder ?? '待填'}
      value={value ?? ''}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, '')
        onChange(digits === '' ? null : Number(digits))
      }}
    />
  )
}
