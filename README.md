# 暖紙手帳（Warm Paper Notebook）

暖紙手帳是一款以紙本手帳質感為靈感的待辦事項 SPA（Single-Page Application，單頁應用程式），提供即時本地儲存、標籤分類、拖曳排序、批次操作與 JSON 備份還原功能，適合個人日常任務管理與前端架構參考。

## 主要功能

- **三欄看板與清單雙檢視**：預設以 `To Do`、`Doing`、`Done` 三欄看板呈現，支援跨欄拖曳切換狀態與卡片內快速切換，並可隨時切換回單欄清單檢視。
- **待辦事項管理**：支援快速新增與完整編輯，包含標題、備註、狀態（`To Do`／`Doing`／`Done`）、優先級（高／中／低）、到期日與彩色標籤。
- **快速檢視與多維度篩選**：左側欄提供「全部」、「今日」、「已逾期」快速檢視與三態進度統計，並可搭配狀態（全部／`To Do`／`Doing`／`Done`）、優先級、標籤與關鍵字搜尋交叉篩選。
- **拖曳與多元排序**：整合 `@dnd-kit` 支援手動拖曳排序與看板跨欄移動，並可切換依到期日、優先級或建立時間排序。
- **韓風插畫師粉彩主題與原創插畫**：採用低飽和柔和粉彩（奶油畫室／星夜畫室雙主題），搭配手繪書桌與奶油貓插畫及三欄專屬手繪圖示。
- **自訂彩色標籤**：內建「工作」、「生活」、「學習」、「靈感」四個預設標籤，支援新增與刪除自訂標籤，提供 6 種手帳色票（`terracotta`、`amber`、`forest`、`inkBlue`、`lavender`、`blush`）。
- **批次操作與復原機制**：提供批次選取模式，可一次標記完成、標記未完成或批次刪除；單筆刪除、批次刪除與清除已完成事項後，均提供 6 秒復原提示（Undo Toast）。
- **淺色／深色主題切換**：自動偵測系統偏好主題，亦可手動切換並保存設定，避免頁面載入閃爍。
- **JSON 備份與還原**：可將待辦事項、標籤與主題匯出為 `notebook-todos-YYYY-MM-DD.json` 備份檔，匯入時提供結構驗證，並支援「合併（Merge）」與「覆蓋（Replace）」兩種模式。
- **純前端本地儲存**：所有資料直接保存於瀏覽器 `localStorage`，無需後端伺服器即可離線使用。

## 技術架構

| 類別 | 技術／套件 | 說明 |
| :--- | :--- | :--- |
| 前端框架 | `React 18`、`TypeScript 5` | 元件化介面開發與靜態型別檢查 |
| 建置工具 | `Vite 8` | 開發伺服器與正式環境打包 |
| 拖曳排序 | `@dnd-kit/core`、`@dnd-kit/sortable` | 支援指標與鍵盤操作的可存取拖曳排序 |
| 圖示系統 | `lucide-react` | 輕量 SVG 介面圖示 |
| 測試框架 | `Vitest`、`@testing-library/react`、`jsdom` | 單元測試與元件互動測試 |
| 部署支援 | `@cloudflare/vite-plugin`、`cf` CLI、GitHub Actions | 支援 Cloudflare Workers 與 GitHub Pages 部署 |

## 環境需求

- `Node.js` 22 以上版本（與 [deploy.yml](.github/workflows/deploy.yml) 使用環境一致）
- `npm`（隨 Node.js 內建）

## 快速開始

1. 安裝相依套件：

```bash
npm install
```

2. 啟動本地開發伺服器：

```bash
npm run dev
```

3. 執行自動化測試確認環境正常：

```bash
npm test
```

## 常用指令

| 指令 | 說明 |
| :--- | :--- |
| `npm run dev` | 啟動 Vite 本地開發伺服器 |
| `npm run build` | 先執行 TypeScript 型別檢查（`tsc --noEmit`），再進行正式環境建置 |
| `npm run build -- --mode gh-pages` | 以 GitHub Pages 路徑模式（`base: '/warm-paper-notebook/'`）建置靜態產物 |
| `npm run preview` | 預覽正式環境建置結果 |
| `npm test` | 使用 Vitest 執行所有單元測試與元件測試 |
| `npm run typecheck` | 僅執行 TypeScript 型別檢查，不輸出建置檔案 |

