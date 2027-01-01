<!-- tpl: PLAYBOOKS v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 標準作業劇本 (`docs/PLAYBOOKS.md`)

> 執行前請先依 `AGENTS.md` §1 路由表讀取對應權威文件. 版號字樣不入本檔.

## SOP 1: 分支治理, 提交與引用驗證

- [ ] **單遠端邊界 (自訂)**: 主遠端 `origin` (`尚未設定`) 常駐 `main` 與 `v*` tags; 未經使用者明確授權嚴禁執行 `git push`.
- [ ] **分級分支治理預設 (自訂, 不使用 `patch/*` 前綴)**:
  - Minor / Major (`vX.Y.0`): 自最新 `main` 切出 `feat/vX.Y-<topic>` (或 `refactor/vX.Y-*`), 驗收後一律以 `--no-ff` 併回 `main` 並打標; 封版後凍結並永久保留, 嚴禁刪除或追加提交.
  - Patch (`vX.Y.Z`, `Z >= 1`) 與文件 / CI 更新: 預設直接於 `main` 線性提交; 若因高風險重構或使用者指示而另開分支 (`fix/vX.Y-<topic>` 或 `refactor/vX.Y-<topic>`), 驗收後以 `--no-ff` 併回 `main` 並比照凍結永久保留 (不刪除).
  - Patch 直交 `main` 發版前整併評估: 於建立 `chore(release)` 與打標前, 檢視尚未推送至 `origin/main` 之本機提交, 評估是否有適合整併/壓縮 (如連續零碎修正, 同主題拆散提交) 之項目, 經 `/grill-me` 提案與使用者確認後再執行; 嚴禁改寫已推送至 `origin/main` 之歷史.
- [ ] **提交格式與版號規範 (社區規範)**: Commit 訊息採英文 Conventional Commits 1.0.0; 版號採 SemVer 2.0.0 (禁前導零); Tag 採英文 Git Annotated Tag (`git tag -a vX.Y.Z -m "..."`).
- [ ] **顯式路徑原子提交與敏感字掃描 (自訂)**: 以顯式路徑 `git add -- <路徑>` (禁止 `git add .`), 提交前執行 `SENSITIVE_SCAN_SCRIPT` (若專案已配置).
- [ ] **實作與發版提交分離 (自訂)**: 實作變更與發版準備提交嚴格分離; 單次發版僅允許 1 筆 `chore(release): prepare release vX.Y.Z` (僅異動版號宣告檔, `PROJECT_STATE.md`, `CHANGELOG.md`, 禁夾帶程式碼或無關文件), Git Annotated Tag `vX.Y.Z` 必須指向該筆發版提交.
- [ ] **版號同步清單 (自訂)**: `VERSION_FILE_1`, `PROJECT_STATE.md`, `CHANGELOG.md`, Git Tag (嚴禁於其他 `docs/*.md` 複製版號標頭).
- [ ] **引用驗證 (自訂, 選配)**: 若專案配置 `AUDIT_REF_SCRIPT`, 於大改版或里程碑收尾前實跑驗證文件引用, `ADR-NNN` 與 `Guard`, 失敗數須為 `0` (獨立工具, 不必併入日常 `GUARD_CMD`).

## SOP 2: 里程碑收尾, 打標與發版分發

- [ ] **自動化優先與貢獻者分流 (自訂)**: 完成版號四處以上同步與 `CHANGELOG.md` 定版後, 優先執行 `RELEASE_SCRIPT` (預設 DryRun 僅唯讀前置檢查與預覽; 確認無誤才加執行旗標, 絕不自動 `git push`). 本機發版腳本可標註 `local-only, gitignored`, 外部貢獻者略過本機腳本並改走 CI workflow.
- [ ] **發版說明來源與 `CHANGELOG.md` 契約 (自訂)**: 自 `CHANGELOG.md` 當前 tag 區段擷取繁體中文發版說明 (歷史 tag 缺口不回補). 定版前核對: `## [vX.Y.Z] - YYYY-MM-DD` 標題下方含 1 段 `> ...` 版本前言; 條目採「**粗體主題父項 + 階層式子條列**」, 不摻入程式碼, 內部類別/函式/常數名, 內部資源檔名, 色碼或像素數值; 統一不附測試/守門規模數字 (統計單一家為 `PROJECT_STATE.md`); 台灣繁體 (禁 `\u6587\u6A94`) 與半形純文字 (禁全形標點與 LaTeX 公式); 檔尾更新 `[Unreleased]` 與相鄰版本區段之 GitHub Compare 連結 (僅引用倉庫真實存在之 Tag, 跳過未列段歷史 Patch Tag 時採相鄰區段對應).
- [ ] **收尾驗證與打標 (自訂)**: 依 `AGENTS.md` §5.1 完整實跑 `VERIFY_CMD`, 若已配置則執行 `SENSITIVE_SCAN_SCRIPT`, 依 SOP 1 分級分支治理完成原子提交與合併 (若為 Patch 直交 `main`, 先完成未推送本機提交整併評估並經 `/grill-me` 確認); 另以唯一 1 筆 `chore(release): prepare release vX.Y.Z` (僅異動版號宣告檔, `PROJECT_STATE.md`, `CHANGELOG.md`, 禁夾帶程式碼或無關文件) 提交定版, Git Annotated Tag `vX.Y.Z` 必須指向該筆發版提交.
- [ ] **全版次序列化 Draft Release (自訂)**: 所有 `vX.Y.Z` (`v*.*.*`, 含 Patch) 一律走正式發版流程; CI workflow 須設定 `concurrency` (`cancel-in-progress: false`) 序列化防競態; `gh release create` 一律加 `--draft` 建立 GitHub Draft Release, 經人工核對後再發布.
- [ ] **兩段式推送 (自訂)**: 僅於使用者明確指示發版時, 依「先推 `main`, 再單獨推 `vX.Y.Z` tag」兩段式推送至 `origin`.
- [ ] **平台專屬檢核**:
  - **類型 A (Web / PWA, 自訂)**: 執行子路徑 `VITE_BASE_PATH='/omni-box/'` 與根路徑 `/` 雙重總驗證 (以根路徑 `/` 收尾); M0 推送 `main` 由 `.github/workflows/deploy.yml` 先進貨再驗證並部署, 不建立 Release. 正式發版另由推送 `v*.*.*` tag 觸發 `GitHub Actions (發版工作流程待建立)` 全版號部署並以 `--draft` 建立 Draft Release; 完成後於 `GitHub Pages (https://cool-chi.github.io/omni-box/)` 實機驗收載入, 離線快取與核心流程.

## SOP 3: 資產與測試樣本驗證

- [ ] 依 ADR-006 從鎖定清單抓取, 先比大小與 SHA-256 再複製至部署目錄. 核對散布聲明與輸出清單, 任一不符停止部署.
- [ ] 依 ADR-008 在空白測試目錄生成樣本. 先驗證 GPS, 方向, 頁數及工作表名稱, 再測轉正去識別, 選頁與逐表輸出.
- [ ] 檢查產物不依賴外部 CDN, 大型資產不進 Git 或預快取. 跑 `VERIFY_CMD` 後才部署, 離線測試繁中 SVG.

---
