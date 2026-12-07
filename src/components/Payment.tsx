// 付款方式 picker: LINE Pay / cards / wallet / bank transfer (pick the bank) / cash / other (free text).
import { useState } from 'react'
import { OTHER, PAY_MAIN, TRANSFER, TRANSFER_BANKS, splitPayment } from '../lib/payment'

export function PaymentPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const init = splitPayment(value)
  const [main, setMain] = useState(init.main)
  const [otherText, setOtherText] = useState(init.main === OTHER ? init.detail : '')

  const pick = (m: string) => {
    if (m === main) {
      // Tap again to clear
      setMain('')
      return onChange('')
    }
    setMain(m)
    if (m === TRANSFER) onChange('')
    else if (m === OTHER) onChange(otherText.trim() || OTHER)
    else onChange(m)
  }

  return (
    <div className="flex flex-col gap-1.5 border-b border-hair py-2">
      <span className="text-muted text-sm">
        付款方式{main === TRANSFER && !value && <span className="text-plum">（請選轉帳帳戶）</span>}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {PAY_MAIN.map((m) => (
          <button key={m} type="button" className="chip" aria-pressed={main === m} onClick={() => pick(m)}>
            {m}
          </button>
        ))}
      </div>
      {main === TRANSFER && (
        <div className="flex flex-wrap gap-1.5 items-center pl-2 border-l border-line">
          <span className="text-xs text-muted">轉帳</span>
          {TRANSFER_BANKS.map((b) => (
            <button key={b} type="button" className="chip" aria-pressed={value === `${TRANSFER}-${b}`} onClick={() => onChange(`${TRANSFER}-${b}`)}>
              {b}
            </button>
          ))}
        </div>
      )}
      {main === OTHER && (
        <input
          className="input"
          aria-label="其他付款方式"
          placeholder="選填，例如：街口支付"
          maxLength={20}
          value={otherText}
          onChange={(e) => {
            setOtherText(e.target.value)
            onChange(e.target.value.trim() || OTHER)
          }}
        />
      )}
    </div>
  )
}
