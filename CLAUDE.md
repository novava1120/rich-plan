# Rich Plan — 專案說明

個人專用的每月記帳網站。手機為主，電腦也能用，介面繁體中文，金額 NT$。
和 nova前線基地（Desktop\workbench）、family-wallet 是彼此獨立的專案。

- 設計稿：https://claude.ai/artifact/V5hZVksc9Q8G2o3mireLqu
- 使用者是程式新手：每個階段完成後用白話說明，請使用者實際測試，確認後才做下一階段。

## 技術
React 19 + Vite + TypeScript、Tailwind CSS v4、Recharts。雲端用 Firebase（Firestore＋Google 登入），部署到 GitHub Pages、做成 PWA。（2026-12-06 使用者決定由 Supabase＋Vercel 改回 Firebase，與 nova前線基地、family-wallet 一致）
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
4. 登入：Google 登入（只用彈出視窗，iPhone 跳轉會失敗）；UID 白名單（`ALLOWED_UIDS`＋`firestore.rules`）
5. 名稱 Rich Plan，資料夾 Desktop\rich-plan

## 圈存規則（2026-12-01 使用者決定，取代「自動產生紀錄」）
- 本月剩餘可花 ＝ 預算基礎 − 實際已扣 − 圈存中（`monthPlan` / `monthSummary`）
- 固定費用：當月要繳的先圈存帳單金額；使用者輸入當月實際金額後改用實際金額（全部手動輸入，不自動入帳）
- 預估花費（餐食等）：圈存整筆預算；實際累積超過預算時才多扣
- 首頁兩層清單：每月固定（依繳費日排序）／每月預計花費；欄位：項目｜繳費日｜預估｜實際累積

## 記帳細節與需求（2026-12-07 使用者決定，從 family-wallet 合併）
- 自己付錢，不用負擔人／付款人；只記「從哪個分類支付」（categoryId）
- 記一筆多了：名稱、購買通路（全聯／蝦皮…可自填）、活動價（買二送一 → 自動推估單件）、照片（最多 3 張）。Txn 新欄位都是選填，舊資料沒有也沒關係
- 需求頁（底部選單第 3 格，＋ 改成浮動在右下角）：待購買／已購買／物資箱
  - 待購買不圈存，只顯示合計；按「完成」→ 記一筆支出到所選分類（txn.needId 連回需求）；「改回待購買」會刪掉那筆支出
  - 物資箱：常買的東西，按「發需求」帶入資料，金額重填
- 照片：瀏覽器壓縮成長邊 1000px JPEG，存 `users/{uid}/photos/{id}`（不在 Data 裡，一張一張讀）；備份檔不含照片

## 餐別（2026-12-07 使用者決定）
- 「每日餐食」（`c-meal`）記帳時必選 早餐／午餐／晚餐／點心／備料（`txn.meal`；備料＝已買還沒煮的食材，2026-12-12 新增）；**不要依時間預選**（使用者常晚上一起記）；預算仍是整個每日餐食一起算
- 圖表 →「餐食」分頁：各餐次數、金額、平均、占比，與每期堆疊長條；舊紀錄算「未分餐」（`src/lib/meals.ts`）

## 付款方式（2026-12-07 使用者決定）
- 記一筆在日期下方選（支出才有，選填、不預選）：LINE Pay-中／LINE Pay-R／R卡／中卡／mo卡／玉山錢包／轉帳（再選 中／R／mo／玉）／現金／其他（可自填）
- 存成文字 `txn.payment`，例如 `R卡`、`轉帳-中`（`src/lib/payment.ts`、`components/Payment.tsx`）；需求「完成」也可選

## 先看明細再編輯（2026-12-12 使用者決定）
- 點記帳（明細頁、首頁最近記帳）或需求卡片 → 先開唯讀明細（`TxnDetail`、`NeedDetail`），照片全寬、可點放大；按「編輯」才進表單，避免誤按
- 需求卡片只留「完成」按鈕；編輯、存到物資箱、改回待購買（需二次確認）都在明細裡

