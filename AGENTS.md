<!-- tpl: AGENTS v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 專案治理憲法 (`AGENTS.md`)

> 本檔為常駐單一權威來源 (SSoT). 易變統計與現行版號見 `PROJECT_STATE.md`; 分支, 提交與發版細節見 `docs/PLAYBOOKS.md` SOP 1 / SOP 2.
> **規則不重述**: 本檔已載規範於每次開發任務均須全數遵守, 僅使用者明確指定例外時可調整.

---

## 0. 專案設定表 (唯一填寫處, 其餘章節以鍵名引用)

| 鍵 | 值 |
| :--- | :--- |
| `PROJECT_STACK` | 規劃 Web / PWA, React 19, TypeScript 5.7, Vite 8, Tailwind CSS v4, lucide-react, vite-plugin-pwa, Vitest 3 |
| `IMMUTABLE_ID` | `omni-box` / `omni-box-` (嚴禁變更) |
| `ENV_WARNING` | 純前端, GitHub Pages 子路徑, 禁上傳檔案與後端轉檔 |
| `VERIFY_CMD` | `tsc --noEmit && npm run guard && vitest run && vite build` (總驗證指令: 型別, 守門, 測試與建置) |
| `GUARD_CMD` | `npm run guard` (靜態守門指令) |
| `CODE_DIRS` / `TEST_DIRS` | `src/` / `tests/` (規劃) |
| `READONLY_DIRS` | 無 |
| `VERSION_FILE_1` | `package.json` (Phase 0 導入) |
| `SENSITIVE_SCAN_SCRIPT` | 無 |
| `AUDIT_REF_SCRIPT` / `RELEASE_SCRIPT` | 無 / 無 |

> 個人維護或發版腳本 (如 `RELEASE_SCRIPT`) 可退出版控並標註為 `local-only, gitignored`; 外部貢獻者略過本機腳本並改走 CI workflow (詳見 §5.3).

---

## 1. 按需讀取路由表

- **嚴禁全量盲讀**: 開工前僅讀對應權威文件.
- **同對話防重讀**: 同一對話內已讀且未異動之基準文件不重複讀取.
- **歷史歸檔禁讀**: `docs/archive/*` 預設禁讀, 僅使用者明確點名考古時可查.
- **技能與決策邊界**: 全域 `.agents/skills/*` 通用不入庫; 專案專屬技能置於 `docs/skills/*` (選配, 觸及才讀); 決策全文置於 `docs/decisions/` (經 `docs/DECISIONS.md` 索引按需取得).

| 任務類型 | 必讀文件 (上限) | 按需延伸 |
| :--- | :--- | :--- |
| **核心 / 資料層 / 演算法 / I/O** | 核心: `PROJECT_STATE.md` -> `docs/ARCHITECTURE.md` -> `docs/DECISIONS.md` (<=40000); 資料層: `docs/ARCHITECTURE.md` -> `docs/DATA_CONTRACTS.md` (<=26000) | `docs/PLAYBOOKS.md`, `docs/decisions/` (經索引取得, 不逐檔列) |
| **UI 元件 / 視覺設計 / 動效 / 多語系** | UI (含多語系): `docs/DESIGN_SYSTEM.md` -> `docs/COMPONENTS.md` (<=22000); 動效: `docs/DESIGN_SYSTEM.md` -> `docs/DECISIONS.md` (<=18000) | `docs/PLAYBOOKS.md`, `docs/skills/README.md` |
| **里程碑收尾 / 發版** | `PROJECT_STATE.md` -> `CHANGELOG.md` (<=18000) | `docs/PLAYBOOKS.md`, 全域 `git-workflow-and-versioning` |
| **新對話全盤接手 / 規劃排程** | `PROJECT_STATE.md` -> `docs/DECISIONS.md` (<=24000) | `CHANGELOG.md`, `docs/decisions/` (經索引取得, 不逐檔列) |

---

## 2. 專案定位與非目標

- **專案定位**: 手機優先的離線檔案轉換器, 分享或選檔後就地處理與匯出.
- **明確非目標**:
  - 雲端代轉與原檔備份.
  - 首版高保真 Office 轉 PDF 與 PDF 縮小.

---

## 3. 架構鐵律 (詳見 `docs/ARCHITECTURE.md`)

1. **分層隔離與依賴方向**: 純 TS 核心不匯入 UI, 引擎或轉檔套件.
2. **單向資料流與不可變性**: 不可變選取資料經規劃與佇列執行, 只提交複驗完成的成品.
3. **宿主 API 與外部邊界**: 主執行緒只讀能力宣告, Adapter 在 Worker 載入.
4. **效能與資源生命週期**: 串流寫出, 取消逾時終止 Worker, 保留已完成項目.