## 專案目錄結構

```text
.
├── .agents/
│   └── rules/
│       └── docs-writing.md          # Markdown 文件撰寫規範
├── .github/
│   └── workflows/
│       └── deploy.yml               # GitHub Pages 自動測試與部署流程
├── src/
│   ├── components/                  # 介面元件（頁首、側欄、清單、篩選列、彈窗、批次列等）
│   ├── hooks/
│   │   ├── useTheme.ts              # 淺色／深色主題狀態管理
│   │   └── useTodos.ts              # 待辦事項、標籤、備份匯入與復原邏輯
│   ├── styles/
│   │   ├── tokens.css               # 設計系統變數（色彩、字體、間距、陰影）
│   │   ├── global.css               # 全域基礎樣式
│   │   └── components.css           # 元件樣式定義
│   ├── test/
│   │   └── setup.ts                 # Vitest 測試環境初始化
│   ├── types/
│   │   └── todo.ts                  # 核心資料型別與備份結構定義
│   ├── utils/
│   │   ├── __tests__/               # 工具函式單元測試（backup、date、todoFilters）
│   │   ├── backup.ts                # JSON 備份匯出、格式驗證與合併邏輯
│   │   ├── date.ts                  # 日期格式化與逾期判斷工具
│   │   ├── storage.ts               # localStorage 讀寫與預設範例資料初始化
│   │   └── todoFilters.ts           # 篩選、排序、統計與重新排序邏輯
│   ├── App.tsx                      # 應用程式主入口元件
│   ├── App.test.tsx                 # 主流程元件整合測試
│   └── main.tsx                     # React 掛載入口
├── cloudflare.config.ts             # Cloudflare Workers 部署設定
├── index.html                       # HTML 入口與初始主題偵測腳本
├── package.json                     # 專案套件與指令定義
├── tsconfig.json                    # TypeScript 編譯設定
└── vite.config.ts                   # Vite 與 Vitest 設定
```

## 本地資料儲存

應用程式將資料儲存於瀏覽器的 `localStorage`。初次開啟時會自動建立預設標籤與 3 筆範例待辦事項，供使用者快速體驗。

| 鍵名（Key） | 儲存內容 |
| :--- | :--- |
| `notebook-todo-items` | 待辦事項陣列（`TodoItem[]`） |
| `notebook-todo-tags` | 標籤定義陣列（`TagDefinition[]`） |
| `notebook-todo-theme` | 主題模式（`light` 或 `dark`） |
| `notebook-todo-view-mode` | 檢視模式（`board` 看板或 `list` 清單） |
| `notebook-todo-initialized` | 初次載入旗標（`true`），避免使用者清空資料後重複寫入範例待辦事項 |

## 部署方式

本專案同時支援部署至 Cloudflare Workers 與 GitHub Pages。

### Cloudflare Workers

專案已透過 [cloudflare.config.ts](cloudflare.config.ts) 與 [vite.config.ts](vite.config.ts) 整合 `@cloudflare/vite-plugin`，將靜態資源以 SPA 模式（`notFoundHandling: 'single-page-application'`）提供服務，並啟用 Observability 紀錄與追蹤功能。

建置並部署至 Cloudflare Workers：

```bash
npm run build
npx cf deploy
```

### GitHub Pages

專案已設定 GitHub Actions 自動部署流程（詳見 [deploy.yml](.github/workflows/deploy.yml)）。每次推送變更至 `main` 分支，或手動觸發 Workflow 時，會自動執行以下步驟：

1. 使用 `Node.js 22` 與 `npm ci` 安裝相依套件。
2. 執行 `npm test` 驗證所有測試通過。
3. 執行 `npm run build -- --mode gh-pages` 產出對應 `/warm-paper-notebook/` 路徑的靜態檔案。
4. 將 `dist/` 上傳並部署至 GitHub Pages。

## 相關規範

撰寫或維護本專案的 Markdown 文件時，請遵循 [.agents/rules/docs-writing.md](.agents/rules/docs-writing.md) 中定義的語言、結構與排版規範。
