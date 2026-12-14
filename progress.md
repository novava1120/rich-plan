# 進度紀錄

## 2026-12-14 22:50（台灣時間）— Claude Code
### 完成
- 查出 push 後電腦重整看不到新版的原因：Rich Plan 有 service worker（family-wallet 沒有），抓頁面時沿用瀏覽器快取，而 GitHub Pages 設定 max-age=600，最久要等 10 分鐘
- 修正：sw.js 抓頁面改用 cache: no-cache（每次向伺服器確認，有 ETag 很省流量）、CACHE 改 v2；註冊時 updateViaCache: none
- vite preview 實測 service worker v2 正常接管、頁面正常

### 未完成 / 卡住
- 尚未 push；上線後第一次開啟仍由舊 service worker 處理，第二次開啟起生效

### 下一步
- 使用者同意後 push

### 需要人類決策
- push 上線

## 2026-12-14 22:30（台灣時間）— Claude Code
### 完成
- 首頁新增每月花費日曆（參考 family-wallet）：每天顯示支出合計、今天加框、切換月份、這個月花費合計；點日子看當天紀錄，再點一筆看明細
- 本機模式手機尺寸實測正常、無 console 錯誤，測試資料已清除

### 未完成 / 卡住
- 尚未 push

### 下一步
- 使用者同意後 push，手機實測

### 需要人類決策
- push 上線

## 2026-12-12 20:35（台灣時間）— Claude Code
### 完成
- 記帳、需求點下去先看唯讀明細（全部欄位＋全寬照片，可點放大），按「編輯」才進表單
- 需求卡片只留「完成」；改回待購買移到明細並加二次確認；已購買需求可「看這筆花費」
- 哪一餐新增「備料」（已買還沒煮的食材），圖表餐食分頁一併統計
- 本機模式手機尺寸實測正常、無 console 錯誤，測試資料已清除

### 未完成 / 卡住
- 尚未 push

### 下一步
- 使用者同意後 push，手機實測

### 需要人類決策
- push 上線

## 2026-12-07 23:55（台灣時間）— Claude Code
### 完成
- 每日餐食分成早餐／午餐／晚餐／點心（必選、不預選）
- 記一筆日期下方新增付款方式（LINE Pay-中／LINE Pay-R／R卡／中卡／mo卡／玉山錢包／轉帳-中R mo玉／現金／其他），明細、搜尋、CSV、需求完成都有
- 圖表新增「餐食」分頁：各餐次數／金額／平均／占比＋每期堆疊長條；明細顯示餐別標籤；CSV 多「餐別」欄
- 本機模式實測正常（無 console 錯誤），測試資料已清除

### 未完成 / 卡住
- 尚未 push

### 下一步
- 使用者同意後 push，手機實測

### 需要人類決策
- push 上線

## 2026-12-07 23:40（台灣時間）— Claude Code
### 完成
- 從 family-wallet 合併「新增記帳／新增需求」概念（不帶負擔人、付款人，只選從哪個分類支付）
- 記一筆：名稱、購買通路、活動價（推估單件）、照片
- 需求頁：待購買／已購買／物資箱；完成需求自動記入該分類支出，改回待購買會刪除該筆
- 明細、首頁最近記帳顯示名稱／通路／活動價／照片；搜尋含名稱與通路；CSV 多名稱、購買通路、活動價欄
- 本機模式實測（手機尺寸）：記帳＋活動價、需求新增／完成／改回、物資箱發需求、照片壓縮與顯示都正常，無 console 錯誤；測試資料已清除

### 未完成 / 卡住
- 尚未 push；雲端模式（Firestore needs / box / photos）待上線後在手機實測

### 下一步
- 使用者同意後 push，手機實測需求頁與照片同步

### 需要人類決策
- push 上線

## 2026-12-06 22:30（台灣時間）— Claude Code
### 完成
- 手機登入失敗（Firebase「missing initial state」）原因：網址從 LINE 點開，LINE 內建瀏覽器無法完成 Google 彈出視窗登入
- 修正：LINE 內自動加 `?openExternalBrowser=1` 改用外部瀏覽器開啟；App 內建瀏覽器（LINE／FB／IG）在登入頁顯示紅框提示
- 已 push（4af20b1），GitHub Actions 部署成功，線上版已含修正

### 未完成 / 卡住
- 待使用者用 Safari 重新測試手機登入、加入主畫面、同步

### 下一步
- 若 Safari 仍失敗，再評估把登入輔助頁放到同網域（較複雜）

### 需要人類決策
- 無

## 2026-12-06 21:55（台灣時間）— Claude Code
### 完成
- 已 push 到 novava1120/rich-plan；GitHub Actions 部署成功
- 使用者已設定 Pages 來源＝GitHub Actions、Firebase 授權網域加入 novava1120.github.io
- 線上版 https://novava1120.github.io/rich-plan/ 確認：登入畫面正常、manifest 與圖示 200、service worker 註冊、無 console 錯誤

