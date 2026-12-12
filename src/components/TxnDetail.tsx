// Read-only view of one record; editing only starts from the 編輯 button (avoids accidental changes).
import type { ReactNode } from 'react'
import { useData } from '../lib/store'
import { catName, groupOfCat } from '../lib/budget'
import { fmtFull } from '../lib/dates'
import { fmt } from '../lib/money'
import { isMealTxn, mealLabel } from '../lib/meals'
import { unitMoney } from '../lib/shop'
import { Gallery } from './Photos'
import { Sheet } from './ui'

const KIND_TEXT = { expense: '支出', deposit: '存入存款', withdraw: '動用存款' } as const

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 py-2 border-b border-hair text-sm">
      <span className="text-muted">{label}</span>
      <span className="text-ink break-words">{children}</span>
    </div>
  )
}

const stampText = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
}

export function TxnDetail({ id, onEdit, onClose }: { id: string; onEdit: () => void; onClose: () => void }) {
  const data = useData()
  const t = data.transactions.find((x) => x.id === id)
  if (!t)
    return (
      <Sheet title="記帳明細" onClose={onClose}>
        <p className="text-sm text-muted">這筆紀錄已經刪除了。</p>
      </Sheet>
    )

  const need = t.needId ? data.needs.find((n) => n.id === t.needId) : undefined
  const group = groupOfCat(data, t.categoryId)

  return (
    <Sheet title="記帳明細" onClose={onClose}>
      <div className="flex flex-col gap-1 border-b border-ink pb-3">
        <span className="lbl">{KIND_TEXT[t.kind]}</span>
        <span className={`num text-3xl ${t.kind === 'expense' ? 'text-ink' : 'text-plum'}`}>
          {t.kind === 'withdraw' ? '−' : t.kind === 'deposit' ? '+' : ''}NT$ {fmt(t.amount)}
        </span>
        {t.name && <span className="text-ink">{t.name}</span>}
      </div>

      <div className="flex flex-col -mt-2">
        <Row label="日期">
          <span className="num">{fmtFull(t.date)}</span>
        </Row>
        <Row label={t.kind === 'expense' ? '從哪個分類' : '存款項目'}>
          {catName(data, t.categoryId)}
          {group && <span className="text-muted"> · {group.name}</span>}
        </Row>
        {isMealTxn(t) && <Row label="哪一餐">{t.meal ? mealLabel(t.meal) : <span className="text-muted">未選</span>}</Row>}
        {t.kind === 'expense' && <Row label="付款方式">{t.payment || <span className="text-muted">未填</span>}</Row>}
        {t.store && <Row label="購買通路">{t.store}</Row>}
        {(t.promoNote || t.promoQty) && (
          <Row label="活動價">
            {t.promoNote || '活動價'}
            {t.promoQty ? (
              <span className="text-muted">
                {' '}
                · 共 {t.promoQty} 件，單件約 <span className="num text-ink">{unitMoney(t.amount / t.promoQty)}</span>
              </span>
            ) : null}
          </Row>
        )}
        {t.note && <Row label="備註">{t.note}</Row>}
        {t.billId && <Row label="來源">固定費用</Row>}
        {t.needId && <Row label="來源">需求{need ? `「${need.name}」完成時記入` : ''}</Row>}
        <Row label="記錄時間">
          <span className="num text-muted">
            {stampText(t.createdAt)}
            {t.updatedAt && t.updatedAt !== t.createdAt ? `（最後修改 ${stampText(t.updatedAt)}）` : ''}
          </span>
        </Row>
      </div>

      <Gallery ids={t.photoIds} />

      <button type="button" className="btn-line mt-auto" onClick={onEdit}>
        編輯這筆
      </button>
    </Sheet>
  )
}
