import { useEffect, useMemo, useState } from 'react'
import type { Kind, Meal, Txn } from '../lib/types'
import { MEAL_CAT, MEALS } from '../lib/meals'
import { actions, useData } from '../lib/store'
import { catsOf, groupsOf, savingCats } from '../lib/budget'
import { fmtShort, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { ConfirmDelete, Icon, Seg } from './ui'
import { PhotoField, usePhotoPicker } from './Photos'
import { PaymentPicker } from './Payment'
import { dealPieces, storeOptions, unitMoney } from '../lib/shop'

export interface EntryInit {
  txn?: Txn
  kind?: Kind
  categoryId?: string
  amount?: number
}

const KINDS: [Kind, string][] = [
  ['expense', '支出'],
  ['deposit', '存入存款'],
  ['withdraw', '動用存款'],
]

/** Quick entry form. `sheet` = full-screen with keypad (phone), `panel` = always-on side panel (desktop). */
export function Entry({ mode, init, onDone }: { mode: 'sheet' | 'panel'; init?: EntryInit; onDone?: () => void }) {
  const data = useData()
  const editing = init?.txn
  const [kind, setKind] = useState<Kind>(editing?.kind ?? init?.kind ?? 'expense')
  const [amount, setAmount] = useState(editing && editing.amount > 0 ? String(editing.amount) : init?.amount ? String(init.amount) : '')
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? init?.categoryId ?? data.settings.quickCategoryIds[0] ?? '')
  const [date, setDate] = useState(editing?.date ?? today())
  const [note, setNote] = useState(editing?.note ?? '')
  const [name, setName] = useState(editing?.name ?? '')
  // Meals are often entered together in the evening, so nothing is pre-picked
  const [payment, setPayment] = useState(editing?.payment ?? '')
  const [payKey, setPayKey] = useState(0) // remounts the picker after a reset
  const [meal, setMeal] = useState<Meal | null>(editing?.meal ?? null)
  const [store, setStore] = useState(editing?.store ?? '')
  const [promo, setPromo] = useState(!!(editing?.promoNote || editing?.promoQty))
  const [promoNote, setPromoNote] = useState(editing?.promoNote ?? '')
  const [promoQty, setPromoQty] = useState(editing?.promoQty ? String(editing.promoQty) : '')
  const [qtyTyped, setQtyTyped] = useState(!!editing?.promoQty)
  const photos = usePhotoPicker(editing?.photoIds ?? [])
  // 購買通路 / 活動價 / 照片 stay folded until needed
  const [more, setMore] = useState(!!(editing?.store || editing?.promoNote || editing?.promoQty || editing?.photoIds?.length))
  const [showAll, setShowAll] = useState(false)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')

  const isSaving = kind !== 'expense'
  const allowed = useMemo(
    () => (isSaving ? savingCats(data) : groupsOf(data, 'expense').flatMap((g) => catsOf(data, g.id))),
    [data, isSaving],
  )
  const quick = isSaving ? allowed : allowed.filter((c) => data.settings.quickCategoryIds.includes(c.id))

  // Keep the chosen category valid when switching between expense and savings
  useEffect(() => {
    if (!allowed.some((c) => c.id === categoryId)) setCategoryId((isSaving ? allowed[0]?.id : quick[0]?.id ?? allowed[0]?.id) ?? '')
  }, [allowed, categoryId, isSaving, quick])

  const value = Number(amount || 0)
  const stores = useMemo(() => storeOptions(data), [data])
  const qty = Math.floor(Number(promoQty)) || 0
  const isMeal = !isSaving && categoryId === MEAL_CAT
  const canSave = value > 0 && !!categoryId && !!date && (!isMeal || !!meal) && !busy && !photos.busy

  function press(k: string) {
    setSaved(false)
    if (k === 'del') return setAmount((a) => a.slice(0, -1))
    setAmount((a) => (a + k).replace(/^0+/, '').slice(0, 9))
  }

  async function save() {
    if (!canSave) return
    setBusy(true)
    let photoIds: string[] = []
    try {
      photoIds = isSaving ? [] : await photos.commit()
    } catch (err) {
      setBusy(false)
      return alertPhoto(err)
    }
    const details = {
      name: name.trim(),
      store: isSaving ? '' : store.trim(),
      promoNote: !isSaving && promo ? promoNote.trim() : '',
      promoQty: !isSaving && promo && qty >= 1 ? qty : null,
      photoIds,
      meal: isMeal ? meal : null,
      payment: isSaving ? '' : payment,
    }
    if (editing) {
      actions.updateTxn({ ...editing, ...details, kind, amount: value, categoryId, date, note: note.trim(), status: 'confirmed' })
    } else {
      actions.addTxn({ ...details, kind, amount: value, categoryId, date, note: note.trim(), billId: null, period: null, status: 'confirmed' })
    }
    setBusy(false)
    if (mode === 'panel' && !editing) {
      setAmount('')
      setNote('')
      setName('')
      setStore('')
      setPromo(false)
      setPromoNote('')
      setPromoQty('')
      setQtyTyped(false)
      setMeal(null)
      setPayment('')
      setPayKey((k) => k + 1)
      photos.reset()
      setMore(false)
      setSaved(true)
    }
    onDone?.()
  }

  function alertPhoto(err: unknown) {
    setPhotoError(err instanceof Error ? err.message : String(err))
  }

  const chipList = showAll && !isSaving ? null : quick
  return (
    <form
      className={`flex flex-col gap-3 ${mode === 'sheet' ? 'flex-1' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <Seg label="類型" value={kind} options={KINDS} onChange={setKind} />

      {editing?.status === 'estimated' && <p className="text-sm text-plum">這筆是固定費用自動產生的預估值，請改成實際扣款金額後儲存。</p>}

      <label className="flex items-baseline justify-end gap-2 border-b border-ink py-1">
        <span className="num text-muted text-sm">NT$</span>
        <input
          id={`amount-${mode}`}
          aria-label="金額"
          className="num text-ink text-4xl text-right bg-transparent w-full outline-none"
          inputMode={mode === 'sheet' ? 'none' : 'numeric'}
          autoComplete="off"
          placeholder="0"
          value={amount ? fmt(value) : ''}
          onChange={(e) => {
            setSaved(false)
            setAmount(e.target.value.replace(/[^\d]/g, '').replace(/^0+/, '').slice(0, 9))
          }}
        />
      </label>

      <div className="flex flex-col gap-2">
        <span className="lbl">{isSaving ? '存款項目' : '從哪個分類支付'}</span>
        {chipList ? (
          <div className="flex flex-wrap gap-1.5">
            {chipList.map((c) => (
              <button type="button" key={c.id} className="chip" aria-pressed={c.id === categoryId} onClick={() => setCategoryId(c.id)}>
                {c.name}
              </button>
            ))}
            {/* Show the current category even if it is not a quick one */}
            {!chipList.some((c) => c.id === categoryId) && categoryId && (
              <button type="button" className="chip" aria-pressed="true">
                {allowed.find((c) => c.id === categoryId)?.name}
              </button>
            )}
            {!isSaving && (
              <button type="button" className="chip" onClick={() => setShowAll(true)}>
                更多 …
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2 border border-hair p-2 max-h-64 overflow-y-auto">
            {groupsOf(data, 'expense').map((g) => (
              <div key={g.id} className="flex flex-col gap-1">
                <span className="lbl">{g.name}</span>
                <div className="flex flex-wrap gap-1.5">
                  {catsOf(data, g.id).map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      className="chip"
                      aria-pressed={c.id === categoryId}
                      onClick={() => {
                        setCategoryId(c.id)
                        setShowAll(false)
                      }}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isMeal && (
        <div className="flex flex-col gap-1">
          <span className="lbl">哪一餐{!meal && <span className="text-plum">（請選一個）</span>}</span>
          <div className="seg" role="group" aria-label="哪一餐">
            {MEALS.map(([v, label]) => (
              <button key={v} type="button" aria-pressed={meal === v} onClick={() => setMeal(v)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col">
        <label className="flex justify-between items-center border-b border-hair py-2 gap-3">
          <span className="text-muted text-sm shrink-0">名稱</span>
          <input id={`name-${mode}`} className="bg-transparent text-right text-ink outline-none w-full" placeholder="選填，例如：午餐、洗髮精" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </label>
        <label className="relative flex justify-between items-center border-b border-hair py-2 gap-3">
          <span className="text-muted text-sm">日期</span>
          <span className="num text-ink text-sm">{fmtShort(date)}</span>
          {/* Native date picker stays invisible on top so the row shows our own date format */}
          <input
            id={`date-${mode}`}
            type="date"
            aria-label="日期"
            className="absolute inset-0 opacity-0 cursor-pointer"
            value={date}
            onClick={(e) => e.currentTarget.showPicker?.()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </label>
        {!isSaving && <PaymentPicker key={payKey} value={payment} onChange={setPayment} />}
        <label className="flex justify-between items-center border-b border-hair py-2 gap-3">
          <span className="text-muted text-sm shrink-0">備註</span>
          <input id={`note-${mode}`} className="bg-transparent text-right text-ink outline-none w-full" placeholder="選填" value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} />
        </label>
      </div>

      {!isSaving && !more && (
        <button type="button" className="text-sm text-muted self-start" onClick={() => setMore(true)}>
          ＋ 購買通路、活動價、照片
        </button>
      )}
      {!isSaving && more && (
        <div className="flex flex-col gap-3 border border-hair p-3">
          <label className="flex flex-col gap-1">
            <span className="lbl">購買通路（選填）</span>
            <input id={`store-${mode}`} className="input" list={`stores-${mode}`} placeholder="例如：全聯、蝦皮" value={store} onChange={(e) => setStore(e.target.value)} maxLength={30} />
            <datalist id={`stores-${mode}`}>
              {stores.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </label>
          <div className="flex flex-wrap gap-1.5 -mt-1.5">
            {stores.slice(0, 8).map((x) => (
              <button type="button" key={x} className="chip" aria-pressed={store === x} onClick={() => setStore(store === x ? '' : x)}>
                {x}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} />
            這筆是活動價（例如買二送一）
          </label>
          {promo && (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="lbl">活動備註</span>
                  <input
                    id={`promo-${mode}`}
                    className="input"
                    placeholder="例如：買二送一"
                    maxLength={30}
                    value={promoNote}
                    onChange={(e) => {
                      setPromoNote(e.target.value)
                      const n = dealPieces(e.target.value)
                      if (n && !qtyTyped) setPromoQty(String(n))
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="lbl">共拿到幾件</span>
                  <input
                    id={`qty-${mode}`}
                    className="input num"
                    inputMode="numeric"
                    placeholder="例如 3"
                    value={promoQty}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^\d]/g, '').slice(0, 4)
                      setPromoQty(v)
                      setQtyTyped(v !== '')
                    }}
                  />
                </label>
              </div>
              <span className="text-sm text-muted">
                {value > 0 && qty >= 1 ? (
                  <>
                    推估單件約 <b className="num text-ink">{unitMoney(value / qty)}</b>（NT$ {fmt(value)} ÷ {qty} 件）
                  </>
                ) : (
                  '填入金額和件數，就會推估單件金額'
                )}
              </span>
            </div>
          )}

          <PhotoField picker={photos} />
          {photoError && <span className="text-sm text-over">{photoError}</span>}
        </div>
      )}

      {editing && (
        <ConfirmDelete
          onConfirm={() => {
            actions.deleteTxn(editing.id)
            onDone?.()
          }}
          label="刪除這筆"
        />
      )}

      <div className={`flex flex-col gap-3 ${mode === 'sheet' ? 'mt-auto' : ''}`}>
        {mode === 'sheet' && (
          <div className="grid grid-cols-3 border-t border-l border-hair">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'].map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => press(k)}
                aria-label={k === 'del' ? '刪除一位數' : k}
                className="border-r border-b border-hair bg-card py-3 num text-xl text-ink flex justify-center active:bg-wash"
              >
                {k === 'del' ? <Icon name="del" size={22} /> : k}
              </button>
            ))}
          </div>
        )}
        <button type="submit" className="btn" disabled={!canSave}>
          {editing ? '儲存修改' : '儲存'}
        </button>
        {mode === 'panel' && <span className="text-xs text-muted">{saved ? '已儲存。' : '可直接用鍵盤輸入數字，按 Enter 儲存。'}</span>}
      </div>
    </form>
  )
}
