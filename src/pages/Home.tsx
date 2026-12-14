import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { useData } from '../lib/store'
import { catName, monthSummary, type PlanRow } from '../lib/budget'
import { billMissing } from '../lib/bills'
import { fmtFull, fmtShort, monthOf, nowTime, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { Icon, levelText } from '../components/ui'
import { SpendCalendar } from '../components/SpendCalendar'

export function Home() {
  const data = useData()
  const { go, openEntry, viewTxn } = useApp()
  const [clock, setClock] = useState(nowTime())
  useEffect(() => {
    const t = setInterval(() => setClock(nowTime()), 20_000)
    return () => clearInterval(t)
  }, [])

  const t = today()
  const ym = monthOf(t)
  const s = monthSummary(data, ym)
  const { fixed, later, estimate } = s.plan
  const missingCount = data.bills.filter((b) => b.active && billMissing(b).some((m) => m !== '扣款日')).length
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5)

  // Bar: real spending, then the reserved part, out of the monthly budget
  const pctOf = (v: number) => (s.base > 0 ? Math.min(100, Math.max(0, (v / s.base) * 100)) : 0)
  const spentW = pctOf(s.spent)
  const heldW = Math.min(100 - spentW, pctOf(s.held))
  const over = s.remaining < 0

  // Tap a row to enter this month's real amount (fixed bills pre-fill their usual amount)
  const enter = (r: PlanRow) =>
    openEntry({ kind: 'expense', categoryId: r.cat.id, amount: r.bill && !r.bill.amountVaries && !r.entered ? r.bill.amount ?? undefined : undefined })

  return (
    <>
      <header className="flex justify-between items-start">
        <div className="flex flex-col">
          <span className="num text-xs text-muted">
            {fmtFull(t)} · {clock}
          </span>
          <h1 className="h-title">{Number(ym.slice(0, 4))} 年 {Number(ym.slice(5))} 月</h1>
        </div>
        <button type="button" aria-label="設定" className="p-1 text-ink desk:hidden" onClick={() => go('settings')}>
          <Icon name="gear" size={20} />
        </button>
      </header>

      <section className="box box-strong">
        <span className="lbl">本月剩餘可花</span>
        <span className={`num text-[40px] leading-none font-light ${over ? 'text-over' : 'text-ink'}`}>{fmt(s.remaining)}</span>
        <div className="h-1.5 bg-wash relative overflow-hidden" aria-hidden="true">
          <div className={`absolute inset-y-0 left-0 ${over ? 'bg-over' : 'bg-accent'}`} style={{ width: `${spentW}%` }} />
          <div
            className="absolute inset-y-0"
            style={{ left: `${spentW}%`, width: `${heldW}%`, background: 'repeating-linear-gradient(135deg, var(--line) 0 3px, transparent 3px 6px)' }}
          />
        </div>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muted">
          <span className="flex items-center gap-1.5">
            <i className="inline-block w-2.5 h-2.5 bg-accent" />
            實際已扣 <span className="num text-ink">{fmt(s.spent)}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <i className="inline-block w-2.5 h-2.5" style={{ background: 'repeating-linear-gradient(135deg, var(--line) 0 2px, transparent 2px 4px)', outline: '1px solid var(--line)' }} />
            圈存中 <span className="num text-ink">{fmt(s.held)}</span>
          </span>
          <span>
            預算 <span className="num text-ink">{fmt(s.base)}</span>
          </span>
        </div>
      </section>

      <section className="grid grid-cols-2 border border-hair bg-card">
        <div className="p-3 flex flex-col gap-0.5">
          <span className="lbl">每月存款合計</span>
          <span className="num text-ink">{s.plannedSaving ? fmt(s.plannedSaving) : '待填'}</span>
        </div>
        <div className="p-3 flex flex-col gap-0.5 border-l border-hair">
          <span className="lbl">存款後剩餘</span>
          <span className={`num ${s.afterSaving < 0 ? 'text-over' : 'text-ink'}`}>{fmt(s.afterSaving)}</span>
        </div>
      </section>

      <section className="box gap-0 px-0 py-0">
        <PlanTable title="每月固定" rows={fixed} onPick={enter} fixedMode />
        {later.length > 0 && (
          <div className="px-3.5 pb-2 text-xs text-muted flex flex-wrap gap-x-3 gap-y-0.5">
            <span>本月不用繳：</span>
            {later.map((r) => (
              <span key={r.cat.id}>
                {r.cat.name} <span className="num">{r.next}</span>
              </span>
            ))}
          </div>
        )}
        <PlanTable title="每月預計花費" rows={estimate} onPick={enter} />
        {missingCount > 0 && (
          <button type="button" className="row px-3.5 py-2.5 border-t border-hair text-left text-sm text-plum" onClick={() => go('bills')}>
            <span>{missingCount} 項固定費用資料待補（金額或月份）</span>
            <Icon name="right" size={16} />
          </button>
        )}
      </section>

      <SpendCalendar />

      <section className="flex flex-col">
        <div className="row pb-1">
          <span className="lbl">最近記帳</span>
          {recent.length > 0 && (
            <button type="button" className="text-sm text-muted" onClick={() => go('list')}>
              看全部
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-muted py-3">還沒有紀錄。點上面任一項輸入實際金額，或按 ＋ 記一筆。</p>
        ) : (
          recent.map((x) => (
            <button key={x.id} type="button" className="list-row" onClick={() => viewTxn(x.id)}>
              <span className="min-w-0 truncate">
                <span className="num text-xs text-muted mr-2">{fmtShort(x.date)}</span>
                {x.name || catName(data, x.categoryId)}
                {x.name && <span className="text-muted"> · {catName(data, x.categoryId)}</span>}
                {x.note && <span className="text-muted"> · {x.note}</span>}
              </span>
              <span className={`num ${x.kind === 'expense' ? 'text-ink' : 'text-plum'}`}>
                {x.kind === 'withdraw' ? '−' : x.kind === 'deposit' ? '+' : ''}
                {fmt(x.amount)}
              </span>
            </button>
          ))
        )}
      </section>
    </>
  )
}

