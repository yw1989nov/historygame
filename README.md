# 帝國興衰錄 — 歷史模擬遊戲

AI 驅動的歷史模擬角色扮演遊戲，使用 FastAPI 後端 + DeepSeek API + 純前端 HTML/CSS/JS。

## 📁 專案結構

```
historygame/
├── backend/
│   ├── app.py            # FastAPI 主程式（API 路由、CORS）
│   ├── prompts.py        # AI 提示詞（遊戲初始與推進邏輯）
│   ├── requirements.txt  # Python 依賴
│   └── .env              # API 金鑰（不傳到 GitHub）
├── frontend/
│   ├── index.html        # 主頁面
│   ├── style.css         # 樣式表
│   ├── app.js            # 遊戲邏輯
│   └── config.js         # API 網址設定（切換本地/線上用）
├── Procfile              # Render 啟動指令
├── runtime.txt           # Python 版本
├── .gitignore            # Git 忽略規則
└── README.md             # 本文件
```

## ⚙️ 部署前檢查清單

### ✅ 已完成
- [x] `backend/requirements.txt` — 完整列出 FastAPI、Uvicorn、OpenAI SDK
- [x] `Procfile` — Render 啟動指令 `uvicorn app:app --host 0.0.0.0 --port $PORT`
- [x] `runtime.txt` — Python 3.11.9
- [x] `backend/app.py` — CORS 已設為 `allow_origins=["*"]`，允許所有來源連線
- [x] `frontend/config.js` — 可切換本地與線上後端網址
- [x] `.gitignore` — 排除 `.env`、`__pycache__` 等敏感與暫存檔案

### 📝 部署前你需要做的事
1. 準備一個 **DeepSeek API 金鑰**（已存在於 `backend/.env`）
2. 將專案推送到 GitHub（步驟見下方）
3. 在 Render 建立後端服務並設定環境變數 `DEEPSEEK_API_KEY`

---

## 🚀 步驟一：將專案推送到 GitHub

### 1. 建立 GitHub 倉庫
1. 前往 https://github.com 並登入你的帳號
2. 點擊右上角 **+ → New repository**
3. Repository name 輸入 `historygame`
4. 保持 **Public**（免費方案用 Public）
5. **不要勾選** "Add a README"、"Add .gitignore"、"Choose a license"
6. 點擊 **Create repository**

### 2. 在本地終端機執行推送指令

打開終端機（在 VSCode 中按 Ctrl+` 開啟終端機），切換到專案目錄，依序執行：

```bash
# 初始化 Git 倉庫（如果尚未初始化）
git init

# 加入所有檔案（.gitignore 會自動排除 .env）
git add .

# 確認沒有把 .env 加入（應該看不到 .env）
git status

# 建立第一個 commit
git commit -m "初次上傳：帝國興衰錄歷史模擬遊戲"

# 加入 GitHub 遠端倉庫（將下方網址改成你剛建立的倉庫網址）
git remote add origin https://github.com/你的帳號/historygame.git

