<!-- tpl: ARCHITECTURE v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 架構契約 (`ARCHITECTURE.md`)

> 規則皆附 ADR 或 Guard 指標; 常數只留實碼指標 (`路徑#符號`); 沿革見 git 與 `CHANGELOG.md`. 鐵律總綱見 AGENTS §3.

## 1. 總覽與資料流

主要情境是手機臨時處理一兩個檔案. 重型工具包可能尚未下載, 因此先以宣告列出操作, 選定後才載入實作. 空殼與契約已建立, 其餘為規劃.

1. UI 與平台層接收選檔, 拖放或分享, 管理 ScreenState 與匯出.
2. 純 TS 核心依序經 FileSniffer, Probe, Planner, JobQueue, 透過 PackManager 介面確認本機可用性.
3. Worker Pool 依 Loader 表取得 EngineAdapter, 透過 OutputSink 暫寫多個輸出.
4. PWA 與儲存層提供快取及 OPFS. 格式複驗成功才交 ResultStore, UI 可逐項顯示與分享.

## 2. 分層隔離

### 2.1 依賴方向與契約常數表

- `src/core/` 不得匯入 engines, UI 或轉檔套件. `src/app/registry.ts` 組裝 Manifest 與服務介面 (ADR-001)
- 主執行緒只能從引擎目錄載入 manifest.ts, 宣告禁止引用套件. Worker 的 Loader 表以 `satisfies EngineLoaders` 檢核 (ADR-001)
- 重型 WASM 加入 `optimizeDeps.exclude`, 不進 Precache. 產物不得引用外部 CDN, 守門核對資產指紋 (ADR-006)

| 常數 (路徑#符號) | 影響面 |
| :--- | :--- |
| `src/storage/names.ts#storage` | 快取, 資料庫, 成品目錄與偏好命名 |
| `src/pwa/isolation.ts#isolationHeaders` | 開發環境與 SW 隔離標頭 |
| `docs/INITIAL_PLAN.md#兩跳白名單` | Planner 可用的中繼路徑 |
| `docs/INITIAL_PLAN.md#縮小設定檔` | 照片尺寸與品質, 影片高度與碼率 |
| `docs/INITIAL_PLAN.md#一般轉檔預設` | 輸出品質, 幀率與解析度 |
| `docs/INITIAL_PLAN.md#大檔軟護欄` | 依裝置決定風險確認 |
| `docs/INITIAL_PLAN.md#解壓防爆硬護欄` | 解壓累計上限 |
| `docs/INITIAL_PLAN.md#重型 Worker` | 併行數與閒置回收 |

## 3. 核心領域

- 優先用 file-type 辨識 Magic Bytes, 文字看內容, 最後才用副檔名. Probe 不得觸發重型下載, 資訊不足回 unknown 或 partial (ADR-001)
- 按 `(intent, target)` 分組, intent 為 convert, shrink, merge, split. 多進多出, 解壓目標為 files, 混合輸入各自 prepare 再共同 main (ADR-002)
- 開放直接邊, 兩跳限 §2 白名單. 損失只計 `drops` 與 `has` 交集, 中繼原則無損, 照片轉 PDF 可經 JPEG (ADR-002)
- 組內依損失數, 最差 fidelity (copy 優於 lossless, lossy, extract), 步數, 是否下載, speedRank 依序比較, 不加權 (ADR-002)
- 預設需下載時並列可離線路徑. 後備增加損失或需要下載必須徵得同意 (ADR-002)
- 透明轉 JPEG 先鋪白底. 縮小不放大, 無收益不輸出. FileSniffer 複驗每個成品, 未 done 前一律暫存 (ADR-003, ADR-004)

## 4. 宿主與效能

- 傳遞 File 或 Blob, 避免整檔 ArrayBuffer. ffmpeg 透過 WORKERFS 掛載, 可串流引擎寫入 OPFS. 重型 Worker 閒置回收 (ADR-001)
- 取消先 abort, 逾時 terminate, 已完成者保留. 大檔可確認後繼續, 越界解壓直接中止 (ADR-003, ADR-004)
- `VITE_BASE_PATH` 同步 base, id, start_url, scope. Pages 由 `src/sw.ts` 注入隔離標頭, 必須可單執行緒運作 (ADR-005, ADR-007)
- LINE 先提示外開, 分享網址加 `?openExternalBrowser=1`. SW 接管後重新整理, 優先領取分享再提供可略過的下載引導 (ADR-005)
- 工具包預設全選, 背景下載不阻塞輕量任務, 略過後按單一引擎下載. 進階圖片含 resvg-wasm 與 Noto Sans TC (ADR-006)

引擎分工依 [藍圖 §4](INITIAL_PLAN.md). Canvas 優先處理常用圖片. 影音先試 Mediabunny 與 WebCodecs, 再用編碼擴充, 最後以 ffmpeg.wasm 補缺口. 文件工具需自託管 pdf.js 字圖與標準字型, SheetJS 採官方 tarball. 散布前逐項核對實際授權與聲明.
