// 1. 格式與偵測
export type ImageFormat =
  | 'jpeg' | 'png' | 'webp' | 'avif' | 'jxl' | 'gif'
  | 'bmp' | 'tiff' | 'ico' | 'svg' | 'heic' | 'psd';
export type AudioFormat = 'mp3' | 'wav' | 'flac' | 'm4a' | 'aac' | 'ogg' | 'opus' | 'wma';
export type VideoFormat = 'mp4' | 'mov' | 'mkv' | 'webm' | 'avi';
export type DataFormat = 'json' | 'yaml' | 'toml' | 'xml' | 'csv' | 'tsv' | 'md' | 'html' | 'txt';
export type ArchiveFormat = 'zip' | 'rar' | '7z' | 'tar' | 'gz' | 'tgz' | 'bz2';
export type OfficeFormat = 'xlsx' | 'xls' | 'ods' | 'pdf' | 'docx';
export type FormatId =
  | ImageFormat | AudioFormat | VideoFormat
  | DataFormat | ArchiveFormat | OfficeFormat;
export type TargetId = FormatId | 'files';
export type Intent = 'convert' | 'shrink' | 'merge' | 'split';
export type OfferTarget = TargetId | 'auto';

export interface SniffResult {
  readonly format: FormatId | null;
  readonly evidence: 'magic' | 'content' | 'extension' | 'none';
  readonly extensionMismatch: boolean;
}

// 2. 內容探測
export type Trait =
  | 'animation' | 'alpha' | 'audio' | 'video' | 'extra-tracks' | 'subtitles'
  | 'extra-pages' | 'extra-sheets' | 'formulas' | 'layout' | 'nesting';

export type CodecId =
  | 'avc' | 'hevc' | 'vp8' | 'vp9' | 'av1'
  | 'aac' | 'mp3' | 'opus' | 'vorbis' | 'flac' | 'pcm' | 'other';

export interface MediaTrack {
  readonly type: 'video' | 'audio' | 'subtitle';
  readonly codec: CodecId | null;
}

export type ProbeDetail =
  | {
      readonly kind: 'image';
      readonly width?: number;
      readonly height?: number;
      readonly frames?: number;
      readonly orientation?: number;
    }
  | { readonly kind: 'media'; readonly durationSec?: number; readonly tracks: readonly MediaTrack[] }
  | {
      readonly kind: 'text';
      readonly encoding: 'utf-8' | 'utf-16' | 'big5' | 'unknown';
      readonly shape?: 'table' | 'tree' | 'prose';
    }
  | { readonly kind: 'archive'; readonly entries?: number; readonly expandedBytes?: number }
  | { readonly kind: 'sheet'; readonly sheets: readonly string[] }
  | { readonly kind: 'document'; readonly pages?: number }
  | { readonly kind: 'none' };

export interface ProbeResult {
  readonly detail: ProbeDetail;
  readonly has: readonly Trait[];
  readonly completeness: 'full' | 'partial';
  readonly encrypted: boolean | 'unknown';
}

export interface ProbeContext {
  readonly baseUrl: string;
  readonly signal: AbortSignal;
}

export interface Prober {
  probe(input: Blob, format: FormatId, ctx: ProbeContext): Promise<ProbeResult>;
}

// 3. 執行環境
export interface Env {
  readonly deviceClass: 'desktop' | 'mobile';
  readonly deviceMemoryGB: number | null;
  readonly crossOriginIsolated: boolean;
  readonly canvasEncode: ReadonlySet<ImageFormat>;
  readonly videoEncode: ReadonlySet<CodecId>;
  readonly audioEncode: ReadonlySet<CodecId>;
}

// 4. 圖譜邊與 Manifest
export type Verdict = 'yes' | 'no' | 'unknown';
export type Fidelity = 'copy' | 'lossless' | 'lossy' | 'extract';

export interface PlanInput {
  readonly format: FormatId | null;
  readonly bytes: number;
  readonly probe: ProbeResult;
}

export type OptionValue = string | number | boolean;

