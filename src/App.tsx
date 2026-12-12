import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { actions, useData, useStore } from './lib/store'
import { FirstRun, Loading, NotAllowed, SignIn } from './pages/Gate'
import { Entry, type EntryInit } from './components/Entry'
import { Icon, Sheet } from './components/ui'
import { TxnDetail } from './components/TxnDetail'
import { Home } from './pages/Home'
import { Transactions } from './pages/Transactions'
import { Needs } from './pages/Needs'
import { Charts } from './pages/Charts'
import { Budget } from './pages/Budget'
import { Bills } from './pages/Bills'
import { Savings } from './pages/Savings'
import { Settings } from './pages/Settings'

export type Page = 'home' | 'list' | 'needs' | 'charts' | 'budget' | 'bills' | 'savings' | 'settings'
const PAGES: Page[] = ['home', 'list', 'needs', 'charts', 'budget', 'bills', 'savings', 'settings']
export const PLAN_PAGES: Page[] = ['budget', 'bills', 'savings']

interface AppApi {
  page: Page
  go: (p: Page) => void
  openEntry: (init?: EntryInit) => void
  /** Read-only detail first; editing starts from its button */
  viewTxn: (id: string) => void
}
const AppCtx = createContext<AppApi | null>(null)
export function useApp(): AppApi {
  const api = useContext(AppCtx)
  if (!api) throw new Error('useApp must be used inside <App>')
  return api
}

const readHash = (): Page => {
  const h = location.hash.slice(1) as Page
  return PAGES.includes(h) ? h : 'home'
}

const SIDE: [Page, string, string][] = [
  ['home', '首頁', 'home'],
  ['list', '明細', 'list'],
  ['needs', '需求', 'cart'],
  ['charts', '圖表', 'chart'],
  ['budget', '預算', 'plan'],
  ['bills', '固定費用', 'bill'],
  ['savings', '存款目標', 'piggy'],
]

export default function App() {
  const { phase } = useStore()
  if (phase === 'loading') return <Loading />
  if (phase === 'signed-out') return <SignIn />
  if (phase === 'not-allowed') return <NotAllowed />
  if (phase === 'empty') return <FirstRun />
  return <MainApp />
}

function SyncError() {
  const { error } = useStore()
  if (!error) return null
  return (
    <div className="border border-over text-over text-sm px-3 py-2 flex justify-between gap-3 items-start" role="alert">
      <span>{error}</span>
      <button type="button" aria-label="關閉訊息" onClick={actions.dismissError}>
        <Icon name="x" size={16} />
      </button>
    </div>
  )
}

