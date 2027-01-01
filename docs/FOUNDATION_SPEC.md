<!-- tpl: SPEC v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 地基升級 規格書 (`docs/FOUNDATION_SPEC.md`)

> 本檔為進行中里程碑之純技術規格契約, 結案後以 `git mv` 移入 `docs/archive/`. 本機臨時開發筆記一律置於 `.local-plans/` (`.gitignore`), 不入本檔.

## 1. 目標與範圍

- **核心目標**: 第一張實作工單僅含 Phase 0. 依 ADR-007 從零建立空殼, 沿用文件基準版號. Phase 0 已完成, 保留本檔供 M0 交接.
- **明確非目標**: 轉檔引擎, 功能開發, M0 實機量測與 UI 美化均不在本工單.
- **不變量與相容契約**: 支援 Pages 子路徑, 相同來源的其他專案資料不可受影響. 未隔離環境仍可啟動單執行緒.

## 2. Phase 清單

| Phase | 核心交付 | 狀態 |
| :--- | :--- | :--- |
| `Phase 0` | Vite 8, 儲存隔離與標頭設定 | 已完成 |

### Phase 0

- **交付內容**: 升至 Vite 8 並核對外掛和鎖檔. 統一 `omni-box-` 快取, IndexedDB, OPFS 與偏好前綴. 開發環境設定並由正式版 SW 接管後注入 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: require-corp`. 不採 credentialless.
- **收尾**: 依 ADR-009 保持空殼素顏, 回填驗證結果至 `PROJECT_STATE.md`. 所有驗收通過後才進 M0.
- **相容性**: Vitest 3 獨立載入測試設定. Vite 8 將 SW 建成單一 IIFE 檔, 避免外掛預設的舊分包選項.

## 3. 驗收與測試

- **自動化驗證**: 依 PLAYBOOKS SOP 2 先測 `/omni-box/` 再測 `/`. 每次實跑 AGENTS §0 的 `VERIFY_CMD`, 型別, 守門, 測試與建置皆須成功. 核對 manifest 路徑與快取隔離. 自動測試輸入遵循 ADR-008.
- **空殼驗收**: 本機無頭 Chromium 在無隔離標頭的靜態站首次開啟, SW 接管後重載, 核對兩個標頭與 crossOriginIsolated. 停止伺服器後可重開, 舊空殼快取清除且保留同源其他快取. 結果見 PROJECT_STATE.md, 裝置人工驗收留待 M0.

**交接至 M0 (另案)**

Windows 11 的 Chrome 和 Edge, Android 手機與平板的 Chrome 均使用極簡頁. 每項記錄裝置, 瀏覽器, 輸入, 量測值, 門檻, 通過與否及降級方式.

1. 以 200 MB 以上影片與 5000 萬畫素以上照片校準記憶體和大檔提醒.
2. 切換 App, 鎖屏及再次分享, 記錄中斷與恢復.
3. 實測 WebCodecs 可用編解碼組合.
4. 驗證相簿, LINE 和 Windows 檔案關聯入口.
5. 查證藍圖候選版本後比較 ffmpeg.wasm 體積, 速度與 core-mt 收益, 預設單執行緒.
6. 中斷首次下載後重試並記錄能否續傳, 檢查持久儲存授權.

M0 結果回填後才凍結契約. M1 與 M3 校準縮小參數, M2 決定下載詢問門檻, M4 前選定 pdf-lib 或分支版本.

## 4. 風險與回退

| 風險 | 緩解與降級策略 | 回退方式 |
| :--- | :--- | :--- |
| 外掛不相容或隔離失效 | 分別核對產物, 開發伺服器與 SW 控制後的回應 | 回復最近可用的鎖檔與設定, 暫停進入 M0 |

---
