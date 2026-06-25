# 簡易記帳（純 HTML/JS/CSS）

這個專案是一個可直接部署到 GitHub Pages 的靜態記帳網站。

功能：
- 記錄支出 / 收入（類別、金額、備註）
- 使用 localStorage 儲存資料
- 可同步到 Google 試算表（需設定 GAS Web App URL）
- 顯示收入與支出的圓餅圖與分類圖例

檔案：
- `index.html`：主頁
- `style.css`：樣式
- `app.js`：應用邏輯
- `Code.gs`：Google Apps Script 腳本

啟動方式：
- 直接開啟 `index.html`
- 或使用簡單伺服器：`python3 -m http.server 8000`

GitHub Pages 部署流程：
1. 將這個專案推到 GitHub。
2. 進入 GitHub Repository → Settings → Pages。
3. Source 選擇「GitHub Actions」。
4. 推送到 `main` 分支後，GitHub Actions 會自動部署。
5. 部署完成後即可使用 Pages 網址開啟網站。

Google Apps Script 部署流程：
1. 開啟 Google Apps Script，建立新的專案。
2. 建立 `Code.gs`，貼上範例程式碼。
3. 修改 `SPREADSHEET_ID` 為你的試算表 ID。
4. 部署為 Web App，並設定「任何人（含未登入）可存取」或對應的使用群組。
5. 將 Web App URL 填入網站中的 GAS Web App URL 欄位。

當 GAS Web App URL 正確設定後，新增交易會直接發送到 Google 試算表；若未設定，資料會先暫存在 localStorage 中。

試算表欄位：
- 類別
- 備註
- 類型
- 金額
- 建立時間
- 同步時間

# apps