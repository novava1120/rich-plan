# Supabase 設定步驟（第 2 階段）

> 按鈕名稱以 Supabase 網站為準，介面偶爾會改版；找不到時截圖給 Claude。
> 密碼、secret key、service_role key 都**不要**貼到聊天裡。

## A. 註冊、建立專案
1. 打開 https://supabase.com → 右上角 **Start your project**，用 **GitHub** 或 Email 註冊。
2. 進入後按 **New project**：
   - Organization：用預設的（第一次會請你建一個，名字隨意）
   - Project name：`rich-plan`
   - Database Password：按 **Generate a password**，存進密碼管理器（App 用不到，但之後救資料可能需要）
   - Region：**Northeast Asia (Tokyo)**（Supabase 沒有台灣機房，東京最近）
   - 其他選項維持預設 → **Create new project**，等 1–2 分鐘。

## B. 建立資料表（貼一次 SQL）
3. 左側選單 **SQL Editor** → **New query**。
4. 用記事本打開 `Desktop\rich-plan\supabase\schema.sql`，全選複製，貼進編輯框 → 右下 **Run**。
   - 若跳出「可能有破壞性操作」的提醒，按 **Run this query**（裡面只有建表和權限設定）。
   - 看到 `Success. No rows returned` 就成功。
5. 左側 **Table Editor**：應該看到 6 張表（settings、category_groups、categories、bills、transactions、goals）。

## C. 登入設定（只允許你自己）
6. 左側 **Authentication** → **Sign In / Providers**：
   - **Email** 保持開啟
   - 把 **Allow new users to sign up** 關掉 → **Save**
7. **Authentication** → **Users** → **Add user** → **Create new user**：
   - Email：你的信箱
   - Password：用密碼管理器產生一組長密碼（App 不會用到）
   - 勾選 **Auto Confirm User** → **Create user**
8. **Authentication** → **Emails**（或 Email Templates）→ **Magic Link** 範本：
   - Subject：`Rich Plan 驗證碼`
   - Body 整段換成下面這段 → **Save**
   ```html
   <h2>Rich Plan 登入驗證碼</h2>
   <p>你的驗證碼：<strong>{{ .Token }}</strong></p>
   <p>如果不是你本人要登入，請忽略這封信。</p>
   ```

## D. 把連線資訊填進 .env
9. 專案首頁上方按 **Connect**（或 **Project Settings → API Keys**）：
   - 複製 **Project URL**（`https://xxxx.supabase.co`）
   - 複製 **Publishable key**（`sb_publishable_` 開頭；舊介面叫 **anon public**）
   - ⚠️ 不要用 **secret** 或 **service_role** key
10. 用記事本打開 `Desktop\rich-plan\.env`（已幫你建好空白欄位），貼在 `=` 後面，存檔：
    ```
    VITE_SUPABASE_URL=https://xxxx.supabase.co
    VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
    ```
    `.env` 已設定不會上傳到 GitHub。

## E. 測試
11. 關掉原本的 Rich Plan 黑色視窗，重新雙擊 `啟動RichPlan.cmd`。
    要用**之前記帳的同一個瀏覽器**，才看得到「上傳這台電腦的資料」。
12. 輸入信箱 → **寄送驗證碼** → 到信箱看 6 位數 → 輸入 → **登入**。
13. 第一次登入會問要用哪份資料：選 **上傳這台電腦的資料**（或使用初始資料）。
14. 同步測試：瀏覽器開兩個分頁都登入，在 A 分頁記一筆，B 分頁幾秒內應該自動出現。

## 小提醒
- 免費方案若**連續 7 天沒人使用**，專案會被暫停；到 Supabase 後台按 **Restore** 即可，資料不會消失。天天記帳就不會遇到。
- 免費方案寄信有每小時次數限制，驗證碼不要連按好幾次。登入一次後會保持登入，很少需要再收信。
