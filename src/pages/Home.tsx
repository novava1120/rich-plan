import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { useData } from '../lib/store'
import { budgetRow, catName, expenseCats, levelOf, monthSummary } from '../lib/budget'
import { billMissing, upcomingThisMonth } from '../lib/bills'
import { fmtFull, fmtShort, monthOf, nowTime, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { Bar, Icon, levelText } from '../components/ui'

export function Home() {
  const data = useData()
  const { go, openEntry } = useApp()
  const [clock, setClock] = useState(nowTime())
  useEffect(() => {
    const t = setInterval(() => setClock(nowTime()), 20_000)
    return () => clearInterval(t)
  }, [])

  const t = today()
  const ym = monthOf(t)
  const s = monthSummary(data, ym)
  const level = levelOf(s.spent, s.base)
  const overs = expenseCats(data)
    .map((c) => budgetRow(data, c, ym))
    .filter((r) => r.level === 'over')
  const estimated = data.transactions.filter((x) => x.status === 'estimated').sort((a, b) => a.date.localeCompare(b.date))
  const upcoming = upcomingThisMonth(data, t)
  // Only count gaps that stop a bill from being recorded properly (a missing day just falls back to the 1st)
  const missingCount = data.bills.filter((b) => b.active && billMissing(b).some((m) => m !== '扣款日')).length
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5)
  const hasAttention = overs.length + estimated.length + upcoming.length + missingCount > 0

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
        <span className={`num text-[40px] leading-none font-light ${s.remaining < 0 ? 'text-over' : 'text-ink'}`}>{fmt(s.remaining)}</span>
        <Bar value={s.spent} max={s.base} level={level} />
        <div className="row text-sm text-muted">
          <span>
            已花 <span className={`num ${levelText(level) || 'text-ink'}`}>{fmt(s.spent)}</span>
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

      {hasAttention && (
        <section className="box">
          <span className="lbl">需要注意</span>
          {overs.map((r) => (
            <button key={r.cat.id} type="button" className="row text-left" onClick={() => go('budget')}>
              <span className="text-over">{r.cat.name} 超支</span>
              <span className="num text-over">{r.budget > 0 ? `${Math.round((r.actual / r.budget) * 100)}%` : fmt(r.actual)}</span>
            </button>
          ))}
          {estimated.map((x) => (
            <button key={x.id} type="button" className="row text-left" onClick={() => openEntry({ txn: x })}>
              <span>
                {fmtShort(x.date)} {catName(data, x.categoryId)} <span className="tag tag-plum">待確認</span>
              </span>
              <span className="num text-ink">{x.amount ? fmt(x.amount) : '—'}</span>
            </button>
          ))}
          {upcoming.map(({ bill, date }) => (
            <div key={bill.id} className="row">
              <span>
                {fmtShort(date)} {catName(data, bill.categoryId)} <span className="tag">即將扣款</span>
              </span>
              <span className="num text-ink">{bill.amount != null ? fmt(bill.amount) : '—'}</span>
            </div>
          ))}
          {missingCount > 0 && (
            <button type="button" className="row text-left" onClick={() => go('bills')}>
              <span>{missingCount} 項固定費用資料待補</span>
              <span className="text-muted">
                <Icon name="right" size={16} />
              </span>
            </button>
          )}
        </section>
      )}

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
          <p className="text-sm text-muted py-3">還沒有紀錄。按下方 ＋ 記第一筆。</p>
        ) : (
          recent.map((x) => (
            <button key={x.id} type="button" className="list-row" onClick={() => openEntry({ txn: x })}>
              <span className="min-w-0 truncate">
                <span className="num text-xs text-muted mr-2">{fmtShort(x.date)}</span>
                {catName(data, x.categoryId)}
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
