<!-- tpl: DATA_CONTRACTS v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 資料與介面契約 (`DATA_CONTRACTS.md`)

> 本檔為持久層, 鍵值, 備份與權限契約單一權威來源; 數值與版號以實碼為準, 遷移歷史不入.

> 尚未凍結. 表格暫指向藍圖附錄 A 或正文, M0 後落實於 `src/core/contracts.ts` 與 `src/ui/contracts.ts` 再更新指標. 完整 FormatId 與基礎型別原稿尚未附入.

## 1. 資料庫與遷移

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `docs/INITIAL_PLAN.md#ResultStore` | 逐項提交已複驗成品, 不持久保存來源 | ADR-004 |
| `docs/INITIAL_PLAN.md#OutputSink` | 多輸出暫存, 失敗或取消清除未提交內容 | ADR-003 |
| `docs/INITIAL_PLAN.md#engine-cache` | 路徑含版本, 驗證大小及 SHA-256 才可用 | ADR-006 |

- 快取, IndexedDB, OPFS 目錄與偏好鍵使用 `omni-box-`. 遷移或清除只處理本專案, 禁止掃除同源其他應用資料 (ADR-005, ADR-007)

## 2. 偏好與鍵值

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `docs/INITIAL_PLAN.md#Settings` | shrinkProfile 預設標準, theme 為 system/light/dark, onboarding 為 pending/skipped/done | ADR-009 |
| `docs/INITIAL_PLAN.md#ShrinkProfile` | id 對應 image 的 maxEdge, quality 與 video 的 maxHeight, maxBitrateMbps | ADR-003 |
| `docs/INITIAL_PLAN.md#PdfSplitOptions` | pages 從 1 起算, outputMode 為 merge-selected 或 separate-pages | ADR-004 |

- 輸出預設見 ARCH §2. 依系統語言命名, 預設繁中. 一般換副檔名, 合併用首份主檔名, 撞名補 (2), (3). 後綴見藍圖 §6 (ADR-003)
- Excel 每張工作表輸出 `原檔名_工作表名.csv`, 給 Excel 的 CSV 加 BOM. ZIP 檔名, TXT, CSV 須考慮 Big5 (ADR-003)

## 3. 備份與還原

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `docs/INITIAL_PLAN.md#ResultRecord` | 首頁保留最近成品至手動清除, 由使用者分享或下載保存 | ADR-004 |

- 無雲端備份與原檔還原. 請求 `navigator.storage.persist()`, 不假設一定獲准, 空間不足回 `STORAGE_FULL` (ADR-005)

## 4. 權限與跨程序介面

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `docs/INITIAL_PLAN.md#Orchestrator` | sniffAndProbe 接收 File 集合回 SelectedFile, plan 由 PlanInput 產生 TargetOffer | ADR-002 |
| `docs/INITIAL_PLAN.md#runBatch` | Offers 與 ShrinkProfileId 驅動 onProgress 和 onItemDone, 最後回唯讀結果集合 | ADR-004 |
| `docs/INITIAL_PLAN.md#BatchProgress` | currentIndex, total, itemRatio (未知為 null), completedCount | ADR-004 |
| `docs/INITIAL_PLAN.md#BatchItemOutcome` | fileId 搭配 done 和 record, failed 和 failure, 或 no-gain, cancelled | ADR-004 |
| `docs/INITIAL_PLAN.md#PackManager` | getStatuses 依 EnginePackId 查詢, downloadPacks 逐包回報, cancelDownload 按包取消 | ADR-006 |
| `docs/INITIAL_PLAN.md#ScreenState` | onboarding, home, settings, choose, pdf-split, confirm, running, result 為互斥狀態 | ADR-009 |

- Android share_target 與 Windows file_handlers 接收檔案, 暫存待領, 執行中排隊. 只在閒置提示更新 (ADR-005)
- choose 分 shared 或 per-file. confirm 原因限 download, more-loss, large-file. running 的 cancelPrompt 確認後呼叫 cancelCurrent, 再進 result (ADR-004)
- buildDiagnostics 僅輸出錯誤代碼, 裝置類型與引擎版本, 禁止檔名與私人資料 (ADR-003)
