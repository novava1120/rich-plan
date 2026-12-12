import { useState } from 'react'
import { Bar as RBar, BarChart, Legend, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useData } from '../lib/store'
import { catMonthBudget, catsOf, groupsOf, levelOf, sumKind } from '../lib/budget'
import { addMonths, monthOf, monthRange, monthNum, pad, today } from '../lib/dates'
import { fmt, ntd, pct } from '../lib/money'
import { Icon, Seg, levelText } from '../components/ui'
import type { Data } from '../lib/types'
import { MEAL_CAT, mealTotals } from '../lib/meals'

type PT = 'month' | 'quarter' | 'half' | 'year'
const SIZE: Record<PT, number> = { month: 1, quarter: 3, half: 6, year: 12 }
const COUNT: Record<PT, number> = { month: 6, quarter: 4, half: 4, year: 3 }
const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--line)']

function periodOf(pt: PT, ym: string) {
  const y = Number(ym.slice(0, 4))
  const size = SIZE[pt]
  const idx = Math.floor((monthNum(ym) - 1) / size)
  const start = `${y}-${pad(idx * size + 1)}`
  const end = addMonths(start, size - 1)
  const label = { month: `${y}/${ym.slice(5)}`, quarter: `${y} Q${idx + 1}`, half: `${y} ${idx ? '下半年' : '上半年'}`, year: `${y} 年` }[pt]
  const short = { month: `${monthNum(ym)}月`, quarter: `Q${idx + 1}`, half: idx ? '下半' : '上半', year: `${y}` }[pt]
  return { start, end, label, short }
}

const budgetFor = (data: Data, catIds: string[], start: string, end: string) =>
  monthRange(start, end).reduce((s, ym) => s + data.categories.filter((c) => catIds.includes(c.id)).reduce((a, c) => a + catMonthBudget(c, ym), 0), 0)

const axisTick = { fill: 'var(--muted)', fontSize: 11 }
const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 0, color: 'var(--ink)', fontSize: 12 }