const COLS = 'grid grid-cols-[minmax(0,1fr)_3.2rem_4.6rem_4.6rem] gap-x-2 items-baseline'

/** Item | charge date | planned | actual (accumulated) */
function PlanTable({ title, rows, onPick, fixedMode = false }: { title: string; rows: PlanRow[]; onPick: (r: PlanRow) => void; fixedMode?: boolean }) {
  const planned = rows.reduce((s, r) => s + r.planned, 0)
  const actual = rows.reduce((s, r) => s + r.actual, 0)
  return (
    <div className="flex flex-col px-3.5 pt-3 pb-2">
      <div className={`${COLS} text-ink font-medium border-b border-ink pb-1.5`}>
        <span>{title}</span>
        <span className="lbl text-right">{fixedMode ? '繳費日' : ''}</span>
        <span className="lbl text-right">預估</span>
        <span className="lbl text-right">實際</span>
      </div>
      {rows.map((r) => {
        const lt = levelText(r.level)
        return (
          <button key={r.cat.id} type="button" onClick={() => onPick(r)} className={`${COLS} py-2 border-b border-hair text-left hover:bg-wash/40`}>
            <span className={`truncate ${lt || 'text-body'}`}>{r.cat.name}</span>
            <span className="num text-xs text-muted text-right">{r.date ? fmtShort(r.date).slice(0, 5) : ''}</span>
            <span className="num text-sm text-muted text-right">{r.planned ? fmt(r.planned) : '待填'}</span>
            <span className={`num text-right ${lt || 'text-ink'}`}>
              {fixedMode && !r.entered ? <span className="text-xs text-muted">圈存</span> : fmt(r.actual)}
            </span>
          </button>
        )
      })}
      <div className={`${COLS} pt-1.5 text-sm`}>
        <span className="text-muted">小計</span>
        <span />
        <span className="num text-right text-muted">{fmt(planned)}</span>
        <span className="num text-right text-ink">{fmt(actual)}</span>
      </div>
    </div>
  )
}
