import type {
  BatchItemOutcome, BatchProgress, ConversionFailure, EngineId, EnginePackId,
  Intent, Offers, OfferTarget, PdfSplitOptions, ResultRecord, SelectedFile, ShrinkProfileId,
} from '../core/contracts';

export type { EnginePackId, Offers, PackStatus, SelectedFile } from '../core/contracts';

export type InputFamily =
  | 'image' | 'video' | 'audio' | 'pdf' | 'docx'
  | 'sheet' | 'data' | 'archive' | 'unknown';

export interface ActionButton {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly intent: Intent;
  readonly target: OfferTarget;
  readonly placement: 'primary' | 'more';
  readonly picksMore?: boolean;
}

export type ActionLayout = {
  readonly [F in InputFamily]: readonly ActionButton[];
};

export interface EnginePack {
  readonly id: EnginePackId;
  readonly label: string;
  readonly engines: readonly EngineId[];
}

export type Selection = readonly [SelectedFile, ...SelectedFile[]];

export type UiEvent =
  | { readonly type: 'files-added'; readonly source: 'picker' | 'drop' | 'paste' | 'share-target' | 'file-handler'; readonly files: Selection }
  | { readonly type: 'choose'; readonly offers: Offers }
  | { readonly type: 'confirm' }
  | { readonly type: 'progress'; readonly ratio: number | null }
  | { readonly type: 'succeeded'; readonly results: readonly ResultRecord[] }
  | { readonly type: 'no-gain' }
  | { readonly type: 'failed'; readonly failure: ConversionFailure; readonly retry: Offers | null }
  | { readonly type: 'cancel' }
  | { readonly type: 'again' }
  | { readonly type: 'open-settings' }
  | { readonly type: 'back' }
  | { readonly type: 'onboarding-finished'; readonly choice: 'skipped' | 'done' };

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
