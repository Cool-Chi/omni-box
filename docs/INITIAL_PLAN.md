# omni-box (跨平台純離線萬能檔案轉換器): 初始架構規劃藍圖

交接日期: 2027-01-01, 階段: M0 已結案, 待啟動 M1

> 執行順序與補充決議見 [決策索引](DECISIONS.md) ADR-006 至 ADR-009. 本文為規劃來源, 技術版本與支援度須在採用前重新查證.

## 0. 給接手者

請接續擔任本專案的規劃或實作夥伴. 工作方式如下:

- **只做規劃與設計, 不實作功能程式**, 除非使用者明確要求進入 M0 或實作階段. 型別契約這類設計產物可以維護.
- 使用繁體中文 (台灣用語). 與使用者溝通時請避免堆砌程式術語, 優先用白話與比喻說明.
- 需要使用者拍板時, 一次最多三題, 並標出你的建議.
- 討論交互時請附低擬真可點擊草圖.
- **第 2.1 節的已確認決議不必重新討論**. 若實作時發現會造成實際問題, 請直接指出.
- 版本號, 瀏覽器支援度這類會變動的事實, 引用前先查證.
- 具體的視覺設計語言與調性, 將由使用者在實作階段透過專屬設計 skill 規範, 此文件僅鎖定資訊架構, 版面結構與互動規則.

## 1. 專案摘要

**專案正式名稱**: `omni-box` (瀏覽器儲存空間與快取前綴統一為 `omni-box-`)

跨平台, 純前端離線執行的 Web＋PWA 萬能檔案轉換工具, 供自用與朋友使用. 主要情境是手機上隨手轉 1–2 個檔.

核心流程: 分享或選取檔案 → 偵測真實格式 → 探測內容 → 顯示可做的動作 → 點一下就開始 → 分享或下載.

核心約束:

- 零後端, 所有運算在瀏覽器內完成.
- 靜態託管於 GitHub Pages: 需相容子路徑 (`VITE_BASE_PATH`), 且無法自訂 HTTP Header.
- 第三方引擎當黑盒依賴, 經 Adapter 隔離.
- 正式支援與實機驗收: Windows 11 (Chrome, Edge), Android 手機與平板 (Chrome). iOS, Firefox 只靠能力偵測降級, 不做專屬功能.

技術棧 (從零建立): React 19, TypeScript 5.7+, **Vite 8**, Tailwind CSS v4, lucide-react, vite-plugin-pwa (`injectManifest`＋`registerType: 'prompt'`), Vitest 3, `scripts/verify-guards.mjs`. 品質管線: `tsc --noEmit && npm run guard && vitest run && vite build`.

## 2. 決議狀態

### 2.1 已確認 (使用者拍板)

**基礎架構與技術選型**
- 專案名稱 `omni-box`, 儲存隔離前綴 `omni-box-`.
- 零後端, GitHub Pages, PWA, 四層架構, Adapter 防腐層.
- 打包工具升級至 **Vite 8** (Phase 0 完成空殼).
- SVG 點陣化採用 **`resvg-wasm`**, 所需中文字型直接包進「圖片進階工具包」一起下載.
- 實機驗收僅 Windows 11 與 Android.
- Word 轉 PDF 延到 v1.x.

**互動與畫面流程**
- 手機優先. 版型混合: 單檔是大按鈕, 多檔是清單. 電腦版左右雙欄並排並支援拖放.
- 視覺基調為「溫潤卡片風 (風格 B)」結構. 結果頁「換一種」按鈕提升為明顯的次要主按鈕.
- 淺色／深色模式: 預設跟隨系統自動切換, 設定頁保留手動開關.
- 點了格式按鈕就開始. 首次開啟引導下載引擎. 轉換結果保留到使用者清除, 直接列在首頁.
- 批次結果採「總結帳單」模式, 支援同時呈現完成, 沒變小, 失敗與已取消項目.
- 批次中途取消: **保留已完成項目**, 直接跳至結果頁顯示完成與已取消明細.
- 批次多檔分享: 優先呼叫系統一次分享全部成功項目, 單張卡片仍保留獨立分享鈕.
- 清單排序箭頭 (↑↓): 僅在「可合併情境」 (多張圖片, 多份 PDF)顯示.
- PDF 合併: 單檔點合併自動觸發補選檔並進排序清單. PDF 拆頁採 **方案 B (可自選頁碼, 並可選併成 1 份新 PDF 或各自存成單頁)**.
- Android 返回鍵回上一畫面. 執行中按返回先跳確認視窗防手滑.
- 失敗畫面角落提供「一鍵複製診斷資訊」按鈕 (僅含錯誤代碼, 裝置類型, 引擎版本, 不含檔名與隱私).

