import type { Arrival } from './share';

export const titles = ['大檔記憶體表現', '背景與中斷韌性', '硬體編碼與環境體檢', '系統分享與開檔入口', 'ffmpeg.wasm 選型跑分', '離線快取韌性'];

export function makeReport(device: string, results: string[], running: Set<number>, files: Arrival[], source: string) {
  const items = [...results];
  if (files.length) {
    items[3] = files.map(f => f.source + (f.source === '系統分享' ? ' (' + source + ')' : '') + ', ' + f.size + ' B').join('\n');
  }
  return ['# omni-box M0 實測報告', new Date().toISOString(), device,
    ...titles.map((title, i) => '\n## ' + (i + 1) + '. ' + title + (running.has(i) ? ' (執行中)' : '') +
      '\n' + items[i].split('\n').map(line => '- ' + line).join('\n'))].join('\n');
}