---

## 4. 領域, 設計系統, 多語系與防回歸紅線

### 4.1 跨專案固定紅線
- **零未核准依賴**: 未經使用者明確核准, 嚴禁新增任何第三方套件或外部依賴.
- **文案與標點通則**: 新增文件採半形標點; 使用者可見 UI 文案, 文件與 i18n 嚴禁出現 em-dash (`\u2014`) 或前後帶空白之 en-dash (`\s\u2013\s`), 程式碼註解豁免. ADR 引用一律以 ADR-NNN 三位補零 (含程式碼註解與測試名稱).
- **台灣繁體慣用語**: 繁體中文介面, 文件與發版說明一律採台灣慣用語 (用「文件」, 禁 `\u6587\u6A94`).
- **桌面防干擾與視窗擷取**: 嚴禁模擬鍵鼠輸入, 搶奪焦點, 強制置頂或全螢幕截圖; 自動化驗證預設採無頭模式 (使用者要求除外), 原生截圖僅限目標視窗範圍, 失敗則直接回報使用者.
- **工作區邊界與行程控制**: 寫入, 修改與刪除僅限當前工作區, 外部路徑按需唯讀; 未經使用者明確核准, 嚴禁修改系統設定, 環境變數或工作區外檔案 (工具鏈隱性讀寫系統暫存目錄除外). 嚴禁依行程名稱批次終止行程 (避免誤殺同名背景服務); 釋放埠號前必先查明佔用者 PID 與身分, 僅定點終止本工作區所屬程序.
- **高風險刪除三步驟**: 批次, 遞迴或非版控 (`untracked` / `gitignored`) 檔案刪除必走三步: (1) 複審刪除腳本與範圍確認無副作用; (2) 預演 (dry-run) 僅輸出待刪清單不實刪; (3) 先集中移至工作區內暫存位置核對無誤後再統一刪除. 單一 Git 版控檔刪除由版控追蹤即可.

### 4.2 專案專屬紅線矩陣

| 面向 | 強制紅線 (單一權威定義來源) |
| :--- | :--- |
| **領域 / 資料契約** | 禁止跨專案清除, 大型資產依清單驗證, 自動測試樣本全由本機腳本生成 (詳見 `docs/DECISIONS.md`) |
| **設計系統與視覺** | Phase 0 與 M0 不美化, M1 外部 Skill 僅改外場 UI 外觀, 禁改核心與狀態機 |
| **多語系 100% 同步** | 成品命名中英文對照同步 (鍵值與佔位符 100% 一致並通過語系測試) |
| **靜態守門** | 提交前必須通過 `GUARD_CMD` 全部檢核項 (0 違規, 0 循環依賴) |

---

## 5. 開發工作流, 驗證門檻與協作邊界

### 5.1 驗證門檻與測試防復發紀律
- **交付前必跑**: 凡改動 `CODE_DIRS`, `TEST_DIRS`, 組態或版號, 交付與發版前必須完整實跑 `VERIFY_CMD` 至全綠; `READONLY_DIRS` 嚴禁修改.
- **基準與腳本慣例**: 實測基準與統計數見 `PROJECT_STATE.md`; Windows PowerShell 腳本一律以 `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File ...` 呼叫, 逾 60 秒之腳本須內建逾時.
- **自檢與測試防復發紀律**: (1) **Red-before-Green**: 修 bug 或新增守門前必先見失敗再修綠; (2) **禁止自比常數**: 測試不得拿實作匯出常數與自己比對; (3) **假物件必配真實邊界驗證**: mock / fake 須搭配對應整合或真實邊界測試; (4) **PowerShell 讀檔防純量陷阱**: 腳本讀檔一律以 `@(Get-Content ...)` 強制陣列化, 避免單行檔退化為純量字串.
- **發版與分發**: 分支, 提交, 發版與分發見 `docs/PLAYBOOKS.md` SOP 1 / SOP 2 (有 `RELEASE_SCRIPT` 優先呼叫).

### 5.2 人機協作與決策分流