**隱私, 輸出品質與護欄**
- 圖片預設轉正並移除 EXIF / XMP / IPTC. 影音只保留白名單標籤 (曲名, 演出者, 專輯, 曲序, 類型, 封面). ZIP 打包與解壓不改檔案內容 (照片 GPS 原樣保留).
- 成品自動命名: 依系統語言決定中文 (預設: `_縮小`, `_合併`, `_第01頁`)或英文 (`_shrunk`, `_merged`, `_p01`). 撞名自動補 `(2)`, `(3)`.
- Excel 多分頁轉 CSV: 每個分頁各轉出一個 CSV 檔.
- 預設品質: JPG/WebP 品質 85, MP3/M4A 192 kbps, GIF 寬度上限 480 px / 12 fps, PDF 轉圖 150 DPI.
- 「縮小檔案」三組設定檔 (含影片碼率上限):
  - **高畫質**: 照片 4096 px／品質 90. 影片 1080p／上限 **8 Mbps**
  - **標準 (預設)**: 照片 2048 px／品質 80. 影片 720p／上限 **4 Mbps**
  - **最小**: 照片 1280 px／品質 70. 影片 480p／上限 **1 Mbps**
- 大檔軟護欄: 手機單檔 > **500 MB**, 電腦 > **2 GB** 時跳出風險提醒, 由使用者決定是否繼續.
- 解壓防爆硬護欄: 解壓後總大小上限手機 **1 GB**, 電腦 **4 GB**, 超過直接擋下.
- 安全隔離: Markdown, DOCX 轉出的 HTML 絕不在 App 內直接預覽.

### 2.2 選型與待決事項

| 項目 | 決議或目前傾向 | 決策依據或預定里程碑 |
|---|---|---|
| ffmpeg.wasm 版本 | 0.13.0 | ADR-006 |
| 多執行緒 (core-mt) | 優先多執行緒, 無隔離時使用單執行緒 | ADR-006 |
| 用到才下載的門檻 | 傾向約 5 MB 以下不詢問, 依實測調整 | M2 |
| pdf-lib | 沿用或換 fork | M4 前 |
| 縮小的實際數值微調 | 先用 2.1 節定案值 | M1, M3 實測 |

## 3. 架構

單向依賴, 主執行緒不阻塞.

```text
Layer 1  UI & Platform (主執行緒): 畫面狀態機, 按鈕配置, 分享與下載
Layer 2  Core Orchestrator (純 TS): FileSniffer -> Probe -> Planner -> JobQueue -> PackManager
Layer 3  Worker Pool: Loader 表 -> EngineAdapter (按需載入)-> OutputSink
Layer 4  PWA 離線與儲存: sw.ts, engine-cache, OPFS (全數加 omni-box- 前綴)
```

- FileSniffer 優先看 Magic Bytes (`file-type`), 文字格式靠內容特徵, 副檔名只作後備.
- Probe 讀編碼, 幀數, 透明, Orientation, 工作表, 頁數, 是否加密. 看不出來就回 unknown 或 partial, 不得為了 Probe 下載重型引擎.
- Manifest (能力宣告)與 Adapter (實作)分離: 畫面不下載引擎就能列出動作. `core/` 不得 import `engines/`, 由 `app/registry.ts` 組裝.
- 支援多進多出. 解壓的目標是 `files`.
- 按鈕以 `(intent, target)` 識別, `intent` 為 convert, shrink, merge, split.
- 傳 `File`/`Blob` 而非 ArrayBuffer. ffmpeg 用 WORKERFS 掛載輸入. 串流引擎經 `OutputSink` 寫入 OPFS.
- 行動端 1–2 個 Worker, 桌面端 2–4 個. 重型 Worker 閒置約 60 秒即 `terminate()`.
- 取消先送 `abort`, 逾時就 `terminate()`. 批次任務中已完成的項目保留並提交至 ResultStore.
- 產物用 FileSniffer 複驗格式. `done` 之前一律視為暫存.
- 寫出路徑擋 `..` 與絕對路徑. 解壓超過硬護欄 (手機 1 GB / 電腦 4 GB)直接中止.