export type OptionSpec =
  | { readonly type: 'number'; readonly min: number; readonly max: number; readonly default: number }
  | { readonly type: 'enum'; readonly values: readonly string[]; readonly default: string }
  | { readonly type: 'boolean'; readonly default: boolean };

export interface ConversionEdge {
  readonly id: string;
  readonly intent: Intent;
  readonly from: readonly FormatId[] | 'any';
  readonly to: TargetId;
  readonly input: 'one' | 'many';
  readonly output: 'one' | 'many';
  readonly fidelity: Fidelity;
  readonly drops: readonly Trait[];
  readonly speedRank: 1 | 2 | 3;
  readonly requires?: (env: Env) => boolean;
  readonly accepts?: (input: PlanInput) => Verdict;
  readonly peakBytes?: (input: PlanInput) => number;
  readonly options?: Readonly<Record<string, OptionSpec>>;
}

export type EngineId =
  | 'canvas' | 'data' | 'mediabunny' | 'ffmpeg' | 'magick' | 'heic'
  | 'resvg' | 'libarchive' | 'fflate' | 'pdf' | 'sheet' | 'docx';

export interface AssetSpec {
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
}

export interface EngineManifest {
  readonly id: EngineId;
  readonly version: string;
  readonly license: string;
  readonly assets: readonly AssetSpec[];
  readonly probes: readonly FormatId[];
  readonly edges: readonly ConversionEdge[];
}

// 5. Planner
export interface RouteRule {
  readonly intent: Intent;
  readonly from: FormatId;
  readonly via: TargetId;
  readonly to: TargetId;
}

export interface PlanStep {
  readonly engine: EngineId;
  readonly edgeId: string;
  readonly to: TargetId;
}

export interface ConversionPlan {
  readonly prepare: readonly (PlanStep | null)[];
  readonly main: PlanStep;
  readonly drops: readonly Trait[];
  readonly certainty: 'yes' | 'unknown';
  readonly downloadBytes: number;
  readonly peakBytes: number;
}

export type JobPlans = readonly [ConversionPlan, ...ConversionPlan[]];

export interface TargetOffer {
  readonly intent: Intent;
  readonly target: OfferTarget;
  readonly mode: 'each' | 'combine';
  readonly jobs: readonly [JobPlans, ...JobPlans[]];
}

export interface Planner {
  offers(
    inputs: readonly PlanInput[],
    env: Env,
    cachedAssetPaths: ReadonlySet<string>,
  ): readonly TargetOffer[];
}

export type ShrinkProfileId = 'standard' | 'high' | 'smallest';

// 6. EngineAdapter (只在 Worker)
export interface InputFile extends PlanInput {
  readonly blob: Blob;
  readonly name: string;
}

export interface ConvertRequest {
  readonly edgeId: string;
  readonly inputs: readonly [InputFile, ...InputFile[]];
  readonly target: TargetId;
  readonly options: Readonly<Record<string, OptionValue>>;
}

export interface ArtifactMeta {
  readonly name: string;
  readonly format: FormatId | null;
}

export interface PositionedChunk {
  readonly type: 'write';
  readonly position: number;
  readonly data: Uint8Array<ArrayBuffer>;
}

export interface OutputSink {
  put(meta: ArtifactMeta, data: Blob): Promise<void>;
  stream(meta: ArtifactMeta): Promise<WritableStream<PositionedChunk>>;
}

export interface Progress {
  readonly ratio: number | null;
  readonly note?: string;
}

export interface ConversionWarning {
  readonly code: 'TRAIT_DROPPED' | 'TRACK_SKIPPED' | 'ENCODING_GUESSED';
  readonly detail: string;
}

export interface JobContext {
  readonly env: Env;
  readonly signal: AbortSignal;
  readonly output: OutputSink;
  progress(p: Progress): void;
  warn(w: ConversionWarning): void;
}

export type ErrorCode =
  | 'UNSUPPORTED_INPUT' | 'UNSUPPORTED_CODEC' | 'CORRUPT_INPUT' | 'ENCRYPTED'
  | 'OUT_OF_MEMORY' | 'STORAGE_FULL' | 'ENGINE_LOAD_FAILED'
  | 'OUTPUT_MISMATCH' | 'ABORTED' | 'INTERNAL';

