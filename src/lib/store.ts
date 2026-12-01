// Single place for reading and writing data.
// - Local mode (no .env yet): data lives in this browser's localStorage.
// - Cloud mode: data lives in Supabase, syncs live between devices, and a copy is cached for fast start.
import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Bill, Category, Data, Goal, Settings, Txn } from './types'
import { createSeed } from './seed'
import { today } from './dates'
import { supabase } from './supabase'
import { fetchAll, remoteOps, subscribeChanges, type RemoteOps } from './cloud'

const LOCAL_KEY = 'rich-plan:v1'
const cacheKey = (uid: string) => `rich-plan:cache:${uid}`

export type Phase = 'local' | 'loading' | 'signed-out' | 'empty' | 'ready'
export interface Snapshot {
  phase: Phase
  data: Data | null
  email: string | null
  error: string | null
}

const listeners = new Set<() => void>()
let snap: Snapshot
let ops: RemoteOps | null = supabase ? remoteOps(supabase) : null
let userId: string | null = null
let unsubscribe: (() => void) | null = null
let refreshTimer: ReturnType<typeof setTimeout> | undefined

function setSnap(patch: Partial<Snapshot>) {
  snap = { ...snap, ...patch }
  listeners.forEach((l) => l())
}

function readJson(key: string): Data | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const d = JSON.parse(raw) as Data
    // Older versions created placeholder bill records; amounts are reserved (圈存) instead now
    return { ...d, transactions: d.transactions.filter((t) => !(t.billId && t.status === 'estimated')) }
  } catch {
    return null
  }
}

function writeJson(key: string, d: Data) {
  try {
    localStorage.setItem(key, JSON.stringify(d))
  } catch {
    // Storage full or blocked: keep working in memory
  }
}

/** Data saved by local mode on this computer (used for the one-time import to the cloud). */
export const localData = () => readJson(LOCAL_KEY)

// ---------- start-up ----------
if (!supabase) {
  let d = readJson(LOCAL_KEY)
  if (!d) {
    d = createSeed(today())
    writeJson(LOCAL_KEY, d)
  }
  snap = { phase: 'local', data: d, email: null, error: null }
  // Keep several open tabs in sync
  window.addEventListener('storage', (e) => {
    if (e.key === LOCAL_KEY && e.newValue) setSnap({ data: JSON.parse(e.newValue) as Data })
  })
} else {
  snap = { phase: 'loading', data: null, email: null, error: null }
  // Supabase recommends not awaiting its own calls inside this callback, hence setTimeout
  supabase.auth.onAuthStateChange((_event, session) => setTimeout(() => onSession(session), 0))
}

function onSession(session: Session | null) {
  if (!session) {
    unsubscribe?.()
    unsubscribe = null
    userId = null
    setSnap({ phase: 'signed-out', data: null, email: null })
    return
  }
  if (session.user.id === userId) return
  userId = session.user.id
  const cached = readJson(cacheKey(userId))
  setSnap({ phase: cached ? 'ready' : 'loading', data: cached, email: session.user.email ?? null, error: null })
  void refresh()
  unsubscribe?.()
  if (supabase) unsubscribe = subscribeChanges(supabase, () => {
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => void refresh(), 400)
  })
}

async function refresh() {
  if (!supabase || !userId) return
  try {
    const d = await fetchAll(supabase)
    if (!d) return setSnap({ phase: 'empty', data: null })
    writeJson(cacheKey(userId), d)
    setSnap({ phase: 'ready', data: d })
  } catch (err) {
    setSnap({ error: `讀取雲端資料失敗：${message(err)}` })
  }
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

// ---------- hooks ----------
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export function useStore(): Snapshot {
  return useSyncExternalStore(subscribe, () => snap)
}
/** Only use inside the main app, which renders after data is ready. */
export function useData(): Data {
  const d = useSyncExternalStore(subscribe, () => snap.data)
  if (!d) throw new Error('Data not loaded yet')
  return d
}
export const getData = () => snap.data

// ---------- writes ----------
/** Update the screen right away, then save (localStorage or Supabase). */
function commit(next: Data, op?: (o: RemoteOps) => Promise<void>) {
  setSnap({ data: next })
  if (snap.phase === 'local') return writeJson(LOCAL_KEY, next)
  if (userId) writeJson(cacheKey(userId), next)
  if (ops && op)
    op(ops).catch((err) => {
      setSnap({ error: `沒有存到雲端，請檢查網路後再試一次（${message(err)}）` })
      void refresh()
    })
}

const stamp = () => new Date().toISOString()
const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]