export function Charts() {
  const data = useData()
  const current = monthOf(today())
  const [pt, setPt] = useState<PT>('month')
  const [anchor, setAnchor] = useState(current)
  const [view, setView] = useState<'share' | 'compare' | 'meal'>('share')
  const [pieBy, setPieBy] = useState<'group' | 'cat'>('group')

  const p = periodOf(pt, anchor)
  const groups = groupsOf(data, 'expense')
  const total = sumKind(data, 'expense', p.start, p.end)

  // Pie: share of spending
  let slices = (pieBy === 'group'
    ? groups.map((g) => ({ name: g.short, value: catsOf(data, g.id, true).reduce((s, c) => s + sumKind(data, 'expense', p.start, p.end, c.id), 0) }))
    : groups.flatMap((g) => catsOf(data, g.id, true)).map((c) => ({ name: c.name, value: sumKind(data, 'expense', p.start, p.end, c.id) }))
  )
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value)
  if (slices.length > 7) {
    const rest = slices.slice(6).reduce((s, x) => s + x.value, 0)
    slices = [...slices.slice(0, 6), { name: '其他', value: rest }]
  }

  // Bars: spending per period with the budget line
  const size = SIZE[pt]
  const series = Array.from({ length: COUNT[pt] }, (_, i) => {
    const q = periodOf(pt, addMonths(p.start, -(COUNT[pt] - 1 - i) * size))
    return { name: q.short, value: sumKind(data, 'expense', q.start, q.end), live: q.start <= current && current <= q.end }
  })
  const budgetLine = data.settings.monthlyBudget * size

  // Budget vs actual per group and category
  const compare = groups.map((g) => {
    const ids = catsOf(data, g.id).map((c) => c.id)
    return { name: g.short, budget: budgetFor(data, ids, p.start, p.end), actual: ids.reduce((s, id) => s + sumKind(data, 'expense', p.start, p.end, id), 0) }
  })

  return (
    <>
      <header className="flex justify-between items-center">
        <h1 className="h-title">圖表</h1>
        <div className="flex items-center gap-1 text-ink">
          <button type="button" aria-label="上一期" className="p-1" onClick={() => setAnchor(addMonths(p.start, -size))}>
            <Icon name="left" />
          </button>
          <span className="num text-sm min-w-[6.5em] text-center">{p.label}</span>
          <button type="button" aria-label="下一期" className="p-1" onClick={() => setAnchor(addMonths(p.start, size))}>
            <Icon name="right" />
          </button>
        </div>
      </header>

      <Seg label="期間" value={pt} onChange={setPt} options={[['month', '月'], ['quarter', '季'], ['half', '半年'], ['year', '年']]} />
      <div className="sub">
        <button type="button" aria-pressed={view === 'share'} onClick={() => setView('share')}>
          支出比例
        </button>
        <button type="button" aria-pressed={view === 'compare'} onClick={() => setView('compare')}>
          預算 vs 實際
        </button>
        <button type="button" aria-pressed={view === 'meal'} onClick={() => setView('meal')}>
          餐食
        </button>
      </div>

      {view === 'meal' ? (
        <MealView data={data} pt={pt} start={p.start} end={p.end} current={current} />
      ) : view === 'share' ? (
        <section className="flex flex-col gap-3">
          <div className="row">
            <span className="text-sm">
              總支出 <span className="num text-ink">{ntd(total)}</span>
            </span>
            <div className="w-36">
              <Seg label="圓餅圖分類方式" value={pieBy} onChange={setPieBy} options={[['group', '分組'], ['cat', '項目']]} />
            </div>
          </div>
          {slices.length === 0 ? (
            <p className="text-sm text-muted py-8 text-center">這段期間還沒有支出。</p>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-48 h-48 shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={slices} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="100%" stroke="var(--paper)" strokeWidth={2} isAnimationActive={false}>
                      {slices.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => ntd(Number(v))} contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex flex-col gap-1.5 w-full min-w-0 text-sm">
                {slices.map((x, i) => (
                  <li key={x.name} className="row">
                    <span className="flex items-center gap-2 min-w-0">
                      <i className="inline-block w-3 h-[3px] shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="truncate">{x.name}</span>
                    </span>
                    <span className="num text-ink whitespace-nowrap">
                      {pct(x.value, total)} <span className="text-muted text-xs">{fmt(x.value)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <span className="lbl pt-2">每期支出（虛線＝預算 {fmt(budgetLine)}）</span>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={series} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--hair)" />
                <XAxis dataKey="name" tick={axisTick} axisLine={{ stroke: 'var(--line)' }} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} domain={[0, (max: number) => Math.max(max, budgetLine) * 1.1]} />
                <Tooltip formatter={(v) => ntd(Number(v))} contentStyle={tooltipStyle} cursor={{ fill: 'var(--wash)', opacity: 0.5 }} />
                <ReferenceLine y={budgetLine} stroke="var(--plum)" strokeDasharray="4 3" />
                <RBar dataKey="value" name="支出" maxBarSize={36} isAnimationActive={false}>
                  {series.map((x, i) => (
                    <Cell key={i} fill={x.value > budgetLine ? 'var(--over)' : x.live ? 'var(--c3)' : 'var(--c1)'} />
                  ))}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <span className="text-xs text-muted">紅色＝超過預算；淺色＝這一期還沒結束。</span>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={compare} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--hair)" />
                <XAxis dataKey="name" tick={axisTick} axisLine={{ stroke: 'var(--line)' }} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                <Tooltip formatter={(v) => ntd(Number(v))} contentStyle={tooltipStyle} cursor={{ fill: 'var(--wash)', opacity: 0.5 }} />
                <RBar dataKey="budget" name="預算" fill="var(--c3)" maxBarSize={28} isAnimationActive={false} />
                <RBar dataKey="actual" name="實際" maxBarSize={28} isAnimationActive={false}>
                  {compare.map((x, i) => (
                    <Cell key={i} fill={x.actual > x.budget ? 'var(--over)' : 'var(--c1)'} />
                  ))}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><i className="inline-block w-3 h-2" style={{ background: 'var(--c3)' }} />預算</span>
            <span className="flex items-center gap-1.5"><i className="inline-block w-3 h-2" style={{ background: 'var(--c1)' }} />實際</span>
            <span className="flex items-center gap-1.5"><i className="inline-block w-3 h-2" style={{ background: 'var(--over)' }} />超支</span>
          </div>

          {groups.map((g) => (
            <div key={g.id} className="flex flex-col">
              <span className="lbl text-ink pt-3 pb-1 border-b border-line">{g.name}</span>
              {catsOf(data, g.id).map((c) => {
                const b = budgetFor(data, [c.id], p.start, p.end)
                const a = sumKind(data, 'expense', p.start, p.end, c.id)
                return (
                  <div key={c.id} className="row py-1.5 border-b border-hair text-sm">
                    <span className={`truncate ${levelText(levelOf(a, b))}`}>{c.name}</span>
                    <span className={`num whitespace-nowrap ${levelText(levelOf(a, b)) || 'text-ink'}`}>
                      {fmt(a)} <span className="text-muted">/ {b ? fmt(b) : '—'}</span>
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
          <p className="text-xs text-muted">這裡用每月預算 × 月數比較。雙月、季繳的項目在單月看會忽高忽低，看「季」或「年」比較準；按週期比較請看「計畫 · 預算」。</p>
        </section>
      )}
    </>
  )
}

const MEAL_COLORS: Record<string, string> = { breakfast: 'var(--c3)', lunch: 'var(--c1)', dinner: 'var(--c2)', snack: 'var(--c5)', prep: 'var(--c4)', none: 'var(--c6)' }

/** 每日餐食 split by meal: bars per period (stacked) and this period's table. */
function MealView({ data, pt, start, end, current }: { data: Data; pt: PT; start: string; end: string; current: string }) {
  const size = SIZE[pt]
  const rows = mealTotals(data, start, end)
  const total = rows.reduce((s, r) => s + r.total, 0)
  const budget = budgetFor(data, [MEAL_CAT], start, end)
  const hasNone = rows.some((r) => r.key === 'none' && r.total > 0)
  const shown = rows.filter((r) => r.key !== 'none' || hasNone)

  const series = Array.from({ length: COUNT[pt] }, (_, i) => {
    const q = periodOf(pt, addMonths(start, -(COUNT[pt] - 1 - i) * size))
    const sums = mealTotals(data, q.start, q.end)
    return { name: q.short, live: q.start <= current && current <= q.end, ...Object.fromEntries(sums.map((r) => [r.key, r.total])) }
  })
  const seriesHasNone = series.some((x) => (x as Record<string, unknown>).none)

  if (!data.categories.some((c) => c.id === MEAL_CAT))
    return <p className="text-sm text-muted py-8 text-center">找不到「每日餐食」類別。</p>

  return (
    <section className="flex flex-col gap-3">
      <div className="row text-sm">
        <span>
          餐食合計 <span className="num text-ink">{ntd(total)}</span>
        </span>
        <span className={`num ${levelText(levelOf(total, budget)) || 'text-muted'}`}>預算 {fmt(budget)}</span>
      </div>

      {total === 0 ? (
        <p className="text-sm text-muted py-6 text-center">這段期間還沒有餐食紀錄。</p>
      ) : (
        <div className="flex flex-col">
          <div className="grid grid-cols-[minmax(0,1fr)_2.6rem_4.6rem_4.2rem_3rem] gap-x-2 text-xs text-muted pb-1 border-b border-line">
            <span>餐別</span>
            <span className="text-right">次數</span>
            <span className="text-right">金額</span>
            <span className="text-right">平均／次</span>
            <span className="text-right">占比</span>
          </div>
          {shown.map((r) => (
            <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_2.6rem_4.6rem_4.2rem_3rem] gap-x-2 items-center py-1.5 border-b border-hair text-sm">
              <span className="flex items-center gap-2">
                <i className="inline-block w-3 h-2 shrink-0" style={{ background: MEAL_COLORS[r.key] }} />
                {r.label}
              </span>
              <span className="num text-right text-muted">{r.count}</span>
              <span className="num text-right text-ink">{fmt(r.total)}</span>
              <span className="num text-right text-muted">{r.count ? fmt(r.total / r.count) : '—'}</span>
              <span className="num text-right text-muted">{pct(r.total, total)}</span>
            </div>
          ))}
        </div>
      )}

      <span className="lbl pt-2">每期各餐金額</span>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={series} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--hair)" />
            <XAxis dataKey="name" tick={axisTick} axisLine={{ stroke: 'var(--line)' }} tickLine={false} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
            <Tooltip formatter={(v) => ntd(Number(v))} contentStyle={tooltipStyle} cursor={{ fill: 'var(--wash)', opacity: 0.5 }} />
            <Legend itemSorter={null} iconType="square" iconSize={9} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
            {rows
              .filter((r) => r.key !== 'none' || seriesHasNone)
              .map((r) => (
                <RBar key={r.key} dataKey={r.key} name={r.label} stackId="meal" fill={MEAL_COLORS[r.key]} stroke={r.key === 'none' ? 'var(--line)' : undefined} strokeDasharray={r.key === 'none' ? '3 2' : undefined} maxBarSize={36} isAnimationActive={false} />
              ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted">
        記「每日餐食」時選早餐／午餐／晚餐／點心／備料（先買、還沒煮的食材）。預算仍是整個「每日餐食」一起算。
        {hasNone || seriesHasNone ? '「未分餐」是加入餐別之前記的，點明細那筆就能補選。' : ''}
      </p>
    </section>
  )
}
