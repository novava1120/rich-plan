// Home calendar: one month (SUN–SAT), each day shows what was spent that day.
// Tap a day with spending to list its records; tap a record to see its detail.
import { useMemo, useState } from 'react'
import { useApp } from '../App'
import { useData } from '../lib/store'
import { catName } from '../lib/budget'
import { daysInMonth, fmtShort, monthOf, pad, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { isMealTxn, mealLabel } from '../lib/meals'
import { MonthNav, Sheet } from './ui'

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

export function SpendCalendar() {
  const data = useData()
  const { viewTxn } = useApp()
  const now = today()
  const [ym, setYm] = useState(monthOf(now))
  const [day, setDay] = useState<string | null>(null)

  // Expenses only (存入／動用存款 are not spending)
  const perDay = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of data.transactions) if (t.kind === 'expense' && monthOf(t.date) === ym) map.set(t.date, (map.get(t.date) ?? 0) + t.amount)
    return map
  }, [data.transactions, ym])
  const total = [...perDay.values()].reduce((s, v) => s + v, 0)

  const [y, m] = ym.split('-').map(Number)
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const days = daysInMonth(ym)

  const dayList = day
    ? data.transactions.filter((t) => t.date === day && t.kind === 'expense').sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    : []

  return (
    <section className="box flex flex-col gap-2">
      <div className="row items-center">
        <span className="lbl">日曆</span>
        <MonthNav ym={ym} onChange={setYm} />
      </div>

      <div className="grid grid-cols-7 gap-1">
        {DOW.map((w) => (
          <span key={w} className="num text-[10px] text-muted text-center pb-0.5">
            {w}
          </span>
        ))}
        {Array.from({ length: firstDow }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const iso = `${ym}-${pad(i + 1)}`
          const amt = perDay.get(iso)
          const isToday = iso === now
          const cls = `min-h-11 min-w-0 flex flex-col items-center gap-0.5 pt-1 pb-0.5 border ${
            isToday ? 'border-ink' : amt ? 'border-line bg-paper' : 'border-transparent'
          }`
          const label = (
            <>
              <span className={`num text-[13px] ${isToday ? 'text-ink font-medium' : 'text-body'}`}>{i + 1}</span>
              {amt ? <span className="num text-[9.5px] leading-tight text-accent max-w-full truncate px-0.5">{fmt(amt)}</span> : null}
            </>
          )
          return amt ? (
            <button key={iso} type="button" className={`${cls} active:bg-wash`} aria-label={`${fmtShort(iso)} 花費 NT$${fmt(amt)}`} onClick={() => setDay(iso)}>
              {label}
            </button>
          ) : (
            <span key={iso} className={cls}>
              {label}
            </span>
          )
        })}
      </div>

      <div className="row border-t border-hair pt-2 text-sm">
        <span className="text-muted">
          這個月花費 <span className="num text-ink">NT${fmt(total)}</span>
        </span>
        {ym !== monthOf(now) && (
          <button type="button" className="text-sm text-muted underline" onClick={() => setYm(monthOf(now))}>
            回到本月
          </button>
        )}
      </div>

      {day && (
        <Sheet title={`${fmtShort(day)} 的花費`} onClose={() => setDay(null)}>
          <div className="flex flex-col">
            {dayList.length === 0 && <p className="text-sm text-muted">這天沒有花費紀錄。</p>}
            {dayList.map((t) => (
              <button key={t.id} type="button" className="list-row" onClick={() => viewTxn(t.id)}>
                <span className="min-w-0 flex items-center gap-1.5 flex-wrap">
                  <span className="text-ink">{t.name || catName(data, t.categoryId)}</span>
                  {t.name && <span className="tag">{catName(data, t.categoryId)}</span>}
                  {isMealTxn(t) && t.meal && <span className="tag">{mealLabel(t.meal)}</span>}
                  {t.payment && <span className="tag">{t.payment}</span>}
                  {t.note && <span className="text-muted text-sm truncate">{t.note}</span>}
                </span>
                <span className="num text-ink">{fmt(t.amount)}</span>
              </button>
            ))}
          </div>
          <div className="row border-t border-ink pt-2 text-sm">
            <span className="text-muted">共 {dayList.length} 筆，點一筆看明細</span>
            <span className="num text-ink">NT${fmt(dayList.reduce((s, t) => s + t.amount, 0))}</span>
          </div>
        </Sheet>
      )}
    </section>
  )
}