## 4. 引擎選型

| 領域 | 引擎 | 職責 | 體積 (估) |
|---|---|---|---|
| 偵測 | `file-type` | 格式辨識 | < 100 KB |
| 資料文本 | `js-yaml`, `smol-toml`, `fast-xml-parser`, `papaparse`, `marked`, `turndown` | 資料互轉 | < 500 KB |
| 圖片快速 | OffscreenCanvas | JPG, PNG, WebP | 0 |
| 圖片全能 | `magick-wasm`, `heic-to`, `resvg-wasm` (含 Noto Sans TC) | TIFF, BMP, ICO, AVIF, JXL, GIF, PSD, HEIC, SVG | ~20–24 MB |
| 影音第一層 | Mediabunny (WebCodecs) | Remux, 硬體轉碼 | 待實測 |
| 影音第二層 | Mediabunny 編碼擴充 | MP3, 缺少的 AAC 編碼 | 待實測 |
| 影音第三層 | `ffmpeg.wasm` | AVI, WMA, GIF 等缺口 | 舊版約 30 MB, 需重測 |
| 壓縮封存 | `libarchive.js`, `fflate` | 解壓, 打包 | 2–4 MB |
| 文件 | `pdf-lib`, `pdfjs-dist`, SheetJS, `mammoth` | PDF, 試算表, DOCX | 3–4 MB |

- 大型 WASM 與字型依 ADR-006 採版本及 SHA-256 清單, 由建置腳本抓取驗證, 不直接入庫. 引擎資產全部自行託管. 公開託管即散布, FFmpeg core 為 GPL, libheif 為 LGPL, 要附授權聲明.
- SheetJS 用官方 CDN 版本並把 tarball 收進 repo, 不用 `exceljs`.
- pdf.js 需自託管 `cmaps/` 與 `standard_fonts/`.
- 首個正式版格式範圍以核心契約的 `FormatId` 為準. PDF 不提供縮小.
- v1.x: Office 高保真轉 PDF (`onlyoffice-x2t-wasm`＋中文字型), 字型檔, EPUB, 進階參數面板.

## 5. Planner 規則

- 直接邊全部開放, 兩跳只走白名單, 不做自由搜尋.
- 邊宣告 `drops`, Probe 回報 `has`, 取交集才警告.
- 字典序排序, 不加權: 損失項目數 → 最差 fidelity (copy > lossless > lossy > extract)→ 步數 → 是否需下載 → speedRank. 只在同一個 `(intent, target)` 內比較.
- 後備方案若需下載或損失更多, 先徵得同意. 預設方案需下載而另有可離線方案時, 兩個都列出.
- 混合批次: 每個輸入有自己的 `prepare`, 再進共同的 `main`.

兩跳白名單 (中繼原則上無損. 照片進 PDF 例外走 JPEG):

| 動作 | 來源 → 中繼 → 目標 |
|---|---|
| convert | RAR, 7Z, TAR, TGZ, BZ2, GZ → files → ZIP |
| convert | HEIC → PNG → WebP, AVIF, BMP, TIFF, ICO |
| convert | HEIC, TIFF, PSD → JPEG → PDF |
| convert | SVG → PNG → JPEG, WebP, PDF, ICO |
| convert | DOCX → HTML → Markdown |
| shrink | HEIC → PNG → JPEG |

## 6. 輸出, 命名與隱私規則

