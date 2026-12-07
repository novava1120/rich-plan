import type { Bill, Category, Data, Group } from './types'
import { monthOf } from './dates'

// Initial data from the user's own monthly plan (2026-12-01).
export const ODD = [1, 3, 5, 7, 9, 11]
export const EVEN = [2, 4, 6, 8, 10, 12]

const groups: Group[] = [
  { id: 'g-home', name: '分攤家用', short: '分攤家用', kind: 'expense', sort: 1 },
  { id: 'g-fixed', name: '個人固定花費', short: '個人固定', kind: 'expense', sort: 2 },
  { id: 'g-personal', name: '預估個人花費', short: '個人花費', kind: 'expense', sort: 3 },
  { id: 'g-saving', name: '每月存款', short: '存款', kind: 'saving', sort: 4 },
]

type Row = [id: string, groupId: string, name: string, amount: number | null, mode?: 'per_day']
const rows: Row[] = [
  ['c-water', 'g-home', '台水', 150],
  ['c-power', 'g-home', '台灣電力', 1000],
  ['c-gas', 'g-home', '新海瓦斯', 175],
  ['c-net', 'g-home', '大大寬頻網路', 700],
  ['c-mgmt', 'g-home', '社區管理費', 791],
  ['c-sis-phone', 'g-home', '妹台灣大哥大', 599],
  ['c-house-tax', 'g-home', '房屋稅', 250],
  ['c-land-tax', 'g-home', '地價稅', 31],
  ['c-fire', 'g-home', '房屋火災險', null],
  ['c-mortgage', 'g-home', '房貸', 20100],
  ['c-phone', 'g-fixed', '台灣大哥大', 599],
  ['c-claude', 'g-fixed', 'claude', 630],
  ['c-insurance', 'g-fixed', '保險費', null],
  ['c-meal', 'g-personal', '每日餐食', 200, 'per_day'],
  ['c-transit', 'g-personal', '車資', 1200],
  ['c-outing', 'g-personal', '外出花費', 3000],
  ['c-daily', 'g-personal', '生活用品', 300],
  ['c-lens', 'g-personal', '隱形眼鏡', 400],
  ['c-supp', 'g-personal', '保健食品', 400],
  ['c-dog-food', 'g-personal', '大福豬飼料', 1500],
  ['c-dog-pad', 'g-personal', '大福豬尿布墊', 300],
  ['c-dog-care', 'g-personal', '大福豬潔牙骨＋保健食品', 1000],
  ['c-dog-snack', 'g-personal', '大福豬零食', 500],
  ['c-travel', 'g-saving', '旅遊花費', null],
  ['c-deposit', 'g-saving', '固定存款', null],
  ['c-invest', 'g-saving', '投資', null],
  ['c-reserve', 'g-saving', '其他備用', null],
]

export function createSeed(todayStr: string): Data {
  const start = monthOf(todayStr)
  const categories: Category[] = rows.map(([id, groupId, name, amount, mode], i) => ({
    id, groupId, name, budgetAmount: amount, budgetMode: mode ?? 'monthly', sort: i, archived: false,
  }))

  const bill = (id: string, categoryId: string, amount: number | null, cycle: Bill['cycle'], months: number[], day: number | null, amountVaries = false): Bill => ({
    id, categoryId, amount, cycle, months, day, amountVaries, active: true, startPeriod: start,
  })

  // Unknown months / days / amounts stay empty; the user fills them in on the 固定費用 page.
  const bills: Bill[] = [
    bill('b-water', 'c-water', 300, 'bimonthly', ODD, null, true),
    bill('b-power', 'c-power', 2000, 'bimonthly', ODD, null, true),
    bill('b-gas', 'c-gas', 350, 'bimonthly', EVEN, null, true),
    bill('b-net', 'c-net', 2100, 'quarterly', [], null),
    bill('b-mgmt', 'c-mgmt', 791, 'monthly', [], null),
    bill('b-sis-phone', 'c-sis-phone', 599, 'monthly', [], 4),
    bill('b-house-tax', 'c-house-tax', 3000, 'yearly', [5], null, true),
    bill('b-land-tax', 'c-land-tax', 367, 'yearly', [11], null),
    bill('b-fire', 'c-fire', null, 'yearly', [12], null),
    bill('b-mortgage', 'c-mortgage', 20100, 'monthly', [], null),
    bill('b-phone', 'c-phone', 599, 'monthly', [], 24),
    bill('b-claude', 'c-claude', 630, 'monthly', [], null),
    bill('b-insurance', 'c-insurance', null, 'yearly', [], null),
  ]

  return {
    version: 1,
    settings: {
      monthlyBudget: 39000,
      quickCategoryIds: ['c-meal', 'c-outing', 'c-transit', 'c-daily', 'c-dog-snack', 'c-dog-food'],
      theme: 'system',
    },
    groups,
    categories,
    bills,
    transactions: [],
    goals: categories
      .filter((c) => c.groupId === 'g-saving')
      .map((c) => ({ id: `goal-${c.id}`, categoryId: c.id, targetAmount: null, targetDate: null, initialAmount: 0 })),
    needs: [],
    box: [],
  }
}
