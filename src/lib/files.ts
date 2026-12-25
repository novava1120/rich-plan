import type { Data } from './types'
import { catName, groupOfCat } from './budget'
import { isMealTxn, mealLabel } from './meals'

const KIND_TEXT = { expense: '支出', deposit: '存入存款', withdraw: '動用存款' } as const

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

const cell = (v: string | number) => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function exportCsv(data: Data, from: string, to: string) {
  const rows = data.transactions
    .filter((t) => t.date >= from && t.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [
      t.date,
      KIND_TEXT[t.kind],
      groupOfCat(data, t.categoryId)?.name ?? '',
      catName(data, t.categoryId),
      t.name ?? '',
      isMealTxn(t) ? mealLabel(t.meal) : '',
      t.amount,
      t.payment ?? '',
      t.store ?? '',
      t.promoNote || t.promoQty ? [t.promoNote, t.promoQty ? `共 ${t.promoQty} 件` : ''].filter(Boolean).join(' ') : '',
      t.note,
      t.status === 'estimated' ? '待確認' : '',
    ])
  const lines = [['日期', '類型', '分組', '類別', '名稱', '餐別', '金額', '付款方式', '購買通路', '活動價', '備註', '狀態'], ...rows].map((r) => r.map(cell).join(','))
  // BOM so Excel opens the Chinese text correctly
  download(`rich-plan-${from}_${to}.csv`, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8')
}

/** Backup file: all records plus photos as { photoId: dataUrl } (empty when left out). */
export interface BackupFile {
  data: Data
  photos: Record<string, string>
}

export function exportBackup(data: Data, photos: Record<string, string>, todayStr: string) {
  // Photos go inside the same file so a restore brings them back too
  download(`rich-plan-backup-${todayStr}.json`, JSON.stringify({ ...data, photos }), 'application/json')
}

export function parseBackup(text: string): BackupFile {
  const { photos, ...d } = JSON.parse(text) as Data & { photos?: Record<string, string> }
  if (d?.version !== 1 || !Array.isArray(d.transactions) || !Array.isArray(d.categories)) throw new Error('不是 Rich Plan 的備份檔')
  // Backups made before 需求 existed
  return { data: { ...d, needs: d.needs ?? [], box: d.box ?? [] }, photos: photos ?? {} }
}
