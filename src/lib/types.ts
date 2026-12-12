// Shapes match the Firestore documents (id is the document id).

export type Kind = 'expense' | 'deposit' | 'withdraw'
export type Cycle = 'monthly' | 'bimonthly' | 'quarterly' | 'yearly'
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'prep' // prep = 備料 (groceries bought to cook later)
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
  // Optional details (older records do not have them)
  name?: string
  store?: string // where it was bought (全聯, 蝦皮…)
  promoNote?: string // e.g. 買二送一
  promoQty?: number | null // pieces received with the deal
  photoIds?: string[]
  needId?: string | null // set when created by completing a 需求
  meal?: Meal | null // 每日餐食 only: 早餐 / 午餐 / 晚餐 / 點心 / 備料
  payment?: string // 付款方式 text, e.g. "R卡", "轉帳-中"; empty = not set
  createdAt: string
  updatedAt: string
}

/** Something to buy (需求). Completing it writes an expense into its category. */
export interface Need {
  id: string
  name: string
  qty: number
  unit: string
  est: number | null // estimated price
  categoryId: string // which category pays for it
  url: string
  note: string
  photoIds: string[]
  boxId: string | null // created from this 物資箱 item
  done: boolean
  txnId: string | null // expense written on completion
  boughtDate: string | null
  actualAmount: number | null
  createdAt: string
  doneAt: string | null
}

/** 需求物資箱: things bought often, saved to start a new 需求 quickly. */
export interface BoxItem {
  id: string
  name: string
  qty: number
  unit: string
  categoryId: string
  url: string
  note: string
  lastEst: number | null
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
  needs: Need[]
  box: BoxItem[]
}
