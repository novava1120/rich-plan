// Single place for reading and writing data.
// - Local mode (Firebase config still empty): data lives in this browser's localStorage.
// - Cloud mode: data lives in Firestore, syncs live between devices and works offline.
import { useSyncExternalStore } from 'react'
import type { User } from 'firebase/auth'
import type { Bill, Category, Data, Goal, Settings, Txn } from './types'
import { createSeed } from './seed'
import { today } from './dates'
import { db, isAllowed, logOut, signIn, watchAuth } from './firebase'
import { cloudOps, listenAll, type CloudOps } from './cloud'

const LOCAL_KEY = 'rich-plan:v1'

export type Phase = 'local' | 'loading' | 'signed-out' | 'not-allowed' | 'empty' | 'ready'
export interface Snapshot {
  phase: Phase
  data: Data | null
  email: string | null
  uid: string | null
  error: string | null
}

const listeners = new Set<() => void>()
let snap: Snapshot
let ops: CloudOps | null = null
let stopListening: (() => void) | null = null

function setSnap(patch: Partial<Snapshot>) {
  snap = { ...snap, ...patch }
  listeners.forEach((l) => l())
}

function readLocal(): Data | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    if (!raw) return null
    const d = JSON.parse(raw) as Data
    // Older versions created placeholder bill records; amounts are reserved (圈存) instead now
    return { ...d, transactions: d.transactions.filter((t) => !(t.billId && t.status === 'estimated')) }
  } catch {
    return null
  }
}

function writeLocal(d: Data) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(d))
  } catch {
    // Storage full or blocked: keep working in memory
  }
}

/** Data saved by local mode on this computer (used for the one-time upload to the cloud). */
export const localData = readLocal

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

// ---------- start-up ----------
if (!db) {
  let d = readLocal()
  if (!d) {
    d = createSeed(today())
    writeLocal(d)
  }
  snap = { phase: 'local', data: d, email: null, uid: null, error: null }
  // Keep several open tabs in sync
  window.addEventListener('storage', (e) => {
    if (e.key === LOCAL_KEY && e.newValue) setSnap({ data: JSON.parse(e.newValue) as Data })
  })
} else {
  snap = { phase: 'loading', data: null, email: null, uid: null, error: null }
  watchAuth(onUser)
}

function onUser(user: User | null) {
  stopListening?.()
  stopListening = null
  ops = null
  if (!user) return setSnap({ phase: 'signed-out', data: null, email: null, uid: null })
  if (!isAllowed(user)) return setSnap({ phase: 'not-allowed', data: null, email: user.email, uid: user.uid })
  if (!db) return
  ops = cloudOps(db, user.uid)
  setSnap({ phase: 'loading', data: null, email: user.email, uid: user.uid, error: null })
  stopListening = listenAll(
    db,
    user.uid,
    (d) => (d ? setSnap({ phase: 'ready', data: d }) : setSnap({ phase: 'empty', data: null })),
    (err) => setSnap({ error: `讀取雲端資料失敗：${message(err)}` }),
  )
}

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
/** Update the screen right away, then save (localStorage, or Firestore which also queues offline). */
function commit(next: Data, op?: (o: CloudOps) => Promise<unknown>) {
  setSnap({ data: next })
  if (snap.phase === 'local') return writeLocal(next)
  if (ops && op)
    op(ops).catch((err) => setSnap({ error: `沒有存到雲端（${message(err)}）。請重新整理頁面後再試一次。` }))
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
    commit({ ...cur(), transactions: [...cur().transactions, txn] }, (o) => o.put('transactions', txn))
  },
  updateTxn(t: Txn) {
    const txn = { ...t, updatedAt: stamp() }
    commit({ ...cur(), transactions: upsert(cur().transactions, txn) }, (o) => o.put('transactions', txn))
  },
  deleteTxn(id: string) {
    commit({ ...cur(), transactions: cur().transactions.filter((t) => t.id !== id) }, (o) => o.del('transactions', id))
  },
  saveBill(b: Bill) {
    commit({ ...cur(), bills: upsert(cur().bills, b) }, (o) => o.put('bills', b))
  },
  deleteBill(id: string) {
    // Records already entered stay; they just lose the link to the rule
    commit({ ...cur(), bills: cur().bills.filter((b) => b.id !== id) }, (o) => o.del('bills', id))
  },
  saveCategory(c: Category) {
    const d = cur()
    const isSaving = d.groups.find((g) => g.id === c.groupId)?.kind === 'saving'
    const newGoal: Goal | null =
      isSaving && !d.goals.some((g) => g.categoryId === c.id)
        ? { id: `goal-${c.id}`, categoryId: c.id, targetAmount: null, targetDate: null, initialAmount: 0 }
        : null
    commit({ ...d, categories: upsert(d.categories, c), goals: newGoal ? [...d.goals, newGoal] : d.goals }, (o) =>
      Promise.all([o.put('categories', c), newGoal && o.put('goals', newGoal)]),
    )
  },
  deleteCategory(id: string) {
    const d = cur()
    const settings = { ...d.settings, quickCategoryIds: d.settings.quickCategoryIds.filter((q) => q !== id) }
    const goals = d.goals.filter((g) => g.categoryId === id)
    commit(
      { ...d, categories: d.categories.filter((c) => c.id !== id), goals: d.goals.filter((g) => g.categoryId !== id), settings },
      (o) => Promise.all([o.del('categories', id), ...goals.map((g) => o.del('goals', g.id)), o.putSettings(settings)]),
    )
  },
  saveGoal(g: Goal) {
    commit({ ...cur(), goals: upsert(cur().goals, g) }, (o) => o.put('goals', g))
  },
  updateSettings(patch: Partial<Settings>) {
    const settings = { ...cur().settings, ...patch }
    commit({ ...cur(), settings }, (o) => o.putSettings(settings))
  },
  /** Restore from a backup: replaces everything. */
  replaceAll(d: Data) {
    commit(d, (o) => o.replaceAll(d))
  },
  /** First sign-in on an empty account: upload local data or the starter data. */
  async startWith(d: Data) {
    if (!ops) return
    await ops.replaceAll(d)
    setSnap({ phase: 'ready', data: d, error: null })
  },
  dismissError() {
    setSnap({ error: null })
  },
}

export const auth = { signIn, signOut: logOut }
