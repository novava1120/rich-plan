// Single place for reading and writing data.
// Phase 1 keeps everything in this browser's localStorage; phase 2 swaps this file for Supabase.
import { useSyncExternalStore } from 'react'
import type { Bill, Category, Data, Goal, Settings, Txn } from './types'
import { createSeed } from './seed'
import { today } from './dates'
import { dueRecords } from './bills'

const KEY = 'rich-plan:v1'
const listeners = new Set<() => void>()

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Data
  } catch {
    // Fall through to fresh seed data
  }
  const seed = createSeed(today())
  persist(seed)
  return seed
}

function persist(d: Data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
  } catch {
    // Storage full or blocked: keep working in memory
  }
}

let state: Data = load()

function set(next: Data) {
  state = next
  persist(next)
  listeners.forEach((l) => l())
}

// Keep several open tabs in sync
window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) {
    state = JSON.parse(e.newValue) as Data
    listeners.forEach((l) => l())
  }
})

export function useData(): Data {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

export const getData = () => state

const stamp = () => new Date().toISOString()
const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]

export const actions = {
  addTxn(t: Omit<Txn, 'id' | 'createdAt' | 'updatedAt'>) {
    const now = stamp()
    set({ ...state, transactions: [...state.transactions, { ...t, id: crypto.randomUUID(), createdAt: now, updatedAt: now }] })
  },
  updateTxn(t: Txn) {
    set({ ...state, transactions: upsert(state.transactions, { ...t, updatedAt: stamp() }) })
  },
  deleteTxn(id: string) {
    set({ ...state, transactions: state.transactions.filter((t) => t.id !== id) })
  },
  saveBill(b: Bill) {
    set({ ...state, bills: upsert(state.bills, b) })
  },
  deleteBill(id: string) {
    // Records already created stay; they just lose the link to the rule
    set({ ...state, bills: state.bills.filter((b) => b.id !== id) })
  },
  saveCategory(c: Category) {
    const goals =
      state.groups.find((g) => g.id === c.groupId)?.kind === 'saving' && !state.goals.some((g) => g.categoryId === c.id)
        ? [...state.goals, { id: `goal-${c.id}`, categoryId: c.id, targetAmount: null, targetDate: null, initialAmount: 0 }]
        : state.goals
    set({ ...state, categories: upsert(state.categories, c), goals })
  },
  deleteCategory(id: string) {
    set({
      ...state,
      categories: state.categories.filter((c) => c.id !== id),
      goals: state.goals.filter((g) => g.categoryId !== id),
      settings: { ...state.settings, quickCategoryIds: state.settings.quickCategoryIds.filter((q) => q !== id) },
    })
  },
  saveGoal(g: Goal) {
    set({ ...state, goals: upsert(state.goals, g) })
  },
  updateSettings(patch: Partial<Settings>) {
    set({ ...state, settings: { ...state.settings, ...patch } })
  },
  /** Create any fixed-cost records that are due. Returns how many were added. */
  runBills(): number {
    const due = dueRecords(state, today())
    if (due.length) set({ ...state, transactions: [...state.transactions, ...due] })
    return due.length
  },
  replaceAll(d: Data) {
    set(d)
  },
}
