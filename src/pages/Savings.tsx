import { useState } from 'react'
import { PlanTabs, useApp } from '../App'
import { actions, useData } from '../lib/store'
import { catMonthBudget, goalBalance, savingCats } from '../lib/budget'
import { monthOf, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { Bar, Field, NumInput, Sheet } from '../components/ui'
import type { Category, Goal } from '../lib/types'

export function Savings() {
  const data = useData()
  const { openEntry } = useApp()
  const [editing, setEditing] = useState<Category | null>(null)
  const ym = monthOf(today())

  return (
    <>
      <PlanTabs />
      <h1 className="h-title">存款目標</h1>
      <p className="text-sm text-muted">累積金額＝起始金額＋存入－動用。「動用存款」會從累積扣掉，但不算進當月支出。</p>

      {savingCats(data).map((c) => {
        const goal = data.goals.find((g) => g.categoryId === c.id)
        const balance = goalBalance(data, c.id)
        const target = goal?.targetAmount ?? 0
        return (
          <section key={c.id} className={`box ${target ? 'box-strong' : ''}`}>
            <div className="row">
              <span className="text-ink font-medium">{c.name}</span>
              <button type="button" className="text-sm text-muted" onClick={() => setEditing(c)}>
                設定
              </button>
            </div>
            <div className="row">
              <span className="num text-ink text-2xl">{fmt(balance)}</span>
              <span className="num text-muted text-sm">{target ? `/ ${fmt(target)}` : '目標待設定'}</span>
            </div>
            <Bar value={balance} max={target} plum />
            <div className="row text-sm text-muted">
              <span>
                每月存 <span className="num text-ink">{c.budgetAmount ? fmt(catMonthBudget(c, ym)) : '待填'}</span>
              </span>
              {goal?.targetDate && <span className="num">目標 {goal.targetDate.replace('-', '/')}</span>}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" className="btn-line text-sm" onClick={() => openEntry({ kind: 'deposit', categoryId: c.id })}>
                存入
              </button>
              <button type="button" className="btn-line text-sm" onClick={() => openEntry({ kind: 'withdraw', categoryId: c.id })}>
                動用
              </button>
            </div>
          </section>
        )
      })}

      {editing && <GoalEditor cat={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function GoalEditor({ cat, onClose }: { cat: Category; onClose: () => void }) {
  const data = useData()
  const existing = data.goals.find((g) => g.categoryId === cat.id)
  const [goal, setGoal] = useState<Goal>(existing ?? { id: `goal-${cat.id}`, categoryId: cat.id, targetAmount: null, targetDate: null, initialAmount: 0 })
  const [monthly, setMonthly] = useState(cat.budgetAmount)

  return (
    <Sheet title={`${cat.name} · 設定`} onClose={onClose}>
      <Field label="每月預計存多少（會算進「每月存款合計」）">
        <NumInput id="goal-monthly" value={monthly} onChange={setMonthly} />
      </Field>
      <Field label="目標金額">
        <NumInput id="goal-target" value={goal.targetAmount} onChange={(targetAmount) => setGoal({ ...goal, targetAmount })} placeholder="不設定" />
      </Field>
      <Field label="目標月份">
        <input id="goal-date" type="month" className="input num" value={goal.targetDate ?? ''} onChange={(e) => setGoal({ ...goal, targetDate: e.target.value || null })} />
      </Field>
      <Field label="起始金額（開始記帳前已經存了多少）">
        <NumInput id="goal-initial" value={goal.initialAmount || null} onChange={(v) => setGoal({ ...goal, initialAmount: v ?? 0 })} placeholder="0" />
      </Field>
      <button
        type="button"
        className="btn"
        onClick={() => {
          actions.saveGoal(goal)
          actions.saveCategory({ ...cat, budgetAmount: monthly })
          onClose()
        }}
      >
        儲存
      </button>
    </Sheet>
  )
}
