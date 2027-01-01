import type { BatchProgress } from '../core/contracts';

export function percent({currentIndex, itemRatio, total, completedCount}: BatchProgress) {
  return Math.floor(100 * Math.max(completedCount, currentIndex + (itemRatio ?? 0)) / total);
}