function MainApp() {
  const data = useData()
  const [page, setPage] = useState<Page>(readHash)
  const [entry, setEntry] = useState<EntryInit | null>(null)

  const go = useCallback((p: Page) => {
    location.hash = p
    setPage(p)
    window.scrollTo(0, 0)
  }, [])
  const openEntry = useCallback((init?: EntryInit) => setEntry(init ?? {}), [])
  const closeEntry = useCallback(() => setEntry(null), [])
  const [detailId, setDetailId] = useState<string | null>(null)
  const viewTxn = useCallback((id: string) => setDetailId(id), [])

  useEffect(() => {
    const onHash = () => setPage(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const t = data.settings.theme
    if (t === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = t
  }, [data.settings.theme])

  const view = {
    home: <Home />,
    list: <Transactions />,
    needs: <Needs />,
    charts: <Charts />,
    budget: <Budget />,
    bills: <Bills />,
    savings: <Savings />,
    settings: <Settings />,
  }[page]

  const tabOn = (p: Page) => (p === 'budget' ? PLAN_PAGES.includes(page) : p === 'home' ? page === 'home' || page === 'settings' : page === p)

  return (
    <AppCtx.Provider value={{ page, go, openEntry, viewTxn }}>
      <div className="min-h-dvh desk:grid desk:grid-cols-[210px_minmax(0,1fr)_330px]">
        {/* Desktop side menu */}
        <nav className="hidden desk:flex flex-col gap-1 border-r border-hair px-4 py-6 sticky top-0 h-dvh">
          <span className="text-ink text-lg font-light tracking-wide pb-5 px-2">Rich Plan</span>
          {SIDE.map(([p, label, icon]) => (
            <button
              key={p}
              type="button"
              onClick={() => go(p)}
              className={`flex gap-2.5 items-center px-2 py-2 text-left border-l-[1.5px] ${page === p ? 'text-ink border-ink' : 'text-muted border-transparent hover:text-ink'}`}
            >
              <Icon name={icon} />
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => go('settings')}
            className={`mt-auto flex gap-2.5 items-center px-2 py-2 text-left border-l-[1.5px] ${page === 'settings' ? 'text-ink border-ink' : 'text-muted border-transparent hover:text-ink'}`}
          >
            <Icon name="gear" />
            設定
          </button>
        </nav>

        <main
          className="w-full max-w-2xl mx-auto pt-4 pb-32 desk:pb-12 desk:pt-8 flex flex-col gap-5"
          style={{ paddingLeft: 'max(16px, env(safe-area-inset-left))', paddingRight: 'max(16px, env(safe-area-inset-right))' }}
        >
          <SyncError />
          {view}
        </main>

        {/* Desktop: entry panel always visible */}
        <aside className="hidden desk:flex flex-col gap-4 border-l border-hair bg-card px-5 py-8 sticky top-0 h-dvh overflow-y-auto">
          <h2 className="text-ink font-medium">記一筆</h2>
          <Entry mode="panel" />
        </aside>
      </div>

      {/* Phone: 記一筆 button floats above the tab bar */}
      <button
        type="button"
        aria-label="記一筆"
        onClick={() => openEntry()}
        className="desk:hidden fixed z-30 right-4 w-13 h-13 rounded-full bg-accent text-on-accent grid place-items-center"
        style={{ bottom: 'calc(max(10px, env(safe-area-inset-bottom)) + 64px)', right: 'max(16px, env(safe-area-inset-right))' }}
      >
        <Icon name="plus" size={26} />
      </button>

      {/* Phone: bottom tab bar */}
      <nav
        className="desk:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 items-end border-t border-hair bg-card pt-2"
        style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
      >
        {([
          ['home', '首頁', 'home'],
          ['list', '明細', 'list'],
          ['needs', '需求', 'cart'],
        ] as const).map(([p, label, icon]) => (
          <TabBtn key={p} on={tabOn(p)} label={label} icon={icon} onClick={() => go(p)} />
        ))}
        <TabBtn on={tabOn('charts')} label="圖表" icon="chart" onClick={() => go('charts')} />
        <TabBtn on={tabOn('budget')} label="計畫" icon="plan" onClick={() => go(PLAN_PAGES.includes(page) ? page : 'budget')} />
      </nav>

      {detailId && (
        <TxnDetail
          id={detailId}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            const txn = data.transactions.find((t) => t.id === detailId)
            setDetailId(null)
            if (txn) openEntry({ txn })
          }}
        />
      )}

      {entry && (
        <Sheet title={entry.txn ? '修改紀錄' : '記一筆'} onClose={closeEntry}>
          <Entry mode="sheet" init={entry} onDone={closeEntry} />
        </Sheet>
      )}
    </AppCtx.Provider>
  )
}

function TabBtn({ on, label, icon, onClick }: { on: boolean; label: string; icon: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`flex flex-col items-center gap-0.5 text-[11px] ${on ? 'text-ink font-medium' : 'text-muted'}`}>
      <Icon name={icon} size={20} />
      {label}
    </button>
  )
}

/** Sub tabs shared by 預算 / 固定費用 / 存款目標 (phone only; desktop uses the side menu). */
export function PlanTabs() {
  const { page, go } = useApp()
  return (
    <div className="sub desk:hidden">
      {([
        ['budget', '預算'],
        ['bills', '固定費用'],
        ['savings', '存款目標'],
      ] as const).map(([p, label]) => (
        <button key={p} type="button" aria-pressed={page === p} onClick={() => go(p)}>
          {label}
        </button>
      ))}
    </div>
  )
}