# 推送到 GitHub
git branch -M main
git push -u origin main
```

> ⚠️ **注意**：`.env` 檔案包含你的 DeepSeek API 金鑰，`.gitignore` 已經設定排除它，所以不會被上傳到 GitHub。

---

## 🚀 步驟二：部署後端到 Render

### 1. 註冊/登入 Render
1. 前往 https://render.com
2. 點擊 **Sign Up** 用 GitHub 帳號註冊（推薦）或 Email
3. 完成註冊後登入

### 2. 建立 Web Service
1. 點擊 Dashboard 上的 **New + → Web Service**
2. **Connect a repository** → 選擇 `historygame` 倉庫（你可能需要授權 Render 存取你的 GitHub）
3. 填寫服務設定：

| 設定項目 | 填入內容 |
|---------|---------|
| **Name** | `history-game-backend`（或其他你想要的名稱） |
| **Region** | 選離你最近的，例如 Singapore (Asia Pacific) |
| **Branch** | `main` |
| **Root Directory** | `backend`（❗ 很重要，因為 app.py 在 backend 資料夾內） |
| **Runtime** | `Python 3`（自動偵測） |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `uvicorn app:app --host 0.0.0.0 --port $PORT` |
| **Instance Type** | **Free**（免費方案，夠用） |

### 3. 設定環境變數
在 Render 的 Web Service 頁面，找到 **Environment** 區塊，點擊 **Add Environment Variable**：

| Key | Value |
|-----|-------|
| `DEEPSEEK_API_KEY` | 你的 DeepSeek API 金鑰（就是 `backend/.env` 裡的那串） |

### 4. 部署
1. 點擊最下方的 **Create Web Service**
2. Render 會自動開始建置與部署（約 2~5 分鐘）
3. 完成後，你會看到一個網址，例如：`https://history-game-backend.onrender.com`
4. 點擊該網址，應該會看到：
   ```json
   {"service": "帝國興衰錄 - 歷史模擬遊戲後端", "status": "running", "version": "1.0.0"}
   ```

---

## 🚀 步驟三：設定前端連接後端

### 修改 `frontend/config.js`

1. 開啟 `frontend/config.js`
2. 找到這行：
   ```js
   const API_BASE_URL = "http://localhost:8000";
   ```
3. 改為你的 Render 後端網址：
   ```js
   const API_BASE_URL = "https://history-game-backend.onrender.com";
   ```
4. **儲存檔案**，然後重新 commit 並 push：
   ```bash
   git add .
   git commit -m "設定前端 API 網址為 Render 後端"
   git push
   ```

### 前端部署方式（二選一）

#### 選項 A：使用 Render 靜態網站（推薦，不需要另外學）
1. 在 Render Dashboard 點 **New + → Static Site**
2. Connect 同一個 `historygame` 倉庫
3. **Root Directory** 輸入 `frontend`
4. **Build Command** 留空
5. **Publish Directory** 輸入 `.`（點號，表示 frontend 資料夾本身）
6. 點 **Create Static Site**
7. 完成後會得到一個網址，例如 `https://history-game-frontend.onrender.com`

#### 選項 B：使用 Vercel（更快、免費方案很慷慨）
1. 前往 https://vercel.com
2. 用 GitHub 註冊登入
3. 點 **Add New → Project**
4. Import `historygame` 倉庫
5. **Root Directory** 選 `frontend`
6. **Framework Preset** 選 **Other**
7. 點 **Deploy**
8. 完成後會得到網址，例如 `https://history-game-frontend.vercel.app`

---

## 🎮 上線後遊玩

- **前端網址**：你部署的靜態網站網址（例如 `https://history-game-frontend.onrender.com`）
- **後端健康檢查**：`https://history-game-backend.onrender.com`
- 所有遊戲資料都會透過後端呼叫 DeepSeek API 生成，電腦關機也能玩！

---

## 🔧 本地開發（再次啟動方式）

```bash
# 啟動後端（在 backend 資料夾內）
cd backend
python app.py

# 前端直接打開 frontend/index.html 即可
```

---

## ⚠️ 常見問題

**Q: 免費方案夠用嗎？**
A: Render 免費方案有每月 750 小時（約 31 天），足夠跑一整年不停機。

**Q: DeepSeek API 要錢嗎？**
A: DeepSeek API 提供免費額度，非常便宜，適合這種遊戲用途。

**Q: 部署後遊戲很慢怎麼辦？**
A: Free 方案在無請求時會休眠（約 15 分鐘沒人玩就會暫停）。等有人訪問時會自動重新啟動（需等待 30~60 秒）。

**Q: `.env` 沒有上傳到 GitHub，那 Render 怎麼讀取？**
A: Render 的 Environment Variables 設定會直接取代 `.env` 的功能，不需要 `.env` 檔案。