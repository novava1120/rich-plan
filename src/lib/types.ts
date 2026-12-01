// Shapes mirror the planned Supabase tables so the storage layer can be swapped later.

export type Kind = 'expense' | 'deposit' | 'withdraw'
export type Cycle = 'monthly' | 'bimonthly' | 'quarterly' | 'yearly'
export type Theme = 'system' | 'light' | 'dark'

export interface Settings {
  monthlyBudget: number
  quickCategoryIds: string[]
  theme: Theme
}

export interface Group {
  id: string
  name: string
  short: string
  kind: 'expense' | 'saving'
  sort: number
}

export interface Category {
  id: string
  groupId: string
  name: string
  // per_day: budgetAmount × days in the month (e.g. meals 200 × 31)
  budgetMode: 'monthly' | 'per_day'
  budgetAmount: number | null
  sort: number
  archived: boolean
}

export interface Bill {
  id: string
  categoryId: string
  amount: number | null
  cycle: Cycle
  // Charge months (1-12). Ignored for monthly bills. Empty = not set yet.
  months: number[]
  day: number | null
  amountVaries: boolean
  active: boolean
  // First month ("YYYY-MM") to auto-create records for
  startPeriod: string
}

export interface Txn {
  id: string
  date: string // YYYY-MM-DD
  amount: number
  kind: Kind
  categoryId: string
  note: string
  billId: string | null
  period: string | null // YYYY-MM when created from a bill
  status: 'confirmed' | 'estimated'
  createdAt: string
  updatedAt: string
}

export interface Goal {
  id: string
  categoryId: string
  targetAmount: number | null
  targetDate: string | null // YYYY-MM
  initialAmount: number
}

export interface Data {
  version: 1
  settings: Settings
  groups: Group[]
  categories: Category[]
  bills: Bill[]
  transactions: Txn[]
  goals: Goal[]
}
