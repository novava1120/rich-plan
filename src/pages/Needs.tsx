// 需求: things to buy. 待購買 → 完成 writes an expense into the chosen category; 物資箱 keeps favourites.
import { useMemo, useState, type ReactNode } from 'react'
import { actions, useData } from '../lib/store'
import { catName, catsOf, groupsOf } from '../lib/budget'
import { fmtFull, fmtShort, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { storeOptions, UNITS } from '../lib/shop'
import type { BoxItem, Data, Need } from '../lib/types'
import { ConfirmDelete, Field, NumInput, Sheet } from '../components/ui'
import { Gallery, PhotoField, Thumbs, usePhotoPicker } from '../components/Photos'
import { Row } from '../components/TxnDetail'
import { useApp } from '../App'
import { PaymentPicker } from '../components/Payment'

type Tab = 'open' | 'done' | 'box'
type Open =
  | { k: 'need'; need?: Need; box?: BoxItem }
  | { k: 'done'; need: Need }
  | { k: 'box'; item?: BoxItem }
  | { k: 'view'; id: string }
  | null

const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : '')
const qtyText = (qty: number, unit: string) => `${qty} ${unit}`

export function Needs() {
  const data = useData()
  const [tab, setTab] = useState<Tab>('open')
  const [open, setOpen] = useState<Open>(null)
  const [msg, setMsg] = useState('')

  const openList = useMemo(() => data.needs.filter((n) => !n.done).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data.needs])
  const doneList = useMemo(() => data.needs.filter((n) => n.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '')), [data.needs])
  const box = useMemo(() => [...data.box].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant')), [data.box])
  const inBox = new Set(box.map((b) => b.name))
  const openTotal = openList.reduce((s, n) => s + (n.est ?? 0), 0)

  const flash = (text: string) => {
    setMsg(text)
    window.setTimeout(() => setMsg(''), 2500)
  }

  return (
    <>
      <header className="flex justify-between items-center">
        <h1 className="h-title">需求</h1>
        <button type="button" className="btn-line text-sm" onClick={() => setOpen(tab === 'box' ? { k: 'box' } : { k: 'need' })}>
          {tab === 'box' ? '＋ 物資' : '＋ 需求'}
        </button>
      </header>

      <div className="sub">
        {([
          ['open', '待購買', openList.length],
          ['done', '已購買', doneList.length],
          ['box', '物資箱', box.length],
        ] as const).map(([v, label, n]) => (
          <button key={v} type="button" aria-pressed={tab === v} onClick={() => setTab(v)}>
            {label} <span className="num">{n}</span>
          </button>
        ))}
      </div>

      {msg && (
        <p className="text-sm text-ink border border-line px-3 py-2" role="status">
          {msg}
        </p>
      )}

      {tab === 'open' && (
        <>
          <p className="text-sm text-muted">
            想買、需要買的東西先記在這裡（不會先扣預算）。買了按「完成」，就會記進所選分類的花費。待購買合計約{' '}
            <b className="num text-ink">NT$ {fmt(openTotal)}</b>
          </p>
          {openList.length === 0 && <p className="text-sm text-muted py-4">目前沒有需求，按右上角「＋ 需求」新增。</p>}
          {openList.map((n) => (
            <NeedCard key={n.id} data={data} n={n} onOpen={() => setOpen({ k: 'view', id: n.id })}>
              <button type="button" className="btn text-sm py-2" onClick={() => setOpen({ k: 'done', need: n })}>
                完成
              </button>
            </NeedCard>
          ))}
        </>
      )}

      {tab === 'done' && (
        <>
          {doneList.length === 0 && <p className="text-sm text-muted py-4">還沒有已購買的需求。</p>}
          {doneList.map((n) => (
            <NeedCard key={n.id} data={data} n={n} onOpen={() => setOpen({ k: 'view', id: n.id })} />
          ))}
        </>
      )}

      {tab === 'box' && (
        <>
          <p className="text-sm text-muted">常買的東西存在這裡，需要時按「發需求」，只要填這次的預估金額。</p>
          {box.length === 0 && <p className="text-sm text-muted py-4">物資箱是空的，按右上角「＋ 物資」新增。</p>}
          {box.map((b) => (
            <section key={b.id} className="border border-hair bg-card p-3 flex flex-col gap-2">
              <div className="row">
                <span className="text-ink min-w-0">
                  <span className="tag mr-1.5">{catName(data, b.categoryId)}</span>
                  {b.name}
                </span>
              </div>
              <p className="text-sm text-muted">
                常用 {qtyText(b.qty, b.unit)}
                {b.lastEst ? (
                  <>
                    ・上次預估 <span className="num">NT$ {fmt(b.lastEst)}</span>
                  </>
                ) : null}
              </p>
              {b.note && <p className="text-sm text-body">{b.note}</p>}
              <div className="flex flex-wrap gap-2">
                {safeUrl(b.url) && (
                  <a className="btn-line text-sm" href={safeUrl(b.url)} target="_blank" rel="noopener noreferrer">
                    開啟網址 ↗
                  </a>
                )}
                <button type="button" className="btn-line text-sm" onClick={() => setOpen({ k: 'box', item: b })}>
                  編輯
                </button>
                <button type="button" className="btn text-sm py-2" onClick={() => setOpen({ k: 'need', box: b })}>
                  發需求
                </button>
              </div>
            </section>
          ))}
        </>
      )}

      {open?.k === 'need' && (
        <NeedEditor
          need={open.need}
          box={open.box}
          onClose={() => setOpen(null)}
          onSaved={(text) => {
            setTab('open')
            flash(text)
          }}
        />
      )}
      {open?.k === 'done' && (
        <CompleteSheet
          need={open.need}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setTab('done')
            flash('已完成，花費已記入「' + catName(data, open.need.categoryId) + '」')
          }}
        />
      )}
      {open?.k === 'view' && (
        <NeedDetail
          id={open.id}
          inBox={inBox}
          onClose={() => setOpen(null)}
          onEdit={(need) => setOpen({ k: 'need', need })}
          onComplete={(need) => setOpen({ k: 'done', need })}
          onFlash={flash}
          onUndone={() => setTab('open')}
        />
      )}
      {open?.k === 'box' && <BoxEditor item={open.item} onClose={() => setOpen(null)} onSaved={flash} />}
    </>
  )
}