function cur(): Data {
  if (!snap.data) throw new Error('Data not loaded yet')
  return snap.data
}

export const actions = {
  addTxn(t: Omit<Txn, 'id' | 'createdAt' | 'updatedAt'>) {
    const now = stamp()
    const txn: Txn = { ...t, id: crypto.randomUUID(), createdAt: now, updatedAt: now }
    commit({ ...cur(), transactions: [...cur().transactions, txn] }, (o) => o.upsertTxn(txn))
  },
  updateTxn(t: Txn) {
    const txn = { ...t, updatedAt: stamp() }
    commit({ ...cur(), transactions: upsert(cur().transactions, txn) }, (o) => o.upsertTxn(txn))
  },
  deleteTxn(id: string) {
    commit({ ...cur(), transactions: cur().transactions.filter((t) => t.id !== id) }, (o) => o.deleteTxn(id))
  },
  saveBill(b: Bill) {
    commit({ ...cur(), bills: upsert(cur().bills, b) }, (o) => o.upsertBill(b))
  },
  deleteBill(id: string) {
    // Records already entered stay; they just lose the link to the rule
    commit({ ...cur(), bills: cur().bills.filter((b) => b.id !== id) }, (o) => o.deleteBill(id))
  },
  saveCategory(c: Category) {
    const d = cur()
    const isSaving = d.groups.find((g) => g.id === c.groupId)?.kind === 'saving'
    const newGoal: Goal | null =
      isSaving && !d.goals.some((g) => g.categoryId === c.id)
        ? { id: `goal-${c.id}`, categoryId: c.id, targetAmount: null, targetDate: null, initialAmount: 0 }
        : null
    commit({ ...d, categories: upsert(d.categories, c), goals: newGoal ? [...d.goals, newGoal] : d.goals }, async (o) => {
      await o.upsertCategory(c)
      if (newGoal) await o.upsertGoal(newGoal)
    })
  },
  deleteCategory(id: string) {
    const d = cur()
    const settings = { ...d.settings, quickCategoryIds: d.settings.quickCategoryIds.filter((q) => q !== id) }
    commit(
      { ...d, categories: d.categories.filter((c) => c.id !== id), goals: d.goals.filter((g) => g.categoryId !== id), settings },
      async (o) => {
        await o.deleteGoalsOf(id)
        await o.deleteCategory(id)
        await o.upsertSettings(settings)
      },
    )
  },
  saveGoal(g: Goal) {
    commit({ ...cur(), goals: upsert(cur().goals, g) }, (o) => o.upsertGoal(g))
  },
  updateSettings(patch: Partial<Settings>) {
    const settings = { ...cur().settings, ...patch }
    commit({ ...cur(), settings }, (o) => o.upsertSettings(settings))
  },
  /** Restore from a backup: replaces everything. */
  replaceAll(d: Data) {
    commit(d, (o) => o.replaceAll(d))
  },
  /** First sign-in on an empty account: upload local data or the starter data. */
  async startWith(d: Data) {
    if (!ops) return
    await ops.replaceAll(d)
    if (userId) writeJson(cacheKey(userId), d)
    setSnap({ phase: 'ready', data: d, error: null })
  },
  dismissError() {
    setSnap({ error: null })
  },
}

// ---------- sign-in (6-digit code by email) ----------
export const auth = {
  async sendCode(email: string) {
    if (!supabase) throw new Error('尚未設定 Supabase')
    // Sign-ups are turned off in Supabase; only the account created in the dashboard can sign in
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
    if (error) throw new Error(authMessage(error.message))
  },
  async verify(email: string, code: string) {
    if (!supabase) throw new Error('尚未設定 Supabase')
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
    if (error) throw new Error(authMessage(error.message))
  },
  async signOut() {
    if (userId) localStorage.removeItem(cacheKey(userId))
    await supabase?.auth.signOut()
  },
}

function authMessage(raw: string): string {
  const m = raw.toLowerCase()
  if (m.includes('signup') || m.includes('not found') || m.includes('not allowed')) return '這個信箱沒有登入權限。'
  if (m.includes('rate') || m.includes('security purposes')) return '寄送太頻繁了，請稍等一下再試。'
  if (m.includes('expired') || m.includes('invalid')) return '驗證碼錯誤或已過期，請重新寄送。'
  return raw
}

// Exposed for tests in the browser console only during development
if (import.meta.env.DEV) Object.assign(window, { __richPlan: { getSnap: () => snap, setOps: (o: RemoteOps | null) => (ops = o) } })
