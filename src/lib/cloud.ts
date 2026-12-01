// Supabase reads/writes. Converts between app objects (camelCase) and table rows (snake_case).
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Bill, Category, Data, Goal, Group, Settings, Txn } from './types'

type Row = Record<string, any>

export const TABLES = ['settings', 'category_groups', 'categories', 'bills', 'transactions', 'goals'] as const

const settingsRow = (s: Settings) => ({ monthly_budget: s.monthlyBudget, quick_category_ids: s.quickCategoryIds, theme: s.theme, updated_at: new Date().toISOString() })
const groupRow = (g: Group) => ({ id: g.id, name: g.name, short: g.short, kind: g.kind, sort: g.sort })
const categoryRow = (c: Category) => ({ id: c.id, group_id: c.groupId, name: c.name, budget_mode: c.budgetMode, budget_amount: c.budgetAmount, sort: c.sort, archived: c.archived })
const billRow = (b: Bill) => ({ id: b.id, category_id: b.categoryId, amount: b.amount, cycle: b.cycle, months: b.months, day: b.day, amount_varies: b.amountVaries, active: b.active, start_period: b.startPeriod })
const txnRow = (t: Txn) => ({ id: t.id, date: t.date, amount: t.amount, kind: t.kind, category_id: t.categoryId, note: t.note, bill_id: t.billId, period: t.period, status: t.status, created_at: t.createdAt, updated_at: t.updatedAt })
const goalRow = (g: Goal) => ({ id: g.id, category_id: g.categoryId, target_amount: g.targetAmount, target_date: g.targetDate, initial_amount: g.initialAmount })

const fromSettings = (r: Row): Data['settings'] => ({ monthlyBudget: r.monthly_budget, quickCategoryIds: r.quick_category_ids ?? [], theme: r.theme })
const fromGroup = (r: Row): Group => ({ id: r.id, name: r.name, short: r.short, kind: r.kind, sort: r.sort })
const fromCategory = (r: Row): Category => ({ id: r.id, groupId: r.group_id, name: r.name, budgetMode: r.budget_mode, budgetAmount: r.budget_amount, sort: r.sort, archived: r.archived })
const fromBill = (r: Row): Bill => ({ id: r.id, categoryId: r.category_id, amount: r.amount, cycle: r.cycle, months: r.months ?? [], day: r.day, amountVaries: r.amount_varies, active: r.active, startPeriod: r.start_period })
const fromTxn = (r: Row): Txn => ({ id: r.id, date: r.date, amount: r.amount, kind: r.kind, categoryId: r.category_id, note: r.note, billId: r.bill_id, period: r.period, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at })
const fromGoal = (r: Row): Goal => ({ id: r.id, categoryId: r.category_id, targetAmount: r.target_amount, targetDate: r.target_date, initialAmount: r.initial_amount })

function must<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

/** Supabase returns at most 1,000 rows per request, so read transactions page by page. */
async function fetchAllTxns(sb: SupabaseClient): Promise<{ data: Row[]; error: { message: string } | null }> {
  const PAGE = 1000
  const all: Row[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from('transactions').select('*').order('date', { ascending: false }).order('id').range(from, from + PAGE - 1)
    if (error) return { data: [], error }
    all.push(...(data ?? []))
    if (!data || data.length < PAGE) return { data: all, error: null }
  }
}

/** Everything for the signed-in user, or null for a brand-new account with no data yet. */
export async function fetchAll(sb: SupabaseClient): Promise<Data | null> {
  const [s, g, c, b, t, go] = await Promise.all([
    sb.from('settings').select('*').maybeSingle(),
    sb.from('category_groups').select('*'),
    sb.from('categories').select('*'),
    sb.from('bills').select('*'),
    fetchAllTxns(sb),
    sb.from('goals').select('*'),
  ])
  const settings = must(s)
  if (!settings) return null
  return {
    version: 1,
    settings: fromSettings(settings),
    groups: (must(g) ?? []).map(fromGroup),
    categories: (must(c) ?? []).map(fromCategory),
    bills: (must(b) ?? []).map(fromBill),
    transactions: (must(t) ?? []).map(fromTxn),
    goals: (must(go) ?? []).map(fromGoal),
  }
}

const KEYS = { onConflict: 'user_id,id' }

/** Each returns a promise that rejects with a readable message on failure. */
export function remoteOps(sb: SupabaseClient) {
  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await q
    if (error) throw new Error(error.message)
  }
  return {
    upsertTxn: (t: Txn) => run(sb.from('transactions').upsert(txnRow(t), KEYS)),
    deleteTxn: (id: string) => run(sb.from('transactions').delete().eq('id', id)),
    upsertBill: (b: Bill) => run(sb.from('bills').upsert(billRow(b), KEYS)),
    deleteBill: (id: string) => run(sb.from('bills').delete().eq('id', id)),
    upsertCategory: (c: Category) => run(sb.from('categories').upsert(categoryRow(c), KEYS)),
    deleteCategory: (id: string) => run(sb.from('categories').delete().eq('id', id)),
    upsertGoal: (g: Goal) => run(sb.from('goals').upsert(goalRow(g), KEYS)),
    deleteGoalsOf: (categoryId: string) => run(sb.from('goals').delete().eq('category_id', categoryId)),
    upsertSettings: (s: Settings) => run(sb.from('settings').upsert(settingsRow(s), { onConflict: 'user_id' })),
    replaceAll: (d: Data) =>
      run(
        sb.rpc('replace_all', {
          payload: {
            settings: settingsRow(d.settings),
            category_groups: d.groups.map(groupRow),
            categories: d.categories.map(categoryRow),
            bills: d.bills.map(billRow),
            goals: d.goals.map(goalRow),
            transactions: d.transactions.map(txnRow),
          },
        }),
      ),
  }
}

export type RemoteOps = ReturnType<typeof remoteOps>

/** Calls onChange whenever any of my rows change (from this or another device). */
export function subscribeChanges(sb: SupabaseClient, onChange: () => void): () => void {
  const channel = sb.channel('rich-plan-sync')
  for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange)
  channel.subscribe()
  return () => {
    sb.removeChannel(channel)
  }
}
