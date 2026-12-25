import { useRef, useState } from 'react'
import { actions, allPhotoIds, auth, collectPhotos, restorePhotos, useData, useStore } from '../lib/store'
import { maskEmail } from '../utils/masking'
import { catsOf, expenseCats, groupsOf } from '../lib/budget'
import { addMonths, monthOf, today } from '../lib/dates'
import { fmt } from '../lib/money'
import { exportBackup, exportCsv, parseBackup, type BackupFile } from '../lib/files'
import { ConfirmDelete, Field, Icon, NumInput, Seg, Sheet } from '../components/ui'
import type { Category, Theme } from '../lib/types'

export function Settings() {
  const data = useData()
  const { phase, email } = useStore()
  const t = today()
  const [base, setBase] = useState<number | null>(data.settings.monthlyBudget)
  const [editing, setEditing] = useState<Category | null>(null)
  const [from, setFrom] = useState(`${addMonths(monthOf(t), -11)}-01`)
  const [to, setTo] = useState(t)
  const [restore, setRestore] = useState<{ data?: BackupFile; error?: string; note?: string } | null>(null)
  const [withPhotos, setWithPhotos] = useState(true)
  const [backupBusy, setBackupBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const newCat = (groupId: string): Category => ({
    id: crypto.randomUUID(),
    groupId,
    name: '',
    budgetMode: 'monthly',
    budgetAmount: null,
    sort: Math.max(0, ...data.categories.map((c) => c.sort)) + 1,
    archived: false,
  })

  const toggleQuick = (id: string) => {
    const q = data.settings.quickCategoryIds
    actions.updateSettings({ quickCategoryIds: q.includes(id) ? q.filter((x) => x !== id) : [...q, id] })
  }

  return (
    <>
      <h1 className="h-title">設定</h1>

      <section className="flex flex-col gap-2">
        <span className="lbl text-ink border-b border-line pb-1">每月預算基礎</span>
        <div className="flex gap-2">
          <NumInput id="base" value={base} onChange={setBase} placeholder="39000" />
          <button type="button" className="btn shrink-0" disabled={!base || base === data.settings.monthlyBudget} onClick={() => base && actions.updateSettings({ monthlyBudget: base })}>
            儲存
          </button>
        </div>
        <span className="text-xs text-muted">目前 NT${fmt(data.settings.monthlyBudget)}</span>
      </section>

      <section className="flex flex-col gap-2">
        <span className="lbl text-ink border-b border-line pb-1">外觀</span>
        <Seg<Theme>
          label="外觀"
          value={data.settings.theme}
          onChange={(theme) => actions.updateSettings({ theme })}
          options={[
            ['system', '跟隨系統'],
            ['light', '淺色'],
            ['dark', '深色'],
          ]}
        />
      </section>

      <section className="flex flex-col">
        <span className="lbl text-ink border-b border-line pb-1">類別與預算</span>
        {groupsOf(data, 'expense').concat(groupsOf(data, 'saving')).map((g) => (
          <div key={g.id} className="flex flex-col">
            <div className="row pt-3 pb-1">
              <span className="text-sm text-muted">{g.name}</span>
              <button type="button" className="text-sm text-ink" onClick={() => setEditing(newCat(g.id))}>
                ＋ 新增
              </button>
            </div>
            {catsOf(data, g.id, true).map((c) => (
              <button key={c.id} type="button" className={`list-row ${c.archived ? 'opacity-50' : ''}`} onClick={() => setEditing(c)}>
                <span className="truncate">
                  {c.name} {c.archived && <span className="tag">已封存</span>}
                </span>
                <span className="num text-ink flex items-center gap-1">
                  {c.budgetAmount == null ? '待填' : c.budgetMode === 'per_day' ? `${fmt(c.budgetAmount)} / 天` : fmt(c.budgetAmount)}
                  <span className="text-muted">
                    <Icon name="right" size={14} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <span className="lbl text-ink border-b border-line pb-1">快速記帳常用類別</span>
        <div className="flex flex-wrap gap-1.5">
          {expenseCats(data).map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={data.settings.quickCategoryIds.includes(c.id)} onClick={() => toggleQuick(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <span className="lbl text-ink border-b border-line pb-1">匯出 CSV</span>
        <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-center">
          <input id="csv-from" type="date" className="input num" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="text-muted text-sm">至</span>
          <input id="csv-to" type="date" className="input num" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <button type="button" className="btn" disabled={!from || !to || from > to} onClick={() => exportCsv(data, from, to)}>
          下載 CSV
        </button>
      </section>

      <section className="flex flex-col gap-2">
        <span className="lbl text-ink border-b border-line pb-1">資料備份</span>
        <p className="text-sm text-muted">
          {phase === 'local' ? '目前是本機模式：資料只存在這台電腦的這個瀏覽器，建議定期下載備份。' : '資料存在雲端，手機和電腦會自動同步。備份檔可以留一份在自己電腦上。'}
        </p>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={withPhotos} onChange={(e) => setWithPhotos(e.target.checked)} />
          包含照片（檔案會比較大）
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn-line text-sm disabled:opacity-40"
            disabled={backupBusy}
            onClick={async () => {
              setBackupBusy(true)
              try {
                const photos = withPhotos ? await collectPhotos(allPhotoIds(data)) : {}
                exportBackup(data, photos, t)
              } catch (err) {
                setRestore({ error: `照片讀取失敗：${err instanceof Error ? err.message : String(err)}` })
              } finally {
                setBackupBusy(false)
              }
            }}
          >
            {backupBusy ? '打包中…' : '下載備份'}
          </button>
          <button type="button" className="btn-line text-sm" onClick={() => fileRef.current?.click()}>
            從備份還原
          </button>
        </div>
        <input
          ref={fileRef}
          id="restore-file"
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              const parsed = parseBackup(await file.text())
              const missing = allPhotoIds(parsed.data).filter((id) => !parsed.photos[id]).length
              setRestore({
                data: parsed,
                note: missing ? `有 ${missing} 張照片不在這份備份裡，對應的紀錄會顯示「讀不到」。` : undefined,
              })
            } catch (err) {
              setRestore({ error: err instanceof Error ? err.message : '檔案讀取失敗' })
            }
          }}
        />
        {restore?.error && <p className="text-sm text-over">還原失敗：{restore.error}</p>}
        {restore?.data && (
          <div className="border border-over p-3 flex flex-col gap-2 text-sm">
            <span className="text-over">
              備份裡有 {restore.data.data.transactions.length} 筆紀錄、{Object.keys(restore.data.photos).length} 張照片。還原會覆蓋目前所有資料，無法復原。
            </span>
            {restore.note && <span className="text-muted">{restore.note}</span>}
            <div className="flex gap-2">
              <button
                type="button"
                className="btn flex-1"
                style={{ background: 'var(--over)', color: 'var(--paper)' }}
                onClick={async () => {
                  const b = restore.data
                  if (!b) return
                  setRestore(null)
                  actions.replaceAll(b.data)
                  try {
                    await restorePhotos(b.photos)
                  } catch (err) {
                    setRestore({ error: err instanceof Error ? err.message : String(err) })
                  }
                }}
              >
                確定還原
              </button>
              <button type="button" className="btn-line flex-1" onClick={() => setRestore(null)}>
                取消
              </button>
            </div>
          </div>
        )}
      </section>

      {phase !== 'local' && (
        <section className="flex flex-col gap-2">
          <span className="lbl text-ink border-b border-line pb-1">帳號</span>
          <div className="row text-sm">
            <span className="num text-muted">{maskEmail(email)}</span>
            <button type="button" className="text-over" onClick={() => void auth.signOut()}>
              登出
            </button>
          </div>
        </section>
      )}

      {editing && <CategoryEditor cat={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function CategoryEditor({ cat, onClose }: { cat: Category; onClose: () => void }) {
  const data = useData()
  const [c, setC] = useState(cat)
  const isNew = !data.categories.some((x) => x.id === cat.id)
  const isSaving = data.groups.find((g) => g.id === c.groupId)?.kind === 'saving'
  const used = data.transactions.some((t) => t.categoryId === cat.id) || data.bills.some((b) => b.categoryId === cat.id)

  return (
    <Sheet title={isNew ? '新增類別' : c.name || '類別'} onClose={onClose}>
      <Field label="名稱">
        <input id="cat-name" className="input" value={c.name} maxLength={20} onChange={(e) => setC({ ...c, name: e.target.value })} />
      </Field>
      <Field label="分組">
        <select id="cat-group" className="input" value={c.groupId} onChange={(e) => setC({ ...c, groupId: e.target.value })}>
          {(isSaving ? groupsOf(data, 'saving') : groupsOf(data, 'expense')).map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </Field>
      {!isSaving && (
        <Field label="預算計算方式">
          <Seg
            label="預算計算方式"
            value={c.budgetMode}
            onChange={(budgetMode) => setC({ ...c, budgetMode })}
            options={[
              ['monthly', '每月固定'],
              ['per_day', '每天 × 當月天數'],
            ]}
          />
        </Field>
      )}
      <Field label={c.budgetMode === 'per_day' ? '每天金額' : isSaving ? '每月預計存' : '每月預算（雙月、季繳請填平均每月金額）'}>
        <NumInput id="cat-budget" value={c.budgetAmount} onChange={(budgetAmount) => setC({ ...c, budgetAmount })} />
      </Field>
      {!isNew && (
        <label className="flex items-center gap-2 text-sm">
          <input id="cat-archived" type="checkbox" checked={c.archived} onChange={(e) => setC({ ...c, archived: e.target.checked })} />
          封存（不再出現在記帳和預算，舊紀錄保留）
        </label>
      )}
      <button
        type="button"
        className="btn"
        disabled={!c.name.trim()}
        onClick={() => {
          actions.saveCategory({ ...c, name: c.name.trim() })
          onClose()
        }}
      >
        儲存
      </button>
      {!isNew && !used && (
        <ConfirmDelete
          label="刪除這個類別"
          onConfirm={() => {
            actions.deleteCategory(c.id)
            onClose()
          }}
        />
      )}
      {!isNew && used && <p className="text-xs text-muted">這個類別已有紀錄或固定費用，只能封存，不能刪除。</p>}
    </Sheet>
  )
}
