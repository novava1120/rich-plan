# Rich Plan — 專案說明

個人專用的每月記帳網站。手機為主，電腦也能用，介面繁體中文，金額 NT$。
和 nova前線基地（Desktop\workbench）、family-wallet 是彼此獨立的專案。

- 設計稿：https://claude.ai/artifact/V5hZVksc9Q8G2o3mireLqu
- 使用者是程式新手：每個階段完成後用白話說明，請使用者實際測試，確認後才做下一階段。

## 技術
React 19 + Vite + TypeScript、Tailwind CSS v4、Recharts。之後接 Supabase（資料＋Email 登入）、部署到 Vercel、做成 PWA。
- 開發伺服器：`npm run dev`，固定 http://localhost:5175（只限本機）
- 每個階段完成都要跑 `npm run build`，成功才 commit
- commit 格式：`<type>: <繁中摘要>`

## 視覺
- 色票：776472 / 445552 / 9DB5B2 / DAF0EE / 294D4A；細線框、直角、無陰影
- 顏色一律用 `src/index.css` 的 CSS 變數（Tailwind 類別如 `text-ink`、`bg-card`、`border-hair`），淺色深色都要有
- 字體：內文 Noto Sans TC，數字 IBM Plex Mono（`.num`）
- 日期 `12/15 TUE`、`2026/12/15 TUE`；時間 24 小時制；一律台灣時間（`src/lib/dates.ts`）
- 刪除一律頁面內二次確認（`ConfirmDelete`），不用 `confirm()`

## 已確認的決定（2026-12-01）
1. 各項預算加總 39,825 > 預算基礎 39,000：照填，畫面用紅字提示，使用者自己調
2. 雙月／季繳／年繳：扣款月份記全額；預算頁依「繳費週期」比較（`cycleWindow`）
3. 所有固定費用設定（金額、月份、扣款日）都可在「固定費用」頁編輯；不知道的先留空
4. 登入：Supabase Email 登入連結；建立自己的帳號後關閉新用戶註冊＋RLS
5. 名稱 Rich Plan，資料夾 Desktop\rich-plan

## 圈存規則（2026-12-01 使用者決定，取代「自動產生紀錄」）
- 本月剩餘可花 ＝ 預算基礎 − 實際已扣 − 圈存中（`monthPlan` / `monthSummary`）
- 固定費用：當月要繳的先圈存帳單金額；使用者輸入當月實際金額後改用實際金額（全部手動輸入，不自動入帳）
- 預估花費（餐食等）：圈存整筆預算；實際累積超過預算時才多扣
- 首頁兩層清單：每月固定（依繳費日排序）／每月預計花費；欄位：項目｜繳費日｜預估｜實際累積

## 雲端（第 2 階段）
- `.env` 沒填 → 本機模式（localStorage）；填了 → 雲端模式，需登入
- 資料表與 RLS：`supabase/schema.sql`；寫入走 `src/lib/cloud.ts`，即時同步用 Realtime，收到變更就整份重抓
- 登入用 6 位數 Email 驗證碼（不用連結：iPhone 主畫面 App 與 Safari 登入狀態分開）；Supabase 已關閉新用戶註冊，帳號在後台手動建立
- 首次登入空帳號：可上傳本機資料或用初始資料（`replace_all` RPC）
- 畫面上顯示 Email 一律經 `src/utils/masking.ts`

## 結構
```
src/
  lib/types.ts     資料型別（對應未來 Supabase 資料表）
  lib/store.ts     所有資料讀寫（目前 localStorage；第 2 階段換成 Supabase，只改這裡）
  lib/seed.ts      初始類別、預算、固定費用
  lib/bills.ts     固定費用：週期、自動產生紀錄、繳費週期計算
  lib/budget.ts    預算與花費計算
  lib/files.ts     CSV 匯出、備份還原
  components/      Entry（記帳表單）、ui（共用元件）
  pages/           Home、Transactions、Charts、Budget、Bills、Savings、Settings
```

## 階段
| 階段 | 內容 | 狀態 |
|---|---|---|
| 1 | 畫面與功能（本機 localStorage） | 完成 |
| 2 | Supabase：資料表、RLS、Email 驗證碼登入 | 程式完成，待使用者照 SUPABASE-SETUP.md 設定 |
| 3 | Vercel 部署＋PWA | |
| 4 | 依使用回饋調整 | |

## 安全
- 不把金鑰寫進程式碼；Supabase URL 與 anon key 放 `.env`（已在 .gitignore），提供 `.env.example`
- git 作者用 GitHub noreply 信箱
- 備份檔 `rich-plan-backup-*.json`、`*.csv` 不進 Git
