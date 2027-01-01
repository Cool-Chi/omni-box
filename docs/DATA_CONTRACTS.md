<!-- tpl: DATA_CONTRACTS v1.0 | snapshot: software-dev/v1.0.0 -->
# omni-box 資料與介面契約 (`DATA_CONTRACTS.md`)

> 本檔為持久層, 鍵值, 備份與權限契約單一權威來源; 數值與版號以實碼為準, 遷移歷史不入.

> M0 結案已凍結第 5 節核心與 UI 型別契約. M1 沿用既有簽章與狀態, 無須破壞性改寫. 附錄 A 優先, 共用的 SelectedFile, Offers, EnginePackId 與 PackStatus 由核心定義, UI 重新匯出 (ADR-001).

## 1. 資料庫與遷移

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `src/core/contracts.ts#ResultStore` | 逐項提交已複驗成品, 不持久保存來源 | ADR-004 |
| `src/core/contracts.ts#OutputSink` | 多輸出暫存, 失敗或取消清除未提交內容 | ADR-003 |
| `docs/INITIAL_PLAN.md#engine-cache` | 路徑含版本, 驗證大小及 SHA-256 才可用 | ADR-006 |

- 快取, IndexedDB, OPFS 目錄與偏好鍵使用 `omni-box-`. 遷移或清除只處理本專案, 禁止掃除同源其他應用資料 (ADR-005, ADR-007)

## 2. 偏好與鍵值

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `src/ui/contracts.ts#Settings` | shrinkProfile 預設標準, theme 為 system/light/dark, onboarding 為 pending/skipped/done | ADR-009 |
| `src/core/contracts.ts#ShrinkProfile` | id 對應 image 的 maxEdge, quality 與 video 的 maxHeight, maxBitrateMbps | ADR-003 |
| `src/core/contracts.ts#PdfSplitOptions` | pages 從 1 起算, outputMode 為 merge-selected 或 separate-pages | ADR-004 |

- 輸出預設見 ARCH §2. 依系統語言命名, 預設繁中. 一般換副檔名, 合併用首份主檔名, 撞名補 (2), (3). 後綴見藍圖 §6 (ADR-003)
- Excel 每張工作表輸出 `原檔名_工作表名.csv`, 給 Excel 的 CSV 加 BOM. ZIP 檔名, TXT, CSV 須考慮 Big5 (ADR-003)

## 3. 備份與還原

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `src/core/contracts.ts#ResultRecord` | 首頁保留最近成品至手動清除, 由使用者分享或下載保存 | ADR-004 |

- 無雲端備份與原檔還原. 請求 `navigator.storage.persist()`, 不假設一定獲准, 空間不足回 `STORAGE_FULL` (ADR-005)

## 4. 權限與跨程序介面

