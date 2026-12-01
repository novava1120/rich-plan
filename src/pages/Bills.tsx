import { useState } from 'react'
import { PlanTabs } from '../App'
import { actions, useData } from '../lib/store'
import { catName, expenseCats } from '../lib/budget'
import { ALL_MONTHS, billMissing, chargeMonths, cycleText } from '../lib/bills'
import { EVEN, ODD } from '../lib/seed'
import { monthOf, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { ConfirmDelete, Field, NumInput, Seg, Sheet } from '../components/ui'
import type { Bill, Cycle } from '../lib/types'

const CYCLES: [Cycle, string][] = [
  ['monthly', '每月'],
  ['bimonthly', '雙月'],
  ['quarterly', '每三個月'],
  ['yearly', '每年'],
]

export function Bills() {
  const data = useData()
  const [editing, setEditing] = useState<Bill | null>(null)

  const newBill = (): Bill => ({
    id: crypto.randomUUID(),
    categoryId: expenseCats(data).find((c) => !data.bills.some((b) => b.categoryId === c.id))?.id ?? expenseCats(data)[0]?.id ?? '',
    amount: null,
    cycle: 'monthly',
    months: [],
    day: null,
    amountVaries: false,
    active: true,
    startPeriod: monthOf(today()),
  })

  return (
    <>
      <PlanTabs />
      <header className="flex justify-between items-center">
        <h1 className="h-title">固定費用</h1>
        <button type="button" className="btn-line text-sm" onClick={() => setEditing(newBill())}>
          ＋ 新增
        </button>
      </header>
      <p className="text-sm text-muted">到了扣款日會自動在明細產生一筆紀錄。金額不固定或還沒填扣款日的，會標「待確認」，扣款後點進去改成實際金額。</p>

      {CYCLES.map(([cycle, label]) => {
        const list = data.bills.filter((b) => b.cycle === cycle)
        if (!list.length) return null
        return (
          <section key={cycle} className="flex flex-col">
            <span className="lbl text-ink border-b border-line pb-1">{label}</span>
            {list.map((b) => {
              const missing = billMissing(b)
              return (
                <button key={b.id} type="button" className={`list-row ${b.active ? '' : 'opacity-50'}`} onClick={() => setEditing(b)}>
                  <span className="min-w-0 flex flex-col gap-0.5">
                    <span className="text-ink">{catName(data, b.categoryId)}</span>
                    <span className="flex flex-wrap gap-1">
                      <span className="tag">{cycleText(b)}</span>
                      {b.day != null && <span className="tag">每期 {b.day} 日</span>}
                      {missing.length > 0 && <span className="tag tag-plum">{missing.join('、')}待填</span>}
                      {b.amountVaries && <span className="tag">金額不固定</span>}
                      {!b.active && <span className="tag">已停用</span>}
                    </span>
                  </span>
                  <span className="num text-ink">{b.amount != null ? fmt(b.amount) : '—'}</span>
                </button>
              )
            })}
          </section>
        )
      })}

      {editing && <BillEditor bill={editing} isNew={!data.bills.some((b) => b.id === editing.id)} onClose={() => setEditing(null)} />}
    </>
  )
}

function BillEditor({ bill, isNew, onClose }: { bill: Bill; isNew: boolean; onClose: () => void }) {
  const data = useData()
  const [b, setB] = useState<Bill>(bill)
  const patch = (p: Partial<Bill>) => setB({ ...b, ...p })

  function setCycle(cycle: Cycle) {
    // Sensible starting months per cycle; the user can change them below
    const months = cycle === 'bimonthly' ? ODD : cycle === 'monthly' ? [] : b.cycle === cycle ? b.months : []
    patch({ cycle, months })
  }

  const firstQuarter = b.cycle === 'quarterly' && b.months.length ? Math.min(...b.months) : 0

  return (
    <Sheet title={isNew ? '新增固定費用' : `${catName(data, b.categoryId)}`} onClose={onClose}>
      <Field label="記到哪個類別">
        <select id="bill-cat" className="input" value={b.categoryId} onChange={(e) => patch({ categoryId: e.target.value })}>
          {expenseCats(data).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="每期金額（NT$，不知道可留空）">
        <NumInput id="bill-amount" value={b.amount} onChange={(amount) => patch({ amount })} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input id="bill-varies" type="checkbox" checked={b.amountVaries} onChange={(e) => patch({ amountVaries: e.target.checked })} />
        每期金額不固定（例如水電費），產生後標「待確認」
      </label>

      <Field label="扣款週期">
        <Seg label="扣款週期" value={b.cycle} options={CYCLES} onChange={setCycle} />
      </Field>

      {b.cycle === 'bimonthly' && (
        <Field label="扣款月份">
          <Seg
            label="扣款月份"
            value={b.months[0] === 2 ? 'even' : 'odd'}
            options={[
              ['odd', '基數月 1/3/5…'],
              ['even', '偶數月 2/4/6…'],
            ]}
            onChange={(v) => patch({ months: v === 'odd' ? ODD : EVEN })}
          />
        </Field>
      )}

      {b.cycle === 'quarterly' && (
        <Field label="扣款月份">
          <select id="bill-quarter" className="input" value={firstQuarter} onChange={(e) => {
            const m = Number(e.target.value)
            patch({ months: m ? [m, m + 3, m + 6, m + 9] : [] })
          }}>
            <option value={0}>還不知道</option>
            <option value={1}>1 / 4 / 7 / 10 月</option>
            <option value={2}>2 / 5 / 8 / 11 月</option>
            <option value={3}>3 / 6 / 9 / 12 月</option>
          </select>
        </Field>
      )}

      {b.cycle === 'yearly' && (
        <Field label="扣款月份">
          <select id="bill-year-month" className="input" value={b.months[0] ?? 0} onChange={(e) => {
            const m = Number(e.target.value)
            patch({ months: m ? [m] : [] })
          }}>
            <option value={0}>還不知道</option>
            {ALL_MONTHS.map((m) => (
              <option key={m} value={m}>
                {m} 月
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="扣款日">
        <select id="bill-day" className="input" value={b.day ?? 0} onChange={(e) => patch({ day: Number(e.target.value) || null })}>
          <option value={0}>還不知道（先記在當月 1 日，標待確認）</option>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              每期 {d} 日{d > 28 ? '（小月改月底）' : ''}
            </option>
          ))}
        </select>
      </Field>

      <label className="flex items-center gap-2 text-sm">
        <input id="bill-active" type="checkbox" checked={b.active} onChange={(e) => patch({ active: e.target.checked })} />
        啟用（取消勾選就不會再自動產生）
      </label>

      {b.cycle !== 'monthly' && chargeMonths(b).length === 0 && <p className="text-sm text-plum">扣款月份還沒填，填好之前不會自動產生紀錄。</p>}

      <button
        type="button"
        className="btn"
        disabled={!b.categoryId}
        onClick={() => {
          actions.saveBill(b)
          actions.runBills()
          onClose()
        }}
      >
        儲存
      </button>
      {!isNew && (
        <ConfirmDelete
          label="刪除這項固定費用"
          hint="刪除後不會再自動產生；已經記進明細的紀錄會保留。"
          onConfirm={() => {
            actions.deleteBill(b.id)
            onClose()
          }}
        />
      )}
    </Sheet>
  )
}
