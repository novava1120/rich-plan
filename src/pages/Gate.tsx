// Screens shown before the main app: sign-in, loading, and first-time setup of an empty cloud account.
import { useState, type ReactNode } from 'react'
import { actions, auth, localData } from '../lib/store'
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

export function SignIn() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Frame>
      <p className="text-sm text-muted">{sent ? '驗證碼已寄到你的信箱，請在 1 小時內輸入。' : '輸入你的 Email，我們會寄一組驗證碼給你。'}</p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!sent) void run(async () => { await auth.sendCode(email.trim()); setSent(true) })
          else void run(() => auth.verify(email.trim(), code.trim()))
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="lbl">Email</span>
          <input id="login-email" className="input" type="email" autoComplete="email" required value={email} disabled={sent} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {sent && (
          <label className="flex flex-col gap-1">
            <span className="lbl">驗證碼</span>
            <input
              id="login-code"
              className="input num text-xl tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
            />
          </label>
        )}
        {error && <p className="text-sm text-over">{error}</p>}
        <button type="submit" className="btn" disabled={busy || (sent ? code.length < 6 : !email)}>
          {busy ? '處理中…' : sent ? '登入' : '寄送驗證碼'}
        </button>
        {sent && (
          <button type="button" className="text-sm text-muted self-start" onClick={() => { setSent(false); setCode(''); setError('') }}>
            換一個信箱或重新寄送
          </button>
        )}
      </form>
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