- 僅在使用者明確啟動實作後撰寫功能. 依序執行 Phase 0, M0, M1. 互動討論附低擬真可點擊草圖, 每次至多三題並標建議. 引用易變資訊前重新查證.
- **提問分流**: 技術類且無重大歧異之實作細節 (架構, 型別, 效能, 演算法, 邊界容錯) 由 Agent 依工程專業直接決定並實作; 產品取捨, 視覺風格, 互動習慣, 重大架構路線或破壞性變更須經 `/grill-me` 與使用者對齊確認後再執行.
- **視覺驗收歸屬**: 畫面效果, 版面美感與互動體感一律由使用者最終拍板, Agent 僅負責技術與結構驗證, 不得自行宣告視覺驗收通過.
- **對使用者溝通**: 向使用者回報或請示決策時, 若須使用冷門或抽象技術術語, 順帶一句白話解釋或比喻, 避免讓使用者反問「這是什麼意思」; 常見基礎開發詞彙免贅述.

### 5.3 倉庫純淨度與本機腳本分流
- **`.local-plans/`**: 僅放本機臨時草稿, 階段檢核筆記與暫存分析工具, 一律列入 `.gitignore`; 正式版本更新大綱仍置於 `docs/*_SPEC.md`, 結案後歸檔至 `docs/archive/`.
- **本機腳本與外部貢獻者分流**: 專案可將個人維護與發版腳本退出版控並於 §0 標註為 `local-only, gitignored`; 外部貢獻者略過本機腳本, 改走 CI workflow 完成驗證與發版.
- **歸檔與第三方 Skill 分流**: `docs/archive/` 區分版控保留項 (如 `CHANGELOG_ARCHIVE.md`) 與僅留本機 (`gitignored`) 之舊規格歸檔; 第三方或來源未確認之 Skill 退出版控僅留本機 (列入 `.gitignore`), 不入專案 Git 與版控路由表.

---

## 6. Git, 分支治理與發版規則

### 6.1 提交與版號契約
- 同一對話首次 `commit` / `merge` / `tag` 前, 先載入一次全域 `git-workflow-and-versioning` Skill (英文 Conventional Commits / Annotated Tag, 繁體中文 `CHANGELOG.md`).

### 6.2 單遠端 `origin` 分支, 提交與發版同步
- **單遠端邊界**: 主遠端為 `origin`, 嚴禁未經使用者明確授權執行 `git push`.
- **分級分支預設**: `vX.Y.0` 凍結保留 / Patch 與文件預設直交 `main` (不使用 `patch/*` 前綴; 若另開 `fix/vX.Y-*` 或 `refactor/vX.Y-*` 分支則 `--no-ff` 併回後凍結保留不刪; 直交 `main` 者於發版前評估未推送本機提交是否有適合整併項, 經 `/grill-me` 確認後再執行, 禁改寫已推送歷史; 詳見 `docs/PLAYBOOKS.md` SOP 1 / SOP 2).
- **版號四處同步**: `VERSION_FILE_1` / `PROJECT_STATE.md` / `CHANGELOG.md` `## [vX.Y.Z]` / Git Tag; 標頭禁版號. 顯式原子提交與兩段式推送見 `docs/PLAYBOOKS.md` SOP 1 / SOP 2 (優先 `RELEASE_SCRIPT`).
- **全版次序列化 Draft Release**: 所有 `vX.Y.Z` (`v*.*.*`, 含 Patch) 一律走正式發版流程; CI workflow 須設定 `concurrency` (`cancel-in-progress: false`) 序列化防競態; `gh release create` 一律加 `--draft` 建立 GitHub Draft Release, 經人工核對後再發布.
- **實作與發版提交分離**: 實作變更與發版準備提交嚴格分離; 單次發版僅允許 1 筆 `chore(release): prepare release vX.Y.Z` (僅異動版號宣告檔, `PROJECT_STATE.md`, `CHANGELOG.md`, 禁夾帶程式碼或無關文件), Git Annotated Tag `vX.Y.Z` 必須指向該筆發版提交.
- **`CHANGELOG.md` 撰寫契約**: 平時累積 `[Unreleased]` (小修可單行), 版段採 `## [vX.Y.Z] - YYYY-MM-DD` 加 1 段 `> ...` 版本前言, 粗體主題父項配階層子條列 (不摻程式碼/內部符號/資源檔名/色碼/像素), 不附測試/守門規模數字 (統計單一家為 `PROJECT_STATE.md`), 台灣繁體半形純文字 (禁 LaTeX), 檔尾維護真實 Tag 之相鄰區段 GitHub Compare 連結 (詳見 `CHANGELOG.md` 標頭與 `docs/PLAYBOOKS.md` SOP 2).
- **敏感字掃描**: 樣式僅定義於 `SENSITIVE_SCAN_SCRIPT` (搭配白名單檔), 全域 Skill 樣式不適用.

---
