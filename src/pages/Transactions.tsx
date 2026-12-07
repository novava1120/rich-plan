import { useMemo, useState } from 'react'
import { useApp } from '../App'
import { useData } from '../lib/store'
import { catName, groupOfCat, groupsOf } from '../lib/budget'
import { fmtShort, monthOf, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { Icon, MonthNav } from '../components/ui'
import type { Txn } from '../lib/types'
import { isMealTxn, mealLabel } from '../lib/meals'

const KIND_TAG = { deposit: '存入', withdraw: '動用' } as const

export function Transactions() {
  const data = useData()
  const { openEntry } = useApp()
  const [ym, setYm] = useState(monthOf(today()))
  const [q, setQ] = useState('')
  const [groupId, setGroupId] = useState('all')

  const groups = [...groupsOf(data, 'expense'), ...groupsOf(data, 'saving')]

  const list = useMemo(() => {
    const query = q.trim().toLowerCase()
    return data.transactions
      .filter((t) => monthOf(t.date) === ym)
      .filter((t) => groupId === 'all' || groupOfCat(data, t.categoryId)?.id === groupId)
      .filter((t) => !query || [t.note, t.name ?? '', t.store ?? '', t.payment ?? '', catName(data, t.categoryId)].some((x) => x.toLowerCase().includes(query)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  }, [data, ym, q, groupId])

  const days = useMemo(() => {
    const map = new Map<string, Txn[]>()
    for (const t of list) map.set(t.date, [...(map.get(t.date) ?? []), t])
    return [...map.entries()]
  }, [list])

  const total = list.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0)

  return (
    <>
      <header className="flex justify-between items-center">
        <h1 className="h-title">明細</h1>
        <MonthNav ym={ym} onChange={setYm} />
      </header>

      <label className="flex items-center gap-2 border border-line bg-card px-3 py-2 text-muted">
        <Icon name="search" size={16} />
        <input id="search" className="bg-transparent outline-none w-full text-ink" placeholder="搜尋名稱、備註、通路、付款方式或類別" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="chip" aria-pressed={groupId === 'all'} onClick={() => setGroupId('all')}>
          全部
        </button>
        {groups.map((g) => (
          <button key={g.id} type="button" className="chip" aria-pressed={groupId === g.id} onClick={() => setGroupId(g.id)}>
            {g.short}
          </button>
        ))}
      </div>

      <section className="flex flex-col">
        {days.length === 0 && <p className="text-sm text-muted py-6">這個月沒有符合的紀錄。</p>}
        {days.map(([date, items]) => (
          <div key={date} className="flex flex-col">
            <div className="flex justify-between num text-xs text-muted pt-4 pb-1 border-b border-line">
              <span>{fmtShort(date)}</span>
              <span>{fmt(items.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0))}</span>
            </div>
            {items.map((t) => (
              <button key={t.id} type="button" className="list-row" onClick={() => openEntry({ txn: t })}>
                <span className="min-w-0 flex items-center gap-1.5 flex-wrap">
                  {t.name ? (
                    <>
                      <span className="text-ink">{t.name}</span>
                      <span className="tag">{catName(data, t.categoryId)}</span>
                    </>
                  ) : (
                    <span className="text-ink">{catName(data, t.categoryId)}</span>
                  )}
                  {isMealTxn(t) && t.meal && <span className="tag">{mealLabel(t.meal)}</span>}
                  {t.payment && <span className="tag">{t.payment}</span>}
                  {t.store && <span className="text-muted text-sm">@{t.store}</span>}
                  {t.note && <span className="text-muted text-sm truncate">{t.note}</span>}
                  {(t.promoNote || t.promoQty) && <span className="tag tag-plum">{t.promoNote || '活動價'}</span>}
                  {!!t.photoIds?.length && <span className="tag">照片 {t.photoIds.length}</span>}
                  {t.needId && <span className="tag">需求</span>}
                  {t.billId && <span className="tag">固定</span>}
                  {t.status === 'estimated' && <span className="tag tag-plum">待確認</span>}
                  {t.kind !== 'expense' && <span className="tag tag-plum">{KIND_TAG[t.kind]}</span>}
                </span>
                <span className={`num ${t.kind === 'expense' ? 'text-ink' : 'text-plum'}`}>{fmt(t.amount)}</span>
              </button>
            ))}
          </div>
        ))}
      </section>

      <div className="row border-t border-ink pt-2 text-sm">
        <span className="text-muted">共 {list.length} 筆</span>
        <span>
          支出合計 <span className="num text-ink">{fmt(total)}</span>
        </span>
      </div>
    </>
  )
}
