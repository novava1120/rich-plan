// Single place for reading and writing data.
// - Local mode (Firebase config still empty): data lives in this browser's localStorage.
// - Cloud mode: data lives in Firestore, syncs live between devices and works offline.
import { useSyncExternalStore } from 'react'
import type { User } from 'firebase/auth'
import type { Bill, BoxItem, Category, Data, Goal, Need, Settings, Txn } from './types'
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
    return {
      ...d,
      transactions: d.transactions.filter((t) => !(t.billId && t.status === 'estimated')),
      needs: d.needs ?? [],
      box: d.box ?? [],
    }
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

// ---------- photos ----------
// Kept outside Data (each is a ~100-600KB data URL) and fetched one at a time, then cached.
const PHOTO_KEY = 'rich-plan:photos:v1' // local mode only
const photoCache = new Map<string, string>()

function localPhotos(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(PHOTO_KEY) || '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export async function savePhoto(photo: { data: string; w: number; h: number }): Promise<string> {
  const id = crypto.randomUUID()
  photoCache.set(id, photo.data)
  if (snap.phase === 'local') {
    try {
      localStorage.setItem(PHOTO_KEY, JSON.stringify({ ...localPhotos(), [id]: photo.data }))
    } catch {
      throw new Error('這台電腦的儲存空間不夠，照片沒有存到')
    }
  } else if (ops) {
    // Not awaited: offline it waits in Firestore's queue like other writes
    ops.putPhoto(id, photo).catch((err) => setSnap({ error: `照片沒有存到雲端（${message(err)}）` }))
  }
  return id
}

/** Data URL of a photo, "" when missing. */
export async function getPhoto(id: string): Promise<string> {
  const hit = photoCache.get(id)
  if (hit) return hit
  let data = ''
  try {
    data = snap.phase === 'local' ? (localPhotos()[id] ?? '') : ops ? await ops.getPhoto(id) : ''
  } catch {
    data = ''
  }
  // Cache only hits, so a photo still uploading from the other device can load later
  if (data) photoCache.set(id, data)
  return data
}

/** Delete photos no other record still uses (an expense made from a 需求 shares its photos). */
function dropPhotos(d: Data, ids: string[] = []) {
  const used = new Set([...d.transactions, ...d.needs].flatMap((x) => x.photoIds ?? []))
  const gone = ids.filter((id) => !used.has(id))
  if (!gone.length) return
  gone.forEach((id) => photoCache.delete(id))
  if (snap.phase === 'local') {
    const all = localPhotos()
    gone.forEach((id) => delete all[id])
    localStorage.setItem(PHOTO_KEY, JSON.stringify(all))
  } else if (ops) {
    const o = ops
    Promise.all(gone.map((id) => o.delPhoto(id))).catch(() => {
      // An unused photo left behind only takes space
    })
  }
}

/** Every photo id still used by a 記帳 or 需求. */
export function allPhotoIds(d: Data): string[] {
  return [...new Set([...d.transactions, ...d.needs].flatMap((x) => x.photoIds ?? []))]
}

/** Photos for a backup as { id: dataUrl }; ids with no saved photo are skipped. */
export async function collectPhotos(ids: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const id of ids) {
    const data = await getPhoto(id)
    if (data) out[id] = data
  }
  return out
}

/** Put photos from a backup back: localStorage in local mode, Firestore in cloud mode. */
export async function restorePhotos(photos: Record<string, string>): Promise<void> {
  const entries = Object.entries(photos)
  if (!entries.length) return
  if (snap.phase === 'local') {
    try {
      localStorage.setItem(PHOTO_KEY, JSON.stringify({ ...localPhotos(), ...photos }))
    } catch {
      throw new Error('這台電腦的儲存空間不夠，照片沒有還原')
    }
    return
  }
  if (!ops) return
  for (const [id, data] of entries) {
    photoCache.set(id, data)
    await ops.putPhoto(id, { data, w: 0, h: 0 })
  }
}

export const actions = {
  addTxn(t: Omit<Txn, 'id' | 'createdAt' | 'updatedAt'>): string {
    const now = stamp()
    const txn: Txn = { ...t, id: crypto.randomUUID(), createdAt: now, updatedAt: now }
    commit({ ...cur(), transactions: [...cur().transactions, txn] }, (o) => o.put('transactions', txn))
    return txn.id
  },
  updateTxn(t: Txn) {
    const before = cur().transactions.find((x) => x.id === t.id)
    const txn = { ...t, updatedAt: stamp() }
    const next = { ...cur(), transactions: upsert(cur().transactions, txn) }
    commit(next, (o) => o.put('transactions', txn))
    dropPhotos(next, before?.photoIds)
  },
  deleteTxn(id: string) {
    const before = cur().transactions.find((x) => x.id === id)
    const next = { ...cur(), transactions: cur().transactions.filter((t) => t.id !== id) }
    commit(next, (o) => o.del('transactions', id))
    dropPhotos(next, before?.photoIds)
  },
  saveNeed(n: Need) {
    const before = cur().needs.find((x) => x.id === n.id)
    const next = { ...cur(), needs: upsert(cur().needs, n) }
    commit(next, (o) => o.put('needs', n))
    dropPhotos(next, before?.photoIds)
  },
  deleteNeed(id: string) {
    const before = cur().needs.find((x) => x.id === id)
    const next = { ...cur(), needs: cur().needs.filter((x) => x.id !== id) }
    commit(next, (o) => o.del('needs', id))
    dropPhotos(next, before?.photoIds)
  },
  /** Bought: write the expense into the need's category and mark it done. */
  completeNeed(n: Need, buy: { date: string; amount: number; payment: string; store: string; note: string }) {
    const now = stamp()
    const txn: Txn = {
      id: crypto.randomUUID(),
      kind: 'expense',
      date: buy.date,
      amount: buy.amount,
      categoryId: n.categoryId,
      name: n.name,
      store: buy.store,
      payment: buy.payment,
      note: [n.qty > 1 || n.unit !== '個' ? `${n.qty} ${n.unit}` : '', buy.note].filter(Boolean).join('・'),
      photoIds: n.photoIds,
      needId: n.id,
      billId: null,
      period: null,
      status: 'confirmed',
      createdAt: now,
      updatedAt: now,
    }
    const need: Need = { ...n, done: true, txnId: txn.id, boughtDate: buy.date, actualAmount: buy.amount, doneAt: now }
    const d = cur()
    commit({ ...d, transactions: [...d.transactions, txn], needs: upsert(d.needs, need) }, (o) =>
      Promise.all([o.put('transactions', txn), o.put('needs', need)]),
    )
  },
  /** Back to 待購買; the expense written on completion is removed so it is not counted twice. */
  undoNeed(n: Need) {
    const d = cur()
    const hadTxn = !!n.txnId && d.transactions.some((t) => t.id === n.txnId)
    const need: Need = { ...n, done: false, txnId: null, boughtDate: null, actualAmount: null, doneAt: null }
    commit({ ...d, transactions: d.transactions.filter((t) => t.id !== n.txnId), needs: upsert(d.needs, need) }, (o) =>
      Promise.all([hadTxn && n.txnId && o.del('transactions', n.txnId), o.put('needs', need)]),
    )
    return hadTxn
  },
  saveBox(b: BoxItem) {
    commit({ ...cur(), box: upsert(cur().box, b) }, (o) => o.put('box', b))
  },
  deleteBox(id: string) {
    commit({ ...cur(), box: cur().box.filter((x) => x.id !== id) }, (o) => o.del('box', id))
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
