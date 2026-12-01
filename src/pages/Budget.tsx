import { useState } from 'react'
import { PlanTabs } from '../App'
import { useData } from '../lib/store'
import { budgetRow, catMonthBudget, catsOf, groupsOf, monthSummary, sumKind } from '../lib/budget'
import { daysInMonth, monthOf, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { Bar, Icon, MonthNav, levelText } from '../components/ui'

export function Budget() {
  const data = useData()
  const [ym, setYm] = useState(monthOf(today()))
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const s = monthSummary(data, ym)
  const overPlan = s.plannedExpense - s.base

  return (
    <>
      <PlanTabs />
      <header className="flex justify-between items-center">
        <h1 className="h-title">預算</h1>
        <MonthNav ym={ym} onChange={setYm} />
      </header>

      {overPlan > 0 && (
        <p className="border border-over text-over px-3 py-2 text-sm">
          各項預算加總 <span className="num">{fmt(s.plannedExpense)}</span>，超過預算基礎 <span className="num">{fmt(overPlan)}</span>
        </p>
      )}

      <section className="grid grid-cols-3 border border-hair bg-card">
        {[
          ['本月剩餘', s.remaining],
          ['存款合計', s.plannedSaving],
          ['存款後剩餘', s.afterSaving],
        ].map(([label, v], i) => (
          <div key={label} className={`p-3 flex flex-col gap-0.5 ${i ? 'border-l border-hair' : ''}`}>
            <span className="lbl">{label}</span>
            <span className={`num ${Number(v) < 0 ? 'text-over' : 'text-ink'}`}>{label === '存款合計' && !v ? '待填' : fmt(Number(v))}</span>
          </div>
        ))}
      </section>

      {groupsOf(data, 'expense').map((g) => {
        const rows = catsOf(data, g.id).map((c) => budgetRow(data, c, ym))
        const isClosed = closed[g.id]
        const spent = rows.reduce((a, r) => a + sumKind(data, 'expense', ym, ym, r.cat.id), 0)
        const planned = rows.reduce((a, r) => a + catMonthBudget(r.cat, ym), 0)
        return (
          <section key={g.id} className="flex flex-col gap-3">
            <button type="button" className="row border-b border-ink pb-1.5 text-left" onClick={() => setClosed({ ...closed, [g.id]: !isClosed })} aria-expanded={!isClosed}>
              <span className="text-ink font-medium flex items-center gap-1">
                <span className={`transition-transform ${isClosed ? '' : 'rotate-90'}`}>
                  <Icon name="right" size={14} />
                </span>
                {g.name}
              </span>
              <span className="num text-sm text-muted">
                本月 {fmt(spent)} / {fmt(planned)}
              </span>
            </button>
            {!isClosed &&
              rows.map((r) => (
                <div key={r.cat.id} className="flex flex-col gap-1">
                  <div className="row text-sm">
                    <span className={`flex items-center gap-1.5 min-w-0 ${levelText(r.level)}`}>
                      <span className="truncate">{r.cat.name}</span>
                      {r.cat.budgetMode === 'per_day' && <span className="tag">{r.cat.budgetAmount}×{daysInMonth(ym)}天</span>}
                      {r.window && <span className="tag">{r.window.label}</span>}
                    </span>
                    <span className={`num whitespace-nowrap ${levelText(r.level) || 'text-ink'}`}>
                      {fmt(r.actual)} <span className="text-muted">/ {r.budget ? fmt(r.budget) : '待填'}</span>
                    </span>
                  </div>
                  <Bar value={r.actual} max={r.budget} level={r.level} />
                </div>
              ))}
          </section>
        )
      })}

      {groupsOf(data, 'saving').map((g) => (
        <section key={g.id} className="flex flex-col gap-3">
          <div className="row border-b border-ink pb-1.5">
            <span className="text-ink font-medium">{g.name}</span>
            <span className="text-sm text-muted">本月已存 / 計畫</span>
          </div>
          {catsOf(data, g.id).map((c) => {
            const plan = catMonthBudget(c, ym)
            const done = sumKind(data, 'deposit', ym, ym, c.id)
            return (
              <div key={c.id} className="flex flex-col gap-1">
                <div className="row text-sm">
                  <span>{c.name}</span>
                  <span className="num text-ink">
                    {fmt(done)} <span className="text-muted">/ {plan ? fmt(plan) : '待填'}</span>
                  </span>
                </div>
                <Bar value={done} max={plan} plum />
              </div>
            )
          })}
        </section>
      ))}
      <p className="text-xs text-muted">80% 起變黃、超過變紅。雙月、季繳、年繳的項目按繳費週期比較（標籤上是週期月份）。預算金額可在「設定 · 類別與預算」修改。</p>
    </>
  )
}