/** Summary card; tap it to see the full detail. Buttons inside do not open the detail. */
function NeedCard({ data, n, onOpen, children }: { data: Data; n: Need; onOpen: () => void; children?: ReactNode }) {
  return (
    <section
      role="button"
      tabIndex={0}
      aria-label={`查看「${n.name}」明細`}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && onOpen()}
      className={`border border-hair bg-card p-3 flex flex-col gap-2 cursor-pointer active:bg-wash ${n.done ? 'opacity-80' : ''}`}
    >
      <div className="row">
        <span className="text-ink min-w-0">
          <span className="tag mr-1.5">{catName(data, n.categoryId)}</span>
          {n.name}
        </span>
        <span className="num text-ink shrink-0">
          {n.done && n.actualAmount != null ? `NT$ ${fmt(n.actualAmount)}` : n.est ? `約 NT$ ${fmt(n.est)}` : ''}
        </span>
      </div>
      <p className="text-sm text-muted">{qtyText(n.qty, n.unit)}</p>
      {n.done && n.boughtDate && (
        <p className="text-sm text-muted">
          <span className="num">{fmtShort(n.boughtDate)}</span> 購買
          {n.est ? (
            <>
              ・預估 <span className="num">NT$ {fmt(n.est)}</span>
            </>
          ) : null}
        </p>
      )}
      {n.note && <p className="text-sm text-body line-clamp-2">{n.note}</p>}
      <Thumbs ids={n.photoIds} />
      <div className="row">
        <span className="text-xs text-muted">點一下看明細</span>
        {children && (
          <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            {children}
          </div>
        )}
      </div>
    </section>
  )
}

const boxFrom = (n: Need): BoxItem => ({
  id: crypto.randomUUID(),
  name: n.name,
  qty: n.qty,
  unit: n.unit,
  categoryId: n.categoryId,
  url: n.url,
  note: n.note,
  lastEst: n.est,
})