- 圖片先依 EXIF Orientation 轉正, 再移除 EXIF, XMP, IPTC. 色彩轉 sRGB 或保留 ICC.
- 圖片併 PDF 不可直接嵌入原始 JPEG, 否則 EXIF 會帶進 PDF.
- 影音只複製白名單標籤, 拍攝位置不帶.
- 轉 JPEG 時透明區先鋪白底.
- 縮小不放大. 結果沒有比原檔小就不產生新檔, 也不經 App 轉出原檔.
- 只保留成品, 不保留原檔.
- 台灣情境: ZIP 檔名, CSV, TXT 可能是 Big5. 給 Excel 的 CSV 加 BOM. 分享網址加 `?openExternalBrowser=1`.
- 成品自動命名 (依系統語言, 預設繁體中文. 同批重名補 `(2)`, `(3)`):
  - 一般轉格式: 沿用原主檔名換副檔名.
  - 縮小: `_縮小` / `_shrunk`.
  - 合併: 以第一份檔名為基底加 `_合併` / `_merged`.
  - 拆頁／PDF 轉圖: `_第01頁` / `_p01` (多頁依序補零). Excel 多分頁轉 CSV: `原檔名_工作表名.csv`.

## 7. PWA, GitHub Pages 與建置部署

- 單一 `src/sw.ts` 整合 Precache, 引擎快取, 標頭注入與分享接收.
- 所有快取, IndexedDB, OPFS 目錄一律加上 `omni-box-` 前綴, 清除資料時不得波及同 GitHub Pages 網域下的其他專案.
- `COOP: same-origin`, `COEP: require-corp` (不用 `credentialless`). 單執行緒必須能獨立運作.
- Precache 只放 App Shell, 不放 `.wasm`. 引擎快取路徑含版本號, 核對大小與 SHA-256.
- `base / id / start_url / scope` 綁定 `VITE_BASE_PATH`. 字型用系統字體或自託管.
- `share_target` (Android), `file_handlers` (Windows): SW 簽收分享檔案後暫存並喚醒頁面領取, 若正在轉檔則排隊不打斷. Android 視窗復用與重啟提示見 ADR-005.
- 新版本更新: 僅於閒置狀態顯示溫和更新提示列, 轉檔進行中不打斷. 引擎改版不默默重抓大型資產.
- 首次開啟順序: LINE 內建瀏覽器先請改用外部瀏覽器 → SW 接管後重新整理 → 有分享檔案先處理 → 引導下載 (可略過, 背景進行, 不擋輕量轉換).
- 呼叫 `navigator.storage.persist()`. 空間不足回報 `STORAGE_FULL`.
- GitHub Actions 自動建置流程: 複製引擎資產 → 產生 SHA-256 雜湊清單 → 執行品質管線 → 部署至 GitHub Pages.

## 8. 交互骨架與預設參數

- **手機版**: 單檔大按鈕, 多檔清單. 同類檔案共用按鈕, 混合種類逐檔選後按「全部開始」.
- **電腦版**: 左右雙欄並排 (左欄: 拖放選檔／已選檔案卡＋最近成品. 右欄: 動作按鈕／進度／結果卡片), 與手機共用核心元件.
- **結果頁**: 「分享」 (電腦版「下載」)為主按鈕, **「換一種」**為明顯的次要主按鈕. 批次結果採「總結帳單」顯示成功, 沒變小, 失敗與已取消項目.
- **PDF 合併與拆頁**: 單檔點合併觸發補選檔並進排序清單. 拆頁提供頁碼多選方格, 並可切換「併成 1 份新 PDF」或「各自存成單頁」.

| 檔案種類 | 主按鈕 (依序) | 更多格式 |
|---|---|---|
| 圖片 | JPG, PDF, PNG, 縮小 | WebP, AVIF, TIFF |
| 影片 | MP4, MP3, GIF, 縮小 | MKV, WebM, M4A |
| 音訊 | MP3, M4A, WAV | FLAC, OGG, OPUS |
| PDF | 轉成圖片, 拆成單頁, 合併 | 無 |
| DOCX | HTML, Markdown, TXT | 無 |
| 試算表 | CSV, JSON, HTML | 無 |
| 資料與文本 | 依來源列常用格式 | 其餘格式 |
| 壓縮檔 | 解壓縮, 轉成 ZIP | 無 |
| 認不出 | 打包 ZIP, GZ | 無 |

工具包: 圖片進階 (magick, heic, resvg＋中文字型, ~20–24 MB), 影音 (ffmpeg, mediabunny 擴充, ~30 MB), PDF 與文件 (pdf, sheet, docx, 3–4 MB), 解壓縮 (libarchive, 2–4 MB). 預設全勾. 略過後用到才按單一引擎下載.

