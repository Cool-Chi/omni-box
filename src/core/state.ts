import type { BatchItemOutcome, BatchProgress, Env, Offers, SelectedFile } from './contracts';
import { largeFile } from './planner';

type Selection = readonly [SelectedFile, ...SelectedFile[]];
type State =
  | { readonly screen: 'home' | 'settings' }
  | { readonly screen: 'choose'; readonly files: Selection; readonly mode: 'shared' | 'per-file' }
  | { readonly screen: 'confirm'; readonly files: Selection; readonly offers: Offers; readonly reason: 'large-file' | 'more-loss' }
  | { readonly screen: 'running'; readonly files: Selection; readonly offers: Offers; readonly progress: BatchProgress; readonly cancelPrompt: boolean }
  | { readonly screen: 'result'; readonly files: Selection; readonly outcomes: readonly BatchItemOutcome[] };

export type Intake = { type: 'files-added'; source: 'picker' | 'share-target' | 'file-handler' | 'drop' | 'paste'; files: Selection };
export type Action = Intake | { type: 'choose'; offers: Offers }
  | { type: 'confirm' | 'cancel' | 'again' | 'back' | 'open-settings' }
  | { type: 'progress'; progress: BatchProgress }
  | { type: 'settled'; outcomes: readonly BatchItemOutcome[] };

function choose(files: Selection): State {
  const shared = files.every(f => ['jpeg', 'png', 'webp'].includes(f.sniff.format ?? ''));
  return { screen: 'choose', files, mode: shared ? 'shared' : 'per-file' };
}

export function transition(state: State, action: Action, device: Env['deviceClass']): State {
  if (state.screen === 'running') {
    switch (action.type) {
      case 'progress': return { ...state, progress: action.progress };
      case 'settled': return { screen: 'result', files: state.files, outcomes: Object.freeze([...action.outcomes]) };
      case 'back':
      case 'cancel': return { ...state, cancelPrompt: !state.cancelPrompt };
      default: return state;
    }
  }
  if (action.type === 'files-added') {
    if (state.screen !== 'home' && state.screen !== 'choose') return state;
    const files: [SelectedFile, ...SelectedFile[]] = [action.files[0], ...action.files.slice(1)];
    if (state.screen === 'choose') files.unshift(...state.files);
    return choose(Object.freeze(files));
  }
  if (action.type === 'back' || action.type === 'cancel')
    return state.screen === 'confirm' ? choose(state.files) : { screen: 'home' };
  if (action.type === 'open-settings' && state.screen === 'home') return { screen: 'settings' };
  if (action.type === 'again' && state.screen === 'result') return choose(state.files);
  if ((state.screen === 'choose' && action.type === 'choose') ||
      (state.screen === 'confirm' && action.type === 'confirm')) {
    const files = state.files;
    const offers = action.type === 'choose' ? action.offers : state.screen === 'confirm' ? state.offers : null;
    if (!offers) return state;
    if (state.screen === 'choose') {
      const valid = offers.length === 1 ? offers[0].jobs.length === files.length :
        offers.length === files.length && offers.every(o => o.jobs.length === 1);
      if (!valid) return state;
      if (files.some(f => largeFile(device, f.blob.size))) return { screen: 'confirm', files, offers, reason: 'large-file' };
      if (offers.some(o => o.jobs.some(j => j[0].drops.length)))
        return { screen: 'confirm', files, offers, reason: 'more-loss' };
    }
    return { screen: 'running', files, offers, cancelPrompt: false,
      progress: { currentIndex: 0, total: files.length, completedCount: 0, itemRatio: null } };
  }
  return state;
}