## 首頁日曆（2026-12-14，參考 family-wallet）
- 首頁「存款合計」下方、「每月固定／每月預計花費」上方（2026-12-14 使用者要求對調）：每月日曆（SUN–SAT），每天顯示當天支出合計（只算支出，不含存入／動用存款），今天加框；可切換月份、回到本月
- 點有花費的日子 → 列出當天紀錄 → 點一筆看明細（`components/SpendCalendar.tsx`）

## 備份（2026-12-25）
- 「下載備份」預設包含照片：備份 JSON 的 `photos` 欄位為 `{ 照片id: dataUrl }`，檔案較大；可取消勾選
- 還原時：先還原紀錄，再寫回照片（本機寫 localStorage、雲端寫 `users/{uid}/photos`）；備份沒帶到的照片會在還原前提醒

## 雲端（第 2 階段）
- `src/firebase-config.ts` 的 apiKey 空白 → 本機模式（localStorage）；填了 → 雲端模式，需登入
- Firestore：`users/{uid}`（settings）＋子集合 groups / categories / bills / transactions / goals / needs / box（＋ photos）；`onSnapshot` 即時同步，`persistentLocalCache` 離線可看可記
- 安全規則 `firestore.rules`：只有本人且 UID 在名單內才能讀寫；名單要和 `ALLOWED_UIDS` 一致
- 不在名單的帳號登入後會顯示 UID，交給 Claude 加入名單
- 首次登入空帳號：可上傳本機資料或用初始資料（`cloudOps.replaceAll`，分批寫入）
- 畫面上顯示 Email 一律經 `src/utils/masking.ts`

## 部署與 PWA（第 3 階段）
- 網址：https://novava1120.github.io/rich-plan/（repo `novava1120/rich-plan`，push 到 main 由 `.github/workflows/deploy.yml` 自動部署）
- `vite.config.ts`：build／preview 時 base 為 `/rich-plan/`；dev 維持 `/`
- PWA：`public/manifest.webmanifest`、`public/sw.js`（自寫，快取網站檔案與 Google 字型（`rich-plan-fonts-v1`，字型檔 cache first、樣式表 network first）；資料離線由 Firestore 負責；頁面一律 `cache: no-cache` 向伺服器確認，因 GitHub Pages 有 max-age=600，否則新版要等 10 分鐘；改 sw.js 時把 CACHE 版本號加 1）、圖示 `public/icon-*.png`、`apple-touch-icon.png`
- Firebase 授權網域需加 `novava1120.github.io`

## 結構
```
src/
  lib/types.ts     資料型別（Firestore 文件同欄位）
  lib/store.ts     所有資料讀寫（本機 localStorage 或雲端 Firestore）
  lib/seed.ts      初始類別、預算、固定費用
  lib/bills.ts     固定費用：週期、自動產生紀錄、繳費週期計算
  lib/budget.ts    預算與花費計算
  lib/files.ts     CSV 匯出、備份還原
  lib/shop.ts      購買通路、單位、活動價件數
  lib/photo.ts     照片壓縮
  components/      Entry（記帳表單）、Photos（照片）、ui（共用元件）
  pages/           Home、Transactions、Needs、Charts、Budget、Bills、Savings、Settings
```

## 階段
| 階段 | 內容 | 狀態 |
|---|---|---|
| 1 | 畫面與功能（本機 localStorage） | 完成 |
| 2 | Firebase：Firestore、安全規則、Google 登入 | 程式完成，待使用者照 FIREBASE-SETUP.md 設定 |
| 3 | GitHub Pages 部署（GitHub Actions）＋PWA | 已上線（2026-12-06），待手機實測 |
| 4 | 依使用回饋調整 | |

## 安全
- Firebase 網頁設定碼是公開識別碼，放 `src/firebase-config.ts`；服務帳號金鑰絕不使用、不進 Git
- git 作者用 GitHub noreply 信箱
- 備份檔 `rich-plan-backup-*.json`、`*.csv` 不進 Git
