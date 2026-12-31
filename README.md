# 虛實之間｜圖鑑 — Between Fiction & Reality

獨立系列世界圖鑑。以《雙城之下》的通用登入、圖片處理、Markdown 格式解析及圖片瀏覽工具為基礎，重新設計適合不同獨立作品的資料結構及霧白灰紫介面。

## 圖鑑

人物名錄、世界設定、原著劇本、命運軌跡、場景收錄、CG 大賞。六個分類均可直接新增資料，不需要建立或選擇作品。支援關鍵字搜尋、自訂及名稱／更新時間排序、詳情關聯跳轉、返回上一層、Markdown 即時預覽、圖集、圖片排序及縮圖取景。人物名錄使用 2:3 直式縮圖，與詳情頁共用取景。世界設定、原著劇本與命運軌跡只顯示標題卡片及文字分頁。場景以頁內大圖及下方縮圖瀏覽。人物、場景每筆可收錄最多 20 張圖片，CG 限一張。CG 依作品分組。作品可上傳獨立封面，未設定時使用第一張有圖的 CG，未指派作品的 CG 歸入「未分類」。CG 支援名稱、分類、說明及雙城顏文字，JPG、PNG、WebP、GIF 原始檔（每張最多 30 MB）直接上傳至 R2，不縮放、不壓縮、不轉檔。下載原圖原始位元組。舊 D1 圖片維持可讀及可下載，但先前有壓縮者無法恢復原畫質。

初始內容為空白，不包含雙城的故事、人物、場景、圖片、資料庫或密鑰。

## Cloudflare

- Worker: `fictionnreality`
- D1: `fictionnreality`，使用本專案 wrangler.toml 中的新資料庫 ID，綁定 `DB`。
- 靜態網站和 API 皆在同一 Worker；不使用 GitHub Pages、Codespaces 或另一個專案的資料庫。
- 圖鑑資料及圖片索引存入獨立 D1；新圖片存入獨立 R2 Bucket `fictionnreality-images`，綁定 `IMAGES`。既有 D1 圖片仍保留。GitHub 只保存程式及資料表結構。
- 唯讀頁面提供已收錄資料給知道網址的讀者，noindex 不等於私密網站；若不希望公眾存取內容，須另設 Cloudflare Access 等保護。

### 第一次部署

Cloudflare Workers & Pages 的已連線專案選用 `209147/fictionnreality` 的 main 分支。根目錄 /，部署指令 `npx wrangler deploy`。Worker 會在第一次 API 請求時以 IF NOT EXISTS 建立所需資料表，不需另外手動執行遷移；也提供 migrations/ 下的 SQL 作為明確的資料表結構。

部署後於該 Worker 的「設定／變數和密鑰」加入兩個 **Secret**：

- `EDIT_PASSWORD`：獨立編輯密碼，至少 8 字元，建議 12 字元以上。
- `SESSION_SECRET`：新產生的隨機密鑰，至少 32 字元；不得沿用雙城密鑰。例如在本機以 Node 產生：`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`。

勿將上述密鑰寫入公開儲存庫或傳到聊天室。未設定時網站允許唯讀瀏覽，但拒絕登入。設定完後使用 Worker 網址加 `#edit`，或使用頁面中「管理圖鑑」。登入後即可直接新增人物、設定、事件及圖片。舊版作品記錄及關聯欄位保留於資料庫。CG 作品封面使用作品的圖片資料列（position = -1），不需執行資料遷移。

### 開發與測試

`npm install` 與 `npm run dev` 可啟動 Wrangler 開發環境；`npm test` 用 Node 22+ 內建 SQLite 模擬 D1 驗證 API。正式站部署、密鑰與實際瀏覽器仍須獨立驗證。