| 縮小設定檔 | 照片長邊／品質 | 影片高度／位元率上限 |
|---|---|---|
| 標準 (預設) | 2048 px／80 | 720p／4 Mbps |
| 高畫質 | 4096 px／90 | 1080p／8 Mbps |
| 最小 | 1280 px／70 | 480p／1 Mbps |

一般轉檔預設: JPG/WebP 品質 85. MP3/M4A 192 kbps. GIF 寬度上限 480 px, 12 fps. PDF 轉圖片 150 DPI.

## 9. 目錄, 守衛與測試

```text
src/
├── app/       registry.ts
├── core/      contracts.ts, FileSniffer, Planner, JobQueue, Orchestrator
├── engines/   <engineId>/manifest.ts + adapter.ts
├── workers/   Worker 殼, Loader 表, OPFS OutputSink
├── storage/   ResultStore 實作 (omni-box- 前綴)
├── pwa/       PackManager (工具包下載與快取查詢)
├── ui/        contracts.ts, actions.ts, profiles.ts, 元件
└── sw.ts
```

守衛: `core/` 不得 import `engines/`, `ui/`, 轉檔套件. 主執行緒只能 import `manifest.ts`. `manifest.ts` 不得 import 引擎套件. Loader 表用 `satisfies EngineLoaders`. 重型 WASM 列入 `optimizeDeps.exclude` 且不進 Precache. 產物不引用外部 CDN. 資產雜湊相符.

## 10. 里程碑與 M0 實機風險驗證清單

### Phase 0 地基升級

第一張工單見 [地基升級規格書](FOUNDATION_SPEC.md). 空殼全綠才進 M0.

### M0 實機風險驗證 (凍結契約與動工前)

原訂在 Windows 11 (Chrome/Edge) 與 Android (Chrome) 實機執行極簡測試頁, 驗證以下 6 項並記錄門檻. M0 已依 Android 結果結案, Windows 11 併入 M1 驗收. 自動測試樣本依 ADR-008 在本機生成. Phase 0 與 M0 不美化, M1 外部設計 Skill 僅限外場 UI 外觀, 禁改核心與狀態機 (ADR-009).

1. **大檔記憶體表現**: 測試 200 MB+ 影片與 5,000 萬畫素以上照片, 校準大檔軟護欄 (定案見 ADR-002).
2. **背景與中斷**: 轉換中切換 App, 鎖螢幕, 再收到分享檔案, 確認是否中斷與恢復行為.
3. **硬體編碼支援**: 實測 Windows 與 Android 的 WebCodecs 實際支援清單.
4. **系統入口**: 從手機相簿, LINE 分享進入, 以及 Windows 檔案關聯開檔.
5. **ffmpeg 選型**: 實測 `ffmpeg.wasm` 0.12.x 與 0.13.0 的體積, 速度與 `core-mt` 效益.
6. **離線快取韌性**: 首次下載中斷後能否續抓, 以及 `navigator.storage.persist()` 是否獲准.

### 開發階段

| 階段 | 內容 |
|---|---|
| M1 | 正式版骨架, 契約, Planner, 狀態機, PWA 與分享入口, 最近結果, canvas 圖片 (含照片縮小) |
| M2 | magick, heic, resvg-wasm (含中文字型), 工具包下載與首次引導 |
| M3 | 影音 (含影片縮小與碼率控制, GIF) |
| M4 | PDF (含合併排序, 方案 B 拆頁, 150 DPI 轉圖)與文件 (DOCX, 試算表) |
| M5 | 資料與文本, 壓縮封存 (含 1 GB / 4 GB 防爆護欄) |

## 11. 已查證事實 (2026-12-31, 引用前請再確認)