export type RecoverableCode = Extract<
  ErrorCode,
  'UNSUPPORTED_INPUT' | 'UNSUPPORTED_CODEC' | 'ENGINE_LOAD_FAILED' | 'OUTPUT_MISMATCH'
>;

export interface ConversionFailure {
  readonly code: ErrorCode;
  readonly message: string;
}

export interface EngineAdapter {
  init(baseUrl: string, env: Env): Promise<void>;
  convert(request: ConvertRequest, ctx: JobContext): Promise<void>;
  dispose(): Promise<void>;
}

export interface EngineModule {
  createAdapter(): EngineAdapter;
  readonly prober?: Prober;
}

export type EngineLoaders = {
  readonly [K in EngineId]: () => Promise<EngineModule>;
};

// 7. Worker 通訊協定
export type ArtifactRef =
  | { readonly kind: 'blob'; readonly blob: Blob }
  | { readonly kind: 'opfs'; readonly path: string };

export type ToWorker =
  | {
      readonly type: 'probe';
      readonly jobId: string;
      readonly engine: EngineId;
      readonly baseUrl: string;
      readonly blob: Blob;
      readonly format: FormatId;
    }
  | {
      readonly type: 'convert';
      readonly jobId: string;
      readonly engine: EngineId;
      readonly baseUrl: string;
      readonly env: Env;
      readonly request: ConvertRequest;
    }
  | { readonly type: 'abort'; readonly jobId: string };

export type FromWorker =
  | { readonly type: 'probed'; readonly jobId: string; readonly result: ProbeResult }
  | { readonly type: 'progress'; readonly jobId: string; readonly progress: Progress }
  | { readonly type: 'warning'; readonly jobId: string; readonly warning: ConversionWarning }
  | { readonly type: 'artifact'; readonly jobId: string; readonly meta: ArtifactMeta; readonly ref: ArtifactRef }
  | { readonly type: 'done'; readonly jobId: string }
  | { readonly type: 'failed'; readonly jobId: string; readonly failure: ConversionFailure };

// 8. 最近結果
export interface ProducedArtifact {
  readonly meta: ArtifactMeta;
  readonly ref: ArtifactRef;
}

export interface ResultFile {
  readonly name: string;
  readonly format: FormatId | null;
  readonly bytes: number;
  readonly opfsPath: string;
}

export interface ResultRecord {
  readonly id: string;
  readonly createdAt: number;
  readonly sourceName: string;
  readonly intent: Intent;
  readonly files: readonly [ResultFile, ...ResultFile[]];
}

export interface ResultStore {
  list(): Promise<readonly ResultRecord[]>;
  commit(
    source: { readonly name: string; readonly intent: Intent },
    artifacts: readonly [ProducedArtifact, ...ProducedArtifact[]],
  ): Promise<ResultRecord>;
  read(file: ResultFile): Promise<Blob>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
  usedBytes(): Promise<number>;
}

// 9. 協調介面與 UI 共用的資料
export type EnginePackId = 'image' | 'media' | 'document' | 'archive';

export type PackStatus =
  | { readonly state: 'absent' }
  | { readonly state: 'downloading'; readonly receivedBytes: number; readonly totalBytes: number }
  | { readonly state: 'ready' }
  | { readonly state: 'update-available'; readonly bytes: number };

export interface SelectedFile {
  readonly id: string;
  readonly name: string;
  readonly blob: Blob;
  readonly sniff: SniffResult;
  readonly probe: ProbeResult | null;
}

export type Offers = readonly [TargetOffer, ...TargetOffer[]];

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

export interface ShrinkProfile {
  readonly id: ShrinkProfileId;
  readonly image: { readonly maxEdge: number; readonly quality: number };
  readonly video: { readonly maxHeight: number; readonly maxBitrateMbps: number };
}

export interface PdfSplitOptions {
  readonly pages: readonly number[]; // 1-based 頁碼清單
  readonly outputMode: 'merge-selected' | 'separate-pages';
}