| 契約 (路徑#符號) | 一句話契約 | 相關 ADR 或 Guard |
| :--- | :--- | :--- |
| `src/core/contracts.ts#Orchestrator` | sniffAndProbe 接收 File 集合回 SelectedFile, plan 由 PlanInput 產生 TargetOffer | ADR-002 |
| `src/core/contracts.ts#runBatch` | Offers 與 ShrinkProfileId 驅動 onProgress 和 onItemDone, 最後回唯讀結果集合 | ADR-004 |
| `src/core/contracts.ts#BatchProgress` | currentIndex, total, itemRatio (未知為 null), completedCount | ADR-004 |
| `src/core/contracts.ts#BatchItemOutcome` | fileId 搭配 done 和 record, failed 和 failure, 或 no-gain, cancelled | ADR-004 |
| `src/core/contracts.ts#PackManager` | getStatuses 依 EnginePackId 查詢, downloadPacks 逐包回報, cancelDownload 按包取消 | ADR-006 |
| `src/ui/contracts.ts#ScreenState` | onboarding, home, settings, choose, pdf-split, confirm, running, result 為互斥狀態 | ADR-009 |

- Android share_target 與 Windows file_handlers 接收檔案, 暫存待領, 執行中排隊. 只在閒置提示更新 (ADR-005)
- choose 分 shared 或 per-file. confirm 原因限 download, more-loss, large-file. running 的 cancelPrompt 確認後呼叫 cancelCurrent, 再進 result (ADR-004)
- buildDiagnostics 僅輸出錯誤代碼, 裝置類型與引擎版本, 禁止檔名與私人資料 (ADR-003)

### M1 入口與提醒

- 手機單檔超過 500 MB, 電腦超過 2 GB 時以 large-file 提醒, 可繼續 (ADR-002)
- Android launch_handler 優先復用視窗. SW 先暫存分享檔案供重啟後領取, files-added 交接確認後清除 (ADR-005)
- 跨重啟記錄任務狀態. 若分享中斷任務, 重啟後明確提示使用者並保留已提交成品 (ADR-004, ADR-005)

## 5. 完整型別對照

以下列出公開型別. 名稱後直接接大括號表示 interface, 等號表示 type. 所有資料欄位及映射鍵皆為 readonly, 陣列與元組另標 readonly. 方法簽章保留參數與回傳型別.

### src/core/contracts.ts

```text
ImageFormat='jpeg'|'png'|'webp'|'avif'|'jxl'|'gif'|'bmp'|'tiff'|'ico'|'svg'|'heic'|'psd'
AudioFormat='mp3'|'wav'|'flac'|'m4a'|'aac'|'ogg'|'opus'|'wma'
VideoFormat='mp4'|'mov'|'mkv'|'webm'|'avi'
DataFormat='json'|'yaml'|'toml'|'xml'|'csv'|'tsv'|'md'|'html'|'txt'
ArchiveFormat='zip'|'rar'|'7z'|'tar'|'gz'|'tgz'|'bz2'
OfficeFormat='xlsx'|'xls'|'ods'|'pdf'|'docx'
FormatId=ImageFormat|AudioFormat|VideoFormat|DataFormat|ArchiveFormat|OfficeFormat
TargetId=FormatId|'files'
Intent='convert'|'shrink'|'merge'|'split'
OfferTarget=TargetId|'auto'
SniffResult{format:FormatId|null; evidence:'magic'|'content'|'extension'|'none'; extensionMismatch:boolean}
Trait='animation'|'alpha'|'audio'|'video'|'extra-tracks'|'subtitles'|'extra-pages'|'extra-sheets'|'formulas'|'layout'|'nesting'
CodecId='avc'|'hevc'|'vp8'|'vp9'|'av1'|'aac'|'mp3'|'opus'|'vorbis'|'flac'|'pcm'|'other'
MediaTrack{type:'video'|'audio'|'subtitle'; codec:CodecId|null}
ProbeDetail={kind:'image'; width?:number; height?:number; frames?:number; orientation?:number}
  | {kind:'media'; durationSec?:number; tracks:readonly MediaTrack[]}
  | {kind:'text'; encoding:'utf-8'|'utf-16'|'big5'|'unknown'; shape?:'table'|'tree'|'prose'}
  | {kind:'archive'; entries?:number; expandedBytes?:number}
  | {kind:'sheet'; sheets:readonly string[]}
  | {kind:'document'; pages?:number}
  | {kind:'none'}
ProbeResult{detail:ProbeDetail; has:readonly Trait[]; completeness:'full'|'partial'; encrypted:boolean|'unknown'}
ProbeContext{baseUrl:string; signal:AbortSignal}
Prober{probe(input:Blob,format:FormatId,ctx:ProbeContext):Promise<ProbeResult>}
Env{deviceClass:'desktop'|'mobile'; deviceMemoryGB:number|null; crossOriginIsolated:boolean; canvasEncode:ReadonlySet<ImageFormat>; videoEncode:ReadonlySet<CodecId>; audioEncode:ReadonlySet<CodecId>}
Verdict='yes'|'no'|'unknown'
Fidelity='copy'|'lossless'|'lossy'|'extract'
PlanInput{format:FormatId|null; bytes:number; probe:ProbeResult}
OptionValue=string|number|boolean
OptionSpec={type:'number'; min:number; max:number; default:number}
  | {type:'enum'; values:readonly string[]; default:string}
  | {type:'boolean'; default:boolean}
ConversionEdge{id:string; intent:Intent; from:readonly FormatId[]|'any'; to:TargetId; input:'one'|'many'; output:'one'|'many'; fidelity:Fidelity; drops:readonly Trait[]; speedRank:1|2|3; requires?:(env:Env)=>boolean; accepts?:(input:PlanInput)=>Verdict; peakBytes?:(input:PlanInput)=>number; options?:Readonly<Record<string,OptionSpec>>}
EngineId='canvas'|'data'|'mediabunny'|'ffmpeg'|'magick'|'heic'|'resvg'|'libarchive'|'fflate'|'pdf'|'sheet'|'docx'
AssetSpec{path:string; bytes:number; sha256:string}
EngineManifest{id:EngineId; version:string; license:string; assets:readonly AssetSpec[]; probes:readonly FormatId[]; edges:readonly ConversionEdge[]}
RouteRule{intent:Intent; from:FormatId; via:TargetId; to:TargetId}
PlanStep{engine:EngineId; edgeId:string; to:TargetId}
ConversionPlan{prepare:readonly(PlanStep|null)[]; main:PlanStep; drops:readonly Trait[]; certainty:'yes'|'unknown'; downloadBytes:number; peakBytes:number}
JobPlans=readonly[ConversionPlan,...ConversionPlan[]]
TargetOffer{intent:Intent; target:OfferTarget; mode:'each'|'combine'; jobs:readonly[JobPlans,...JobPlans[]]}
Planner{offers(inputs:readonly PlanInput[],env:Env,cachedAssetPaths:ReadonlySet<string>):readonly TargetOffer[]}
ShrinkProfileId='standard'|'high'|'smallest'
InputFile extends PlanInput{blob:Blob; name:string}
ConvertRequest{edgeId:string; inputs:readonly[InputFile,...InputFile[]]; target:TargetId; options:Readonly<Record<string,OptionValue>>}
ArtifactMeta{name:string; format:FormatId|null}
PositionedChunk{type:'write'; position:number; data:Uint8Array<ArrayBuffer>}
OutputSink{put(meta:ArtifactMeta,data:Blob):Promise<void>; stream(meta:ArtifactMeta):Promise<WritableStream<PositionedChunk>>}
Progress{ratio:number|null; note?:string}
ConversionWarning{code:'TRAIT_DROPPED'|'TRACK_SKIPPED'|'ENCODING_GUESSED'; detail:string}
JobContext{env:Env; signal:AbortSignal; output:OutputSink; progress(p:Progress):void; warn(w:ConversionWarning):void}
ErrorCode='UNSUPPORTED_INPUT'|'UNSUPPORTED_CODEC'|'CORRUPT_INPUT'|'ENCRYPTED'|'OUT_OF_MEMORY'|'STORAGE_FULL'|'ENGINE_LOAD_FAILED'|'OUTPUT_MISMATCH'|'ABORTED'|'INTERNAL'
RecoverableCode=Extract<ErrorCode,'UNSUPPORTED_INPUT'|'UNSUPPORTED_CODEC'|'ENGINE_LOAD_FAILED'|'OUTPUT_MISMATCH'>
ConversionFailure{code:ErrorCode; message:string}
EngineAdapter{init(baseUrl:string,env:Env):Promise<void>; convert(request:ConvertRequest,ctx:JobContext):Promise<void>; dispose():Promise<void>}
EngineModule{createAdapter():EngineAdapter; prober?:Prober}
EngineLoaders={[K in EngineId]:()=>Promise<EngineModule>}
ArtifactRef={kind:'blob'; blob:Blob}
  | {kind:'opfs'; path:string}
ToWorker={type:'probe'; jobId:string; engine:EngineId; baseUrl:string; blob:Blob; format:FormatId}
  | {type:'convert'; jobId:string; engine:EngineId; baseUrl:string; env:Env; request:ConvertRequest}
  | {type:'abort'; jobId:string}
FromWorker={type:'probed'; jobId:string; result:ProbeResult}
  | {type:'progress'; jobId:string; progress:Progress}
  | {type:'warning'; jobId:string; warning:ConversionWarning}
  | {type:'artifact'; jobId:string; meta:ArtifactMeta; ref:ArtifactRef}
  | {type:'done'; jobId:string}
  | {type:'failed'; jobId:string; failure:ConversionFailure}
ProducedArtifact{meta:ArtifactMeta; ref:ArtifactRef}
ResultFile{name:string; format:FormatId|null; bytes:number; opfsPath:string}
ResultRecord{id:string; createdAt:number; sourceName:string; intent:Intent; files:readonly[ResultFile,...ResultFile[]]}
ResultStore{list():Promise<readonly ResultRecord[]>; commit(source:{name:string; intent:Intent},artifacts:readonly[ProducedArtifact,...ProducedArtifact[]]):Promise<ResultRecord>; read(file:ResultFile):Promise<Blob>; remove(id:string):Promise<void>; clear():Promise<void>; usedBytes():Promise<number>}
EnginePackId='image'|'media'|'document'|'archive'
PackStatus={state:'absent'}
  | {state:'downloading'; receivedBytes:number; totalBytes:number}
  | {state:'ready'}
  | {state:'update-available'; bytes:number}
SelectedFile{id:string; name:string; blob:Blob; sniff:SniffResult; probe:ProbeResult|null}
Offers=readonly[TargetOffer,...TargetOffer[]]
BatchItemOutcome={fileId:string; status:'done'; record:ResultRecord}
  | {fileId:string; status:'no-gain'}
  | {fileId:string; status:'failed'; failure:ConversionFailure}
  | {fileId:string; status:'cancelled'}
BatchProgress{currentIndex:number; total:number; itemRatio:number|null; completedCount:number}
Orchestrator{sniffAndProbe(files:readonly File[]):Promise<readonly SelectedFile[]>; plan(inputs:readonly PlanInput[]):readonly TargetOffer[]; runBatch(offers:Offers,profile:ShrinkProfileId,callbacks:{onProgress(p:BatchProgress):void; onItemDone(outcome:BatchItemOutcome):void}):Promise<readonly BatchItemOutcome[]>; cancelCurrent():Promise<void>; buildDiagnostics(failure:ConversionFailure,edgeId?:string):string}
PackManager{getStatuses():Promise<Readonly<Record<EnginePackId,PackStatus>>>; downloadPacks(packIds:readonly EnginePackId[],onProgress:(packId:EnginePackId,status:PackStatus)=>void):Promise<void>; cancelDownload(packId:EnginePackId):void}
ShrinkProfile{id:ShrinkProfileId; image:{maxEdge:number; quality:number}; video:{maxHeight:number; maxBitrateMbps:number}}
PdfSplitOptions{pages:readonly number[]; outputMode:'merge-selected'|'separate-pages'}
```

### src/ui/contracts.ts

```text
InputFamily='image'|'video'|'audio'|'pdf'|'docx'|'sheet'|'data'|'archive'|'unknown'
ActionButton{id:string; label:string; hint?:string; intent:Intent; target:OfferTarget; placement:'primary'|'more'; picksMore?:boolean}
ActionLayout={[F in InputFamily]:readonly ActionButton[]}
EnginePack{id:EnginePackId; label:string; engines:readonly EngineId[]}
Selection=readonly[SelectedFile,...SelectedFile[]]
UiEvent={type:'files-added'; source:'picker'|'drop'|'paste'|'share-target'|'file-handler'; files:Selection}
  | {type:'choose'; offers:Offers}
  | {type:'confirm'}
  | {type:'progress'; ratio:number|null}
  | {type:'succeeded'; results:readonly ResultRecord[]}
  | {type:'no-gain'}
  | {type:'failed'; failure:ConversionFailure; retry:Offers|null}
  | {type:'cancel'}
  | {type:'again'}
  | {type:'open-settings'}
  | {type:'back'}
  | {type:'onboarding-finished'; choice:'skipped'|'done'}
ThemeMode='system'|'light'|'dark'
Settings{shrinkProfile:ShrinkProfileId; theme:ThemeMode; onboarding:'pending'|'skipped'|'done'}
ScreenState={screen:'onboarding'}
  | {screen:'home'}
  | {screen:'settings'}
  | {screen:'choose'; files:Selection; mode:'shared'|'per-file'}
  | {screen:'pdf-split'; file:SelectedFile; options:PdfSplitOptions}
  | {screen:'confirm'; files:Selection; offers:Offers; reason:'download'|'more-loss'|'large-file'}
  | {screen:'running'; files:Selection; offers:Offers; progress:BatchProgress; cancelPrompt:boolean}
  | {screen:'result'; files:Selection; outcomes:readonly BatchItemOutcome[]};
```
