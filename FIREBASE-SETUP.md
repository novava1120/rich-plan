# Firebase 設定步驟（第 2 階段）

> 跟 family-wallet 的做法一樣。按鈕名稱以 Firebase 網站為準，找不到時截圖給 Claude。

## A. 建立專案
1. 打開 https://console.firebase.google.com → **建立專案**（Create a project）。
2. 專案名稱：`rich-plan` → 繼續。
3. Google Analytics：**關閉**（用不到）→ **建立專案**，等它跑完 → **繼續**。

## B. 開啟 Google 登入
4. 左側 **Build（建構）→ Authentication** → **開始使用**。
5. **登入方式**分頁 → 選 **Google** → 開啟 **啟用** → 「專案支援電子郵件」選你的信箱 → **儲存**。

## C. 建立資料庫
6. 左側 **Build → Firestore Database** → **建立資料庫**。
7. 位置選 **asia-east1（台灣）** → 下一步。
8. 選 **以正式版模式啟動**（production mode）→ **建立**。

## D. 取得設定碼（貼給 Claude）
9. 左上角齒輪 → **專案設定** → 往下到「你的應用程式」→ 點 **`</>`（網頁）** 圖示。
10. 應用程式暱稱：`rich-plan` → 不要勾 Firebase Hosting → **註冊應用程式**。
11. 畫面會出現一段 `const firebaseConfig = { apiKey: ..., authDomain: ..., ... }`
    → **整段複製貼給 Claude**（這是公開識別碼，不是密碼，可以貼）。

## E. 第一次登入、加入名單（Claude 會帶你做）
12. Claude 填好設定碼後，重新雙擊 `啟動RichPlan.cmd` → **用 Google 登入**。
13. 畫面會顯示「還沒有使用權限」和你的 **UID** → 按 **複製 UID** 貼給 Claude。
14. Claude 把 UID 加進名單後，你到 **Firestore Database → 規則** 分頁，
    把 `firestore.rules` 的內容整段貼上 → **發布**。
15. 重新整理 → 選 **上傳這台電腦的資料**（或使用初始資料）→ 完成。

## 不要做的事
- 不要建立或下載「服務帳戶金鑰」（service account），這個 App 用不到。
- 授權網域：本機 `localhost` 已內建；第 3 階段部署後再加 `novava1120.github.io`。