### 未完成 / 卡住
- 手機登入、加入主畫面、手機與電腦同步待使用者實測

### 下一步
- 使用者手機測試後回報

### 需要人類決策
- 無

## 2026-12-06 21:40（台灣時間）— Claude Code
### 完成
- Firebase 設定碼與使用者 UID 已填入（firebase-config.ts、firestore.rules）
- 第 3 階段程式：GitHub Actions 部署設定、base 路徑 /rich-plan/、PWA（manifest、自寫 service worker、主畫面圖示）
- 測試：正式版在 /rich-plan/ 路徑可開啟、manifest 與 3 個圖示正常、service worker 註冊成功並建立快取；build 成功

### 未完成 / 卡住
- 等使用者在 GitHub 建 repo rich-plan、同意 push
- Firebase 授權網域待加 novava1120.github.io

### 下一步
- push → Actions 部署 → 手機開網址登入、加入主畫面

### 需要人類決策
- 同意 push

## 2026-12-06 20:00（台灣時間）— Claude Code
### 完成
- 使用者決定改回 Firebase（與另外兩個專案一致）：移除 Supabase 套件與檔案，改用 firebase 套件
- Firestore 結構 users/{uid}/...、onSnapshot 即時同步、離線快取；Google 彈出視窗登入；UID 白名單（firebase-config.ts＋firestore.rules）；未授權帳號顯示 UID
- 測試：設定碼空白時本機模式正常；填入假設定碼時出現 Google 登入畫面、無錯誤；build 成功

### 未完成 / 卡住
- 真實登入、同步、上傳本機資料要等使用者建好 Firebase 專案

### 下一步
- 使用者照 FIREBASE-SETUP.md 建專案、貼設定碼給 Claude
- 第一次登入取得 UID → 加入名單 → 發布規則 → 測同步
- 第 3 階段：GitHub Pages＋PWA

### 需要人類決策
- 無

## 2026-12-02 00:30（台灣時間）— Claude Code
### 完成
- 第 2 階段程式：Supabase 資料表＋RLS（supabase/schema.sql）、雲端讀寫與即時同步、Email 驗證碼登入、第一次登入匯入本機資料、同步失敗提示、設定頁帳號（遮蔽 Email）＋登出
- 新增套件 @supabase/supabase-js；.env.example（.env 已被 gitignore）
- 測試：.env 空白時本機模式正常；填入假設定時出現登入畫面；npm run build 成功

### 未完成 / 卡住
- 實際雲端登入、同步、匯入要等使用者建好 Supabase 專案才能測

### 下一步
- 使用者照 SUPABASE-SETUP.md 設定，回報後一起驗證
- 第 3 階段：Vercel＋PWA

### 需要人類決策
- 無

## 2026-12-01 23:40（台灣時間）— Claude Code
### 完成
- 首頁改成「圈存」：固定費用＋預估花費先從預算扣住，輸入實際金額後改扣實際；預估花費超過預算才多扣
- 需要注意區改成兩層清單（每月固定／每月預計花費），欄位：項目｜繳費日｜預估｜實際累積，點一項就能輸入實際金額
- 拿掉固定費用自動產生紀錄（使用者決定全部手動輸入）；舊的「待確認」預留紀錄會自動清掉
- 實測：12 月初始剩餘 1,131；房貸輸入 20,100 後不變；餐食累積 3,000 不變、6,500 時變 831

### 未完成 / 卡住
- 無

### 下一步
- 使用者試用；第 2 階段 Supabase

### 需要人類決策
- 無

## 2026-12-01 23:30（台灣時間）— Claude Code
### 完成
- 設計稿確認（5 個決定記在 CLAUDE.md）
- 第 1 階段：建立 React＋Vite＋TS＋Tailwind＋Recharts 專案，資料先存在瀏覽器（localStorage）
- 頁面：首頁、快速記帳（手機數字鍵盤／電腦右側常駐）、明細、圖表（月／季／半年／年、圓餅、長條＋預算線、預算 vs 實際）、預算（依繳費週期）、固定費用（可編輯週期／月份／扣款日／金額）、存款目標、設定（預算基礎、類別、常用類別、外觀、CSV、備份還原）
- 初始資料：你提供的 4 組 27 個類別、13 項固定費用
- `npm run build` 成功；在瀏覽器測過手機尺寸、電腦尺寸、深色模式，記帳後首頁與預算會更新

### 未完成 / 卡住
- 手機實測要等第 3 階段部署（目前伺服器只限本機）

### 下一步
- 使用者在電腦上試用，回報要調整的地方
- 第 2 階段：Supabase 註冊與設定

### 需要人類決策
- 固定費用待補：寬頻扣款月份、保險費金額與月份、火災險金額、各項扣款日（可直接在「固定費用」頁填）