- Safari 不支援 COEP `credentialless`. Canvas 不能編 WebP, 會退回 PNG. iOS 沒有 `share_target`, `file_handlers`.
- `ffmpeg.wasm` 0.13.0 於 2026-12-21 發布: FFmpeg 9, 記憶體上限 4 GB, 保留 `core-mt`.
- Vite 8 移除物件形式 `manualChunks`, 函式形式棄用.
- SheetJS 的 npm 版停在有漏洞的 0.18.5, 須採官方 tarball.
- 實測: `pdf-lib` 1.17.1 的 `embedJpg` 保留 EXIF. Mediabunny 1.66.7 轉檔預設複製來源 metadata 標籤, 且需在 `lib` 加 `esnext.disposable` 並開 `skipLibCheck`.

---

## 附錄 A: 核心與 UI 補充型別契約

> 註: 基礎格式, Probe, Edge, Planner, Adapter, Worker 協定與 ResultStore 沿用既有核心契約定義. 以下補齊 UI／核心協調介面, 批次狀態機與設定型別.

```typescript
// ─── 1. 補齊核心介面: Orchestrator 與 PackManager (src/core/contracts.ts)───

export type BatchItemOutcome =
  | { readonly fileId: string; readonly status: 'done'; readonly record: ResultRecord }
  | { readonly fileId: string; readonly status: 'no-gain' }
  | { readonly fileId: string; readonly status: 'failed'; readonly failure: ConversionFailure }
  | { readonly fileId: string; readonly status: 'cancelled' };

export interface BatchProgress {
  readonly currentIndex: number;
  readonly total: number;
  readonly itemRatio: number | null;
  readonly completedCount: number;
}

export interface Orchestrator {
  sniffAndProbe(files: readonly File[]): Promise<readonly SelectedFile[]>;
  plan(inputs: readonly PlanInput[]): readonly TargetOffer[];
  runBatch(
    offers: Offers,
    profile: ShrinkProfileId,
    callbacks: {
      onProgress(p: BatchProgress): void;
      onItemDone(outcome: BatchItemOutcome): void;
    },
  ): Promise<readonly BatchItemOutcome[]>;
  /** 取消進行中的批次: 保留已完成項目, 其餘標記為 cancelled */
  cancelCurrent(): Promise<void>;
  /** 產生不含檔名與隱私的診斷文字, 供失敗畫面複製 */
  buildDiagnostics(failure: ConversionFailure, edgeId?: string): string;
}

export interface PackManager {
  getStatuses(): Promise<Readonly<Record<EnginePackId, PackStatus>>>;
  downloadPacks(
    packIds: readonly EnginePackId[],
    onProgress: (packId: EnginePackId, status: PackStatus) => void,
  ): Promise<void>;
  cancelDownload(packId: EnginePackId): void;
}

// ─── 2. 補齊縮小設定檔 (含影片碼率上限)────────────────────

export interface ShrinkProfile {
  readonly id: ShrinkProfileId;
  readonly image: { readonly maxEdge: number; readonly quality: number };
  readonly video: { readonly maxHeight: number; readonly maxBitrateMbps: number };
}

// ─── 3. 補齊 PDF 拆頁選項 (方案 B)─────────────────────────

export interface PdfSplitOptions {
  readonly pages: readonly number[]; // 1-based 頁碼清單
  readonly outputMode: 'merge-selected' | 'separate-pages';
}

// ─── 4. 修訂設定與畫面狀態機 (src/ui/contracts.ts)───────────

export type ThemeMode = 'system' | 'light' | 'dark';

export interface Settings {
  readonly shrinkProfile: ShrinkProfileId;
  readonly theme: ThemeMode;
  readonly onboarding: 'pending' | 'skipped' | 'done';
}

export type ScreenState =
  | { readonly screen: 'onboarding' }
  | { readonly screen: 'home' }
  | { readonly screen: 'settings' }
  | { readonly screen: 'choose'; readonly files: Selection; readonly mode: 'shared' | 'per-file' }
  | { readonly screen: 'pdf-split'; readonly file: SelectedFile; readonly options: PdfSplitOptions }
  | { readonly screen: 'confirm'; readonly files: Selection; readonly offers: Offers; readonly reason: 'download' | 'more-loss' | 'large-file' }
  | { readonly screen: 'running'; readonly files: Selection; readonly offers: Offers; readonly progress: BatchProgress; readonly cancelPrompt: boolean }
  | { readonly screen: 'result'; readonly files: Selection; readonly outcomes: readonly BatchItemOutcome[] };
```
