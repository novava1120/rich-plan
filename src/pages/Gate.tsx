// Screens shown before the main app: sign-in, loading, and first-time setup of an empty cloud account.
import { useState, type ReactNode } from 'react'
import { actions, auth, localData, useStore } from '../lib/store'
import { maskEmail } from '../utils/masking'
import { createSeed } from '../lib/seed'
import { today } from '../lib/dates'

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh grid place-items-center" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left))', paddingRight: 'max(16px, env(safe-area-inset-right))' }}>
      <div className="w-full max-w-sm flex flex-col gap-5 py-10">
        <h1 className="text-ink text-3xl font-light tracking-wide">Rich Plan</h1>
        {children}
      </div>
    </div>
  )
}

export function Loading() {
  return (
    <Frame>
      <p className="text-muted">正在讀取資料…</p>
    </Frame>
  )
}

// In-app browsers (LINE, Facebook, Instagram) cannot finish the Google sign-in popup
const IN_APP_BROWSER = /\bLine\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent)

export function SignIn() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Frame>
      <p className="text-sm text-muted">用你的 Google 帳號登入。手機和電腦登入同一個帳號，資料就會同步。</p>
      {IN_APP_BROWSER && (
        <p className="text-sm text-over border border-over p-3">
          你正在 App 內建的瀏覽器裡（例如 LINE），Google 登入會失敗。請按右上角選單，選「用 Safari／Chrome 開啟」，或直接在 Safari 輸入網址。
        </p>
      )}
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError('')
          try {
            await auth.signIn()
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? '登入中…' : '用 Google 登入'}
      </button>
      {error && <p className="text-sm text-over">{error}</p>}
    </Frame>
  )
}

/** Signed in with an account that is not on the allow list yet: show its UID so it can be added. */
export function NotAllowed() {
  const { uid, email } = useStore()
  const [copied, setCopied] = useState(false)
  return (
    <Frame>
      <p className="text-sm">
        <span className="num">{maskEmail(email)}</span> 還沒有使用權限。
      </p>
      <p className="text-sm text-muted">如果這是你自己的帳號，把下面這串使用者 ID（UID）交給 Claude，加入允許名單後重新部署就能使用。</p>
      <div className="box">
        <span className="lbl">UID</span>
        <span className="num text-ink break-all select-all">{uid}</span>
        <button
          type="button"
          className="btn-line text-sm"
          onClick={() => {
            if (!uid) return
            navigator.clipboard?.writeText(uid).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }}
        >
          {copied ? '已複製' : '複製 UID'}
        </button>
      </div>
      <button type="button" className="text-sm text-over self-start" onClick={() => void auth.signOut()}>
        登出，換一個帳號
      </button>
    </Frame>
  )
}

/** Brand-new cloud account: choose what to start with. */
export function FirstRun() {
  const local = localData()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function start(useLocal: boolean) {
    setBusy(true)
    setError('')
    try {
      await actions.startWith(useLocal && local ? local : createSeed(today()))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  return (
    <Frame>
      <p className="text-sm">雲端帳號還沒有資料。要用哪一份開始？</p>
      {local && (
        <button type="button" className="btn" disabled={busy} onClick={() => void start(true)}>
          上傳這台電腦的資料（{local.transactions.length} 筆紀錄＋你改過的設定）
        </button>
      )}
      <button type="button" className={local ? 'btn-line' : 'btn'} disabled={busy} onClick={() => void start(false)}>
        使用初始資料（你提供的類別與預算）
      </button>
      {error && <p className="text-sm text-over">上傳失敗：{error}</p>}
    </Frame>
  )
}