/** Expense categories grouped, for "從哪個分類支付". */
function CategorySelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const data = useData()
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {!value && <option value="">請選擇</option>}
      {groupsOf(data, 'expense').map((g) => (
        <optgroup key={g.id} label={g.name}>
          {catsOf(data, g.id).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

function QtyUnit({ qty, unit, onQty, onUnit }: { qty: number; unit: string; onQty: (n: number) => void; onUnit: (u: string) => void }) {
  return (
    <div className="grid grid-cols-[1fr_4.5rem] gap-1.5">
      <input
        id="need-qty"
        className="input num"
        inputMode="numeric"
        value={qty || ''}
        onChange={(e) => onQty(Number(e.target.value.replace(/[^\d]/g, '').slice(0, 4)) || 0)}
      />
      <select aria-label="單位" className="input" value={unit} onChange={(e) => onUnit(e.target.value)}>
        {[...new Set([...UNITS, unit])].map((u) => (
          <option key={u}>{u}</option>
        ))}
      </select>
    </div>
  )
}

function NeedEditor({ need, box, onClose, onSaved }: { need?: Need; box?: BoxItem; onClose: () => void; onSaved: (msg: string) => void }) {
  const src = need ?? box
  const [name, setName] = useState(src?.name ?? '')
  const [qty, setQty] = useState(src?.qty ?? 1)
  const [unit, setUnit] = useState(src?.unit ?? '個')
  // A new request from 物資箱 asks for this time's price again (prices change)
  const [est, setEst] = useState<number | null>(need?.est ?? null)
  const [categoryId, setCategoryId] = useState(src?.categoryId ?? '')
  const [url, setUrl] = useState(src?.url ?? '')
  const [note, setNote] = useState(src?.note ?? '')
  const [toBox, setToBox] = useState(false)
  const [error, setError] = useState('')
  const photos = usePhotoPicker(need?.photoIds ?? [])

  async function save() {
    if (!name.trim()) return setError('請輸入名稱')
    if (!categoryId) return setError('請選從哪個分類支付')
    if (url.trim() && !safeUrl(url.trim())) return setError('網址要以 http:// 或 https:// 開頭')
    if (photos.busy) return setError('照片還在處理中，請稍等')
    let photoIds: string[]
    try {
      photoIds = await photos.commit()
    } catch (err) {
      return setError(err instanceof Error ? err.message : String(err))
    }
    const fields = { name: name.trim(), qty: Math.max(1, qty), unit, est, categoryId, url: url.trim(), note: note.trim(), photoIds }
    if (need) {
      actions.saveNeed({ ...need, ...fields })
      onSaved('已更新')
    } else {
      const n: Need = {
        ...fields,
        id: crypto.randomUUID(),
        boxId: box?.id ?? null,
        done: false,
        txnId: null,
        boughtDate: null,
        actualAmount: null,
        createdAt: new Date().toISOString(),
        doneAt: null,
      }
      actions.saveNeed(n)
      if (box) actions.saveBox({ ...box, lastEst: est })
      if (toBox) actions.saveBox(boxFrom(n))
      onSaved(toBox ? '已新增需求，也存到物資箱' : '已新增需求')
    }
    onClose()
  }

  return (
    <Sheet title={need ? '編輯需求' : box ? `發需求・${box.name}` : '新增需求'} onClose={onClose}>
      <Field label="名稱">
        <input id="need-name" className="input" placeholder="例如：洗髮精" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="lbl">數量</span>
          <QtyUnit qty={qty} unit={unit} onQty={setQty} onUnit={setUnit} />
        </div>
        <Field label="預估金額（NT$）">
          <NumInput id="need-est" value={est} onChange={setEst} placeholder="0" />
        </Field>
      </div>
      {box?.lastEst ? <p className="text-sm text-muted -mt-2">上次預估 NT$ {fmt(box.lastEst)}，價格可能有變動，請確認。</p> : null}
      <Field label="從哪個分類支付">
        <CategorySelect id="need-cat" value={categoryId} onChange={setCategoryId} />
      </Field>
      <Field label="網址（選填）">
        <input id="need-url" className="input" type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
      </Field>
      <Field label="備註（選填）">
        <textarea id="need-note" className="input" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <PhotoField picker={photos} />
      {!need && !box && (
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={toBox} onChange={(e) => setToBox(e.target.checked)} />
          同時存到物資箱，下次可以直接點選
        </label>
      )}
      {error && <p className="text-sm text-over">{error}</p>}
      {need && (
        <ConfirmDelete
          label="刪除這個需求"
          onConfirm={() => {
            actions.deleteNeed(need.id)
            onSaved('已刪除')
            onClose()
          }}
        />
      )}
      <button type="button" className="btn mt-auto" disabled={photos.busy} onClick={() => void save()}>
        {need ? '儲存修改' : '新增需求'}
      </button>
    </Sheet>
  )
}

function CompleteSheet({ need, onClose, onSaved }: { need: Need; onClose: () => void; onSaved: () => void }) {
  const data = useData()
  const [date, setDate] = useState(today())
  const [amount, setAmount] = useState<number | null>(need.est)
  const [payment, setPayment] = useState('')
  const [store, setStore] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const stores = useMemo(() => storeOptions(data), [data])

  return (
    <Sheet title={`完成・${need.name}`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="購買日期">
          <input id="done-date" className="input num" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="實際金額（NT$）">
          <NumInput id="done-amount" value={amount} onChange={setAmount} placeholder="0" />
        </Field>
      </div>
      {need.est ? <p className="text-sm text-muted -mt-2">預估 NT$ {fmt(need.est)}，請改成實際付的金額。</p> : null}
      <PaymentPicker value={payment} onChange={setPayment} />
      <Field label="購買通路（選填）">
        <input id="done-store" className="input" list="done-stores" placeholder="例如：全聯、蝦皮" maxLength={30} value={store} onChange={(e) => setStore(e.target.value)} />
      </Field>
      <datalist id="done-stores">
        {stores.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <Field label="備註（選填）">
        <input id="done-note" className="input" maxLength={100} placeholder="例如：有特價" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <p className="text-sm text-muted">
        完成後會記一筆花費到「<span className="text-ink">{catName(data, need.categoryId)}</span>」，之後也可以在明細裡修改。
      </p>
      {error && <p className="text-sm text-over">{error}</p>}
      <button
        type="button"
        className="btn mt-auto"
        onClick={() => {
          if (!date) return setError('請選購買日期')
          if (!amount || amount <= 0) return setError('請輸入實際金額')
          actions.completeNeed(need, { date, amount, payment, store: store.trim(), note: note.trim() })
          onSaved()
          onClose()
        }}
      >
        完成並記入花費
      </button>
    </Sheet>
  )
}

function BoxEditor({ item, onClose, onSaved }: { item?: BoxItem; onClose: () => void; onSaved: (msg: string) => void }) {
  const [name, setName] = useState(item?.name ?? '')
  const [qty, setQty] = useState(item?.qty ?? 1)
  const [unit, setUnit] = useState(item?.unit ?? '個')
  const [lastEst, setLastEst] = useState<number | null>(item?.lastEst ?? null)
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? '')
  const [url, setUrl] = useState(item?.url ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [error, setError] = useState('')

  return (
    <Sheet title={item ? '編輯物資' : '新增到物資箱'} onClose={onClose}>
      <Field label="名稱">
        <input id="box-name" className="input" placeholder="例如：洗髮精（大瓶）" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <span className="lbl">常用數量</span>
          <QtyUnit qty={qty} unit={unit} onQty={setQty} onUnit={setUnit} />
        </div>
        <Field label="參考金額（NT$）">
          <NumInput id="box-est" value={lastEst} onChange={setLastEst} placeholder="0" />
        </Field>
      </div>
      <Field label="從哪個分類支付">
        <CategorySelect id="box-cat" value={categoryId} onChange={setCategoryId} />
      </Field>
      <Field label="網址（選填）">
        <input id="box-url" className="input" type="url" inputMode="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
      </Field>
      <Field label="備註（選填）">
        <textarea id="box-note" className="input" rows={2} maxLength={300} placeholder="例如：要無矽靈的" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && <p className="text-sm text-over">{error}</p>}
      {item && (
        <ConfirmDelete
          label="從物資箱移除"
          hint="確定要從物資箱移除嗎？已發出的需求不受影響。"
          onConfirm={() => {
            actions.deleteBox(item.id)
            onSaved('已從物資箱移除')
            onClose()
          }}
        />
      )}
      <button
        type="button"
        className="btn mt-auto"
        onClick={() => {
          if (!name.trim()) return setError('請輸入名稱')
          if (!categoryId) return setError('請選從哪個分類支付')
          if (url.trim() && !safeUrl(url.trim())) return setError('網址要以 http:// 或 https:// 開頭')
          actions.saveBox({ id: item?.id ?? crypto.randomUUID(), name: name.trim(), qty: Math.max(1, qty), unit, categoryId, url: url.trim(), note: note.trim(), lastEst })
          onSaved(item ? '已更新' : '已加入物資箱')
          onClose()
        }}
      >
        {item ? '儲存修改' : '加入物資箱'}
      </button>
    </Sheet>
  )
}

/** Read-only view of one 需求; editing and undo start from its buttons. */
function NeedDetail({
  id,
  inBox,
  onClose,
  onEdit,
  onComplete,
  onFlash,
  onUndone,
}: {
  id: string
  inBox: Set<string>
  onClose: () => void
  onEdit: (n: Need) => void
  onComplete: (n: Need) => void
  onFlash: (msg: string) => void
  onUndone: () => void
}) {
  const data = useData()
  const { viewTxn } = useApp()
  const [askUndo, setAskUndo] = useState(false)
  const n = data.needs.find((x) => x.id === id)
  if (!n)
    return (
      <Sheet title="需求明細" onClose={onClose}>
        <p className="text-sm text-muted">這個需求已經刪除了。</p>
      </Sheet>
    )
  const url = safeUrl(n.url)
  const txn = n.txnId ? data.transactions.find((t) => t.id === n.txnId) : undefined

  return (
    <Sheet title="需求明細" onClose={onClose}>
      <div className="flex flex-col gap-1 border-b border-ink pb-3">
        <span className="lbl">{n.done ? '已購買' : '待購買'}</span>
        <span className="text-ink text-xl">{n.name}</span>
        <span className="num text-ink text-2xl">
          {n.done && n.actualAmount != null ? `NT$ ${fmt(n.actualAmount)}` : n.est ? `約 NT$ ${fmt(n.est)}` : <span className="text-muted text-base">還沒填預估金額</span>}
        </span>
      </div>
      <div className="flex flex-col -mt-2">
        <Row label="從哪個分類">{catName(data, n.categoryId)}</Row>
        <Row label="數量">{qtyText(n.qty, n.unit)}</Row>
        {n.done && n.est ? (
          <Row label="預估金額">
            <span className="num">NT$ {fmt(n.est)}</span>
          </Row>
        ) : null}
        {n.done && n.boughtDate && (
          <Row label="購買日期">
            <span className="num">{fmtFull(n.boughtDate)}</span>
          </Row>
        )}
        {txn?.payment && <Row label="付款方式">{txn.payment}</Row>}
        {txn?.store && <Row label="購買通路">{txn.store}</Row>}
        {url && (
          <Row label="網址">
            <a className="underline break-all" href={url} target="_blank" rel="noopener noreferrer">
              {url}
            </a>
          </Row>
        )}
        {n.note && <Row label="備註">{n.note}</Row>}
        <Row label="新增日期">
          <span className="num text-muted">{fmtFull(n.createdAt.slice(0, 10))}</span>
        </Row>
      </div>

      <Gallery ids={n.photoIds} />

      <div className="flex flex-col gap-2 mt-auto">
        {!n.done && (
          <>
            <button type="button" className="btn" onClick={() => onComplete(n)}>
              完成（記入花費）
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-line" onClick={() => onEdit(n)}>
                編輯
              </button>
              <button
                type="button"
                className="btn-line disabled:opacity-40"
                disabled={inBox.has(n.name)}
                onClick={() => {
                  actions.saveBox(boxFrom(n))
                  onFlash('已存到物資箱')
                  onClose()
                }}
              >
                {inBox.has(n.name) ? '已在物資箱' : '存到物資箱'}
              </button>
            </div>
          </>
        )}
        {n.done && (
          <>
            {txn && (
              <button
                type="button"
                className="btn-line"
                onClick={() => {
                  onClose()
                  viewTxn(txn.id)
                }}
              >
                看這筆花費
              </button>
            )}
            {!askUndo ? (
              <button type="button" className="text-sm text-muted self-start py-1" onClick={() => setAskUndo(true)}>
                改回待購買…
              </button>
            ) : (
              <div className="border border-over p-3 flex flex-col gap-2">
                <span className="text-over text-sm">改回待購買會刪除完成時記入的那筆花費，確定嗎？</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn flex-1"
                    style={{ background: 'var(--over)', color: 'var(--paper)' }}
                    onClick={() => {
                      onFlash(actions.undoNeed(n) ? '已改回待購買，對應的花費也已刪除' : '已改回待購買')
                      onUndone()
                      onClose()
                    }}
                  >
                    確定改回
                  </button>
                  <button type="button" className="btn-line flex-1" onClick={() => setAskUndo(false)}>
                    取消
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
